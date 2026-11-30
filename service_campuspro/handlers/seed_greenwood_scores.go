package handlers

import (
	"fmt"
	"hash/fnv"
	"log"
	"time"

	"github.com/google/uuid"
	"service_campuspro.resultspro.ng/db"
)

// seedGreenwoodOfficialScores populates the CampusPRO official score ledger
// (campus_official_exam_scores) for every enrolled Greenwood student, for the
// active term. It is idempotent: it only runs when the tenant has no scores.
//
// Scores are deterministic (hash of student + subject) so repeated runs and
// every ResultsPRO view show identical numbers.
func seedGreenwoodOfficialScores(tenantID string) {
	if db.DB == nil {
		return
	}
	if err := ensureExamScoresSchema(); err != nil {
		log.Printf("[CampusPRO] score ledger unavailable: %v", err)
		return
	}

	var existing int
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_official_exam_scores WHERE tenant_id = ?", tenantID).Scan(&existing)
	if existing > 0 {
		return
	}

	type enrolled struct {
		studentID, name, admission, className, armName, armCode string
	}
	rows, err := db.DB.Query(`
		SELECT s.student_id, s.student_name, s.admission_number, c.name, a.name, a.arm_code
		FROM campus_class_students s
		JOIN campus_classes c ON c.id = s.class_id
		JOIN campus_class_arms a ON a.id = s.arm_id
		WHERE s.tenant_id = ?`, tenantID)
	if err != nil {
		log.Printf("[CampusPRO] score seed: cannot read roster: %v", err)
		return
	}
	var roster []enrolled
	for rows.Next() {
		var e enrolled
		if err := rows.Scan(&e.studentID, &e.name, &e.admission, &e.className, &e.armName, &e.armCode); err == nil {
			roster = append(roster, e)
		}
	}
	rows.Close()

	junior := []string{"Mathematics", "English Language", "Basic Science & Tech", "Computer Science & AI", "Civic Education"}
	scienceSenior := []string{"Mathematics", "English Language", "Physics", "Chemistry", "Biology", "Computer Science & AI", "Civic Education"}
	scienceFinal := []string{"Mathematics", "Further Mathematics", "English Language", "Physics", "Chemistry", "Computer Science & AI", "Civic Education"}
	arts := []string{"Mathematics", "English Language", "Literature-in-English", "Computer Science & AI", "Civic Education"}

	subjectsFor := func(e enrolled) []string {
		switch e.armCode {
		case "SS3-SCI":
			return scienceFinal
		case "SS1-SCI", "SS2-SCI":
			return scienceSenior
		case "SS3-HUM":
			return arts
		default:
			return junior
		}
	}

	// deterministic score in [lo, hi]
	pick := func(seed string, lo, hi int) float64 {
		h := fnv.New32a()
		_, _ = h.Write([]byte(seed))
		return float64(lo + int(h.Sum32())%(hi-lo+1))
	}

	now := time.Now().UTC()
	components := []struct {
		code      string
		max       float64
		lo, hi    int
		weightRef string
	}{
		{"CA1", 20, 12, 20, "ca1"},
		{"CA2", 20, 11, 20, "ca2"},
		{"EXAM", 60, 30, 58, "exam"},
	}

	inserted := 0
	for _, e := range roster {
		for _, subject := range subjectsFor(e) {
			for _, comp := range components {
				score := pick(fmt.Sprintf("%s|%s|%s", e.studentID, subject, comp.code), comp.lo, comp.hi)
				_, err := db.DB.Exec(`
					INSERT INTO campus_official_exam_scores (
						id, tenant_id, school_id, campus_id, campus_name, session_id, term_id, class_name, subject_name,
						student_id, student_name, admission_number, component_code, score, max_obtainable,
						source_system, source_reference_id, approved_by_user_id, approved_at, sync_status
					) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED')
					ON CONFLICT (tenant_id, source_reference_id, student_id, component_code) DO NOTHING`,
					uuid.New().String(), tenantID, tenantID, "gwh-br-main", "Main Campus · Lekki Phase 1",
					"gwh-sess-2627", "gwh-term-1", e.className+" "+e.armName, subject,
					e.studentID, e.name, e.admission, comp.code, score, comp.max,
					"CLASSROOMPRO_CBT", fmt.Sprintf("gwh-seed-%s-%s", e.armCode, subject),
					"gwh-stf-seed-approver", now)
				if err == nil {
					inserted++
				}
			}
		}
	}
	log.Printf("[CampusPRO] Greenwood official score ledger seeded: %d records for %d students.", inserted, len(roster))
}

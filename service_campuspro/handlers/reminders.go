package handlers

import (
	"context"
	"crypto/subtle"
	"fmt"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"service_campuspro.resultspro.ng/db"
)

var campusRemindersWorkerOnce sync.Once

func campusLagosLocation() *time.Location {
	return time.FixedZone("WAT", 3600)
}

func parseFlexibleDate(raw string) (time.Time, bool) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return time.Time{}, false
	}
	if t, err := time.Parse(time.RFC3339, s); err == nil {
		return t.In(campusLagosLocation()), true
	}
	for _, layout := range []string{
		"2006-01-02",
		"2006/01/02",
		"02/01/2006",
		"Jan 2, 2006",
		"Jan 02, 2006",
		"January 2, 2006",
		"January 02, 2006",
	} {
		if t, err := time.ParseInLocation(layout, s, campusLagosLocation()); err == nil {
			return t, true
		}
	}
	return time.Time{}, false
}

func calendarDayDiff(target, now time.Time) int {
	loc := campusLagosLocation()
	tIn := target.In(loc)
	nIn := now.In(loc)
	tDay := time.Date(tIn.Year(), tIn.Month(), tIn.Day(), 0, 0, 0, 0, loc)
	nDay := time.Date(nIn.Year(), nIn.Month(), nIn.Day(), 0, 0, 0, 0, loc)
	return int(tDay.Sub(nDay).Hours() / 24)
}

func feeDueReminderBucket(dueDate, now time.Time) (bucket, label string, ok bool) {
	diff := calendarDayDiff(dueDate, now)
	switch {
	case diff == 3:
		return "3d", "in 3 days", true
	case diff == 1:
		return "1d", "tomorrow", true
	case diff == 0:
		return "0d", "today", true
	case diff < 0 && diff >= -30:
		return "overdue", "overdue", true
	default:
		return "", "", false
	}
}

func eventReminderBucket(eventDate, now time.Time) (bucket, label string, ok bool) {
	diff := calendarDayDiff(eventDate, now)
	switch diff {
	case 1:
		return "1d", "tomorrow", true
	case 0:
		return "0d", "today", true
	default:
		return "", "", false
	}
}

func minutesUntilClassSlot(startTimeStr string, nowLocal time.Time) (int, bool) {
	s := strings.TrimSpace(startTimeStr)
	if s == "" {
		return 0, false
	}
	loc := nowLocal.Location()
	for _, layout := range []string{"03:04 PM", "3:04 PM", "15:04", "03:04PM", "3:04PM"} {
		if parsed, err := time.ParseInLocation(layout, strings.ToUpper(s), loc); err == nil {
			slotStart := time.Date(nowLocal.Year(), nowLocal.Month(), nowLocal.Day(), parsed.Hour(), parsed.Minute(), 0, 0, loc)
			diff := int(slotStart.Sub(nowLocal).Minutes())
			return diff, true
		}
	}
	return 0, false
}

func claimReminderOnce(ctx context.Context, tenantID, category, dedupeID string, ttlSec int) bool {
	if strings.TrimSpace(tenantID) == "" || strings.TrimSpace(dedupeID) == "" {
		return false
	}
	if db.GlobalRedis == nil {
		return true
	}
	key := db.GlobalRedis.BuildKey(tenantID, "rem_"+category, dedupeID)
	if _, exists := db.GlobalRedis.Get(ctx, key); exists {
		return false
	}
	_ = db.GlobalRedis.Set(ctx, key, "1", ttlSec)
	return true
}

// RunCampusAutomatedReminders sweeps fee invoices, today's timetable slots, and upcoming events
// and dispatches tenant-isolated Direct FCM HTTP v1 reminders.
func RunCampusAutomatedReminders(ctx context.Context, now time.Time) map[string]int {
	counts := map[string]int{
		"fees":   0,
		"class":  0,
		"events": 0,
	}
	if db.DB == nil {
		return counts
	}

	nowLocal := now.In(campusLagosLocation())
	todayDate := nowLocal.Format("2006-01-02")
	todayWeekday := nowLocal.Weekday().String()

	// 1. School Fee & Payment Due-Date Reminders
	invRows, invErr := db.DB.Query(`
		SELECT id, tenant_id, COALESCE(student_id, ''), COALESCE(student_name, ''),
		       COALESCE(invoice_no, ''), COALESCE(term_name, 'School Fees'),
		       COALESCE(balance_due, balance, 0), COALESCE(due_date, '')
		FROM campus_student_invoices
		WHERE UPPER(COALESCE(status, 'UNPAID')) NOT IN ('PAID', 'SETTLED')
		  AND COALESCE(balance_due, balance, 0) > 0
		  AND COALESCE(due_date, '') != ''
		LIMIT 200
	`)
	if invErr == nil {
		defer invRows.Close()
		for invRows.Next() {
			var id, tID, sID, sName, invNo, termName, dueStr string
			var bal float64
			if err := invRows.Scan(&id, &tID, &sID, &sName, &invNo, &termName, &bal, &dueStr); err != nil {
				continue
			}
			dueDate, ok := parseFlexibleDate(dueStr)
			if !ok {
				continue
			}
			bucket, label, shouldSend := feeDueReminderBucket(dueDate, nowLocal)
			if !shouldSend {
				continue
			}
			dedupeKey := id + "_" + bucket
			if bucket == "overdue" {
				dedupeKey = id + "_overdue_" + todayDate
			}
			if !claimReminderOnce(ctx, tID, "fee", dedupeKey, 86400) {
				continue
			}
			parentEmails, parentUserIDs := resolveStudentParentContacts(tID, sID, sName)
			req := CampusPushRequest{
				Title:       "Fee Payment Reminder",
				Body:        fmt.Sprintf("%s — %s (₦%.0f) is due %s.", sName, termName, bal, label),
				Route:       "fees",
				Type:        "fee_due_reminder",
				ReferenceID: id,
			}
			if len(parentEmails) > 0 || len(parentUserIDs) > 0 {
				req.Emails = parentEmails
				req.UserIDs = parentUserIDs
			} else {
				req.Roles = []string{"parent"}
			}
			dispatchCampusPushAsync(tID, req)
			counts["fees"]++
		}
	}

	// 2. Upcoming Class Session & Timetable Alerts (15 minutes before start)
	slotRows, slotErr := db.DB.Query(`
		SELECT id, tenant_id, COALESCE(class_name, ''), COALESCE(arm_name, ''),
		       COALESCE(start_time, ''), COALESCE(subject_name, subject, 'Class'), COALESCE(room, '')
		FROM campus_timetable_slots
		WHERE LOWER(COALESCE(day_of_week, '')) = LOWER(?)
		  AND UPPER(COALESCE(status, 'SCHEDULED')) != 'CANCELLED'
		LIMIT 300
	`, todayWeekday)
	if slotErr == nil {
		defer slotRows.Close()
		for slotRows.Next() {
			var id, tID, clsName, armName, startTime, subject, room string
			if err := slotRows.Scan(&id, &tID, &clsName, &armName, &startTime, &subject, &room); err != nil {
				continue
			}
			mins, ok := minutesUntilClassSlot(startTime, nowLocal)
			if !ok || mins <= 0 || mins > 15 {
				continue
			}
			if !claimReminderOnce(ctx, tID, "class", id+"_"+todayDate, 86400) {
				continue
			}
			classLabel := strings.TrimSpace(clsName + " " + armName)
			body := fmt.Sprintf("%s (%s) starts in %d min at %s", subject, classLabel, mins, startTime)
			if strings.TrimSpace(room) != "" {
				body += " · " + room
			}
			dispatchCampusPushAsync(tID, CampusPushRequest{
				Roles:       []string{"student", "teacher"},
				Title:       "Upcoming Class: " + subject,
				Body:        body + ".",
				Route:       "timetable",
				Type:        "class_session_reminder",
				ReferenceID: id,
			})
			counts["class"]++
		}
	}

	// 3. Upcoming School Events Reminders (1 day before & day-of)
	evtRows, evtErr := db.DB.Query(`
		SELECT id, tenant_id, title, COALESCE(audience, 'ALL'), COALESCE(event_date, ''),
		       COALESCE(event_time, ''), COALESCE(location, '')
		FROM campus_feed_posts
		WHERE post_type = 'EVENT'
		  AND status = 'PUBLISHED'
		  AND COALESCE(event_date, '') != ''
		LIMIT 200
	`)
	if evtErr == nil {
		defer evtRows.Close()
		for evtRows.Next() {
			var id, tID, title, audience, evtDateStr, evtTime, loc string
			if err := evtRows.Scan(&id, &tID, &title, &audience, &evtDateStr, &evtTime, &loc); err != nil {
				continue
			}
			evtDate, ok := parseFlexibleDate(evtDateStr)
			if !ok {
				continue
			}
			bucket, label, shouldSend := eventReminderBucket(evtDate, nowLocal)
			if !shouldSend {
				continue
			}
			if !claimReminderOnce(ctx, tID, "event", id+"_"+bucket, 86400) {
				continue
			}
			body := fmt.Sprintf("%s is %s", title, label)
			if evtTime != "" {
				body += " at " + evtTime
			}
			if loc != "" {
				body += " (" + loc + ")"
			}
			dispatchCampusPushAsync(tID, CampusPushRequest{
				Roles:       rolesForNoticeAudience(audience),
				Title:       "Event Reminder: " + title,
				Body:        body + ".",
				Route:       "community",
				Type:        "event_reminder",
				ReferenceID: id,
			})
			counts["events"]++
		}
	}

	return counts
}

// HandleInternalCampusRemindersDispatch handles POST /api/internal/campus/reminders/dispatch.
func HandleInternalCampusRemindersDispatch(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	expected := resolveInternalPushSecret()
	provided := strings.TrimSpace(r.Header.Get("X-Internal-Secret"))
	if expected == "" || provided == "" || subtle.ConstantTimeCompare([]byte(provided), []byte(expected)) != 1 {
		JSONError(w, http.StatusForbidden, "Forbidden: valid internal secret required")
		return
	}
	counts := RunCampusAutomatedReminders(r.Context(), time.Now())
	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":    true,
		"dispatched": counts,
	})
}

// StartCampusRemindersWorker runs a 5-minute background sweep for fee, timetable, and event reminders.
func StartCampusRemindersWorker() {
	if db.DB == nil || strings.EqualFold(strings.TrimSpace(os.Getenv("DISABLE_REMINDER_WORKER")), "true") {
		return
	}
	campusRemindersWorkerOnce.Do(func() {
		go func() {
			ticker := time.NewTicker(5 * time.Minute)
			defer ticker.Stop()
			for range ticker.C {
				ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
				_ = RunCampusAutomatedReminders(ctx, time.Now())
				cancel()
			}
		}()
	})
}

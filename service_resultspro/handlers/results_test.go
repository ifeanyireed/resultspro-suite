package handlers

import (
	"testing"

	"service_resultspro.resultspro.ng/models"
)

func TestBuildStudentResultHistoryItem(t *testing.T) {
	res := models.StudentResult{
		InstanceID:       "inst-1",
		SectionName:      "JSS 2 Gold",
		AverageScore:     84.5,
		TotalScore:       422.5,
		GPA:              3.8,
		Position:         2,
		TotalInClass:     28,
		TeacherComment:   "Excellent work",
		PrincipalComment: "Keep it up",
		AttendanceDays:   62,
		TotalDays:        65,
	}
	scoresJSON := `[{"subject_name":"Mathematics","cat1":18,"cat2":19,"exam":52,"total":89,"grade":"A","remark":"Excellent"}]`

	item := buildStudentResultHistoryItem(res, "2025/2026", "Second Term", "PUBLISHED", scoresJSON)
	if item.InstanceID != "inst-1" {
		t.Fatalf("expected instance_id inst-1, got %s", item.InstanceID)
	}
	if item.Status != "PUBLISHED" {
		t.Fatalf("expected fallback status PUBLISHED, got %s", item.Status)
	}
	if len(item.Scores) != 1 || item.Scores[0].SubjectName != "Mathematics" || item.Scores[0].CAT1 != 18 {
		t.Fatalf("expected parsed subject scores, got %+v", item.Scores)
	}
}

func TestResolveScratchCardStudentInput(t *testing.T) {
	if got := resolveScratchCardStudentInput("", "", "", "ADM-001"); got != "ADM-001" {
		t.Fatalf("expected student_code fallback ADM-001, got %s", got)
	}
	if got := resolveScratchCardStudentInput("stu-1", "ADM-002", "ADM-003", "ADM-004"); got != "stu-1" {
		t.Fatalf("expected primary student_id stu-1, got %s", got)
	}
	if got := resolveScratchCardStudentInput("  ", "", "", ""); got != "" {
		t.Fatalf("expected empty string, got %s", got)
	}
}

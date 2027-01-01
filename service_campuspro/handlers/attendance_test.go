package handlers

import (
	"strings"
	"testing"
)

func TestNormalizeRollcallStatus(t *testing.T) {
	if got := normalizeRollcallStatus("present", "ARRIVAL"); got != "PRESENT" {
		t.Fatalf("expected PRESENT, got %s", got)
	}
	if got := normalizeRollcallStatus("late", "ARRIVAL"); got != "LATE" {
		t.Fatalf("expected LATE, got %s", got)
	}
	if got := normalizeRollcallStatus("absent", "ARRIVAL"); got != "ABSENT" {
		t.Fatalf("expected ABSENT, got %s", got)
	}
	if got := normalizeRollcallStatus("present", "DISMISSAL"); got != "DISMISSED" {
		t.Fatalf("expected DISMISSED for DISMISSAL event, got %s", got)
	}
}

func TestBuildStudentAttendancePushCopy(t *testing.T) {
	title, body, pType := buildStudentAttendancePushCopy("Ada Obi", "PRESENT", "ARRIVAL", "JSS 2 Rollcall", "07:45 AM")
	if pType != "student_arrived" || !strings.Contains(title, "arrived at school") || !strings.Contains(body, "JSS 2 Rollcall") {
		t.Fatalf("unexpected arrival copy: %s | %s | %s", title, body, pType)
	}

	title, _, pType = buildStudentAttendancePushCopy("Ada Obi", "ABSENT", "ARRIVAL", "JSS 2 Rollcall", "08:30 AM")
	if pType != "student_absent" || !strings.Contains(title, "absent") {
		t.Fatalf("unexpected absent copy: %s | %s", title, pType)
	}

	title, body, pType = buildStudentAttendancePushCopy("Ada Obi", "DISMISSED", "DISMISSAL", "Main Gate", "03:30 PM")
	if pType != "student_departed" || !strings.Contains(title, "dismissed") || !strings.Contains(body, "03:30 PM") {
		t.Fatalf("unexpected dismissal copy: %s | %s | %s", title, body, pType)
	}
}

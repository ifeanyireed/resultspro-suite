package handlers

import (
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"testing"
)

type classroomRoundTripFunc func(*http.Request) (*http.Response, error)

func (f classroomRoundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func TestClassroomPushHelpersAndDispatch(t *testing.T) {
	if got := truncateClassroomPushBody("  New NERDC Algebra Note Published  ", 18); got != "New NERDC Algeb..." {
		t.Fatalf("unexpected truncated body: %q", got)
	}

	entries := []struct {
		StudentID       string  `json:"student_id"`
		StudentName     string  `json:"student_name"`
		AdmissionNumber string  `json:"admission_number"`
		Score           float64 `json:"score"`
	}{
		{StudentID: "stu-1", Score: 18},
		{StudentID: " ", Score: 12},
		{StudentID: "stu-2", Score: 19},
		{StudentID: "stu-1", Score: 20},
	}
	ids := extractScoreSyncStudentIDs(entries)
	if len(ids) != 2 || ids[0] != "stu-1" || ids[1] != "stu-2" {
		t.Fatalf("unexpected extracted student IDs: %+v", ids)
	}

	origClient := classroomPushHTTPClient
	defer func() { classroomPushHTTPClient = origClient }()

	var capturedSecret string
	var capturedPayload ClassroomPushRequest
	classroomPushHTTPClient = &http.Client{
		Transport: classroomRoundTripFunc(func(r *http.Request) (*http.Response, error) {
			capturedSecret = r.Header.Get("X-Internal-Secret")
			raw, _ := io.ReadAll(r.Body)
			_ = json.Unmarshal(raw, &capturedPayload)
			return &http.Response{
				StatusCode: http.StatusOK,
				Body:       io.NopCloser(strings.NewReader(`{"sent":1}`)),
			}, nil
		}),
	}

	t.Setenv("USERS_API_URL", "https://users.example.com")
	t.Setenv("INTERNAL_PUSH_SECRET", "classroom-push-secret")
	t.Setenv("DISABLE_PUSH_DISPATCH", "false")

	sendClassroomPushSync(ClassroomPushRequest{
		TenantID: "tenant-greenwoodhigh",
		Roles:    []string{"student"},
		Title:    "New Quiz Available",
		Body:     "Quadratic Equations quiz is now live.",
		Route:    "classroom_quizzes",
		Type:     "classroom_quiz_published",
	})

	if capturedSecret != "classroom-push-secret" {
		t.Fatalf("expected X-Internal-Secret classroom-push-secret, got %q", capturedSecret)
	}
	if capturedPayload.Route != "classroom_quizzes" || capturedPayload.Type != "classroom_quiz_published" {
		t.Fatalf("unexpected payload: %+v", capturedPayload)
	}
}

package handlers

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"service_tutorspro/db"
)

func TestTutorsPushHelpersAndInternalDispatchAuth(t *testing.T) {
	db.InitRedis()
	gin.SetMode(gin.TestMode)

	if got := truncateTutorsPushBody("  Excellent progress in Algebra today!  ", 20); got != "Excellent progres..." {
		t.Fatalf("unexpected truncated body: %q", got)
	}

	deduped := dedupeTutorsUserIDs("u1", " ", "u2", "u1", "u3")
	if len(deduped) != 3 || deduped[0] != "u1" || deduped[1] != "u2" || deduped[2] != "u3" {
		t.Fatalf("unexpected deduped IDs: %+v", deduped)
	}

	now := time.Date(2027, 1, 1, 10, 0, 0, 0, time.UTC)
	if !isBookingStartingSoon(now, "10:20", now) {
		t.Fatal("expected 10:20 booking at 10:00 to be starting soon")
	}
	if isBookingStartingSoon(now, "11:15", now) {
		t.Fatal("did not expect 11:15 booking at 10:00 to be starting soon")
	}
	if isBookingStartingSoon(now, "09:45", now) {
		t.Fatal("did not expect past booking to be starting soon")
	}

	t.Setenv("INTERNAL_PUSH_SECRET", "test-tutors-secret")
	h := NewHandler()
	r := gin.New()
	r.POST("/api/internal/reminders/dispatch", h.HandleInternalTutorRemindersDispatch)

	req := httptest.NewRequest(http.MethodPost, "/api/internal/reminders/dispatch", nil)
	rr := httptest.NewRecorder()
	r.ServeHTTP(rr, req)
	if rr.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for missing secret, got %d", rr.Code)
	}

	reqOK := httptest.NewRequest(http.MethodPost, "/api/internal/reminders/dispatch", nil)
	reqOK.Header.Set("X-Internal-Secret", "test-tutors-secret")
	rrOK := httptest.NewRecorder()
	r.ServeHTTP(rrOK, reqOK)
	if rrOK.Code != http.StatusOK {
		t.Fatalf("expected 200 with valid secret, got %d (%s)", rrOK.Code, rrOK.Body.String())
	}
}

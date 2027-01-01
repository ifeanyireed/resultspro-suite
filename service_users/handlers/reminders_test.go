package handlers

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"service_users.resultspro.ng/middleware"
)

func TestUserReminderHelpersAndValidation(t *testing.T) {
	t.Run("category, repeat, and route normalization", func(t *testing.T) {
		if got := normalizeReminderCategory("Fee Payment"); got != "FEE_PAYMENT" {
			t.Fatalf("expected FEE_PAYMENT, got %q", got)
		}
		if got := normalizeReminderCategory("Class Session"); got != "CLASS_SESSION" {
			t.Fatalf("expected CLASS_SESSION, got %q", got)
		}
		if got := normalizeReminderCategory("School Event"); got != "SCHOOL_EVENT" {
			t.Fatalf("expected SCHOOL_EVENT, got %q", got)
		}
		if got := normalizeReminderRepeat("weekly"); got != "WEEKLY" {
			t.Fatalf("expected WEEKLY, got %q", got)
		}
		if got := reminderPushRoute("FEE_PAYMENT"); got != "fees" {
			t.Fatalf("expected fees route, got %q", got)
		}
		if got := reminderPushRoute("CLASS_SESSION"); got != "timetable" {
			t.Fatalf("expected timetable route, got %q", got)
		}
	})

	t.Run("nextRecurringRemindAt advances past now", func(t *testing.T) {
		now := time.Date(2027, 1, 1, 10, 0, 0, 0, time.UTC)
		past := now.Add(-48 * time.Hour)
		next := nextRecurringRemindAt(past, "DAILY", now)
		if !next.After(now) {
			t.Fatalf("expected next recurring date after now, got %v", next)
		}
	})

	t.Run("POST /api/v1/reminders validates title and remind_at", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/api/v1/reminders", bytes.NewBufferString(`{"title":"","remind_at":"2027-01-02T09:00:00Z"}`))
		req = req.WithContext(context.WithValue(req.Context(), middleware.UserContextKey, "usr-1"))
		rr := httptest.NewRecorder()
		HandleUserReminders(rr, req)
		if rr.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for empty title, got %d", rr.Code)
		}

		req2 := httptest.NewRequest(http.MethodPost, "/api/v1/reminders", bytes.NewBufferString(`{"title":"Pay Fees","remind_at":"bad-date"}`))
		req2 = req2.WithContext(context.WithValue(req2.Context(), middleware.UserContextKey, "usr-1"))
		rr2 := httptest.NewRecorder()
		HandleUserReminders(rr2, req2)
		if rr2.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for invalid remind_at, got %d", rr2.Code)
		}
	})

	t.Run("internal reminders dispatch rejects missing secret with 403", func(t *testing.T) {
		t.Setenv("INTERNAL_PUSH_SECRET", "rem-secret")
		req := httptest.NewRequest(http.MethodPost, "/api/internal/reminders/dispatch", nil)
		rr := httptest.NewRecorder()
		HandleInternalRemindersDispatch(rr, req)
		if rr.Code != http.StatusForbidden {
			t.Fatalf("expected 403 without secret, got %d", rr.Code)
		}
	})
}

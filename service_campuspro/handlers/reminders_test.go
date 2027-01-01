package handlers

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"service_campuspro.resultspro.ng/db"
)

func TestCampusReminderBucketsAndHelpers(t *testing.T) {
	db.InitRedis()
	loc := campusLagosLocation()
	now := time.Date(2027, 1, 10, 7, 48, 0, 0, loc)

	t.Run("parseFlexibleDate supports ISO and human formats", func(t *testing.T) {
		for _, raw := range []string{"2027-01-13", "Jan 13, 2027", "13/01/2027"} {
			dt, ok := parseFlexibleDate(raw)
			if !ok || dt.Year() != 2027 || dt.Month() != time.January || dt.Day() != 13 {
				t.Fatalf("failed to parse %q: ok=%v dt=%v", raw, ok, dt)
			}
		}
	})

	t.Run("feeDueReminderBucket classifies 3d, 1d, 0d, and overdue", func(t *testing.T) {
		if b, _, ok := feeDueReminderBucket(now.AddDate(0, 0, 3), now); !ok || b != "3d" {
			t.Fatalf("expected 3d bucket, got %q ok=%v", b, ok)
		}
		if b, _, ok := feeDueReminderBucket(now.AddDate(0, 0, 1), now); !ok || b != "1d" {
			t.Fatalf("expected 1d bucket, got %q ok=%v", b, ok)
		}
		if b, _, ok := feeDueReminderBucket(now, now); !ok || b != "0d" {
			t.Fatalf("expected 0d bucket, got %q ok=%v", b, ok)
		}
		if b, _, ok := feeDueReminderBucket(now.AddDate(0, 0, -2), now); !ok || b != "overdue" {
			t.Fatalf("expected overdue bucket, got %q ok=%v", b, ok)
		}
		if _, _, ok := feeDueReminderBucket(now.AddDate(0, 0, 10), now); ok {
			t.Fatal("did not expect reminder 10 days before due date")
		}
	})

	t.Run("eventReminderBucket and minutesUntilClassSlot", func(t *testing.T) {
		if b, _, ok := eventReminderBucket(now.AddDate(0, 0, 1), now); !ok || b != "1d" {
			t.Fatalf("expected 1d event bucket, got %q ok=%v", b, ok)
		}
		if mins, ok := minutesUntilClassSlot("08:00 AM", now); !ok || mins != 12 {
			t.Fatalf("expected 12 mins until 08:00 AM, got %d ok=%v", mins, ok)
		}
		if mins, ok := minutesUntilClassSlot("09:00 AM", now); !ok || mins <= 15 {
			t.Fatalf("expected >15 mins until 09:00 AM, got %d", mins)
		}
	})

	t.Run("claimReminderOnce deduplicates per tenant", func(t *testing.T) {
		ctx := context.Background()
		if !claimReminderOnce(ctx, "tenant-a", "fee", "inv-1_1d", 3600) {
			t.Fatal("expected first claim to succeed")
		}
		if claimReminderOnce(ctx, "tenant-a", "fee", "inv-1_1d", 3600) {
			t.Fatal("expected duplicate claim for same tenant to fail")
		}
		if !claimReminderOnce(ctx, "tenant-b", "fee", "inv-1_1d", 3600) {
			t.Fatal("expected separate tenant claim to succeed")
		}
	})

	t.Run("internal dispatch endpoint rejects missing secret with 403", func(t *testing.T) {
		t.Setenv("INTERNAL_PUSH_SECRET", "campus-rem-sec")
		req := httptest.NewRequest(http.MethodPost, "/api/internal/campus/reminders/dispatch", nil)
		rr := httptest.NewRecorder()
		HandleInternalCampusRemindersDispatch(rr, req)
		if rr.Code != http.StatusForbidden {
			t.Fatalf("expected 403 without secret, got %d", rr.Code)
		}
	})
}

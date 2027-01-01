package utils

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestPuzzlePushHelpers(t *testing.T) {
	t.Setenv("USERS_API_URL", "https://users.example.com/api/")
	if got := resolveUsersServiceURL(); got != "https://users.example.com" {
		t.Fatalf("unexpected users URL: %s", got)
	}

	t.Setenv("INTERNAL_PUSH_SECRET", "sec-puzzle-1")
	if got := resolveInternalPushSecret(); got != "sec-puzzle-1" {
		t.Fatalf("unexpected secret: %s", got)
	}
}

func TestDispatchPuzzlePushAsync(t *testing.T) {
	done := make(chan PuzzlePushRequest, 1)
	var gotSecret string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotSecret = r.Header.Get("X-Internal-Secret")
		var req PuzzlePushRequest
		_ = json.NewDecoder(r.Body).Decode(&req)
		done <- req
		w.WriteHeader(http.StatusOK)
	}))
	defer srv.Close()

	t.Setenv("USERS_API_URL", srv.URL)
	t.Setenv("INTERNAL_PUSH_SECRET", "sec-puzzle-test")

	DispatchPuzzlePushAsync(PuzzlePushRequest{
		TenantID: "tenant_1",
		UserIDs:  []string{"42"},
		Title:    "Level 3 Cleared!",
		Body:     "+150 XP earned • 4-day coding streak!",
		Route:    "puzzle",
		Type:     "puzzle_milestone",
	})

	select {
	case req := <-done:
		if gotSecret != "sec-puzzle-test" {
			t.Fatalf("expected secret sec-puzzle-test, got %q", gotSecret)
		}
		if req.Route != "puzzle" || req.Type != "puzzle_milestone" {
			t.Fatalf("unexpected route/type: %+v", req)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for async puzzle push dispatch")
	}
}

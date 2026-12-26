package handlers

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"service_puzzlepro/internal/middleware"
)

func signTestJWT(t *testing.T, secret string, role string, exp int64) string {
	t.Helper()
	header := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`))
	payloadBytes, _ := json.Marshal(map[string]interface{}{
		"sub":  "usr_test",
		"role": role,
		"exp":  exp,
	})
	payload := base64.RawURLEncoding.EncodeToString(payloadBytes)
	signingInput := header + "." + payload
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(signingInput))
	sig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	return signingInput + "." + sig
}

func TestRequireAdminAuth(t *testing.T) {
	t.Setenv("JWT_SECRET", "test-puzzlepro-jwt-secret")

	protected := middleware.RequireAdminAuth(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"ok":true}`))
	})

	// 1. Missing token -> 401
	req := httptest.NewRequest(http.MethodPost, "/api/v1/game/admin/levels/waypoints", nil)
	rec := httptest.NewRecorder()
	protected(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for missing token, got %d", rec.Code)
	}

	// 2. Non-admin role -> 403
	studentJWT := signTestJWT(t, "test-puzzlepro-jwt-secret", "student", time.Now().Add(time.Hour).Unix())
	req = httptest.NewRequest(http.MethodPost, "/api/v1/game/admin/levels/waypoints", nil)
	req.Header.Set("Authorization", "Bearer "+studentJWT)
	rec = httptest.NewRecorder()
	protected(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for student role, got %d", rec.Code)
	}

	// 3. Admin role -> 200
	adminJWT := signTestJWT(t, "test-puzzlepro-jwt-secret", "admin", time.Now().Add(time.Hour).Unix())
	req = httptest.NewRequest(http.MethodPost, "/api/v1/game/admin/levels/waypoints", nil)
	req.Header.Set("Authorization", "Bearer "+adminJWT)
	rec = httptest.NewRecorder()
	protected(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for admin role, got %d", rec.Code)
	}
}

func TestEventHandlerValidation(t *testing.T) {
	h := New(nil, nil)

	cases := []struct {
		name string
		body string
	}{
		{"missing user_id", `{"user_id":0,"score":100,"stars":3}`},
		{"negative score", `{"user_id":5,"score":-10,"stars":3}`},
		{"stars out of bounds", `{"user_id":5,"score":100,"stars":5}`},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/v1/player/events", bytes.NewBufferString(tc.body))
			rec := httptest.NewRecorder()
			h.EventHandler(rec, req)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("expected 400 for %s, got %d", tc.name, rec.Code)
			}
		})
	}
}

func TestResolveTenantScope(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/player/leaderboard", nil)
	req.Header.Set("X-Tenant-ID", "greenwood")
	if got := resolveTenantScope(req, "", ""); got != "school_greenwood" {
		t.Fatalf("expected school_greenwood, got %q", got)
	}

	reqGlobal := httptest.NewRequest(http.MethodGet, "/api/v1/player/leaderboard", nil)
	if got := resolveTenantScope(reqGlobal, "", ""); got != "global" {
		t.Fatalf("expected global, got %q", got)
	}
}

func TestGetWorldsHandlerGracefulWhenDBNil(t *testing.T) {
	h := New(nil, nil)
	req := httptest.NewRequest(http.MethodGet, "/api/v1/game/worlds", nil)
	rec := httptest.NewRecorder()
	h.GetWorldsHandler(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var body map[string]interface{}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("invalid JSON response: %v", err)
	}
	if body["success"] != false {
		t.Fatalf("expected success=false when DB is nil, got %v", body["success"])
	}
}

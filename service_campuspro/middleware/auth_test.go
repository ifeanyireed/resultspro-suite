package middleware

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"service_campuspro.resultspro.ng/config"
)

func signTestJWT(t *testing.T, secret string, claims map[string]interface{}) string {
	t.Helper()
	headerJSON, err := json.Marshal(map[string]string{"alg": "HS256", "typ": "JWT"})
	if err != nil {
		t.Fatalf("marshal header: %v", err)
	}
	payloadJSON, err := json.Marshal(claims)
	if err != nil {
		t.Fatalf("marshal payload: %v", err)
	}
	h := base64.RawURLEncoding.EncodeToString(headerJSON)
	p := base64.RawURLEncoding.EncodeToString(payloadJSON)
	signingInput := h + "." + p
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(signingInput))
	sig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	return signingInput + "." + sig
}

func TestRequireAuthAndTenantIsolation(t *testing.T) {
	config.JWTSecret = "test-campuspro-secret"

	okHandler := RequireTenantScope(RequireAuth(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(GetUserID(r) + "|" + GetTenantID(r)))
	}))

	t.Run("missing token returns 401", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rr.Code)
		}
	})

	t.Run("invalid signature returns 401", func(t *testing.T) {
		tok := signTestJWT(t, "wrong-secret", map[string]interface{}{
			"sub":       "usr-1",
			"tenant_id": "tenant-greenwoodhigh",
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rr.Code)
		}
	})

	t.Run("expired token returns 401", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":       "usr-1",
			"tenant_id": "tenant-greenwoodhigh",
			"exp":       time.Now().Add(-time.Minute).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rr.Code)
		}
	})

	t.Run("mismatched tenant returns 403", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":       "usr-1",
			"tenant_id": "tenant-laurel",
			"roles":     []string{"teacher"},
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusForbidden {
			t.Fatalf("expected 403, got %d", rr.Code)
		}
	})

	t.Run("matching tenant via Bearer returns 200", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":       "usr-42",
			"tenant_id": "greenwoodhigh",
			"roles":     []string{"admin"},
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d (%s)", rr.Code, rr.Body.String())
		}
		if rr.Body.String() != "usr-42|tenant-greenwoodhigh" {
			t.Fatalf("unexpected body: %q", rr.Body.String())
		}
	})

	t.Run("matching tenant via rp_access_token cookie returns 200", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":       "usr-cookie",
			"tenant_id": "tenant-alpha",
			"roles":     []string{"student"},
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/student/dashboard", nil)
		req.AddCookie(&http.Cookie{Name: "rp_access_token", Value: tok})
		req.Header.Set("X-Tenant-ID", "tenant-alpha")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d", rr.Code)
		}
	})

	t.Run("super-admin can access any tenant", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":       "usr-super",
			"tenant_id": "tenant-1",
			"roles":     []string{"super-admin"},
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-other")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d", rr.Code)
		}
	})
}

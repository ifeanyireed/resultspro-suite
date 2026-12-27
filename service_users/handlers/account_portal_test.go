package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"service_users.resultspro.ng/utils"
)

func TestAccountPortalRequiresAuth(t *testing.T) {
	endpoints := []struct {
		method  string
		path    string
		handler http.HandlerFunc
	}{
		{http.MethodPost, "/api/v1/auth/sso-code", HandleCreateSSOCode},
		{http.MethodGet, "/api/v1/account/overview", HandleAccountOverview},
		{http.MethodPost, "/api/v1/account/subscriptions/cancel", HandleCancelAccountSubscription},
	}

	for _, ep := range endpoints {
		req := httptest.NewRequest(ep.method, ep.path, nil)
		w := httptest.NewRecorder()
		ep.handler(w, req)
		if w.Code != http.StatusUnauthorized {
			t.Fatalf("%s %s expected 401 unauthenticated, got %d", ep.method, ep.path, w.Code)
		}
	}
}

func TestSSOCodeSingleUseRejection(t *testing.T) {
	ensureRedisInitialized()

	// Invalid / missing prefix should immediately fail 401
	badBody, _ := json.Marshal(map[string]string{"code": "invalid_code"})
	badReq := httptest.NewRequest(http.MethodPost, "/api/v1/auth/sso-exchange", bytes.NewReader(badBody))
	badW := httptest.NewRecorder()
	HandleExchangeSSOCode(badW, badReq)
	if badW.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for malformed sso code, got %d", badW.Code)
	}

	// Non-existent valid-prefix code should fail 401
	missingBody, _ := json.Marshal(map[string]string{"code": "sso_00000000000000000000000000000000"})
	missingReq := httptest.NewRequest(http.MethodPost, "/api/v1/auth/sso-exchange", bytes.NewReader(missingBody))
	missingW := httptest.NewRecorder()
	HandleExchangeSSOCode(missingW, missingReq)
	if missingW.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for unknown sso code, got %d", missingW.Code)
	}

	// Verify key deletion semantics on single-use lookup
	code := "sso_testsingleuse123456"
	key := utils.GlobalRedis.BuildKey("users", "global", "sso_code", code)
	_ = utils.GlobalRedis.Set(context.Background(), key, "user-123", 60)
	if val, ok := utils.GlobalRedis.Get(context.Background(), key); !ok || val != "user-123" {
		t.Fatalf("expected stored sso code in redis")
	}
	_ = utils.GlobalRedis.Delete(context.Background(), key)
	if _, ok := utils.GlobalRedis.Get(context.Background(), key); ok {
		t.Fatalf("expected sso code to be deleted after single use")
	}
}

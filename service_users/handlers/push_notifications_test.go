package handlers

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestPushInternalSecretValidation(t *testing.T) {
	t.Setenv("INTERNAL_PUSH_SECRET", "push-secret-123")
	t.Setenv("INTERNAL_PAYMENT_SECRET", "")
	t.Setenv("APP_SECRET", "")

	if !isValidInternalPushSecret("push-secret-123") {
		t.Fatal("expected matching INTERNAL_PUSH_SECRET to be valid")
	}
	if isValidInternalPushSecret("wrong-secret") {
		t.Fatal("expected mismatched secret to be rejected")
	}
	if isValidInternalPushSecret("") {
		t.Fatal("expected empty secret to be rejected")
	}
}

func TestHandleDispatchPushAuthAndValidation(t *testing.T) {
	t.Setenv("INTERNAL_PUSH_SECRET", "push-secret-123")

	// 1. Unauthorized caller without secret or JWT -> 403
	reqUnauth := httptest.NewRequest(http.MethodPost, "/api/v1/push/send", bytes.NewBufferString(`{"title":"Hi","body":"There"}`))
	rrUnauth := httptest.NewRecorder()
	HandleDispatchPush(rrUnauth, reqUnauth)
	if rrUnauth.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for unauthorized push dispatch, got %d", rrUnauth.Code)
	}

	// 2. Authorized internal secret but missing title/body -> 400
	reqBad := httptest.NewRequest(http.MethodPost, "/api/v1/push/send", bytes.NewBufferString(`{"title":"","body":""}`))
	reqBad.Header.Set("X-Internal-Secret", "push-secret-123")
	rrBad := httptest.NewRecorder()
	HandleDispatchPush(rrBad, reqBad)
	if rrBad.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for missing title/body, got %d", rrBad.Code)
	}
}

func TestPushTokenTenantIsolation(t *testing.T) {
	roleSet := map[string]bool{"parent": true}

	// Broadcast to tenant-a must exclude tenant-b and empty tenant tokens
	if !shouldIncludePushToken("tenant-a", "tenant-a", "usr-1", "parent", "", nil, roleSet) {
		t.Fatal("expected matching tenant-a parent token to be included")
	}
	if shouldIncludePushToken("tenant-a", "tenant-b", "usr-2", "parent", "", nil, roleSet) {
		t.Fatal("expected tenant-b token to be excluded from tenant-a broadcast")
	}
	if shouldIncludePushToken("tenant-a", "", "usr-3", "parent", "", nil, roleSet) {
		t.Fatal("expected empty-tenant token to be excluded from tenant-a broadcast")
	}
	if shouldIncludePushToken("tenant-a", "tenant-a", "usr-4", "student", "", nil, roleSet) {
		t.Fatal("expected non-matching role to be excluded")
	}

	// Direct user push respects userSet and excludeUserID
	userSet := map[string]bool{"usr-10": true, "usr-11": true}
	if !shouldIncludePushToken("tenant-a", "tenant-a", "usr-10", "parent", "usr-11", userSet, nil) {
		t.Fatal("expected direct user push to match usr-10")
	}
	if shouldIncludePushToken("tenant-a", "tenant-a", "usr-11", "parent", "usr-11", userSet, nil) {
		t.Fatal("expected excludeUserID usr-11 to be excluded")
	}
}

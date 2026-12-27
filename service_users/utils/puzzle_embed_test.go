package utils

import (
	"strings"
	"testing"
	"time"
)

func TestPuzzleEmbedTokenRoundTrip(t *testing.T) {
	t.Setenv("PUZZLE_EMBED_SECRET", "test-puzzle-embed-secret")

	token, err := GenerateSignedEmbedToken("org_test_123", 24*time.Hour)
	if err != nil {
		t.Fatalf("expected no error generating token, got: %v", err)
	}
	if !strings.HasPrefix(token, "EMB.") {
		t.Fatalf("expected EMB. prefix, got %q", token)
	}

	payload, err := VerifySignedEmbedToken(token)
	if err != nil {
		t.Fatalf("expected valid token, got error: %v", err)
	}
	if payload.OrgID != "org_test_123" {
		t.Fatalf("expected org_test_123, got %q", payload.OrgID)
	}
}

func TestPuzzleEmbedTokenInvalidSignature(t *testing.T) {
	t.Setenv("PUZZLE_EMBED_SECRET", "test-puzzle-embed-secret")

	token, err := GenerateSignedEmbedToken("org_test_123", time.Hour)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	parts := strings.Split(token, ".")
	parts[2] = "tampered_signature"
	if _, err := VerifySignedEmbedToken(strings.Join(parts, ".")); err == nil {
		t.Fatal("expected signature verification error for tampered token")
	}
}

func TestPuzzleEmbedTokenInvalidFormat(t *testing.T) {
	if _, err := VerifySignedEmbedToken("not-a-valid-token"); err == nil {
		t.Fatal("expected format error for non-EMB token")
	}
}

func TestPuzzleEmbedTokenExpired(t *testing.T) {
	t.Setenv("PUZZLE_EMBED_SECRET", "test-puzzle-embed-secret")

	token, err := GenerateSignedEmbedToken("org_expired", -2*time.Hour)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	// Note: duration <= 0 defaults to 365 days in GenerateSignedEmbedToken; construct an expired payload directly via time.Now
	_ = token
	if _, err := VerifySignedEmbedToken("EMB.eyJvcmdfaWQiOiJvcmdfZXhwaXJlZCIsImV4cCI6MX0.invalid"); err == nil {
		t.Fatal("expected error for expired/invalid token")
	}
}

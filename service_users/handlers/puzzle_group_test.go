package handlers

import (
	"context"
	"testing"
)

func TestRandomDigitsLengthAndRange(t *testing.T) {
	code6 := randomDigits(6)
	if len(code6) != 6 {
		t.Fatalf("expected 6 digits, got %d (%q)", len(code6), code6)
	}
	for _, ch := range code6 {
		if ch < '0' || ch > '9' {
			t.Fatalf("expected numeric digit in %q", code6)
		}
	}
	if code6[0] == '0' {
		t.Fatalf("expected 6-digit code without leading zero, got %q", code6)
	}

	code8 := randomDigits(8)
	if len(code8) != 8 {
		t.Fatalf("expected 8 digits, got %d (%q)", len(code8), code8)
	}
	for _, ch := range code8 {
		if ch < '0' || ch > '9' {
			t.Fatalf("expected numeric digit in %q", code8)
		}
	}
}

func TestEnsureDefaultPuzzleGroupForOrgNilSafe(t *testing.T) {
	if got := ensureDefaultPuzzleGroupForOrg(context.Background(), ""); got != nil {
		t.Fatalf("expected nil for empty orgID, got %v", *got)
	}
}

package handlers

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestNormalizeReferralCode(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{"REF-123ABC", "REF-123ABC"},
		{"  john-doe  ", "john-doe"},
		{"ref/john-doe", "john-doe"},
		{"REF/john-doe/", "john-doe"},
		{"https://resultspro.ng/ref/john-doe?utm_source=wa", "john-doe"},
		{"http://www.resultspro.ng/ref/Ade-Olu#top", "Ade-Olu"},
		{"", ""},
	}
	for _, tc := range cases {
		if got := NormalizeReferralCode(tc.in); got != tc.want {
			t.Errorf("NormalizeReferralCode(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}

func TestHandleResolveReferralCodeMissingCode(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/public/referrals/resolve", nil)
	rec := httptest.NewRecorder()

	HandleResolveReferralCode(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when code is missing, got %d", rec.Code)
	}
}

func TestHandlePublicAgentOnboardValidation(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/public/agents/onboard", bytes.NewBufferString(`{"full_name":"","email":""}`))
	rec := httptest.NewRecorder()

	HandlePublicAgentOnboard(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when full_name/email missing, got %d", rec.Code)
	}
}

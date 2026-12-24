package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"

	"service_users.resultspro.ng/services"
	"service_users.resultspro.ng/utils"
)

func resetSMSRedisKeys(phone string) {
	r := ensureSMSRedis()
	if r == nil {
		return
	}
	ctx := httptest.NewRequest(http.MethodGet, "/", nil).Context()
	_ = r.Delete(ctx, r.BuildKey("users", "global", "phone_otp", phone))
	_ = r.Delete(ctx, r.BuildKey("users", "global", "phone_otp_cooldown", phone))
	_ = r.Delete(ctx, r.BuildKey("users", "global", "ratelimit:phone_otp", phone))
	_ = r.Delete(ctx, r.BuildKey("users", "global", "ratelimit:phone_otp_ip", "192.0.2.1"))
	_ = r.Delete(ctx, r.BuildKey("users", "global", "phone_verified", phone))
}

func TestNormalizePhoneNumber(t *testing.T) {
	tests := []struct {
		input   string
		want    string
		wantErr bool
	}{
		{"08031234567", "2348031234567", false},
		{"+234 803 123 4567", "2348031234567", false},
		{"2348031234567", "2348031234567", false},
		{"+23408031234567", "2348031234567", false},
		{"8031234567", "2348031234567", false},
		{"002348031234567", "2348031234567", false},
		{"", "", true},
		{"12345", "", true},
		{"abc", "", true},
	}

	for _, tc := range tests {
		got, err := utils.NormalizePhoneNumber(tc.input)
		if (err != nil) != tc.wantErr {
			t.Fatalf("NormalizePhoneNumber(%q) err=%v, wantErr=%v", tc.input, err, tc.wantErr)
		}
		if !tc.wantErr && got != tc.want {
			t.Fatalf("NormalizePhoneNumber(%q) = %q, want %q", tc.input, got, tc.want)
		}
	}
}

func TestPhoneOTPSendAndVerifyWithTermii(t *testing.T) {
	var capturedReq services.TermiiSendRequest
	mockServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/sms/send" {
			t.Fatalf("unexpected path: %s", r.URL.Path)
		}
		if r.Method != http.MethodPost {
			t.Fatalf("unexpected method: %s", r.Method)
		}
		if err := json.NewDecoder(r.Body).Decode(&capturedReq); err != nil {
			t.Fatalf("decode termii request failed: %v", err)
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"code":"ok","message":"Successfully Sent","message_id":"msg_12345","balance":500}`))
	}))
	defer mockServer.Close()

	origFactory := TermiiClientFactory
	defer func() { TermiiClientFactory = origFactory }()
	TermiiClientFactory = func() *services.TermiiClient {
		return &services.TermiiClient{
			APIKey:     "test-termii-key",
			BaseURL:    mockServer.URL,
			SenderID:   "ResultsPRO",
			Channel:    "generic",
			HTTPClient: mockServer.Client(),
		}
	}

	normalized := "2348039998877"
	resetSMSRedisKeys(normalized)
	defer resetSMSRedisKeys(normalized)

	// 1. Send OTP
	sendBody := bytes.NewBufferString(`{"phone":"08039998877","purpose":"onboarding","role":"school"}`)
	sendReq := httptest.NewRequest(http.MethodPost, "/api/v1/auth/send-phone-otp", sendBody)
	sendReq.RemoteAddr = "192.0.2.1:12345"
	sendRec := httptest.NewRecorder()
	HandleSendPhoneOTP(sendRec, sendReq)

	if sendRec.Code != http.StatusOK {
		t.Fatalf("HandleSendPhoneOTP status=%d, body=%s", sendRec.Code, sendRec.Body.String())
	}
	if capturedReq.From != "ResultsPRO" {
		t.Fatalf("expected Termii Sender ID 'ResultsPRO', got %q", capturedReq.From)
	}
	if capturedReq.To != normalized {
		t.Fatalf("expected normalized phone %q, got %q", normalized, capturedReq.To)
	}
	if capturedReq.Channel != "generic" || capturedReq.Type != "plain" {
		t.Fatalf("unexpected channel/type: %+v", capturedReq)
	}

	otpMatch := regexp.MustCompile(`\b(\d{6})\b`).FindStringSubmatch(capturedReq.SMS)
	if len(otpMatch) < 2 {
		t.Fatalf("expected 6-digit OTP in SMS text %q", capturedReq.SMS)
	}
	otp := otpMatch[1]

	// 2. Cooldown blocks immediate resend
	cooldownReq := httptest.NewRequest(http.MethodPost, "/api/v1/auth/send-phone-otp", bytes.NewBufferString(`{"phone":"+2348039998877"}`))
	cooldownReq.RemoteAddr = "192.0.2.1:12345"
	cooldownRec := httptest.NewRecorder()
	HandleSendPhoneOTP(cooldownRec, cooldownReq)
	if cooldownRec.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 on resend cooldown, got %d", cooldownRec.Code)
	}

	// 3. Wrong code rejected
	badVerifyReq := httptest.NewRequest(http.MethodPost, "/api/v1/auth/verify-phone-otp", bytes.NewBufferString(`{"phone":"08039998877","code":"000000"}`))
	badVerifyRec := httptest.NewRecorder()
	HandleVerifyPhoneOTP(badVerifyRec, badVerifyReq)
	if badVerifyRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on wrong OTP, got %d", badVerifyRec.Code)
	}

	// 4. Correct code succeeds
	verifyPayload, _ := json.Marshal(map[string]string{
		"phone": "+2348039998877",
		"code":  otp,
	})
	verifyReq := httptest.NewRequest(http.MethodPost, "/api/v1/auth/verify-phone-otp", bytes.NewReader(verifyPayload))
	verifyRec := httptest.NewRecorder()
	HandleVerifyPhoneOTP(verifyRec, verifyReq)
	if verifyRec.Code != http.StatusOK {
		t.Fatalf("HandleVerifyPhoneOTP status=%d, body=%s", verifyRec.Code, verifyRec.Body.String())
	}

	var verifyResp map[string]interface{}
	if err := json.Unmarshal(verifyRec.Body.Bytes(), &verifyResp); err != nil {
		t.Fatalf("decode verify response failed: %v", err)
	}
	if verified, _ := verifyResp["verified"].(bool); !verified {
		t.Fatalf("expected verified=true, got %+v", verifyResp)
	}
	if tok, _ := verifyResp["verification_token"].(string); strings.TrimSpace(tok) == "" {
		t.Fatalf("expected non-empty verification_token, got %+v", verifyResp)
	}

	// 5. Reusing OTP fails
	replayReq := httptest.NewRequest(http.MethodPost, "/api/v1/auth/verify-phone-otp", bytes.NewReader(verifyPayload))
	replayRec := httptest.NewRecorder()
	HandleVerifyPhoneOTP(replayRec, replayReq)
	if replayRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on OTP replay, got %d", replayRec.Code)
	}
}

func TestSendPhoneOTPFailsGracefullyWhenTermiiUnconfigured(t *testing.T) {
	origFactory := TermiiClientFactory
	defer func() { TermiiClientFactory = origFactory }()
	TermiiClientFactory = func() *services.TermiiClient {
		return &services.TermiiClient{
			APIKey:   "",
			SenderID: "ResultsPRO",
			Channel:  "generic",
		}
	}

	normalized := "2348031112233"
	resetSMSRedisKeys(normalized)
	defer resetSMSRedisKeys(normalized)

	req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/send-phone-otp", bytes.NewBufferString(`{"phone":"08031112233"}`))
	req.RemoteAddr = "192.0.2.1:12345"
	rec := httptest.NewRecorder()
	HandleSendPhoneOTP(rec, req)

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected 503 when Termii is unconfigured, got %d (%s)", rec.Code, rec.Body.String())
	}
}

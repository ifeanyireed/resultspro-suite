package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"service_voiceai.resultspro.ng/clients"
	"service_voiceai.resultspro.ng/config"
	"service_voiceai.resultspro.ng/db"
	"service_voiceai.resultspro.ng/middleware"
)

func TestCampaignQuietHoursAndLiveFeeFilter(t *testing.T) {
	config.InitConfig()
	db.Mem = db.NewMemoryStore()

	// 1. Opt-out one phone number
	addOptOut("tenant-1", "+2348011111111", "ALL", "TEST")

	candidates := []DispatchCandidate{
		{RecipientName: "Opted Out Parent", Phone: "+2348011111111", BalanceDue: 50000, InvoiceStatus: "UNPAID"},
		{RecipientName: "Paid Parent", Phone: "+2348022222222", BalanceDue: 0, InvoiceStatus: "PAID"},
		{RecipientName: "Owing Parent", Phone: "+2348033333333", BalanceDue: 75000, InvoiceStatus: "UNPAID"},
	}

	// 2. Outside WAT quiet hours (02:00 UTC = 03:00 WAT) -> should fail
	lateNight := time.Date(2026, 12, 25, 2, 0, 0, 0, time.UTC)
	if _, err := EvaluateCampaignDispatch(context.Background(), "tenant-1", "FEE_REMINDER", lateNight, false, candidates); err == nil {
		t.Fatalf("expected quiet hours error at 03:00 WAT")
	}

	// 3. Inside WAT quiet hours (10:00 UTC = 11:00 WAT) -> should dispatch only Owing Parent
	midday := time.Date(2026, 12, 25, 10, 0, 0, 0, time.UTC)
	res, err := EvaluateCampaignDispatch(context.Background(), "tenant-1", "FEE_REMINDER", midday, false, candidates)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(res.Dispatched) != 1 || res.Dispatched[0].RecipientName != "Owing Parent" {
		t.Fatalf("expected only Owing Parent dispatched, got %+v", res.Dispatched)
	}
	if len(res.Skipped) != 2 {
		t.Fatalf("expected 2 skipped (opted out + paid), got %+v", res.Skipped)
	}
}

func TestTier1ParentGateAndLearningTutorSession(t *testing.T) {
	config.InitConfig()
	db.Mem = db.NewMemoryStore()

	// Start admissions/parent session and ask for balance without PIN -> must gate
	startBody := bytes.NewBufferString(`{"channel":"PSTN_INBOUND","template_type":"PARENT_ENGAGEMENT"}`)
	req := httptest.NewRequest(http.MethodPost, "/api/v1/voice/sessions/start", startBody)
	req.Header.Set("X-Tenant-ID", "tenant-abc")
	rec := httptest.NewRecorder()
	middleware.RequireTenantAndOptionalAuth(HandleStartVoiceSession)(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
	}

	var startResp struct {
		Session db.VoiceCallSession `json:"session"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &startResp)

	turnBody := bytes.NewBufferString(`{"session_id":"` + startResp.Session.ID + `","utterance":"What is my child's fee balance?"}`)
	turnReq := httptest.NewRequest(http.MethodPost, "/api/v1/voice/sessions/turn", turnBody)
	turnReq.Header.Set("X-Tenant-ID", "tenant-abc")
	turnRec := httptest.NewRecorder()
	middleware.RequireTenantAndOptionalAuth(HandleVoiceSessionTurn)(turnRec, turnReq)
	if turnRec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", turnRec.Code)
	}
	var turnResp map[string]interface{}
	_ = json.Unmarshal(turnRec.Body.Bytes(), &turnResp)
	if turnResp["tool_used"] != "tier1_auth_required" {
		t.Fatalf("expected tier1_auth_required, got %v", turnResp["tool_used"])
	}

	// Verify learning tutor blocks when parental consent is revoked
	db.Mem.Guardrails["tenant-abc_stu-1"] = db.VoiceStudentGuardrail{
		ID:                   "vsg-stu-1",
		TenantID:             "tenant-abc",
		StudentID:            "stu-1",
		ParentConsentGranted: false,
		DailyMinuteCap:       20,
	}
	learnReq := httptest.NewRequest(http.MethodPost, "/api/v1/voice/sessions/start",
		bytes.NewBufferString(`{"channel":"WEBRTC_LEARNING","caller_user_id":"stu-1","topic_title":"Simultaneous Equations"}`))
	learnReq.Header.Set("X-Tenant-ID", "tenant-abc")
	learnRec := httptest.NewRecorder()
	middleware.RequireTenantAndOptionalAuth(HandleStartVoiceSession)(learnRec, learnReq)
	if learnRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 when parental consent is false, got %d", learnRec.Code)
	}
}

func TestVoicebipE164WebhookAndToolWhitelist(t *testing.T) {
	config.InitConfig()
	db.Mem = db.NewMemoryStore()

	// 1. E.164 normalization
	if got := clients.FormatNigerianE164("0803 123-4567"); got != "+2348031234567" {
		t.Fatalf("expected +2348031234567, got %s", got)
	}

	// 2. Voicebip inbound routing webhook
	inReq := httptest.NewRequest(http.MethodPost, "/api/v1/voice/webhooks/voicebip",
		bytes.NewBufferString(`{"tenant_id":"tenant-vb","event":"call.inbound","to_number":"+23418880000","from_number":"08031112222","call_id":"vb-call-1"}`))
	inRec := httptest.NewRecorder()
	middleware.RequireTenantAndOptionalAuth(HandleVoicebipWebhook)(inRec, inReq)
	if inRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on inbound webhook, got %d: %s", inRec.Code, inRec.Body.String())
	}

	// 3. Voicebip call.completed idempotency + opt-out auto-DNC
	compBody := `{"tenant_id":"tenant-vb","event":"call.completed","call_id":"vb-call-2","from_number":"08091112222","duration_seconds":95,"outcome":"opt_out"}`
	cReq1 := httptest.NewRequest(http.MethodPost, "/api/v1/voice/webhooks/voicebip", bytes.NewBufferString(compBody))
	cRec1 := httptest.NewRecorder()
	middleware.RequireTenantAndOptionalAuth(HandleVoicebipWebhook)(cRec1, cReq1)
	if cRec1.Code != http.StatusOK {
		t.Fatalf("expected 200 on completed webhook, got %d", cRec1.Code)
	}
	if !isPhoneOptedOut("tenant-vb", "+2348091112222") {
		t.Fatalf("expected phone to be auto-added to DNC opt-outs")
	}

	// Duplicate webhook must deduplicate
	cReq2 := httptest.NewRequest(http.MethodPost, "/api/v1/voice/webhooks/voicebip", bytes.NewBufferString(compBody))
	cRec2 := httptest.NewRecorder()
	middleware.RequireTenantAndOptionalAuth(HandleVoicebipWebhook)(cRec2, cReq2)
	if !bytes.Contains(cRec2.Body.Bytes(), []byte(`"deduplicated":true`)) {
		t.Fatalf("expected deduplicated:true on duplicate webhook, got %s", cRec2.Body.String())
	}

	// 4. Mid-call tool whitelist enforcement
	_ = saveAgent(db.VoiceAgent{
		ID:               "va-admissions-vb",
		TenantID:         "tenant-vb",
		TemplateType:     "ADMISSIONS_ASSISTANT",
		Name:             "Admissions",
		Greeting:         "Hello",
		AllowedToolsJSON: `["get_school_brief"]`,
		IsActive:         true,
	})
	disallowedReq := httptest.NewRequest(http.MethodPost, "/api/v1/voice/tools/lookup_live_fee_balance",
		bytes.NewBufferString(`{"agent_id":"va-admissions-vb","parent_verified":true}`))
	disallowedReq.Header.Set("X-Tenant-ID", "tenant-vb")
	disallowedRec := httptest.NewRecorder()
	middleware.RequireTenantAndOptionalAuth(HandleVoiceToolCall)(disallowedRec, disallowedReq)
	if disallowedRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for disallowed tool, got %d", disallowedRec.Code)
	}

	allowedReq := httptest.NewRequest(http.MethodPost, "/api/v1/voice/tools/get_school_brief",
		bytes.NewBufferString(`{"agent_id":"va-admissions-vb"}`))
	allowedReq.Header.Set("X-Tenant-ID", "tenant-vb")
	allowedRec := httptest.NewRecorder()
	middleware.RequireTenantAndOptionalAuth(HandleVoiceToolCall)(allowedRec, allowedReq)
	if allowedRec.Code != http.StatusOK {
		t.Fatalf("expected 200 for allowed tool, got %d: %s", allowedRec.Code, allowedRec.Body.String())
	}
}

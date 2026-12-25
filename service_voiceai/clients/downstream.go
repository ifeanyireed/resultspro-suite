package clients

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"service_voiceai.resultspro.ng/config"
)

var httpClient = &http.Client{Timeout: 6 * time.Second}

func doJSON(ctx context.Context, method, fullURL, tenantID, campusID, bearerToken string, payload interface{}, out interface{}) (int, error) {
	var bodyReader io.Reader
	if payload != nil {
		b, err := json.Marshal(payload)
		if err != nil {
			return 0, err
		}
		bodyReader = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, fullURL, bodyReader)
	if err != nil {
		return 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-App-ID", config.AppID)
	req.Header.Set("X-App-Secret", config.AppSecret)
	if tenantID != "" {
		req.Header.Set("X-Tenant-ID", tenantID)
	}
	if campusID != "" {
		req.Header.Set("X-Campus-ID", campusID)
	}
	if bearerToken != "" {
		req.Header.Set("Authorization", bearerToken)
	}

	resp, err := httpClient.Do(req)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()
	respBytes, _ := io.ReadAll(resp.Body)
	if out != nil && len(respBytes) > 0 {
		_ = json.Unmarshal(respBytes, out)
	}
	if resp.StatusCode >= 400 {
		return resp.StatusCode, fmt.Errorf("downstream %s returned %d: %s", fullURL, resp.StatusCode, string(respBytes))
	}
	return resp.StatusCode, nil
}

// CheckVoiceQuota calls service_users fail-closed quota check.
// If service_users is unreachable in local/dev without SERVICE_USERS_URL, callers may handle gracefully.
func CheckVoiceQuota(ctx context.Context, tenantID, channel, product string) (bool, int, string, error) {
	u := fmt.Sprintf("%s/api/v1/subscriptions/voice/check?tenant_id=%s&channel=%s&product=%s",
		strings.TrimRight(config.ServiceUsersURL, "/"),
		url.QueryEscape(tenantID),
		url.QueryEscape(channel),
		url.QueryEscape(product),
	)
	var res struct {
		Allowed          bool   `json:"allowed"`
		RemainingMinutes int    `json:"remaining_minutes"`
		Reason           string `json:"reason"`
	}
	status, err := doJSON(ctx, http.MethodGet, u, tenantID, "", "", nil, &res)
	if err != nil {
		if status == http.StatusForbidden || status == http.StatusPaymentRequired {
			return false, res.RemainingMinutes, res.Reason, nil
		}
		return false, 0, "", err
	}
	return res.Allowed, res.RemainingMinutes, res.Reason, nil
}

// ConsumeVoiceMinutes reports billable minutes to service_users idempotently.
func ConsumeVoiceMinutes(ctx context.Context, tenantID, campusID, sessionID, channel string, durationSec int, costKobo int64) error {
	u := fmt.Sprintf("%s/api/v1/subscriptions/voice/consume", strings.TrimRight(config.ServiceUsersURL, "/"))
	payload := map[string]interface{}{
		"tenant_id":          tenantID,
		"campus_id":          campusID,
		"call_session_id":    sessionID,
		"channel":            channel,
		"duration_seconds":   durationSec,
		"provider_cost_kobo": costKobo,
		"idempotency_key":    "voice_" + tenantID + "_" + sessionID,
	}
	_, err := doJSON(ctx, http.MethodPost, u, tenantID, campusID, "", payload, nil)
	return err
}

// GetCampusSchoolBrief fetches approved school info (term dates, events, notices, admissions).
func GetCampusSchoolBrief(ctx context.Context, tenantID, campusID string) (map[string]interface{}, error) {
	u := fmt.Sprintf("%s/api/public/campus/voice/school-brief?tenant_id=%s",
		strings.TrimRight(config.ServiceCampusProURL, "/"),
		url.QueryEscape(tenantID),
	)
	if campusID != "" {
		u += "&campus_id=" + url.QueryEscape(campusID)
	}
	var out map[string]interface{}
	_, err := doJSON(ctx, http.MethodGet, u, tenantID, campusID, "", nil, &out)
	return out, err
}

// CreateCampusAdmissionInquiry creates a Voice AI lead in service_campuspro.
func CreateCampusAdmissionInquiry(ctx context.Context, tenantID, campusID string, inquiry map[string]interface{}) (map[string]interface{}, error) {
	u := fmt.Sprintf("%s/api/public/campus/admissions/apply?tenant_id=%s",
		strings.TrimRight(config.ServiceCampusProURL, "/"),
		url.QueryEscape(tenantID),
	)
	var out map[string]interface{}
	_, err := doJSON(ctx, http.MethodPost, u, tenantID, campusID, "", inquiry, &out)
	return out, err
}

// VerifyCampusParent checks caller phone + 4-digit PIN against service_campuspro.
func VerifyCampusParent(ctx context.Context, tenantID, phone, pin, bearerToken string) (bool, map[string]interface{}, error) {
	u := fmt.Sprintf("%s/api/v1/campus/voice/verify-parent", strings.TrimRight(config.ServiceCampusProURL, "/"))
	var out map[string]interface{}
	_, err := doJSON(ctx, http.MethodPost, u, tenantID, "", bearerToken, map[string]interface{}{
		"phone": phone,
		"pin":   pin,
	}, &out)
	if err != nil {
		return false, out, err
	}
	verified, _ := out["verified"].(bool)
	return verified, out, nil
}

// GetLiveCampusInvoices fetches live unpaid/partial invoices from service_campuspro.
func GetLiveCampusInvoices(ctx context.Context, tenantID, bearerToken string) ([]map[string]interface{}, error) {
	u := fmt.Sprintf("%s/api/v1/campus/fees", strings.TrimRight(config.ServiceCampusProURL, "/"))
	var out struct {
		Invoices []map[string]interface{} `json:"invoices"`
	}
	_, err := doJSON(ctx, http.MethodGet, u, tenantID, "", bearerToken, nil, &out)
	return out.Invoices, err
}

// RecordPaymentPromise logs a parent payment promise in service_campuspro.
func RecordPaymentPromise(ctx context.Context, tenantID, campusID, bearerToken string, payload map[string]interface{}) error {
	u := fmt.Sprintf("%s/api/v1/campus/fees/payment-promises", strings.TrimRight(config.ServiceCampusProURL, "/"))
	_, err := doJSON(ctx, http.MethodPost, u, tenantID, campusID, bearerToken, payload, nil)
	return err
}

// GetClassroomLearningContext fetches NERDC note/flashcard/quiz content from service_classroompro.
func GetClassroomLearningContext(ctx context.Context, tenantID, noteID, topicID, subjectID, bearerToken string) (map[string]interface{}, error) {
	u := fmt.Sprintf("%s/api/voice/context?note_id=%s&topic_id=%s&subject_id=%s",
		strings.TrimRight(config.ServiceClassroomProURL, "/"),
		url.QueryEscape(noteID),
		url.QueryEscape(topicID),
		url.QueryEscape(subjectID),
	)
	var out map[string]interface{}
	_, err := doJSON(ctx, http.MethodGet, u, tenantID, "", bearerToken, nil, &out)
	return out, err
}

// PostClassroomVoiceSummary sends formative-only tutoring summary to service_classroompro.
func PostClassroomVoiceSummary(ctx context.Context, tenantID, bearerToken string, payload map[string]interface{}) error {
	u := fmt.Sprintf("%s/api/voice/session-summary", strings.TrimRight(config.ServiceClassroomProURL, "/"))
	_, err := doJSON(ctx, http.MethodPost, u, tenantID, "", bearerToken, payload, nil)
	return err
}

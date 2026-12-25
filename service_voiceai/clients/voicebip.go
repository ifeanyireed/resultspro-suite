package clients

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"service_voiceai.resultspro.ng/config"
	"service_voiceai.resultspro.ng/db"
)

var voicebipHTTP = &http.Client{Timeout: 10 * time.Second}

// FormatNigerianE164 normalizes Nigerian local numbers (0803...) and 234... to +234...
func FormatNigerianE164(phone string) string {
	cleaned := strings.TrimSpace(phone)
	for _, ch := range []string{" ", "-", "(", ")"} {
		cleaned = strings.ReplaceAll(cleaned, ch, "")
	}
	if cleaned == "" {
		return ""
	}
	if strings.HasPrefix(cleaned, "+") {
		return cleaned
	}
	if strings.HasPrefix(cleaned, "0") && len(cleaned) == 11 {
		return "+234" + cleaned[1:]
	}
	if strings.HasPrefix(cleaned, "234") && len(cleaned) == 13 {
		return "+" + cleaned
	}
	return cleaned
}

type VoicebipCallResult struct {
	CallID    string `json:"call_id"`
	Status    string `json:"status"`
	Simulated bool   `json:"simulated"`
	From      string `json:"from_number"`
	To        string `json:"to_number"`
}

// InitiateVoicebipCall dials an outbound Nigerian PSTN call via Voicebip (or returns a sandbox VB-SIM ID when unconfigured and strict=false).
func InitiateVoicebipCall(ctx context.Context, cfg db.VoicebipConfig, toNumber, agentIDOverride string, strict bool) (VoicebipCallResult, error) {
	formattedTo := FormatNigerianE164(toNumber)
	if !strings.HasPrefix(formattedTo, "+") || len(formattedTo) < 10 {
		return VoicebipCallResult{}, fmt.Errorf("invalid destination phone format %q; expected E.164 (e.g. +234803...)", toNumber)
	}

	apiKey := strings.TrimSpace(cfg.VoicebipAPIKey)
	if apiKey == "" {
		apiKey = strings.TrimSpace(config.VoicebipAPIKey)
	}
	apiSecret := strings.TrimSpace(cfg.VoicebipAPISecret)
	if apiSecret == "" {
		apiSecret = strings.TrimSpace(config.VoicebipAPISecret)
	}
	workspaceID := strings.TrimSpace(cfg.VoicebipWorkspaceID)
	if workspaceID == "" {
		workspaceID = strings.TrimSpace(config.VoicebipWorkspaceID)
	}
	agentID := strings.TrimSpace(agentIDOverride)
	if agentID == "" {
		agentID = strings.TrimSpace(cfg.VoicebipAgentID)
	}
	if agentID == "" {
		agentID = strings.TrimSpace(config.VoicebipAgentID)
	}
	fromNumber := FormatNigerianE164(cfg.FromPhoneNumber)
	if fromNumber == "" {
		fromNumber = FormatNigerianE164(config.VoicebipFromNumber)
	}

	if apiKey == "" || apiSecret == "" || workspaceID == "" || agentID == "" || fromNumber == "" {
		if strict {
			return VoicebipCallResult{}, fmt.Errorf("Voicebip credentials incomplete; configure API Key, API Secret, Workspace ID, Agent ID, and From Number")
		}
		return VoicebipCallResult{
			CallID:    fmt.Sprintf("VB-SIM-%d", time.Now().UnixMilli()),
			Status:    "simulated_queued",
			Simulated: true,
			From:      fromNumber,
			To:        formattedTo,
		}, nil
	}

	apiURL := strings.TrimSpace(config.VoicebipAPIURL)
	if apiURL == "" {
		apiURL = "https://api.voicebip.com/v1/calls"
	}

	payload := map[string]interface{}{
		"workspace_id": workspaceID,
		"agent_id":     agentID,
		"from_number":  fromNumber,
		"to_number":    formattedTo,
	}
	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		return VoicebipCallResult{}, err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, apiURL, bytes.NewReader(bodyBytes))
	if err != nil {
		return VoicebipCallResult{}, err
	}
	req.Header.Set("Authorization", "Bearer "+apiKey)
	req.Header.Set("X-Voicebip-Secret", apiSecret)
	req.Header.Set("Content-Type", "application/json")

	resp, err := voicebipHTTP.Do(req)
	if err != nil {
		return VoicebipCallResult{}, fmt.Errorf("Voicebip network error: %w", err)
	}
	defer resp.Body.Close()

	respBytes, _ := io.ReadAll(resp.Body)
	var parsed map[string]interface{}
	_ = json.Unmarshal(respBytes, &parsed)

	if resp.StatusCode >= 400 {
		msg, _ := parsed["message"].(string)
		if msg == "" {
			msg, _ = parsed["error"].(string)
		}
		if msg == "" {
			msg = string(respBytes)
		}
		return VoicebipCallResult{}, fmt.Errorf("Voicebip API error (%d): %s", resp.StatusCode, msg)
	}

	callID, _ := parsed["call_id"].(string)
	if callID == "" {
		callID = fmt.Sprintf("VB-%d", time.Now().UnixMilli())
	}
	status, _ := parsed["status"].(string)
	if status == "" {
		status = "queued"
	}

	return VoicebipCallResult{
		CallID:    callID,
		Status:    status,
		Simulated: false,
		From:      fromNumber,
		To:        formattedTo,
	}, nil
}

package services

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"service_users.resultspro.ng/config"
)

const DefaultTermiiSenderID = "ResultsPRO"

var ErrTermiiNotConfigured = errors.New("termii SMS service is not configured (missing TERMII_API_KEY)")

type TermiiClient struct {
	APIKey     string
	BaseURL    string
	SenderID   string
	Channel    string
	HTTPClient *http.Client
}

type TermiiSendRequest struct {
	APIKey  string `json:"api_key"`
	To      string `json:"to"`
	From    string `json:"from"`
	SMS     string `json:"sms"`
	Type    string `json:"type"`
	Channel string `json:"channel"`
}

type TermiiSendResponse struct {
	Code         string  `json:"code"`
	Message      string  `json:"message"`
	MessageID    string  `json:"message_id"`
	MessageIDStr string  `json:"message_id_str"`
	Balance      float64 `json:"balance"`
	User         string  `json:"user"`
}

func NewTermiiClientFromConfig() *TermiiClient {
	baseURL := strings.TrimRight(strings.TrimSpace(config.TermiiBaseURL), "/")
	baseURL = strings.TrimSuffix(baseURL, "/api")
	if baseURL == "" {
		baseURL = "https://api.ng.termii.com"
	}

	senderID := strings.TrimSpace(config.TermiiSenderID)
	if senderID == "" {
		senderID = DefaultTermiiSenderID
	}

	channel := strings.TrimSpace(config.TermiiChannel)
	if channel == "" {
		channel = "generic"
	}

	return &TermiiClient{
		APIKey:   strings.TrimSpace(config.TermiiAPIKey),
		BaseURL:  baseURL,
		SenderID: senderID,
		Channel:  channel,
		HTTPClient: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
}

func (c *TermiiClient) IsConfigured() bool {
	return c != nil && strings.TrimSpace(c.APIKey) != ""
}

// SendSMS dispatches a transactional SMS message through Termii's /api/sms/send endpoint.
func (c *TermiiClient) SendSMS(ctx context.Context, to, message string) (*TermiiSendResponse, error) {
	if !c.IsConfigured() {
		return nil, ErrTermiiNotConfigured
	}

	cleanTo := strings.TrimPrefix(strings.TrimSpace(to), "+")
	if cleanTo == "" {
		return nil, fmt.Errorf("recipient phone number is required")
	}
	if strings.TrimSpace(message) == "" {
		return nil, fmt.Errorf("SMS message body is required")
	}

	senderID := strings.TrimSpace(c.SenderID)
	if senderID == "" {
		senderID = DefaultTermiiSenderID
	}

	channel := strings.TrimSpace(c.Channel)
	if channel == "" {
		channel = "generic"
	}

	baseURL := strings.TrimRight(strings.TrimSpace(c.BaseURL), "/")
	baseURL = strings.TrimSuffix(baseURL, "/api")
	if baseURL == "" {
		baseURL = "https://api.ng.termii.com"
	}

	payload := TermiiSendRequest{
		APIKey:  c.APIKey,
		To:      cleanTo,
		From:    senderID,
		SMS:     message,
		Type:    "plain",
		Channel: channel,
	}

	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal termii payload: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, baseURL+"/api/sms/send", bytes.NewReader(bodyBytes))
	if err != nil {
		return nil, fmt.Errorf("failed to create termii request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")

	client := c.HTTPClient
	if client == nil {
		client = &http.Client{Timeout: 15 * time.Second}
	}

	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("termii request failed: %w", err)
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read termii response: %w", err)
	}

	var parsed TermiiSendResponse
	_ = json.Unmarshal(respBytes, &parsed)

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		msg := strings.TrimSpace(parsed.Message)
		if msg == "" {
			msg = strings.TrimSpace(string(respBytes))
		}
		if msg == "" {
			msg = http.StatusText(resp.StatusCode)
		}
		return nil, fmt.Errorf("termii API error (%d): %s", resp.StatusCode, msg)
	}

	if parsed.Code != "" && !strings.EqualFold(parsed.Code, "ok") {
		msg := strings.TrimSpace(parsed.Message)
		if msg == "" {
			msg = parsed.Code
		}
		return nil, fmt.Errorf("termii API rejected SMS: %s", msg)
	}

	return &parsed, nil
}

// SendPhoneOTP sends a formatted onboarding verification code via Termii.
func (c *TermiiClient) SendPhoneOTP(ctx context.Context, to, otp string) (*TermiiSendResponse, error) {
	smsText := fmt.Sprintf("Your ResultsPRO verification code is %s. It expires in 10 minutes. Do not share this code.", otp)
	return c.SendSMS(ctx, to, smsText)
}

package utils

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"time"
)

// PuzzlePushRequest describes a non-blocking push notification dispatched to service_users.
type PuzzlePushRequest struct {
	TenantID      string   `json:"tenant_id,omitempty"`
	UserIDs       []string `json:"user_ids,omitempty"`
	Emails        []string `json:"emails,omitempty"`
	Roles         []string `json:"roles,omitempty"`
	Title         string   `json:"title"`
	Body          string   `json:"body"`
	Route         string   `json:"route"`
	Type          string   `json:"type"`
	ReferenceID   string   `json:"reference_id,omitempty"`
	ExcludeUserID string   `json:"exclude_user_id,omitempty"`
}

var puzzlePushHTTPClient = &http.Client{Timeout: 5 * time.Second}

func resolveUsersServiceURL() string {
	for _, k := range []string{"USERS_API_URL", "SERVICE_USERS_URL", "NEXT_PUBLIC_USERS_API"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			v = strings.TrimRight(v, "/")
			return strings.TrimSuffix(v, "/api")
		}
	}
	return "https://resultspro-service-users.vercel.app"
}

func resolveInternalPushSecret() string {
	for _, k := range []string{"INTERNAL_PUSH_SECRET", "INTERNAL_PAYMENT_SECRET", "APP_SECRET"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			return v
		}
	}
	return ""
}

// DispatchPuzzlePushAsync sends a non-blocking push notification to service_users Direct FCM HTTP v1.
func DispatchPuzzlePushAsync(req PuzzlePushRequest) {
	if strings.EqualFold(strings.TrimSpace(os.Getenv("DISABLE_PUSH_DISPATCH")), "true") {
		return
	}
	usersURL := resolveUsersServiceURL()
	secret := resolveInternalPushSecret()
	if usersURL == "" || secret == "" {
		return
	}
	if strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.Body) == "" {
		return
	}

	go func(payload PuzzlePushRequest) {
		bodyBytes, err := json.Marshal(payload)
		if err != nil {
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, usersURL+"/api/v1/push/send", bytes.NewReader(bodyBytes))
		if err != nil {
			return
		}
		httpReq.Header.Set("Content-Type", "application/json")
		httpReq.Header.Set("X-Internal-Secret", secret)

		resp, err := puzzlePushHTTPClient.Do(httpReq)
		if err == nil && resp != nil {
			_ = resp.Body.Close()
		}
	}(req)
}

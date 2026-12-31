package utils

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"time"

	"exams-resultspro-backend/internal/database"
	"exams-resultspro-backend/internal/models"
)

// ExamsPushRequest describes a non-blocking push notification dispatched to service_users.
type ExamsPushRequest struct {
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

var examsPushHTTPClient = &http.Client{Timeout: 5 * time.Second}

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

func mapExamsNotificationMeta(nType models.NotificationType) (route string, pushType string) {
	switch nType {
	case models.NotificationTypeBattle:
		return "exams_battle", "exams_battle"
	case models.NotificationTypeReward, models.NotificationTypeAchievement:
		return "exams", "exams_reward"
	default:
		clean := strings.TrimSpace(string(nType))
		if clean == "" {
			clean = "info"
		}
		return "exams", "exams_" + clean
	}
}

// DispatchExamsPushAsync sends a non-blocking push notification to service_users Direct FCM HTTP v1.
func DispatchExamsPushAsync(req ExamsPushRequest) {
	if database.DB == nil || strings.EqualFold(strings.TrimSpace(os.Getenv("DISABLE_PUSH_DISPATCH")), "true") {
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

	go func(payload ExamsPushRequest) {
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

		resp, err := examsPushHTTPClient.Do(httpReq)
		if err == nil && resp != nil {
			_ = resp.Body.Close()
		}
	}(req)
}

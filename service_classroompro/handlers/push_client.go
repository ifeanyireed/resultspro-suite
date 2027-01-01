package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"service_classroompro/db"
)

// ClassroomPushRequest describes a non-blocking push notification dispatched to service_users.
type ClassroomPushRequest struct {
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

var classroomPushHTTPClient = &http.Client{Timeout: 5 * time.Second}

func resolveClassroomUsersServiceURL() string {
	for _, k := range []string{"USERS_API_URL", "SERVICE_USERS_URL", "NEXT_PUBLIC_USERS_API"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			v = strings.TrimRight(v, "/")
			return strings.TrimSuffix(v, "/api")
		}
	}
	return "https://resultspro-service-users.vercel.app"
}

func resolveClassroomInternalPushSecret() string {
	for _, k := range []string{"INTERNAL_PUSH_SECRET", "INTERNAL_PAYMENT_SECRET", "APP_SECRET"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			return v
		}
	}
	return ""
}

func truncateClassroomPushBody(raw string, maxLen int) string {
	s := strings.TrimSpace(raw)
	if maxLen <= 0 || len(s) <= maxLen {
		return s
	}
	if maxLen <= 3 {
		return s[:maxLen]
	}
	return strings.TrimSpace(s[:maxLen-3]) + "..."
}

func resolveClassroomUserID(c *gin.Context) string {
	if c == nil {
		return ""
	}
	if uid, ok := c.Get("user_id"); ok && uid != nil {
		if s, ok := uid.(string); ok {
			return strings.TrimSpace(s)
		}
	}
	return strings.TrimSpace(c.GetHeader("X-User-ID"))
}

func resolveClassroomTenantForPush(c *gin.Context) string {
	if c == nil {
		return ""
	}
	if t, ok := c.Get("tenant_id"); ok && t != nil {
		if s, ok := t.(string); ok && strings.TrimSpace(s) != "" {
			return strings.TrimSpace(s)
		}
	}
	return strings.TrimSpace(c.GetHeader("X-Tenant-ID"))
}

func extractScoreSyncStudentIDs(entries []struct {
	StudentID       string  `json:"student_id"`
	StudentName     string  `json:"student_name"`
	AdmissionNumber string  `json:"admission_number"`
	Score           float64 `json:"score"`
}) []string {
	seen := make(map[string]bool, len(entries))
	out := make([]string, 0, len(entries))
	for _, e := range entries {
		clean := strings.TrimSpace(e.StudentID)
		if clean != "" && !seen[clean] {
			seen[clean] = true
			out = append(out, clean)
		}
	}
	return out
}

func claimClassroomPushDebounce(ctx context.Context, tenantID, key string, ttlSeconds int) bool {
	if db.GlobalRedis == nil {
		return true
	}
	scope := strings.TrimSpace(tenantID)
	if scope == "" {
		scope = "global"
	}
	rKey := db.GlobalRedis.BuildKey(scope, "push_debounce", key)
	if _, exists := db.GlobalRedis.Get(ctx, rKey); exists {
		return false
	}
	_ = db.GlobalRedis.Set(ctx, rKey, "1", ttlSeconds)
	return true
}

func sendClassroomPushSync(req ClassroomPushRequest) {
	if strings.EqualFold(strings.TrimSpace(os.Getenv("DISABLE_PUSH_DISPATCH")), "true") {
		return
	}
	usersURL := resolveClassroomUsersServiceURL()
	secret := resolveClassroomInternalPushSecret()
	if usersURL == "" || secret == "" {
		return
	}
	if strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.Body) == "" {
		return
	}
	if len(req.UserIDs) == 0 && len(req.Emails) == 0 && len(req.Roles) == 0 {
		return
	}

	bodyBytes, err := json.Marshal(req)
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

	resp, err := classroomPushHTTPClient.Do(httpReq)
	if err == nil && resp != nil {
		_ = resp.Body.Close()
	}
}

func dispatchClassroomPushAsync(req ClassroomPushRequest) {
	if strings.EqualFold(strings.TrimSpace(os.Getenv("DISABLE_PUSH_DISPATCH")), "true") {
		return
	}
	usersURL := resolveClassroomUsersServiceURL()
	secret := resolveClassroomInternalPushSecret()
	if usersURL == "" || secret == "" {
		return
	}
	if strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.Body) == "" {
		return
	}
	if len(req.UserIDs) == 0 && len(req.Emails) == 0 && len(req.Roles) == 0 {
		return
	}
	go sendClassroomPushSync(req)
}

package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

func getServiceUsersBaseURL() string {
	for _, key := range []string{"SERVICE_USERS_URL", "USERS_SERVICE_URL"} {
		if v := strings.TrimRight(strings.TrimSpace(os.Getenv(key)), "/"); v != "" {
			return v
		}
	}
	return ""
}

// CheckCentralTutorsEntitlement queries service_users for TutorsPRO session-pack or subscription entitlements.
func CheckCentralTutorsEntitlement(packID, studentID, tenantID string) (bool, string) {
	baseURL := getServiceUsersBaseURL()
	if baseURL == "" || studentID == "" {
		return false, ""
	}
	u := fmt.Sprintf("%s/api/v1/subscriptions/entitlements/check?app_module=TutorsPRO&pack_id=%s&student_id=%s&tenant_id=%s",
		baseURL, url.QueryEscape(packID), url.QueryEscape(studentID), url.QueryEscape(tenantID))
	client := &http.Client{Timeout: 2 * time.Second}
	resp, err := client.Get(u)
	if err != nil || resp == nil {
		return false, ""
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return false, ""
	}
	var payload struct {
		Allowed bool   `json:"allowed"`
		Reason  string `json:"reason"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return false, ""
	}
	return payload.Allowed, payload.Reason
}

// CheckEntitlement exposes TutorsPRO session-pack/subscription entitlement verification via service_users.
func (h *Handler) CheckEntitlement(c *gin.Context) {
	packID := strings.TrimSpace(c.Query("pack_id"))
	studentID := strings.TrimSpace(c.Query("student_id"))
	if studentID == "" {
		if uid, exists := c.Get("user_id"); exists {
			studentID, _ = uid.(string)
		}
	}
	tenantID, _ := c.Get("tenant_id")
	tenantStr, _ := tenantID.(string)

	allowed, reason := CheckCentralTutorsEntitlement(packID, studentID, tenantStr)
	c.JSON(http.StatusOK, gin.H{
		"allowed":    allowed,
		"reason":     reason,
		"app_module": "TutorsPRO",
	})
}

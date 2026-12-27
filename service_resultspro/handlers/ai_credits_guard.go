package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

var aiCreditsHTTPClient = &http.Client{Timeout: 3 * time.Second}

func resolveResultsUsersURL() string {
	for _, k := range []string{"USERS_SERVICE_URL", "SERVICE_USERS_URL", "NEXT_PUBLIC_USERS_API"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			return strings.TrimRight(v, "/")
		}
	}
	return ""
}

// enforceAndConsumeAICredits deducts tenant AI credits via service_users before running AI operations.
// Returns true to proceed, or writes 402 Payment Required and returns false if exhausted.
func enforceAndConsumeAICredits(c *gin.Context, tenantID, action string, units int) bool {
	if units <= 0 {
		units = 1
	}
	usersURL := resolveResultsUsersURL()
	strict := strings.EqualFold(strings.TrimSpace(os.Getenv("ENFORCE_AI_CREDITS")), "strict")
	if usersURL == "" {
		if strict {
			c.JSON(http.StatusPaymentRequired, gin.H{
				"success":          false,
				"code":             "AI_CREDITS_EXHAUSTED",
				"error":            "AI credit service unavailable",
				"action":           action,
				"required_credits": units,
				"upgrade_url":      "https://www.resultspro.ng/pricing",
			})
			return false
		}
		return true
	}

	payload, _ := json.Marshal(map[string]interface{}{
		"tenant_id": tenantID,
		"action":    action,
		"units":     units,
	})
	req, err := http.NewRequest(http.MethodPost, usersURL+"/api/v1/subscriptions/ai-credits/consume", bytes.NewReader(payload))
	if err != nil {
		return !strict
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Tenant-ID", tenantID)
	if auth := strings.TrimSpace(c.GetHeader("Authorization")); auth != "" {
		req.Header.Set("Authorization", auth)
	}

	resp, err := aiCreditsHTTPClient.Do(req)
	if err != nil {
		if strict {
			c.JSON(http.StatusPaymentRequired, gin.H{
				"success":          false,
				"code":             "AI_CREDITS_EXHAUSTED",
				"error":            "Unable to verify AI credit balance",
				"action":           action,
				"required_credits": units,
				"upgrade_url":      "https://www.resultspro.ng/pricing",
			})
			return false
		}
		return true
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusPaymentRequired {
		var body struct {
			Error     string `json:"error"`
			Remaining int    `json:"remaining"`
			Limit     int    `json:"limit"`
			CycleEnd  string `json:"cycle_end"`
		}
		_ = json.NewDecoder(resp.Body).Decode(&body)
		msg := body.Error
		if msg == "" {
			msg = "Monthly AI credit quota exhausted for this tenant. Upgrade your plan to continue."
		}
		c.JSON(http.StatusPaymentRequired, gin.H{
			"success":          false,
			"code":             "AI_CREDITS_EXHAUSTED",
			"error":            msg,
			"action":           action,
			"required_credits": units,
			"remaining":        body.Remaining,
			"limit":            body.Limit,
			"cycle_end":        body.CycleEnd,
			"upgrade_url":      "https://www.resultspro.ng/pricing",
		})
		return false
	}

	return true
}

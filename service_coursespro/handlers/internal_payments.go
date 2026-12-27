package handlers

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"service_coursespro/db"
	"service_coursespro/models"
)

func verifyCoursesInternalPaymentSig(body []byte, sig, legacySecret string) bool {
	secret := ""
	for _, k := range []string{"INTERNAL_PAYMENT_SECRET", "INTERNAL_WEBHOOK_SECRET"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			secret = v
			break
		}
	}
	if secret == "" {
		secret = "super_secret_internal_key_42"
	}
	if strings.TrimSpace(sig) != "" {
		mac := hmac.New(sha256.New, []byte(secret))
		mac.Write(body)
		expected := hex.EncodeToString(mac.Sum(nil))
		return hmac.Equal([]byte(expected), []byte(strings.TrimSpace(sig)))
	}
	return strings.TrimSpace(legacySecret) != "" && hmac.Equal([]byte(secret), []byte(strings.TrimSpace(legacySecret)))
}

// HandleInternalPaymentSettled receives signed settlement callbacks from service_users outbox.
// POST /api/internal/payments/settled
func (h *Handler) HandleInternalPaymentSettled(c *gin.Context) {
	body, err := io.ReadAll(c.Request.Body)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "cannot read body"})
		return
	}
	if !verifyCoursesInternalPaymentSig(body, c.GetHeader("X-Internal-Payment-Signature"), c.GetHeader("X-Internal-Secret")) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid internal signature"})
		return
	}

	var payload struct {
		EventType         string `json:"event_type"`
		TenantID          string `json:"tenant_id"`
		UserID            string `json:"user_id"`
		ResourceID        string `json:"resource_id"`
		BillingCycle      string `json:"billing_cycle"`
		AuthorizationCode string `json:"authorization_code"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid JSON"})
		return
	}

	if db.DB != nil && strings.TrimSpace(payload.UserID) != "" && strings.TrimSpace(payload.ResourceID) != "" {
		now := time.Now().UTC()
		if payload.EventType == "payment.refunded" {
			db.DB.Model(&models.Enrollment{}).
				Where("user_id = ? AND cohort_id = ?", payload.UserID, payload.ResourceID).
				Updates(map[string]interface{}{"payment_status": "REFUNDED", "status": "CANCELLED", "updated_at": now})
		} else {
			var existing models.Enrollment
			if db.DB.Where("user_id = ? AND cohort_id = ?", payload.UserID, payload.ResourceID).First(&existing).Error == nil {
				db.DB.Model(&existing).Updates(map[string]interface{}{
					"payment_status":      "PAID",
					"status":              "ACTIVE",
					"last_payment_failed": false,
					"updated_at":          now,
				})
			} else {
				planType := payload.BillingCycle
				if planType == "" {
					planType = "upfront"
				}
				enrollment := models.Enrollment{
					ID:            uuid.New().String(),
					TenantID:      payload.TenantID,
					CohortID:      payload.ResourceID,
					UserID:        payload.UserID,
					PlanType:      planType,
					PaymentStatus: "PAID",
					Status:        "ACTIVE",
					EnrolledAt:    now,
					UpdatedAt:     now,
				}
				_ = db.DB.Create(&enrollment).Error
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "status": "settled"})
}

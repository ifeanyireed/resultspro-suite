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
	"service_classroompro/db"
	"service_classroompro/models"
)

func verifyClassroomInternalPaymentSig(body []byte, sig, legacySecret string) bool {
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
	if !verifyClassroomInternalPaymentSig(body, c.GetHeader("X-Internal-Payment-Signature"), c.GetHeader("X-Internal-Secret")) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid internal signature"})
		return
	}

	var payload struct {
		EventType  string `json:"event_type"`
		Reference  string `json:"reference"`
		TenantID   string `json:"tenant_id"`
		UserID     string `json:"user_id"`
		ResourceID string `json:"resource_id"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid JSON"})
		return
	}

	if db.DB != nil {
		now := time.Now().UTC()
		if payload.EventType == "payment.refunded" {
			db.DB.Model(&models.PackOrder{}).
				Where("paystack_reference = ?", payload.Reference).
				Updates(map[string]interface{}{"status": "REFUNDED", "updated_at": now})
			db.DB.Model(&models.PackEntitlement{}).
				Where("pack_id = ? AND student_id = ?", payload.ResourceID, payload.UserID).
				Updates(map[string]interface{}{"status": "REVOKED", "revoke_reason": "Order refunded via central checkout", "updated_at": now})
		} else {
			db.DB.Model(&models.PackOrder{}).
				Where("paystack_reference = ?", payload.Reference).
				Updates(map[string]interface{}{"status": "PAID", "paid_at": &now, "updated_at": now})
			db.DB.Model(&models.PackEntitlement{}).
				Where("pack_id = ? AND student_id = ?", payload.ResourceID, payload.UserID).
				Updates(map[string]interface{}{"status": "ACTIVE", "updated_at": now})
		}
	}

	if strings.TrimSpace(payload.UserID) != "" {
		if payload.EventType == "payment.refunded" {
			dispatchClassroomPushAsync(ClassroomPushRequest{
				TenantID:    payload.TenantID,
				UserIDs:     []string{payload.UserID},
				Title:       "Study Pack Access Revoked",
				Body:        "Your study pack order was refunded and offline access was revoked.",
				Route:       "classroom_packs",
				Type:        "classroom_pack_revoked",
				ReferenceID: payload.ResourceID,
			})
		} else {
			dispatchClassroomPushAsync(ClassroomPushRequest{
				TenantID:    payload.TenantID,
				UserIDs:     []string{payload.UserID},
				Title:       "Study Pack Unlocked",
				Body:        "Payment confirmed! Your study pack is now ready to download.",
				Route:       "classroom_packs",
				Type:        "classroom_pack_unlocked",
				ReferenceID: payload.ResourceID,
			})
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "status": "settled"})
}

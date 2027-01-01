package handlers

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"service_tutorspro/db"
	"service_tutorspro/models"
)

func verifyTutorsInternalPaymentSig(body []byte, sig, legacySecret string) bool {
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
	if !verifyTutorsInternalPaymentSig(body, c.GetHeader("X-Internal-Payment-Signature"), c.GetHeader("X-Internal-Secret")) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid internal signature"})
		return
	}

	var payload struct {
		EventType  string `json:"event_type"`
		Reference  string `json:"reference"`
		ResourceID string `json:"resource_id"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid JSON"})
		return
	}

	if db.DB != nil && strings.TrimSpace(payload.ResourceID) != "" {
		now := time.Now().UTC()
		if payload.EventType == "payment.refunded" {
			db.DB.Model(&models.Booking{}).
				Where("id = ?", payload.ResourceID).
				Updates(map[string]interface{}{"status": "CANCELLED", "updated_at": now})
		} else {
			db.DB.Model(&models.Booking{}).
				Where("id = ?", payload.ResourceID).
				Updates(map[string]interface{}{"status": "CONFIRMED", "updated_at": now})
		}

		var booking models.Booking
		if err := db.DB.Where("id = ?", payload.ResourceID).First(&booking).Error; err == nil {
			parentID := ""
			if booking.ParentID != nil {
				parentID = *booking.ParentID
			}
			targets := dedupeTutorsUserIDs(resolveTutorUserID(booking.TutorID), booking.StudentID, parentID)
			if payload.EventType == "payment.refunded" {
				dispatchTutorsPushAsync(TutorsPushRequest{
					TenantID:    booking.TenantID,
					UserIDs:     targets,
					Title:       fmt.Sprintf("%s Booking Cancelled", booking.Subject),
					Body:        fmt.Sprintf("Your %s session on %s was refunded and cancelled.", booking.Subject, booking.ScheduledDate.Format("Jan 02")),
					Route:       "tutor_sessions",
					Type:        "tutor_booking_cancelled",
					ReferenceID: booking.ID,
				})
			} else {
				dispatchTutorsPushAsync(TutorsPushRequest{
					TenantID:    booking.TenantID,
					UserIDs:     targets,
					Title:       fmt.Sprintf("%s Session Confirmed", booking.Subject),
					Body:        fmt.Sprintf("Payment settled for %s at %s. Meeting link is ready.", booking.ScheduledDate.Format("Jan 02"), booking.StartTime),
					Route:       "tutor_sessions",
					Type:        "tutor_booking_confirmed",
					ReferenceID: booking.ID,
				})
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "status": "settled"})
}

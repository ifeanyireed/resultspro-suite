package services

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"os"
	"strings"
	"time"

	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/models"
)

// CheckoutQuoteBreakdown holds deterministic kobo pricing for a central checkout session.
type CheckoutQuoteBreakdown struct {
	BaseAmountKobo     int64  `json:"base_amount_kobo"`
	DiscountKobo       int64  `json:"discount_kobo"`
	SubtotalKobo       int64  `json:"subtotal_kobo"`
	VatKobo            int64  `json:"vat_kobo"`
	GatewayFeeKobo     int64  `json:"gateway_fee_kobo"`
	PlatformFeeKobo    int64  `json:"platform_fee_kobo"`
	TotalAmountKobo    int64  `json:"total_amount_kobo"`
	Currency           string `json:"currency"`
	BaseAmountNaira    float64 `json:"base_amount_ngn"`
	TotalAmountNaira   float64 `json:"total_amount_ngn"`
}

// ComputeCheckoutQuote calculates deterministic NGN kobo breakdown (7.5% VAT + Paystack fee cap 2,000 NGN).
func ComputeCheckoutQuote(baseNaira float64, discountPercent float64, includeVatAndFee bool, platformFeePercent float64) CheckoutQuoteBreakdown {
	if baseNaira <= 0 {
		return CheckoutQuoteBreakdown{Currency: "NGN"}
	}
	if discountPercent < 0 {
		discountPercent = 0
	}
	if discountPercent > 100 {
		discountPercent = 100
	}

	baseKobo := int64(math.Round(baseNaira * 100))
	discountKobo := int64(math.Round(float64(baseKobo) * (discountPercent / 100.0)))
	if discountKobo > baseKobo {
		discountKobo = baseKobo
	}
	subtotalKobo := baseKobo - discountKobo
	if subtotalKobo <= 0 {
		return CheckoutQuoteBreakdown{
			BaseAmountKobo:  baseKobo,
			DiscountKobo:    discountKobo,
			Currency:        "NGN",
			BaseAmountNaira: float64(baseKobo) / 100.0,
		}
	}

	var vatKobo int64
	var feeKobo int64
	totalKobo := subtotalKobo

	if includeVatAndFee {
		subtotalNaira := float64(subtotalKobo) / 100.0
		vatNaira := subtotalNaira * 0.075
		basePlusVat := subtotalNaira + vatNaira

		flatFee := 0.0
		if basePlusVat >= 2500 {
			flatFee = 100.0
		}
		gross := (basePlusVat + flatFee) / (1.0 - 0.015)
		fee := gross - basePlusVat
		if fee > 2000 {
			fee = 2000
			gross = basePlusVat + fee
		}
		totalNaira := math.Ceil(gross)
		vatKobo = int64(math.Round(vatNaira * 100))
		totalKobo = int64(math.Round(totalNaira * 100))
		feeKobo = totalKobo - subtotalKobo - vatKobo
		if feeKobo < 0 {
			feeKobo = 0
		}
	}

	var platformFeeKobo int64
	if platformFeePercent > 0 {
		platformFeeKobo = int64(math.Round(float64(subtotalKobo) * (platformFeePercent / 100.0)))
	}

	return CheckoutQuoteBreakdown{
		BaseAmountKobo:   baseKobo,
		DiscountKobo:     discountKobo,
		SubtotalKobo:     subtotalKobo,
		VatKobo:          vatKobo,
		GatewayFeeKobo:   feeKobo,
		PlatformFeeKobo:  platformFeeKobo,
		TotalAmountKobo:  totalKobo,
		Currency:         "NGN",
		BaseAmountNaira:  float64(baseKobo) / 100.0,
		TotalAmountNaira: float64(totalKobo) / 100.0,
	}
}

// InternalPaymentSecret returns the shared HMAC secret used to sign specialist fulfillment callbacks.
func InternalPaymentSecret() string {
	for _, key := range []string{"INTERNAL_PAYMENT_SECRET", "INTERNAL_WEBHOOK_SECRET"} {
		if val := strings.TrimSpace(os.Getenv(key)); val != "" {
			return val
		}
	}
	return "super_secret_internal_key_42"
}

// SignInternalPaymentPayload produces an HMAC-SHA256 hex signature for internal payment settlement webhooks.
func SignInternalPaymentPayload(secret string, payload []byte) string {
	mac := hmac.New(sha256.New, []byte(strings.TrimSpace(secret)))
	mac.Write(payload)
	return hex.EncodeToString(mac.Sum(nil))
}

// VerifyInternalPaymentSignature validates an HMAC-SHA256 signature in constant time.
func VerifyInternalPaymentSignature(secret string, payload []byte, signature string) bool {
	if strings.TrimSpace(signature) == "" {
		return false
	}
	expected := SignInternalPaymentPayload(secret, payload)
	return hmac.Equal([]byte(expected), []byte(strings.TrimSpace(signature)))
}

// ResolveSpecialistPaymentEndpoint resolves the internal settlement callback URL for a specialist service.
func ResolveSpecialistPaymentEndpoint(targetService string) string {
	var base string
	switch strings.ToLower(strings.TrimSpace(targetService)) {
	case "campuspro":
		base = os.Getenv("CAMPUSPRO_SERVICE_URL")
	case "classroompro":
		base = os.Getenv("CLASSROOMPRO_SERVICE_URL")
	case "tutorspro":
		base = os.Getenv("TUTORSPRO_SERVICE_URL")
	case "coursespro":
		base = os.Getenv("COURSES_SERVICE_URL")
	}
	base = strings.TrimRight(strings.TrimSpace(base), "/")
	if base == "" {
		return ""
	}
	return base + "/api/internal/payments/settled"
}

// DeliverOutboxEvent dispatches a single PaymentOutboxEvent to its target specialist service.
func DeliverOutboxEvent(ev *models.PaymentOutboxEvent) error {
	if ev == nil || db.GormDB == nil {
		return nil
	}
	targetURL := strings.TrimSpace(ev.TargetURL)
	if targetURL == "" {
		targetURL = ResolveSpecialistPaymentEndpoint(ev.TargetService)
	}
	if targetURL == "" {
		now := time.Now().UTC()
		_ = db.GormDB.Model(ev).Updates(map[string]interface{}{
			"status":      "dead_letter",
			"last_error":  fmt.Sprintf("service URL not configured for %s", ev.TargetService),
			"updated_at":  now,
		}).Error
		_ = db.GormDB.Model(&models.PaymentIntent{}).
			Where("id = ?", ev.PaymentIntentID).
			Update("fulfillment_status", "failed").Error
		return fmt.Errorf("service URL not configured for %s", ev.TargetService)
	}

	payload := []byte(ev.PayloadJSON)
	secret := InternalPaymentSecret()
	sig := SignInternalPaymentPayload(secret, payload)

	req, err := http.NewRequest(http.MethodPost, targetURL, bytes.NewBuffer(payload))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Internal-Payment-Signature", sig)
	req.Header.Set("X-Internal-Secret", secret)

	client := &http.Client{Timeout: 20 * time.Second}
	resp, err := client.Do(req)

	now := time.Now().UTC()
	nextAttempts := ev.Attempts + 1

	if err == nil && resp.StatusCode >= 200 && resp.StatusCode < 300 {
		resp.Body.Close()
		_ = db.GormDB.Model(ev).Updates(map[string]interface{}{
			"status":       "delivered",
			"attempts":     nextAttempts,
			"last_error":   "",
			"delivered_at": &now,
			"updated_at":   now,
		}).Error
		_ = db.GormDB.Model(&models.PaymentIntent{}).
			Where("id = ?", ev.PaymentIntentID).
			Update("fulfillment_status", "fulfilled").Error
		return nil
	}

	errMsg := ""
	if err != nil {
		errMsg = err.Error()
	} else {
		bodyBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		resp.Body.Close()
		errMsg = fmt.Sprintf("HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(bodyBytes)))
	}

	maxAttempts := ev.MaxAttempts
	if maxAttempts <= 0 {
		maxAttempts = 5
	}
	backoffSchedule := []time.Duration{5 * time.Second, 30 * time.Second, 2 * time.Minute, 10 * time.Minute, 30 * time.Minute}
	delay := backoffSchedule[minInt(nextAttempts-1, len(backoffSchedule)-1)]
	nextStatus := "pending"
	intentFulfill := "retrying"
	if nextAttempts >= maxAttempts {
		nextStatus = "dead_letter"
		intentFulfill = "failed"
	}

	_ = db.GormDB.Model(ev).Updates(map[string]interface{}{
		"status":        nextStatus,
		"attempts":      nextAttempts,
		"last_error":    errMsg,
		"next_retry_at": now.Add(delay),
		"updated_at":    now,
	}).Error
	_ = db.GormDB.Model(&models.PaymentIntent{}).
		Where("id = ?", ev.PaymentIntentID).
		Update("fulfillment_status", intentFulfill).Error

	return fmt.Errorf("%s", errMsg)
}

// StartPaymentOutboxWorker runs a background poller to retry pending specialist payment callbacks.
func StartPaymentOutboxWorker(ctx context.Context) {
	ticker := time.NewTicker(15 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if db.GormDB == nil {
				continue
			}
			var events []models.PaymentOutboxEvent
			now := time.Now().UTC()
			if err := db.GormDB.
				Where("status = ? AND next_retry_at <= ?", "pending", now).
				Order("created_at asc").
				Limit(20).
				Find(&events).Error; err != nil {
				continue
			}
			for i := range events {
				if err := DeliverOutboxEvent(&events[i]); err != nil {
					log.Printf("[PaymentOutbox] delivery retry ref=%s target=%s err=%v", events[i].Reference, events[i].TargetService, err)
				}
			}
		}
	}
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}

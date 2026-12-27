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

	"service_campuspro.resultspro.ng/db"
)

func verifyCampusInternalPaymentSig(body []byte, sig, legacySecret string) bool {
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
func HandleInternalPaymentSettled(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, `{"error":"Method not allowed"}`, http.StatusMethodNotAllowed)
		return
	}
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, `{"error":"Cannot read body"}`, http.StatusBadRequest)
		return
	}
	if !verifyCampusInternalPaymentSig(body, r.Header.Get("X-Internal-Payment-Signature"), r.Header.Get("X-Internal-Secret")) {
		http.Error(w, `{"error":"Invalid internal signature"}`, http.StatusUnauthorized)
		return
	}

	var payload struct {
		EventType  string `json:"event_type"`
		Reference  string `json:"reference"`
		TenantID   string `json:"tenant_id"`
		ResourceID string `json:"resource_id"`
		AmountKobo int64  `json:"amount_kobo"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		http.Error(w, `{"error":"Invalid JSON"}`, http.StatusBadRequest)
		return
	}

	if db.DB != nil && strings.TrimSpace(payload.ResourceID) != "" {
		now := time.Now().UTC()
		if payload.EventType == "payment.refunded" {
			_, _ = db.DB.Exec(`
				UPDATE campus_fee_invoices
				SET status = 'REFUNDED', updated_at = $1
				WHERE (id = $2 OR invoice_number = $2) AND ($3 = '' OR tenant_id = $3)
			`, now, payload.ResourceID, payload.TenantID)
		} else {
			amountNaira := float64(payload.AmountKobo) / 100.0
			_, _ = db.DB.Exec(`
				UPDATE campus_fee_invoices
				SET status = 'PAID',
				    amount_paid = GREATEST(COALESCE(amount_paid, 0), $1),
				    balance = 0,
				    payment_reference = COALESCE(NULLIF(payment_reference, ''), $2),
				    updated_at = $3
				WHERE (id = $4 OR invoice_number = $4) AND ($5 = '' OR tenant_id = $5)
			`, amountNaira, payload.Reference, now, payload.ResourceID, payload.TenantID)
		}
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(`{"success":true,"status":"settled"}`))
}

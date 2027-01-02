package handlers

import (
	"encoding/json"
	"fmt"
	"log"
	"math"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/services"
	"service_users.resultspro.ng/utils"
)

type CheckoutSessionInput struct {
	AppModule      string  `json:"app_module"`
	PaymentType    string  `json:"payment_type"` // subscription | pack_entitlement | school_fee | tutor_booking | cohort_enrollment | voice_topup | ai_credits
	ResourceID     string  `json:"resource_id"`
	BillingCycle   string  `json:"billing_cycle"` // monthly | annual | once | upfront
	DiscountCode   string  `json:"discount_code"`
	TenantID       string  `json:"tenant_id"`
	PayerEmail     string  `json:"payer_email"`
	CallbackURL    string  `json:"callback_url"`
	IdempotencyKey string  `json:"idempotency_key"`
	ForceCard      bool    `json:"force_card"`
	PayWithWallet  bool    `json:"pay_with_wallet"`
	Currency       string  `json:"currency"` // NGN (default) | USD
	AmountNaira    float64 `json:"amount"` // Optional fallback ONLY for tenant-scoped fee/booking/cohort items
	Units          int     `json:"units"`  // Voice minutes or AI credit units
}

type resolvedCheckoutPricing struct {
	BaseNaira        float64
	DiscountPct      float64
	IncludeVatAndFee bool
	SettlementMode   string
	SubaccountCode   string
	SecretKey        string
	PlatformFeePct   float64
	TenantID         string
	PackName         string
	CoinsGranted     int
}

func normalizeTenantLookupKey(raw string) string {
	s := strings.TrimSpace(raw)
	s = strings.TrimPrefix(s, "http://")
	s = strings.TrimPrefix(s, "https://")
	if idx := strings.Index(s, ":"); idx > 0 {
		s = s[:idx]
	}
	return strings.TrimSpace(s)
}

func resolveCheckoutTenant(rawTenant string, r *http.Request) *models.Tenant {
	if db.GormDB == nil {
		return nil
	}
	candidates := []string{rawTenant}
	if r != nil {
		candidates = append(candidates, r.Header.Get("X-Tenant-ID"), r.Header.Get("X-Tenant-Domain"))
	}
	for _, c := range candidates {
		key := normalizeTenantLookupKey(c)
		if key == "" {
			continue
		}
		var tenant models.Tenant
		if db.GormDB.Where("id = ? OR slug = ? OR custom_domain = ? OR default_subdomain = ?", key, key, key, key).First(&tenant).Error == nil {
			return &tenant
		}
	}
	return nil
}

func selectTenantSettlement(tenant *models.Tenant, defaultSecret string) (settlementMode, subaccountCode, secretKey string, err error) {
	settlementMode = "platform"
	secretKey = strings.TrimSpace(defaultSecret)
	if tenant == nil {
		return settlementMode, "", secretKey, nil
	}
	if strings.EqualFold(strings.TrimSpace(tenant.PaymentMode), "byo_paystack") {
		byoKey := strings.TrimSpace(tenant.PaystackSecretKey)
		if byoKey == "" {
			return "", "", "", fmt.Errorf("Tenant payment gateway not fully configured.")
		}
		return "tenant_byo", "", byoKey, nil
	}
	if sub := strings.TrimSpace(tenant.PaystackSubaccountCode); sub != "" {
		return "tenant_subaccount", sub, secretKey, nil
	}
	return settlementMode, "", secretKey, nil
}

func canonicalOnboardingPlanNaira(appMod, resourceID string) (string, float64, bool) {
	mod := strings.ToLower(strings.TrimSpace(appMod))
	res := strings.ToLower(strings.TrimSpace(resourceID))
	switch res {
	case "free", "free_500", "free 500":
		return "FREE", 0, true
	case "family_plus", "family plus":
		return "FAMILY PLUS", 5000, true
	case "school_pro", "school pro", "scale", "scale campus":
		return "SCHOOL PRO", 65000, true
	case "enterprise", "multi-campus", "multi-campus institutional":
		return "ENTERPRISE", 180000, true
	case "academy_plus", "academy plus":
		return "ACADEMY PLUS", 15000, true
	case "academy_pro", "academy pro", "academy":
		return "ACADEMY PRO", 35000, true
	}
	switch mod {
	case "scholars_ng", "suite":
		switch res {
		case "basic":
			return "SCHOOL PRO", 65000, true
		case "pro":
			return "SCHOOL PRO", 65000, true
		case "premium":
			return "ENTERPRISE", 180000, true
		}
	case "familyhub":
		switch res {
		case "basic", "pro", "premium":
			return "FAMILY PLUS", 5000, true
		}
	}
	return "", 0, false
}

// resolveAuthoritativeCheckoutPricing resolves server-side price, settlement mode, and target service.
func resolveAuthoritativeCheckoutPricing(input CheckoutSessionInput, r *http.Request) (resolvedCheckoutPricing, error) {
	appMod := strings.ToLower(strings.TrimSpace(input.AppModule))
	payType := strings.ToLower(strings.TrimSpace(input.PaymentType))
	cycle := strings.ToLower(strings.TrimSpace(input.BillingCycle))
	if cycle == "" {
		cycle = "monthly"
	}

	res := resolvedCheckoutPricing{
		IncludeVatAndFee: true,
		SettlementMode:   "platform",
		SecretKey:        strings.TrimSpace(os.Getenv("PAYSTACK_SECRET_KEY")),
		TenantID:         strings.TrimSpace(input.TenantID),
	}

	// 1. Apply optional discount link if provided
	if code := strings.TrimSpace(input.DiscountCode); code != "" && db.GormDB != nil {
		var dl struct {
			DiscountPercent float64 `gorm:"column:discount_percent"`
			IsActive        bool    `gorm:"column:is_active"`
		}
		if db.GormDB.Table("discount_links").Where("LOWER(code) = LOWER(?) AND is_active = ?", code, true).First(&dl).Error == nil {
			if dl.DiscountPercent > 0 {
				res.DiscountPct = dl.DiscountPercent
			}
		}
	}

	switch payType {
	case "subscription", "":
		var plan models.Plan
		foundPlan := false
		if db.GormDB != nil {
			q := db.GormDB.Where("id = ? OR LOWER(name) = LOWER(?)", input.ResourceID, input.ResourceID)
			if appMod != "" {
				q = q.Where("LOWER(app_module) = LOWER(?)", appMod)
			}
			if q.First(&plan).Error == nil {
				foundPlan = true
			}
		}
		if foundPlan {
			res.PackName = plan.Name
			if cycle == "annual" && plan.AnnualPrice > 0 {
				res.BaseNaira = plan.AnnualPrice
			} else {
				res.BaseNaira = plan.MonthlyPrice
			}
		} else if canonName, canonNaira, ok := canonicalOnboardingPlanNaira(appMod, input.ResourceID); ok {
			res.PackName = canonName
			if cycle == "annual" && canonNaira > 0 {
				res.BaseNaira = canonNaira * 11
			} else {
				res.BaseNaira = canonNaira
			}
		} else if db.GormDB == nil {
			return res, fmt.Errorf("database unavailable")
		} else {
			return res, fmt.Errorf("plan not found")
		}

	case "pack_entitlement":
		if appMod == "examspro" && db.GormDB != nil {
			var price, coins int
			var name string
			if err := db.GormDB.Table("coin_packs").Where("id = ?", input.ResourceID).Select("COALESCE(price, 0), COALESCE(coins, 0), COALESCE(name, '')").Row().Scan(&price, &coins, &name); err == nil && price > 0 {
				res.BaseNaira = float64(price)
				res.CoinsGranted = coins
				res.PackName = name
				break
			}
		}
		if db.GormDB != nil {
			var priceNaira float64
			if err := db.GormDB.Table("cls_study_packs").Where("id = ?", input.ResourceID).Select("price_ngn").Row().Scan(&priceNaira); err == nil && priceNaira > 0 {
				res.BaseNaira = priceNaira
				break
			}
		}
		if input.AmountNaira > 0 {
			res.BaseNaira = input.AmountNaira
		} else {
			return res, fmt.Errorf("pack pricing not found")
		}

	case "voice_topup":
		units := input.Units
		if units <= 0 {
			units = 100
		}
		// ₦35 per voice minute
		res.BaseNaira = float64(units) * 35.0

	case "ai_credits":
		units := input.Units
		if units <= 0 {
			units = 500
		}
		// ₦10 per AI credit
		res.BaseNaira = float64(units) * 10.0

	case "school_fee", "cohort_enrollment", "tutor_booking":
		if payType == "cohort_enrollment" {
			res.IncludeVatAndFee = false
		}
		if tenant := resolveCheckoutTenant(input.TenantID, r); tenant != nil {
			res.TenantID = tenant.ID
			res.PlatformFeePct = tenant.PlatformFeePercent
			mode, sub, sec, err := selectTenantSettlement(tenant, res.SecretKey)
			if err != nil {
				return res, err
			}
			res.SettlementMode = mode
			res.SubaccountCode = sub
			res.SecretKey = sec
		}
		if payType == "cohort_enrollment" && db.DB != nil && strings.TrimSpace(input.ResourceID) != "" {
			var priceNaira float64
			var durationWeeks int
			if err := db.DB.QueryRow("SELECT COALESCE(price, 0), COALESCE(duration_weeks, 12) FROM crs_cohorts WHERE id = $1", input.ResourceID).Scan(&priceNaira, &durationWeeks); err == nil {
				if priceNaira <= 0 {
					res.BaseNaira = 0
					break
				}
				if cycle == "monthly" && input.AmountNaira > 0 {
					divisor := durationWeeks / 4
					if divisor < 1 {
						divisor = 1
					}
					minMonthly := priceNaira / float64(divisor)
					if input.AmountNaira+1 >= minMonthly {
						res.BaseNaira = input.AmountNaira
					} else {
						res.BaseNaira = minMonthly
					}
				} else {
					res.BaseNaira = priceNaira
				}
				break
			}
		}
		if res.BaseNaira <= 0 {
			res.BaseNaira = input.AmountNaira
		}
		if res.BaseNaira < 0 {
			res.BaseNaira = 0
		}

	default:
		return res, fmt.Errorf("unsupported payment_type: %s", payType)
	}

	return res, nil
}

// HandleCheckoutQuote computes an authoritative server-side checkout breakdown without initializing Paystack.
// POST /api/v1/checkout/quote
func HandleCheckoutQuote(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	var input CheckoutSessionInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	resolved, err := resolveAuthoritativeCheckoutPricing(input, r)
	if err != nil {
		utils.JSONError(w, http.StatusBadRequest, err.Error())
		return
	}

	breakdown := services.ComputeCheckoutQuote(resolved.BaseNaira, resolved.DiscountPct, resolved.IncludeVatAndFee, resolved.PlatformFeePct)
	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":         true,
		"settlement_mode": resolved.SettlementMode,
		"breakdown":       breakdown,
	})
}

// HandleCreateCheckoutSession creates an idempotent central PaymentIntent and Paystack session.
// POST /api/v1/checkout/sessions
func HandleCreateCheckoutSession(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input CheckoutSessionInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	userID := resolveUserIDFromRequest(r)
	payType := strings.ToLower(strings.TrimSpace(input.PaymentType))
	appMod := strings.ToLower(strings.TrimSpace(input.AppModule))
	isOnboardingSub := (payType == "subscription" || payType == "") &&
		(appMod == "scholars_ng" || appMod == "familyhub" || appMod == "suite" || appMod == "coursespro") &&
		strings.TrimSpace(input.PayerEmail) != ""
	if userID == "" && payType != "school_fee" && !isOnboardingSub {
		utils.JSONError(w, http.StatusUnauthorized, "Authentication required")
		return
	}
	if strings.TrimSpace(input.TenantID) == "" {
		input.TenantID = strings.TrimSpace(r.Header.Get("X-Tenant-ID"))
	}

	payerEmail := strings.TrimSpace(strings.ToLower(input.PayerEmail))
	if payerEmail == "" && userID != "" && db.DB != nil {
		_ = db.DB.QueryRow("SELECT COALESCE(email, '') FROM users WHERE id = $1 LIMIT 1", userID).Scan(&payerEmail)
	}
	if userID == "" && payerEmail != "" && db.DB != nil {
		_ = db.DB.QueryRow("SELECT COALESCE(id, '') FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1", payerEmail).Scan(&userID)
	}
	if payerEmail == "" {
		utils.JSONError(w, http.StatusBadRequest, "payer_email is required")
		return
	}

	// Idempotency check
	if idemKey := strings.TrimSpace(input.IdempotencyKey); idemKey != "" && db.GormDB != nil {
		var existing models.PaymentIntent
		if db.GormDB.Where("idempotency_key = ? AND user_id = ? AND status = ?", idemKey, userID, "pending").First(&existing).Error == nil && existing.CheckoutURL != "" {
			utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
				"success":           true,
				"idempotent_replay": true,
				"intent_id":         existing.ID,
				"reference":         existing.Reference,
				"checkout_url":      existing.CheckoutURL,
				"authorization_url": existing.CheckoutURL,
				"access_code":       existing.ProviderAccessCode,
				"settlement_mode":   existing.SettlementMode,
				"breakdown": map[string]interface{}{
					"base_amount_kobo":  existing.BaseAmountKobo,
					"discount_kobo":     existing.DiscountKobo,
					"vat_kobo":          existing.VatKobo,
					"gateway_fee_kobo":  existing.GatewayFeeKobo,
					"platform_fee_kobo": existing.PlatformFeeKobo,
					"total_amount_kobo": existing.TotalAmountKobo,
					"currency":          existing.Currency,
				},
			})
			return
		}
	}

	resolved, err := resolveAuthoritativeCheckoutPricing(input, r)
	if err != nil {
		utils.JSONError(w, http.StatusBadRequest, err.Error())
		return
	}
	if resolved.TenantID != "" {
		input.TenantID = resolved.TenantID
	}

	breakdown := services.ComputeCheckoutQuote(resolved.BaseNaira, resolved.DiscountPct, resolved.IncludeVatAndFee, resolved.PlatformFeePct)
	reference := fmt.Sprintf("rp_pay_%s", strings.ReplaceAll(uuid.New().String(), "-", "")[:16])
	intentID := uuid.New().String()

	metaUnits := input.Units
	if resolved.CoinsGranted > 0 {
		metaUnits = resolved.CoinsGranted
	}
	metaBytes, _ := json.Marshal(map[string]interface{}{
		"intent_id":     intentID,
		"reference":     reference,
		"app_module":    strings.ToLower(strings.TrimSpace(input.AppModule)),
		"payment_type":  payType,
		"tenant_id":     input.TenantID,
		"user_id":       userID,
		"resource_id":   input.ResourceID,
		"billing_cycle": input.BillingCycle,
		"units":         metaUnits,
		"coins":         resolved.CoinsGranted,
		"pack_name":     resolved.PackName,
	})

	intent := models.PaymentIntent{
		ID:                intentID,
		Reference:         reference,
		IdempotencyKey:    strings.TrimSpace(input.IdempotencyKey),
		AppModule:         strings.ToLower(strings.TrimSpace(input.AppModule)),
		PaymentType:       payType,
		TenantID:          input.TenantID,
		UserID:            userID,
		PayerEmail:        payerEmail,
		ResourceID:        input.ResourceID,
		BillingCycle:      input.BillingCycle,
		DiscountCode:      strings.TrimSpace(input.DiscountCode),
		SettlementMode:    resolved.SettlementMode,
		SubaccountCode:    resolved.SubaccountCode,
		BaseAmountKobo:    breakdown.BaseAmountKobo,
		DiscountKobo:      breakdown.DiscountKobo,
		VatKobo:           breakdown.VatKobo,
		GatewayFeeKobo:    breakdown.GatewayFeeKobo,
		PlatformFeeKobo:   breakdown.PlatformFeeKobo,
		TotalAmountKobo:   breakdown.TotalAmountKobo,
		Currency:          "NGN",
		Provider:          "paystack",
		CallbackURL:       strings.TrimSpace(input.CallbackURL),
		Status:            "pending",
		FulfillmentStatus: "pending",
		MetadataJSON:      string(metaBytes),
	}

	// Referral wallet settlement (used by ExamsPRO shop)
	if input.PayWithWallet && breakdown.TotalAmountKobo > 0 && db.GormDB != nil {
		var totalFiat int64
		db.GormDB.Table("referrals").Where("referrer_id = ? AND status = ?", userID, "converted").Select("COALESCE(SUM(fiat_awarded), 0)").Row().Scan(&totalFiat)
		var withdrawnFiat int64
		db.GormDB.Table("withdrawals").Where("user_id = ? AND status IN ?", userID, []string{"pending", "approved", "completed"}).Select("COALESCE(SUM(amount_ngn), 0)").Row().Scan(&withdrawnFiat)
		availableBalance := float64(totalFiat - withdrawnFiat)
		totalNaira := float64(breakdown.TotalAmountKobo) / 100.0
		if availableBalance < totalNaira {
			utils.JSONError(w, http.StatusPaymentRequired, "Insufficient referral wallet balance")
			return
		}
		now := time.Now().UTC()
		if err := db.GormDB.Exec(
			"INSERT INTO withdrawals (id, user_id, amount_ngn, status, bank_name, account_number, account_name, created_at, updated_at) VALUES (?, ?, ?, 'completed', 'WALLET', 'PAYMENT', 'CHECKOUT PURCHASE', ?, ?)",
			uuid.New().String(), userID, int(totalNaira), now, now,
		).Error; err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to deduct referral wallet")
			return
		}
		intent.Provider = "wallet"
		if err := db.GormDB.Create(&intent).Error; err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to persist payment intent")
			return
		}
		settled, _ := FinalizePaymentIntent(reference, "wallet", breakdown.TotalAmountKobo, metaBytes)
		fulfillment := "fulfilled"
		if settled != nil {
			fulfillment = settled.FulfillmentStatus
		}
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
			"success":           true,
			"paid_with_wallet":  true,
			"paidWithWallet":    true,
			"message":           "Purchased successfully using referral wallet!",
			"intent_id":         intent.ID,
			"reference":         reference,
			"settlement_mode":   resolved.SettlementMode,
			"status":            "succeeded",
			"fulfillment":       fulfillment,
			"breakdown":         breakdown,
		})
		return
	}

	if db.GormDB != nil {
		if err := db.GormDB.Create(&intent).Error; err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to persist payment intent")
			return
		}
	}

	// Free / 100%-discounted bypass
	if breakdown.TotalAmountKobo <= 0 {
		settled, _ := FinalizePaymentIntent(reference, "", 0, metaBytes)
		cb := intent.CallbackURL
		if cb == "" {
			cb = "https://www.resultspro.ng/checkout/callback?reference=" + reference
		} else if strings.Contains(cb, "?") {
			cb += "&reference=" + reference
		} else {
			cb += "?reference=" + reference
		}
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
			"success":           true,
			"intent_id":         intent.ID,
			"reference":         reference,
			"checkout_url":      cb,
			"authorization_url": cb,
			"access_code":       "free",
			"settlement_mode":   resolved.SettlementMode,
			"status":            "succeeded",
			"fulfillment":       settled.FulfillmentStatus,
			"breakdown":         breakdown,
		})
		return
	}

	if resolved.SecretKey == "" {
		utils.JSONError(w, http.StatusInternalServerError, "Payment gateway not configured")
		return
	}

	callbackURL := intent.CallbackURL
	if callbackURL == "" {
		callbackURL = "https://www.resultspro.ng/checkout/callback"
	}

	var metaMap map[string]interface{}
	_ = json.Unmarshal(metaBytes, &metaMap)
	if metaMap == nil {
		metaMap = map[string]interface{}{}
	}

	requestedCurrency := strings.ToUpper(strings.TrimSpace(input.Currency))
	if requestedCurrency != "USD" {
		requestedCurrency = "NGN"
	}
	metaMap["requested_currency"] = requestedCurrency

	chargeAmount := int(breakdown.TotalAmountKobo)
	chargeCurrency := "NGN"
	if requestedCurrency == "USD" && strings.EqualFold(strings.TrimSpace(os.Getenv("PAYSTACK_ALLOW_USD")), "true") {
		usdRate := 1600.0
		if rawRate := strings.TrimSpace(os.Getenv("USD_NGN_RATE")); rawRate != "" {
			if parsed, err := strconv.ParseFloat(rawRate, 64); err == nil && parsed > 0 {
				usdRate = parsed
			}
		}
		totalNaira := float64(breakdown.TotalAmountKobo) / 100.0
		usdCents := int(math.Ceil((totalNaira / usdRate) * 100.0))
		if usdCents < 100 {
			usdCents = 100
		}
		chargeAmount = usdCents
		chargeCurrency = "USD"
		if intent.Currency != "USD" {
			intent.Currency = "USD"
			if db.GormDB != nil {
				_ = db.GormDB.Model(&intent).Update("currency", "USD").Error
			}
		}
	}

	paystack := services.NewPaystackClient(resolved.SecretKey)
	authURL, accessCode, psRef, err := paystack.InitializeTransactionWithCurrency(
		chargeAmount,
		chargeCurrency,
		payerEmail,
		reference,
		resolved.SubaccountCode,
		callbackURL,
		input.ForceCard,
		metaMap,
	)
	if err != nil {
		utils.JSONError(w, http.StatusBadGateway, "Gateway initialization failed: "+err.Error())
		return
	}

	if db.GormDB != nil {
		_ = db.GormDB.Model(&intent).Updates(map[string]interface{}{
			"provider_access_code": accessCode,
			"checkout_url":         authURL,
			"updated_at":           time.Now().UTC(),
		}).Error
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":           true,
		"intent_id":         intent.ID,
		"reference":         psRef,
		"checkout_url":      authURL,
		"authorization_url": authURL,
		"access_code":       accessCode,
		"settlement_mode":   resolved.SettlementMode,
		"currency":          chargeCurrency,
		"breakdown":         breakdown,
	})
}

// HandleGetOrVerifyCheckoutSession checks or verifies a PaymentIntent with Paystack idempotently.
// GET /api/v1/checkout/sessions/{reference} | POST /api/v1/checkout/sessions/{reference}/verify
func HandleGetOrVerifyCheckoutSession(w http.ResponseWriter, r *http.Request) {
	ref := strings.TrimSpace(r.PathValue("reference"))
	if ref == "" {
		ref = strings.TrimSpace(r.URL.Query().Get("reference"))
	}
	if ref == "" || db.GormDB == nil {
		utils.JSONError(w, http.StatusBadRequest, "reference is required")
		return
	}

	var intent models.PaymentIntent
	if err := db.GormDB.Where("reference = ?", ref).First(&intent).Error; err != nil {
		utils.JSONError(w, http.StatusNotFound, "Payment session not found")
		return
	}

	if intent.Status == "pending" {
		secretKey := strings.TrimSpace(os.Getenv("PAYSTACK_SECRET_KEY"))
		if intent.SettlementMode == "tenant_byo" && intent.TenantID != "" {
			if tenant := resolveCheckoutTenant(intent.TenantID, r); tenant != nil && strings.TrimSpace(tenant.PaystackSecretKey) != "" {
				secretKey = strings.TrimSpace(tenant.PaystackSecretKey)
			}
		}
		if secretKey != "" {
			paystack := services.NewPaystackClient(secretKey)
			if data, err := paystack.VerifyTransaction(ref); err == nil {
				psStatus, _ := data["status"].(string)
				if strings.EqualFold(psStatus, "success") {
					authCode := ""
					if authObj, ok := data["authorization"].(map[string]interface{}); ok {
						authCode, _ = authObj["authorization_code"].(string)
					}
					var paidKobo int64
					if amt, ok := data["amount"].(float64); ok {
						paidKobo = int64(amt)
					}
					raw, _ := json.Marshal(data)
					if updated, finErr := FinalizePaymentIntent(ref, authCode, paidKobo, raw); finErr == nil && updated != nil {
						intent = *updated
					}
				} else if strings.EqualFold(psStatus, "failed") {
					_ = db.GormDB.Model(&intent).Update("status", "failed").Error
					intent.Status = "failed"
				}
			}
		}
	}

	var meta struct {
		PackName string `json:"pack_name"`
		Coins    int    `json:"coins"`
	}
	_ = json.Unmarshal([]byte(intent.MetadataJSON), &meta)
	if meta.PackName == "" {
		meta.PackName = intent.ResourceID
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":  true,
		"intent":   intent,
		"packName": meta.PackName,
		"coins":    meta.Coins,
	})
}

// FinalizePaymentIntent atomically marks a PaymentIntent as succeeded, writes ledger entries,
// grants local entitlements, and enqueues outbox events for specialist services.
func FinalizePaymentIntent(reference string, authCode string, paidAmountKobo int64, rawPayload []byte) (*models.PaymentIntent, error) {
	if db.GormDB == nil {
		return nil, fmt.Errorf("database not initialized")
	}

	var intent models.PaymentIntent
	var outboxToDeliver *models.PaymentOutboxEvent

	err := db.GormDB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("reference = ?", reference).
			First(&intent).Error; err != nil {
			return err
		}

		if intent.Status == "succeeded" {
			return nil
		}

		now := time.Now().UTC()
		grossKobo := intent.TotalAmountKobo
		if paidAmountKobo > 0 {
			grossKobo = paidAmountKobo
		}

		intent.Status = "succeeded"
		intent.PaidAt = &now
		if strings.TrimSpace(authCode) != "" {
			intent.AuthorizationCode = strings.TrimSpace(authCode)
		}

		// Local fulfillment vs cross-service outbox dispatch
		targetService := specialistTargetForModule(intent.AppModule, intent.PaymentType)
		if targetService == "" {
			applyLocalEntitlementTx(tx, &intent)
			intent.FulfillmentStatus = "fulfilled"
		} else {
			intent.FulfillmentStatus = "retrying"
			evPayload, _ := json.Marshal(map[string]interface{}{
				"event_type":        "payment.succeeded",
				"payment_intent_id": intent.ID,
				"reference":         intent.Reference,
				"app_module":        intent.AppModule,
				"payment_type":      intent.PaymentType,
				"tenant_id":         intent.TenantID,
				"user_id":           intent.UserID,
				"payer_email":       intent.PayerEmail,
				"resource_id":       intent.ResourceID,
				"billing_cycle":     intent.BillingCycle,
				"amount_kobo":       grossKobo,
				"currency":          intent.Currency,
				"authorization_code": intent.AuthorizationCode,
				"paid_at":           now.Format(time.RFC3339),
			})
			ev := models.PaymentOutboxEvent{
				ID:              uuid.New().String(),
				PaymentIntentID: intent.ID,
				Reference:       intent.Reference,
				EventType:       "payment.succeeded",
				TargetService:   targetService,
				TargetURL:       services.ResolveSpecialistPaymentEndpoint(targetService),
				PayloadJSON:     string(evPayload),
				Status:          "pending",
				Attempts:        0,
				MaxAttempts:     5,
				NextRetryAt:     now,
			}
			if err := tx.Create(&ev).Error; err != nil {
				return err
			}
			outboxToDeliver = &ev
		}

		if err := tx.Save(&intent).Error; err != nil {
			return err
		}

		// Immutable ledger entry
		platformRev := grossKobo - intent.GatewayFeeKobo - intent.VatKobo
		tenantSettle := int64(0)
		if intent.SettlementMode == "tenant_subaccount" || intent.SettlementMode == "tenant_byo" {
			platformRev = intent.PlatformFeeKobo
			tenantSettle = grossKobo - intent.GatewayFeeKobo - intent.VatKobo - intent.PlatformFeeKobo
			if tenantSettle < 0 {
				tenantSettle = 0
			}
		}

		ledger := models.PaymentLedgerEntry{
			ID:                   uuid.New().String(),
			PaymentIntentID:      intent.ID,
			Reference:            intent.Reference,
			TenantID:             intent.TenantID,
			AppModule:            intent.AppModule,
			EntryType:            "charge",
			GrossKobo:            grossKobo,
			VatKobo:              intent.VatKobo,
			GatewayFeeKobo:       intent.GatewayFeeKobo,
			PlatformRevenueKobo:  platformRev,
			TenantSettlementKobo: tenantSettle,
			Currency:             intent.Currency,
		}
		if err := tx.Create(&ledger).Error; err != nil {
			return err
		}

		// Mirror into UserTransaction for existing admin summaries
		ut := models.UserTransaction{
			ID:        uuid.New().String(),
			TenantID:  intent.TenantID,
			UserID:    intent.UserID,
			Module:    intent.AppModule,
			ModuleRef: intent.ResourceID,
			Amount:    float64(grossKobo) / 100.0,
			Currency:  intent.Currency,
			Gateway:   "paystack",
			Reference: intent.Reference,
			Status:    "SUCCESS",
		}
		_ = tx.Where("reference = ?", intent.Reference).FirstOrCreate(&ut).Error

		// Best-effort agent commission accrual for referred school subscriptions
		if intent.TenantID != "" && grossKobo > 0 && (strings.EqualFold(intent.PaymentType, "subscription") || intent.PaymentType == "") {
			var referredByAgent string
			if tx.Raw("SELECT COALESCE(referred_by_agent_id, '') FROM tenants WHERE id = ? LIMIT 1", intent.TenantID).Scan(&referredByAgent).Error == nil && strings.TrimSpace(referredByAgent) != "" {
				var existingEarningID string
				if tx.Raw("SELECT id FROM agent_earnings WHERE agent_id = ? AND source_id = ? LIMIT 1", referredByAgent, intent.Reference).Scan(&existingEarningID).Error != nil || existingEarningID == "" {
					var rate float64 = 10.0
					var dbRate float64
					if tx.Raw("SELECT COALESCE(default_rate, 10.0) FROM agent_commissions WHERE agent_id = ? LIMIT 1", referredByAgent).Scan(&dbRate).Error == nil && dbRate > 0 {
						rate = dbRate
					}
					commissionNaira := (float64(grossKobo) / 100.0) * (rate / 100.0)
					if commissionNaira > 0 {
						_ = tx.Exec(
							"INSERT INTO agent_earnings (id, agent_id, tenant_id, amount, source_type, source_id, status, created_at) VALUES (?, ?, ?, ?, 'SUBSCRIPTION', ?, 'EARNED', ?)",
							uuid.New().String(), referredByAgent, intent.TenantID, commissionNaira, intent.Reference, now,
						).Error
					}
				}
			}
		}

		return nil
	})
	if err != nil {
		return nil, err
	}

	if outboxToDeliver != nil {
		if strings.EqualFold(intent.AppModule, "coursespro") && strings.EqualFold(intent.PaymentType, "cohort_enrollment") {
			syncCoursesProEnrollment(intent.UserID, intent.ResourceID, "SUCCESS", intent.AuthorizationCode, intent.BillingCycle)
		}
		go func(ev models.PaymentOutboxEvent) {
			if deliverErr := services.DeliverOutboxEvent(&ev); deliverErr != nil {
				log.Printf("[CentralCheckout] immediate outbox delivery deferred ref=%s err=%v", ev.Reference, deliverErr)
			}
		}(*outboxToDeliver)
	}

	return &intent, nil
}

func specialistTargetForModule(appModule, paymentType string) string {
	switch strings.ToLower(strings.TrimSpace(paymentType)) {
	case "school_fee":
		return "campuspro"
	case "tutor_booking":
		return "tutorspro"
	case "cohort_enrollment":
		return "coursespro"
	case "pack_entitlement":
		if strings.EqualFold(strings.TrimSpace(appModule), "classroompro") {
			return "classroompro"
		}
	}
	return ""
}

func applyLocalEntitlementTx(tx *gorm.DB, intent *models.PaymentIntent) {
	now := time.Now().UTC()
	var meta struct {
		Units int `json:"units"`
	}
	_ = json.Unmarshal([]byte(intent.MetadataJSON), &meta)

	switch intent.PaymentType {
	case "subscription":
		var plan models.Plan
		hasPlan := tx.Where("id = ? OR LOWER(name) = LOWER(?) OR LOWER(REPLACE(name, ' ', '_')) = LOWER(?)", intent.ResourceID, intent.ResourceID, intent.ResourceID).First(&plan).Error == nil
		resolvedPlanName := strings.ToUpper(strings.TrimSpace(intent.ResourceID))
		if hasPlan && strings.TrimSpace(plan.Name) != "" {
			resolvedPlanName = strings.ToUpper(strings.TrimSpace(plan.Name))
		}
		normalizedPlanKey := strings.ReplaceAll(resolvedPlanName, " ", "_")

		expires := now.AddDate(0, 1, 0)
		if strings.EqualFold(intent.BillingCycle, "annual") {
			expires = now.AddDate(1, 0, 0)
		}

		if normalizedPlanKey == "FAMILY_PLUS" && intent.UserID != "" {
			var existingSubID string
			if err := tx.Raw("SELECT id FROM user_subscriptions WHERE user_id = ? AND type = 'FAMILY' LIMIT 1", intent.UserID).Scan(&existingSubID).Error; err == nil && existingSubID != "" {
				tx.Exec("UPDATE user_subscriptions SET tier = 'FAMILY_PLUS', status = 'ACTIVE', expires_at = ?, updated_at = ? WHERE id = ?", expires, now, existingSubID)
			} else {
				tx.Exec(
					"INSERT INTO user_subscriptions (id, user_id, type, tier, status, expires_at, created_at, updated_at) VALUES (?, ?, 'FAMILY', 'FAMILY_PLUS', 'ACTIVE', ?, ?, ?)",
					uuid.New().String(), intent.UserID, expires, now, now,
				)
			}
			tx.Exec("UPDATE users SET is_premium = ?, premium_expires_at = ?, has_ican = ?, ican_plan = ?, ican_expires_at = ? WHERE id = ?", true, expires, true, "FAMILY_PLUS", expires, intent.UserID)
		} else if strings.EqualFold(intent.AppModule, "examspro") && hasPlan && intent.UserID != "" {
			if strings.HasPrefix(strings.ToUpper(plan.AccessLevel), "ICAN_") {
				tx.Exec("UPDATE users SET has_ican = ?, ican_plan = ?, ican_expires_at = ? WHERE id = ?", true, plan.AccessLevel, expires, intent.UserID)
			} else {
				tx.Exec("UPDATE users SET is_premium = ?, premium_expires_at = ? WHERE id = ?", true, expires, intent.UserID)
			}
		} else if intent.TenantID != "" && normalizedPlanKey != "" {
			tx.Exec("UPDATE tenants SET subscription_tier = ?, updated_at = ? WHERE id = ?", normalizedPlanKey, now, intent.TenantID)
		}

		if hasPlan && strings.EqualFold(intent.AppModule, "puzzlepro") && intent.TenantID != "" {
			renewal := expires.Format("2006-01-02")
			seats := plan.MaxStudents
			if seats <= 0 {
				seats = 500
			}
			subID := "sub_" + strings.ReplaceAll(intent.TenantID, "-", "")[:12]
			priceStr := fmt.Sprintf("₦%.0f/%s", float64(intent.TotalAmountKobo)/100.0, intent.BillingCycle)
			tx.Exec(`
				INSERT INTO puzzle_subscriptions (id, organisation_id, organisation_name, user_email, plan_name, status, seats, price, renewal_date)
				VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)
				ON CONFLICT (id) DO UPDATE SET plan_name = EXCLUDED.plan_name, status = 'active', seats = EXCLUDED.seats, price = EXCLUDED.price, renewal_date = EXCLUDED.renewal_date
			`, subID, intent.TenantID, intent.AppModule, intent.PayerEmail, plan.Name, seats, priceStr, renewal)
		}

	case "pack_entitlement":
		if strings.EqualFold(intent.AppModule, "examspro") {
			coins := meta.Units
			if coins <= 0 {
				var dbCoins int
				if tx.Table("coin_packs").Where("id = ?", intent.ResourceID).Select("COALESCE(coins, 0)").Row().Scan(&dbCoins) == nil && dbCoins > 0 {
					coins = dbCoins
				}
			}
			if coins <= 0 {
				coins = 100
			}
			tx.Exec("UPDATE users SET coin_balance = COALESCE(coin_balance, 0) + ? WHERE id = ?", coins, intent.UserID)
		} else {
			validUntil := now.AddDate(1, 0, 0)
			scope := "SINGLE"
			if intent.TenantID != "" {
				scope = "GROUP"
			}
			ent := models.SuitePackEntitlement{
				ID:          uuid.New().String(),
				AppModule:   intent.AppModule,
				PackID:      intent.ResourceID,
				Scope:       scope,
				StudentID:   intent.UserID,
				TenantID:    intent.TenantID,
				BuyerUserID: intent.UserID,
				GrantSource: "INDIVIDUAL_PURCHASE",
				ValidFrom:   now,
				ValidUntil:  &validUntil,
				Status:      "ACTIVE",
				PaymentRef:  intent.Reference,
			}
			_ = tx.Create(&ent).Error
		}

	case "voice_topup":
		mins := meta.Units
		if mins <= 0 {
			mins = 100
		}
		if intent.TenantID != "" {
			tx.Exec("UPDATE tenant_voice_wallets SET balance_minutes = COALESCE(balance_minutes, 0) + ?, updated_at = ? WHERE tenant_id = ?", mins, now, intent.TenantID)
		}

	case "ai_credits":
		units := meta.Units
		if units <= 0 {
			units = 500
		}
		if intent.TenantID != "" {
			tx.Exec("UPDATE tenant_ai_credits SET bonus_credits = COALESCE(bonus_credits, 0) + ?, updated_at = ? WHERE tenant_id = ?", units, now, intent.TenantID)
		}
	}
}

// HandleAdminListPaymentIntents lists central PaymentIntents for Super Admin finance & ops.
func HandleAdminListPaymentIntents(w http.ResponseWriter, r *http.Request) {
	if db.GormDB == nil {
		utils.JSONError(w, http.StatusInternalServerError, "Database unavailable")
		return
	}
	var intents []models.PaymentIntent
	q := db.GormDB.Order("created_at desc").Limit(100)
	if appMod := strings.TrimSpace(r.URL.Query().Get("app_module")); appMod != "" {
		q = q.Where("LOWER(app_module) = LOWER(?)", appMod)
	}
	if status := strings.TrimSpace(r.URL.Query().Get("status")); status != "" {
		q = q.Where("LOWER(status) = LOWER(?)", status)
	}
	if err := q.Find(&intents).Error; err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to list payment intents")
		return
	}
	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"intents": intents,
	})
}

// HandleAdminRefundPayment issues a Paystack refund and dispatches a payment.refunded outbox event if needed.
func HandleAdminRefundPayment(w http.ResponseWriter, r *http.Request) {
	ref := strings.TrimSpace(r.PathValue("reference"))
	if ref == "" || db.GormDB == nil {
		utils.JSONError(w, http.StatusBadRequest, "reference is required")
		return
	}
	var req struct {
		AmountKobo int64  `json:"amount_kobo"`
		Reason     string `json:"reason"`
	}
	_ = json.NewDecoder(r.Body).Decode(&req)

	var intent models.PaymentIntent
	if err := db.GormDB.Where("reference = ?", ref).First(&intent).Error; err != nil {
		utils.JSONError(w, http.StatusNotFound, "Payment intent not found")
		return
	}
	if intent.Status != "succeeded" {
		utils.JSONError(w, http.StatusBadRequest, "Only succeeded payments can be refunded")
		return
	}

	secretKey := strings.TrimSpace(os.Getenv("PAYSTACK_SECRET_KEY"))
	if intent.SettlementMode == "tenant_byo" && intent.TenantID != "" {
		if tenant := resolveCheckoutTenant(intent.TenantID, r); tenant != nil && strings.TrimSpace(tenant.PaystackSecretKey) != "" {
			secretKey = strings.TrimSpace(tenant.PaystackSecretKey)
		}
	}
	if secretKey == "" {
		utils.JSONError(w, http.StatusInternalServerError, "Gateway secret key unavailable")
		return
	}

	if _, err := services.NewPaystackClient(secretKey).RefundTransaction(ref, req.AmountKobo, req.Reason); err != nil {
		utils.JSONError(w, http.StatusBadGateway, "Paystack refund failed: "+err.Error())
		return
	}

	now := time.Now().UTC()
	_ = db.GormDB.Transaction(func(tx *gorm.DB) error {
		tx.Model(&intent).Updates(map[string]interface{}{"status": "refunded", "updated_at": now})
		tx.Exec("UPDATE suite_pack_entitlements SET status = 'REVOKED' WHERE payment_ref = ?", ref)
		targetService := specialistTargetForModule(intent.AppModule, intent.PaymentType)
		if targetService != "" {
			evPayload, _ := json.Marshal(map[string]interface{}{
				"event_type":        "payment.refunded",
				"payment_intent_id": intent.ID,
				"reference":         intent.Reference,
				"app_module":        intent.AppModule,
				"payment_type":      intent.PaymentType,
				"tenant_id":         intent.TenantID,
				"user_id":           intent.UserID,
				"resource_id":       intent.ResourceID,
			})
			ev := models.PaymentOutboxEvent{
				ID:              uuid.New().String(),
				PaymentIntentID: intent.ID,
				Reference:       intent.Reference,
				EventType:       "payment.refunded",
				TargetService:   targetService,
				TargetURL:       services.ResolveSpecialistPaymentEndpoint(targetService),
				PayloadJSON:     string(evPayload),
				Status:          "pending",
				MaxAttempts:     5,
				NextRetryAt:     now,
			}
			_ = tx.Create(&ev).Error
		}
		return nil
	})

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":   true,
		"reference": ref,
		"status":    "refunded",
	})
}

// HandleAdminRetryFulfillment replays pending/dead-letter outbox events for a PaymentIntent.
func HandleAdminRetryFulfillment(w http.ResponseWriter, r *http.Request) {
	ref := strings.TrimSpace(r.PathValue("reference"))
	if ref == "" || db.GormDB == nil {
		utils.JSONError(w, http.StatusBadRequest, "reference is required")
		return
	}
	var events []models.PaymentOutboxEvent
	if err := db.GormDB.Where("reference = ? AND status IN ?", ref, []string{"pending", "dead_letter"}).Find(&events).Error; err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to query outbox events")
		return
	}
	if len(events) == 0 {
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "message": "No pending or dead-letter outbox events"})
		return
	}

	delivered := 0
	for i := range events {
		events[i].Status = "pending"
		events[i].Attempts = 0
		if err := services.DeliverOutboxEvent(&events[i]); err == nil {
			delivered++
		}
	}
	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":   true,
		"retried":   len(events),
		"delivered": delivered,
	})
}

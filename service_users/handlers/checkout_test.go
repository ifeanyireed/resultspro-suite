package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/services"
	"service_users.resultspro.ng/utils"
)

func TestComputeCheckoutQuoteBreakdown(t *testing.T) {
	// Free plan
	free := services.ComputeCheckoutQuote(0, 0, true, 0)
	if free.TotalAmountKobo != 0 {
		t.Fatalf("expected 0 kobo for free plan, got %d", free.TotalAmountKobo)
	}

	// Standard 10,000 NGN with 10% discount -> 9,000 subtotal + 7.5% VAT + Paystack fee
	q := services.ComputeCheckoutQuote(10000, 10, true, 5)
	if q.BaseAmountKobo != 1000000 {
		t.Fatalf("expected base 1000000 kobo, got %d", q.BaseAmountKobo)
	}
	if q.DiscountKobo != 100000 {
		t.Fatalf("expected discount 100000 kobo, got %d", q.DiscountKobo)
	}
	if q.SubtotalKobo != 900000 {
		t.Fatalf("expected subtotal 900000 kobo, got %d", q.SubtotalKobo)
	}
	if q.VatKobo != 67500 {
		t.Fatalf("expected VAT 67500 kobo, got %d", q.VatKobo)
	}
	if q.PlatformFeeKobo != 45000 {
		t.Fatalf("expected 5%% platform fee 45000 kobo, got %d", q.PlatformFeeKobo)
	}
	if q.TotalAmountKobo <= q.SubtotalKobo+q.VatKobo {
		t.Fatalf("expected total (%d) > subtotal+vat (%d)", q.TotalAmountKobo, q.SubtotalKobo+q.VatKobo)
	}

	// High-value order hits Paystack 2,000 NGN fee cap
	high := services.ComputeCheckoutQuote(500000, 0, true, 0)
	if high.GatewayFeeKobo != 200000 {
		t.Fatalf("expected capped 200000 kobo gateway fee, got %d", high.GatewayFeeKobo)
	}
}

func TestInternalPaymentSignatureVerification(t *testing.T) {
	secret := "test-internal-secret"
	payload := []byte(`{"event_type":"payment.succeeded","reference":"rp_pay_123"}`)
	sig := services.SignInternalPaymentPayload(secret, payload)

	if !services.VerifyInternalPaymentSignature(secret, payload, sig) {
		t.Fatalf("expected valid HMAC signature to verify")
	}
	if services.VerifyInternalPaymentSignature(secret, []byte(`{"tampered":true}`), sig) {
		t.Fatalf("expected tampered payload to fail signature verification")
	}
	if services.VerifyInternalPaymentSignature("wrong-secret", payload, sig) {
		t.Fatalf("expected wrong secret to fail signature verification")
	}
}

func TestHandleCheckoutQuoteHTTP(t *testing.T) {
	body := []byte(`{"app_module":"voiceai","payment_type":"voice_topup","units":100}`)
	req := httptest.NewRequest(http.MethodPost, "/api/v1/checkout/quote", bytes.NewReader(body))
	w := httptest.NewRecorder()

	HandleCheckoutQuote(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", w.Code, w.Body.String())
	}
	var resp map[string]interface{}
	if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
		t.Fatalf("invalid json response: %v", err)
	}
	if resp["success"] != true {
		t.Fatalf("expected success=true, got %v", resp["success"])
	}

	badReq := httptest.NewRequest(http.MethodPost, "/api/v1/checkout/quote", bytes.NewReader([]byte(`{invalid`)))
	badW := httptest.NewRecorder()
	HandleCheckoutQuote(badW, badReq)
	if badW.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for malformed json, got %d", badW.Code)
	}
}

func TestHandleCreateCheckoutSessionRequiresAuth(t *testing.T) {
	body := []byte(`{"app_module":"puzzlepro","payment_type":"subscription","resource_id":"School Pro","payer_email":"admin@school.ng"}`)
	req := httptest.NewRequest(http.MethodPost, "/api/v1/checkout/sessions", bytes.NewReader(body))
	w := httptest.NewRecorder()

	HandleCreateCheckoutSession(w, req)
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 when unauthenticated, got %d", w.Code)
	}
}

func TestSelectTenantSettlement(t *testing.T) {
	defaultKey := "sk_test_platform_default"

	// 1. BYO Paystack with tenant secret key routes directly to tenant's key with no subaccount
	byoTenant := &models.Tenant{
		PaymentMode:       "byo_paystack",
		PaystackSecretKey: "sk_live_tenant_custom_123",
	}
	mode, sub, sec, err := selectTenantSettlement(byoTenant, defaultKey)
	if err != nil {
		t.Fatalf("unexpected error for configured BYO tenant: %v", err)
	}
	if mode != "tenant_byo" || sub != "" || sec != "sk_live_tenant_custom_123" {
		t.Fatalf("unexpected BYO result: mode=%s sub=%s sec=%s", mode, sub, sec)
	}

	// 2. BYO Paystack without secret key fails closed instead of falling back to platform key
	incompleteBYO := &models.Tenant{
		PaymentMode: "byo_paystack",
	}
	if _, _, _, err := selectTenantSettlement(incompleteBYO, defaultKey); err == nil {
		t.Fatalf("expected error when byo_paystack tenant is missing secret key")
	}

	// 3. Managed with subaccount routes via platform key + subaccount
	managedSub := &models.Tenant{
		PaymentMode:            "managed",
		PaystackSubaccountCode: "ACCT_sub_999",
	}
	mode, sub, sec, err = selectTenantSettlement(managedSub, defaultKey)
	if err != nil {
		t.Fatalf("unexpected error for managed subaccount tenant: %v", err)
	}
	if mode != "tenant_subaccount" || sub != "ACCT_sub_999" || sec != defaultKey {
		t.Fatalf("unexpected managed subaccount result: mode=%s sub=%s sec=%s", mode, sub, sec)
	}

	// 4. Managed without subaccount defaults to platform settlement
	mode, sub, sec, err = selectTenantSettlement(&models.Tenant{PaymentMode: "managed"}, defaultKey)
	if err != nil || mode != "platform" || sub != "" || sec != defaultKey {
		t.Fatalf("unexpected platform fallback result: mode=%s sub=%s sec=%s err=%v", mode, sub, sec, err)
	}
}

func TestOnboardingCanonicalPlanPricing(t *testing.T) {
	assertQuote := func(appMod, resourceID string, expectedKobo int64) {
		t.Helper()
		body, _ := json.Marshal(map[string]interface{}{
			"app_module":   appMod,
			"payment_type": "subscription",
			"resource_id":  resourceID,
			"amount":       1, // tampered client amount must be ignored
		})
		req := httptest.NewRequest(http.MethodPost, "/api/v1/checkout/quote", bytes.NewReader(body))
		w := httptest.NewRecorder()
		HandleCheckoutQuote(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("%s/%s expected 200, got %d: %s", appMod, resourceID, w.Code, w.Body.String())
		}
		var resp struct {
			Breakdown struct {
				BaseAmountKobo int64 `json:"base_amount_kobo"`
			} `json:"breakdown"`
		}
		if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
			t.Fatalf("invalid json: %v", err)
		}
		if resp.Breakdown.BaseAmountKobo != expectedKobo {
			t.Fatalf("%s/%s expected %d kobo, got %d", appMod, resourceID, expectedKobo, resp.Breakdown.BaseAmountKobo)
		}
	}

	assertQuote("suite", "SCHOOL_PRO", 6500000)
	assertQuote("suite", "FAMILY_PLUS", 500000)
	assertQuote("suite", "ENTERPRISE", 18000000)
	assertQuote("CoursesPRO", "ACADEMY_PLUS", 1500000)
	assertQuote("CoursesPRO", "ACADEMY_PRO", 3500000)
}

func TestCanonicalPlansCatalogAndLimitMapping(t *testing.T) {
	plans := services.CanonicalPlans()
	if len(plans) != 6 {
		t.Fatalf("expected 6 canonical plans, got %d", len(plans))
	}

	free := utils.SubHelper.GetPlanLimits("FREE")
	if free.MaxStudents != 500 || free.MaxTeachers != 50 || free.MaxCampuses != 1 || free.MonthlyAICredits != 100 {
		t.Fatalf("unexpected FREE limits: %+v", free)
	}

	fam := utils.SubHelper.GetPlanLimits("FAMILY PLUS")
	if fam.MaxStudents != 5 || fam.MonthlyAICredits != 100 {
		t.Fatalf("unexpected FAMILY PLUS limits: %+v", fam)
	}

	pro := utils.SubHelper.GetPlanLimits("SCHOOL PRO")
	if pro.MaxStudents != 2000 || pro.MaxTeachers != 300 || pro.MaxCampuses != 1 || pro.MonthlyAICredits != 1000 {
		t.Fatalf("unexpected SCHOOL PRO limits: %+v", pro)
	}

	acadPlus := utils.SubHelper.GetPlanLimits("ACADEMY PLUS")
	if acadPlus.MaxStudents != 500 || acadPlus.StorageGB != 0 || acadPlus.MaxFileSizeMB != 0 || acadPlus.MonthlyAICredits != 200 {
		t.Fatalf("unexpected ACADEMY PLUS limits: %+v", acadPlus)
	}

	acadPro := utils.SubHelper.GetPlanLimits("ACADEMY PRO")
	if acadPro.MaxStudents != 1000 || acadPro.StorageGB != 25 || acadPro.MaxFileSizeMB != 500 || acadPro.MonthlyAICredits != 500 {
		t.Fatalf("unexpected ACADEMY PRO limits: %+v", acadPro)
	}

	ent := utils.SubHelper.GetPlanLimits("ENTERPRISE")
	if ent.MaxStudents != 999999 || ent.MaxTeachers != 999999 || ent.MaxCampuses != 999999 || ent.MonthlyAICredits != 5000 {
		t.Fatalf("unexpected ENTERPRISE limits: %+v", ent)
	}
}

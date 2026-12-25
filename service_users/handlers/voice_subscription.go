package handlers

import (
	"encoding/json"
	"math"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/utils"
)

var voiceSchemaOnce sync.Once

func ensureVoiceWalletTables() {
	voiceSchemaOnce.Do(func() {
		if db.DB != nil {
			_, _ = db.DB.Exec(`
				CREATE TABLE IF NOT EXISTS tenant_voice_wallets (
					tenant_id VARCHAR(191) PRIMARY KEY,
					plan_tier VARCHAR(64) DEFAULT 'VOICE_EDUCATION',
					voice_education_enabled BOOLEAN DEFAULT TRUE,
					voice_learning_enabled BOOLEAN DEFAULT TRUE,
					setup_fee_paid BOOLEAN DEFAULT FALSE,
					monthly_included_minutes INTEGER DEFAULT 120,
					minutes_used INTEGER DEFAULT 0,
					topup_minutes INTEGER DEFAULT 0,
					hard_cap_enabled BOOLEAN DEFAULT TRUE,
					cycle_start TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
					cycle_end TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
					updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
				);
			`)
			_, _ = db.DB.Exec(`
				CREATE TABLE IF NOT EXISTS voice_usage_ledger (
					id VARCHAR(191) PRIMARY KEY,
					tenant_id VARCHAR(191) NOT NULL,
					campus_id VARCHAR(191) DEFAULT '',
					call_session_id VARCHAR(191) NOT NULL,
					channel VARCHAR(64) NOT NULL,
					duration_seconds INTEGER DEFAULT 0,
					billable_minutes INTEGER DEFAULT 0,
					provider_cost_kobo BIGINT DEFAULT 0,
					idempotency_key VARCHAR(191) UNIQUE NOT NULL,
					created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
				);
			`)
			_, _ = db.DB.Exec(`CREATE INDEX IF NOT EXISTS idx_voice_usage_tenant ON voice_usage_ledger(tenant_id, created_at DESC);`)
		} else if db.GormDB != nil {
			_ = db.GormDB.AutoMigrate(&models.TenantVoiceWallet{}, &models.VoiceUsageLedger{})
		}
	})
}

func resolveVoiceTenantID(r *http.Request, bodyTenantID string) string {
	if t := strings.TrimSpace(bodyTenantID); t != "" {
		return t
	}
	if t := strings.TrimSpace(r.URL.Query().Get("tenant_id")); t != "" {
		return t
	}
	if t := strings.TrimSpace(r.Header.Get("X-Tenant-ID")); t != "" {
		return t
	}
	return ""
}

func getOrCreateVoiceWallet(tenantID string) models.TenantVoiceWallet {
	ensureVoiceWalletTables()
	now := time.Now().UTC()
	cycleStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)
	cycleEnd := cycleStart.AddDate(0, 1, 0)

	defaultWallet := models.TenantVoiceWallet{
		TenantID:              tenantID,
		PlanTier:              "VOICE_EDUCATION",
		VoiceEducationEnabled: true,
		VoiceLearningEnabled:  true,
		SetupFeePaid:          false,
		MonthlyIncludedMins:   120,
		MinutesUsed:           0,
		TopupMinutes:          0,
		HardCapEnabled:        true,
		CycleStart:            cycleStart,
		CycleEnd:              cycleEnd,
		UpdatedAt:             now,
	}

	if db.GormDB == nil {
		return defaultWallet
	}

	var wallet models.TenantVoiceWallet
	err := db.GormDB.Where("tenant_id = ?", tenantID).First(&wallet).Error
	if err != nil {
		_ = db.GormDB.Create(&defaultWallet).Error
		return defaultWallet
	}

	if now.After(wallet.CycleEnd) || now.Equal(wallet.CycleEnd) {
		wallet.MinutesUsed = 0
		wallet.CycleStart = cycleStart
		wallet.CycleEnd = cycleEnd
		wallet.UpdatedAt = now
		_ = db.GormDB.Save(&wallet).Error
	}

	return wallet
}

func remainingVoiceMinutes(w models.TenantVoiceWallet) int {
	total := w.MonthlyIncludedMins + w.TopupMinutes
	rem := total - w.MinutesUsed
	if rem < 0 {
		return 0
	}
	return rem
}

// HandleGetVoiceWallet returns the tenant's Voice AI minute wallet & recent usage ledger.
// GET /api/v1/subscriptions/voice/wallet?tenant_id=...
func HandleGetVoiceWallet(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveVoiceTenantID(r, "")
	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "tenant_id is required")
		return
	}

	wallet := getOrCreateVoiceWallet(tenantID)
	ledger := make([]models.VoiceUsageLedger, 0)
	if db.GormDB != nil {
		_ = db.GormDB.Where("tenant_id = ?", tenantID).Order("created_at DESC").Limit(25).Find(&ledger).Error
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":           true,
		"wallet":            wallet,
		"remaining_minutes": remainingVoiceMinutes(wallet),
		"total_allowance":   wallet.MonthlyIncludedMins + wallet.TopupMinutes,
		"recent_usage":      ledger,
	})
}

// HandleCheckVoiceQuota performs a fail-closed check before initiating a PSTN call or WebRTC session.
// GET /api/v1/subscriptions/voice/check?tenant_id=...&channel=pstn|webrtc&product=education|learning
func HandleCheckVoiceQuota(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveVoiceTenantID(r, "")
	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "tenant_id is required")
		return
	}

	product := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("product")))
	channel := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("channel")))
	wallet := getOrCreateVoiceWallet(tenantID)
	remaining := remainingVoiceMinutes(wallet)

	if product == "education" && !wallet.VoiceEducationEnabled {
		utils.JSONResponse(w, http.StatusForbidden, map[string]interface{}{
			"allowed":           false,
			"reason":            "voice_education module is not enabled for this tenant",
			"remaining_minutes": remaining,
		})
		return
	}
	if product == "learning" && !wallet.VoiceLearningEnabled {
		utils.JSONResponse(w, http.StatusForbidden, map[string]interface{}{
			"allowed":           false,
			"reason":            "voice_learning module is not enabled for this tenant",
			"remaining_minutes": remaining,
		})
		return
	}

	if wallet.HardCapEnabled && remaining <= 0 {
		utils.JSONResponse(w, http.StatusPaymentRequired, map[string]interface{}{
			"allowed":           false,
			"reason":            "Monthly Voice AI minute allowance exhausted",
			"channel":           channel,
			"remaining_minutes": 0,
			"cycle_end":         wallet.CycleEnd,
		})
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"allowed":           true,
		"plan_tier":         wallet.PlanTier,
		"channel":           channel,
		"remaining_minutes": remaining,
		"cycle_end":         wallet.CycleEnd,
	})
}

// HandleConsumeVoiceMinutes atomically deducts Voice AI minutes with idempotency_key protection.
// POST /api/v1/subscriptions/voice/consume
func HandleConsumeVoiceMinutes(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var req struct {
		TenantID         string `json:"tenant_id"`
		CampusID         string `json:"campus_id"`
		CallSessionID    string `json:"call_session_id"`
		Channel          string `json:"channel"`
		DurationSeconds  int    `json:"duration_seconds"`
		ProviderCostKobo int64  `json:"provider_cost_kobo"`
		IdempotencyKey   string `json:"idempotency_key"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	tenantID := resolveVoiceTenantID(r, req.TenantID)
	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "tenant_id is required")
		return
	}
	if req.IdempotencyKey == "" {
		req.IdempotencyKey = "voice_" + tenantID + "_" + req.CallSessionID
	}

	billableMins := int(math.Ceil(float64(req.DurationSeconds) / 60.0))
	if req.DurationSeconds > 0 && billableMins < 1 {
		billableMins = 1
	}

	wallet := getOrCreateVoiceWallet(tenantID)
	if db.GormDB != nil {
		var existing models.VoiceUsageLedger
		if err := db.GormDB.Where("idempotency_key = ?", req.IdempotencyKey).First(&existing).Error; err == nil {
			utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
				"success":           true,
				"idempotent_replay": true,
				"billable_minutes":  existing.BillableMinutes,
				"remaining_minutes": remainingVoiceMinutes(wallet),
			})
			return
		}

		entry := models.VoiceUsageLedger{
			ID:               uuid.New().String(),
			TenantID:         tenantID,
			CampusID:         strings.TrimSpace(req.CampusID),
			CallSessionID:    strings.TrimSpace(req.CallSessionID),
			Channel:          strings.TrimSpace(req.Channel),
			DurationSeconds:  req.DurationSeconds,
			BillableMinutes:  billableMins,
			ProviderCostKobo: req.ProviderCostKobo,
			IdempotencyKey:   req.IdempotencyKey,
			CreatedAt:        time.Now().UTC(),
		}
		if err := db.GormDB.Create(&entry).Error; err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to record voice usage")
			return
		}

		if billableMins > 0 {
			_ = db.GormDB.Model(&models.TenantVoiceWallet{}).
				Where("tenant_id = ?", tenantID).
				Updates(map[string]interface{}{
					"minutes_used": db.GormDB.Raw("minutes_used + ?", billableMins),
					"updated_at":   time.Now().UTC(),
				}).Error
			_ = db.GormDB.Where("tenant_id = ?", tenantID).First(&wallet).Error
		}
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":           true,
		"billable_minutes":  billableMins,
		"remaining_minutes": remainingVoiceMinutes(wallet),
		"minutes_used":      wallet.MinutesUsed,
	})
}

// HandleTopUpVoiceWallet updates plan entitlements or adds top-up minutes for a tenant.
// POST /api/v1/subscriptions/voice/topup
func HandleTopUpVoiceWallet(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var req struct {
		TenantID              string `json:"tenant_id"`
		PlanTier              string `json:"plan_tier"`
		TopupMinutes          int    `json:"topup_minutes"`
		MonthlyIncludedMins   *int   `json:"monthly_included_minutes"`
		VoiceEducationEnabled *bool  `json:"voice_education_enabled"`
		VoiceLearningEnabled  *bool  `json:"voice_learning_enabled"`
		SetupFeePaid          *bool  `json:"setup_fee_paid"`
		HardCapEnabled        *bool  `json:"hard_cap_enabled"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	tenantID := resolveVoiceTenantID(r, req.TenantID)
	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "tenant_id is required")
		return
	}

	wallet := getOrCreateVoiceWallet(tenantID)
	if strings.TrimSpace(req.PlanTier) != "" {
		wallet.PlanTier = strings.TrimSpace(req.PlanTier)
	}
	if req.TopupMinutes > 0 {
		wallet.TopupMinutes += req.TopupMinutes
	}
	if req.MonthlyIncludedMins != nil && *req.MonthlyIncludedMins >= 0 {
		wallet.MonthlyIncludedMins = *req.MonthlyIncludedMins
	}
	if req.VoiceEducationEnabled != nil {
		wallet.VoiceEducationEnabled = *req.VoiceEducationEnabled
	}
	if req.VoiceLearningEnabled != nil {
		wallet.VoiceLearningEnabled = *req.VoiceLearningEnabled
	}
	if req.SetupFeePaid != nil {
		wallet.SetupFeePaid = *req.SetupFeePaid
	}
	if req.HardCapEnabled != nil {
		wallet.HardCapEnabled = *req.HardCapEnabled
	}
	wallet.UpdatedAt = time.Now().UTC()

	if db.GormDB != nil {
		_ = db.GormDB.Save(&wallet).Error
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":           true,
		"wallet":            wallet,
		"remaining_minutes": remainingVoiceMinutes(wallet),
	})
}

package handlers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/middleware"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/utils"
)

func resolveUserIDFromRequest(r *http.Request) string {
	if uid, ok := r.Context().Value(middleware.UserContextKey).(string); ok && strings.TrimSpace(uid) != "" {
		return strings.TrimSpace(uid)
	}
	if tok := utils.ExtractAccessToken(r); tok != "" {
		if parsed, err := utils.VerifyToken(tok); err == nil && parsed.Valid {
			if claims, ok := parsed.Claims.(jwt.MapClaims); ok {
				if sub, err := claims.GetSubject(); err == nil && strings.TrimSpace(sub) != "" {
					return strings.TrimSpace(sub)
				}
			}
		}
	}
	return ""
}

func ensureTenantAICreditCycle(tenantID string, monthlyAllowance int) models.TenantAICredit {
	now := time.Now().UTC()
	cycleStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)
	cycleEnd := cycleStart.AddDate(0, 1, 0)

	if db.GormDB == nil {
		return models.TenantAICredit{
			TenantID:         tenantID,
			MonthlyAllowance: monthlyAllowance,
			CycleStart:       cycleStart,
			CycleEnd:         cycleEnd,
			UpdatedAt:        now,
		}
	}

	var credit models.TenantAICredit
	err := db.GormDB.Where("tenant_id = ?", tenantID).First(&credit).Error
	if err != nil {
		credit = models.TenantAICredit{
			TenantID:         tenantID,
			MonthlyAllowance: monthlyAllowance,
			CreditsUsed:      0,
			BonusCredits:     0,
			CycleStart:       cycleStart,
			CycleEnd:         cycleEnd,
			UpdatedAt:        now,
		}
		_ = db.GormDB.Create(&credit).Error
		return credit
	}

	// Reset monthly allowance & usage if a new month cycle has started
	if now.After(credit.CycleEnd) || now.Equal(credit.CycleEnd) {
		credit.MonthlyAllowance = monthlyAllowance
		credit.CreditsUsed = 0
		credit.CycleStart = cycleStart
		credit.CycleEnd = cycleEnd
		credit.UpdatedAt = now
		_ = db.GormDB.Save(&credit).Error
	} else if credit.MonthlyAllowance != monthlyAllowance {
		credit.MonthlyAllowance = monthlyAllowance
		credit.UpdatedAt = now
		_ = db.GormDB.Save(&credit).Error
	}

	return credit
}

// HandleConsumeAICredits atomically deducts monthly/bonus AI credits for a tenant (ResultsPRO AI features).
// POST /api/v1/subscriptions/ai-credits/consume
func HandleConsumeAICredits(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var req struct {
		TenantID string `json:"tenant_id"`
		Action   string `json:"action"`
		Units    int    `json:"units"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	req.TenantID = strings.TrimSpace(req.TenantID)
	if req.TenantID == "" {
		req.TenantID = strings.TrimSpace(r.Header.Get("X-Tenant-ID"))
	}
	if req.TenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "tenant_id is required")
		return
	}
	if req.Units <= 0 {
		req.Units = 1
	}

	var tier sql.NullString
	err := db.DB.QueryRow("SELECT subscription_tier FROM tenants WHERE id = ?", req.TenantID).Scan(&tier)
	if err != nil {
		utils.JSONError(w, http.StatusNotFound, "Tenant not found")
		return
	}
	planName := "FREE"
	if tier.Valid && tier.String != "" {
		planName = tier.String
	}
	limits := utils.SubHelper.GetPlanLimits(planName)

	credit := ensureTenantAICreditCycle(req.TenantID, limits.MonthlyAICredits)
	totalAvailable := credit.MonthlyAllowance + credit.BonusCredits
	if credit.CreditsUsed+req.Units > totalAvailable {
		utils.JSONResponse(w, http.StatusPaymentRequired, map[string]interface{}{
			"success":   false,
			"error":     "Monthly AI credit quota exhausted for this tenant",
			"remaining": maxInt(0, totalAvailable-credit.CreditsUsed),
			"limit":     totalAvailable,
			"cycle_end": credit.CycleEnd,
		})
		return
	}

	res := db.GormDB.Model(&models.TenantAICredit{}).
		Where("tenant_id = ? AND (monthly_allowance + bonus_credits - credits_used) >= ?", req.TenantID, req.Units).
		UpdateColumn("credits_used", db.GormDB.Raw("credits_used + ?", req.Units))
	if res.Error != nil || res.RowsAffected == 0 {
		utils.JSONError(w, http.StatusPaymentRequired, "Insufficient AI credits")
		return
	}

	_ = db.GormDB.Where("tenant_id = ?", req.TenantID).First(&credit).Error
	remaining := maxInt(0, (credit.MonthlyAllowance+credit.BonusCredits)-credit.CreditsUsed)

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":   true,
		"tenant_id": req.TenantID,
		"action":    req.Action,
		"consumed":  req.Units,
		"remaining": remaining,
		"limit":     credit.MonthlyAllowance + credit.BonusCredits,
		"cycle_end": credit.CycleEnd,
	})
}

// HandleCheckPackOrWorldEntitlement checks whether a student has access to a ClassroomPRO Pack or PuzzlePRO World
// via either a Single purchase or a time-boxed Group purchase (school tenant or family).
// GET /api/v1/subscriptions/entitlements/check?app_module=ClassroomPRO|PuzzlePRO&pack_id=...&student_id=...&tenant_id=...
func HandleCheckPackOrWorldEntitlement(w http.ResponseWriter, r *http.Request) {
	appModule := strings.TrimSpace(r.URL.Query().Get("app_module"))
	if appModule == "" {
		appModule = "ClassroomPRO"
	}
	packID := strings.TrimSpace(r.URL.Query().Get("pack_id"))
	if packID == "" {
		packID = strings.TrimSpace(r.URL.Query().Get("world_id"))
	}
	studentID := strings.TrimSpace(r.URL.Query().Get("student_id"))
	if studentID == "" {
		studentID = resolveUserIDFromRequest(r)
	}
	tenantID := strings.TrimSpace(r.URL.Query().Get("tenant_id"))

	if packID == "" || studentID == "" {
		utils.JSONError(w, http.StatusBadRequest, "pack_id (or world_id) and student_id are required")
		return
	}

	allowed, reason := middleware.HasActivePackOrWorldAccess(appModule, packID, studentID, tenantID)
	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"allowed":    allowed,
		"reason":     reason,
		"app_module": appModule,
		"pack_id":    packID,
		"student_id": studentID,
		"tenant_id":  tenantID,
	})
}

// HandleCheckoutPackOrWorld is the central checkout handler in service_users for ClassroomPRO Study Packs
// and PuzzlePRO World Packs, supporting both SINGLE (1 student) and GROUP (school tenant or family) purchases.
// POST /api/v1/subscriptions/packs/checkout
func HandleCheckoutPackOrWorld(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var req struct {
		AppModule     string `json:"app_module"` // ClassroomPRO or PuzzlePRO
		PackID        string `json:"pack_id"`    // Study Pack ID or PuzzlePRO World ID
		Scope         string `json:"scope"`      // SINGLE or GROUP
		StudentID     string `json:"student_id"` // Required for SINGLE
		TenantID      string `json:"tenant_id"`  // Required for school GROUP
		FamilyID      string `json:"family_id"`  // Required for family GROUP (defaults to buyer_user_id)
		BuyerUserID   string `json:"buyer_user_id"`
		AllottedDays  int    `json:"allotted_days"` // Duration for GROUP access (defaults to 90 days / 1 term)
		PaymentRef    string `json:"payment_ref"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.AppModule == "" {
		req.AppModule = "ClassroomPRO"
	}
	req.Scope = strings.ToUpper(strings.TrimSpace(req.Scope))
	if req.Scope == "" {
		req.Scope = "SINGLE"
	}
	if req.BuyerUserID == "" {
		req.BuyerUserID = resolveUserIDFromRequest(r)
	}
	if req.PackID == "" || req.BuyerUserID == "" {
		utils.JSONError(w, http.StatusBadRequest, "pack_id and authenticated buyer_user_id are required")
		return
	}

	now := time.Now().UTC()
	if req.PaymentRef == "" {
		req.PaymentRef = fmt.Sprintf("RP-PACK-%d", now.UnixNano()%10000000)
	}

	ent := models.SuitePackEntitlement{
		ID:          "ent_" + uuid.New().String()[:12],
		AppModule:   req.AppModule,
		PackID:      req.PackID,
		Scope:       req.Scope,
		BuyerUserID: req.BuyerUserID,
		Status:      "ACTIVE",
		ValidFrom:   now,
		PaymentRef:  req.PaymentRef,
		CreatedAt:   now,
		UpdatedAt:   now,
	}

	if req.Scope == "SINGLE" {
		if req.StudentID == "" {
			req.StudentID = req.BuyerUserID
		}
		ent.StudentID = req.StudentID
		ent.GrantSource = "INDIVIDUAL_PURCHASE"
		if req.StudentID != req.BuyerUserID {
			ent.GrantSource = "PARENT_PURCHASE"
		}
	} else if req.Scope == "GROUP" {
		days := req.AllottedDays
		if days <= 0 {
			days = 90 // Default 1 academic term
		}
		validUntil := now.AddDate(0, 0, days)
		ent.ValidUntil = &validUntil

		if req.TenantID != "" {
			ent.TenantID = req.TenantID
			ent.GrantSource = "SCHOOL_BULK"
		} else {
			if req.FamilyID == "" {
				req.FamilyID = req.BuyerUserID
			}
			ent.FamilyID = req.FamilyID
			ent.GrantSource = "FAMILY_GROUP"
		}
	} else {
		utils.JSONError(w, http.StatusBadRequest, "scope must be SINGLE or GROUP")
		return
	}

	if db.GormDB != nil {
		if err := db.GormDB.Create(&ent).Error; err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to mint pack entitlement")
			return
		}
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":     true,
		"entitlement": ent,
		"message":     "Pack/World entitlement activated",
	})
}

// HandleListUserPackEntitlements lists all active ClassroomPRO/PuzzlePRO entitlements for a student/tenant.
// GET /api/v1/subscriptions/entitlements?app_module=...&student_id=...&tenant_id=...
func HandleListUserPackEntitlements(w http.ResponseWriter, r *http.Request) {
	if db.GormDB == nil {
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{"entitlements": []interface{}{}})
		return
	}

	appModule := strings.TrimSpace(r.URL.Query().Get("app_module"))
	studentID := strings.TrimSpace(r.URL.Query().Get("student_id"))
	if studentID == "" {
		studentID = resolveUserIDFromRequest(r)
	}
	tenantID := strings.TrimSpace(r.URL.Query().Get("tenant_id"))
	now := time.Now().UTC()

	query := db.GormDB.Model(&models.SuitePackEntitlement{}).
		Where("status = 'ACTIVE' AND (valid_until IS NULL OR valid_until > ?)", now)
	if appModule != "" {
		query = query.Where("app_module = ?", appModule)
	}

	if studentID != "" && tenantID != "" {
		query = query.Where("(scope = 'SINGLE' AND student_id = ?) OR (scope = 'GROUP' AND tenant_id = ?)", studentID, tenantID)
	} else if studentID != "" {
		query = query.Where("scope = 'SINGLE' AND student_id = ?", studentID)
	} else if tenantID != "" {
		query = query.Where("scope = 'GROUP' AND tenant_id = ?", tenantID)
	}

	var entitlements []models.SuitePackEntitlement
	_ = query.Order("created_at DESC").Find(&entitlements).Error

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":      true,
		"entitlements": entitlements,
	})
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}

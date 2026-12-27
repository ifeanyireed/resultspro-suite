package middleware

import (
	"context"
	"database/sql"
	"net/http"
	"strings"
	"time"

	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/utils"
)

const TenantSubscriptionContextKey contextKey = "tenant_subscription_info"

func resolveTenantIDFromRequest(r *http.Request, claims map[string]interface{}) string {
	if tid := strings.TrimSpace(r.Header.Get("X-Tenant-ID")); tid != "" {
		return tid
	}
	if tid := strings.TrimSpace(r.URL.Query().Get("tenant_id")); tid != "" {
		return tid
	}
	if claims != nil {
		if tid, ok := claims["tenant_id"].(string); ok && strings.TrimSpace(tid) != "" {
			return strings.TrimSpace(tid)
		}
	}
	return ""
}

func isPlatformAdminClaims(claims map[string]interface{}) bool {
	if claims == nil {
		return false
	}
	rolesRaw, ok := claims["roles"].([]interface{})
	if !ok {
		return false
	}
	for _, r := range rolesRaw {
		if s, ok := r.(string); ok {
			low := strings.ToLower(strings.TrimSpace(s))
			if low == "super-admin" || low == "super_admin" || low == "platform-admin" || low == "platform_admin" {
				return true
			}
		}
	}
	return false
}

func hasTenantAccess(userID, tenantID string) bool {
	var count int
	err := db.DB.QueryRow(
		"SELECT COUNT(*) FROM user_tenant_roles WHERE user_id = ? AND tenant_id = ? AND status = 'active'",
		userID, tenantID,
	).Scan(&count)
	return err == nil && count > 0
}

// RequireTenantSubscription verifies that:
// 1) the user is authenticated,
// 2) the user has active membership in the requested tenant (or is platform admin), and
// 3) the tenant's subscription is active and includes requiredFeature (if non-empty).
func RequireTenantSubscription(requiredFeature string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sub, claims, ok := authenticateRequest(w, r)
		if !ok {
			return
		}

		tenantID := resolveTenantIDFromRequest(r, claims)
		if tenantID == "" {
			utils.JSONError(w, http.StatusBadRequest, "tenant_id is required to access tenant content")
			return
		}

		if !isPlatformAdminClaims(claims) && !hasTenantAccess(sub, tenantID) {
			utils.JSONError(w, http.StatusForbidden, "Forbidden: user does not have active access to this tenant")
			return
		}

		var tier, expires sql.NullString
		err := db.DB.QueryRow("SELECT subscription_tier, subscription_expires_at FROM tenants WHERE id = ?", tenantID).Scan(&tier, &expires)
		if err != nil {
			utils.JSONError(w, http.StatusNotFound, "Tenant not found")
			return
		}

		planName := "FREE"
		if tier.Valid && strings.TrimSpace(tier.String) != "" {
			planName = strings.TrimSpace(tier.String)
		}

		if expires.Valid && expires.String != "" && !strings.EqualFold(planName, "FREE") && !strings.EqualFold(planName, "FREE_500") {
			if t, err := time.Parse("2006-01-02 15:04:05", expires.String); err == nil && time.Now().After(t) {
				utils.JSONError(w, http.StatusPaymentRequired, "Subscription expired: please renew your tenant plan")
				return
			}
		}

		limits := utils.SubHelper.GetPlanLimits(planName)
		if requiredFeature != "" {
			hasFeature := false
			for _, f := range limits.Features {
				if strings.EqualFold(f, requiredFeature) {
					hasFeature = true
					break
				}
			}
			if !hasFeature {
				utils.JSONError(w, http.StatusPaymentRequired, "Upgrade required: current plan does not include "+requiredFeature)
				return
			}
		}

		ctx := context.WithValue(r.Context(), UserContextKey, sub)
		ctx = context.WithValue(ctx, TenantSubscriptionContextKey, models.TenantSubscriptionInfo{
			TenantID:         tenantID,
			PlanName:         planName,
			Status:           "ACTIVE",
			MaxStudents:      limits.MaxStudents,
			MaxTeachers:      limits.MaxTeachers,
			MaxResults:       limits.MaxResultsPerTerm,
			MaxCampuses:      limits.MaxCampuses,
			MonthlyAICredits: limits.MonthlyAICredits,
			Features:         limits.Features,
		})
		next(w, r.WithContext(ctx))
	}
}

// HasActivePackOrWorldAccess checks whether studentID (within optional tenantID) has an active
// SINGLE entitlement or a valid time-boxed GROUP entitlement (school tenant or family) for packID.
func HasActivePackOrWorldAccess(appModule, packID, studentID, tenantID string) (bool, string) {
	if db.GormDB == nil || packID == "" || studentID == "" {
		return false, "MISSING_PARAMETERS"
	}

	now := time.Now().UTC()

	// 1. Single-student entitlement
	var singleCount int64
	db.GormDB.Model(&models.SuitePackEntitlement{}).
		Where("app_module = ? AND pack_id = ? AND scope = 'SINGLE' AND student_id = ? AND status = 'ACTIVE'", appModule, packID, studentID).
		Where("valid_until IS NULL OR valid_until > ?", now).
		Count(&singleCount)
	if singleCount > 0 {
		return true, "SINGLE_PACK_ENTITLEMENT"
	}

	// 2. School-tenant group entitlement (all students under tenantID during allotted time)
	if tenantID != "" && hasTenantAccess(studentID, tenantID) {
		var tenantGroupCount int64
		db.GormDB.Model(&models.SuitePackEntitlement{}).
			Where("app_module = ? AND pack_id = ? AND scope = 'GROUP' AND tenant_id = ? AND status = 'ACTIVE'", appModule, packID, tenantID).
			Where("valid_from <= ? AND (valid_until IS NULL OR valid_until > ?)", now, now).
			Count(&tenantGroupCount)
		if tenantGroupCount > 0 {
			return true, "TENANT_GROUP_ENTITLEMENT"
		}
	}

	// 3. Family group entitlement (any linked parent under family_relationships)
	var familyCount int64
	db.GormDB.Raw(`
		SELECT COUNT(*) FROM suite_pack_entitlements e
		INNER JOIN family_relationships fr ON fr.parent_user_id = e.family_id
		WHERE e.app_module = ? AND e.pack_id = ? AND e.scope = 'GROUP'
		  AND e.status = 'ACTIVE' AND fr.child_user_id = ?
		  AND e.valid_from <= ? AND (e.valid_until IS NULL OR e.valid_until > ?)
	`, appModule, packID, studentID, now, now).Scan(&familyCount)
	if familyCount > 0 {
		return true, "FAMILY_GROUP_ENTITLEMENT"
	}

	// 4. Active FAMILY_PLUS subscription (user directly or linked parent in family_relationships)
	if strings.EqualFold(appModule, "ClassroomPRO") || strings.EqualFold(appModule, "PuzzlePRO") {
		var familyPlusCount int64
		db.GormDB.Raw(`
			SELECT COUNT(*) FROM user_subscriptions us
			WHERE UPPER(REPLACE(us.tier, ' ', '_')) = 'FAMILY_PLUS'
			  AND UPPER(us.status) = 'ACTIVE'
			  AND (us.expires_at IS NULL OR us.expires_at > ?)
			  AND (
				us.user_id = ?
				OR us.user_id IN (
					SELECT fr.parent_user_id FROM family_relationships fr WHERE fr.child_user_id = ?
				)
			  )
		`, now, studentID, studentID).Scan(&familyPlusCount)
		if familyPlusCount > 0 {
			return true, "FAMILY_PLUS_SUBSCRIPTION"
		}
	}

	return false, "PACK_LOCKED_REQUIRES_PURCHASE"
}

// RequirePackOrWorldAccess enforces tenant/family membership and ClassroomPRO Pack or PuzzlePRO World access.
func RequirePackOrWorldAccess(appModule string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sub, claims, ok := authenticateRequest(w, r)
		if !ok {
			return
		}

		packID := strings.TrimSpace(r.URL.Query().Get("pack_id"))
		if packID == "" {
			packID = strings.TrimSpace(r.URL.Query().Get("world_id"))
		}
		if packID == "" {
			packID = strings.TrimSpace(r.Header.Get("X-Pack-ID"))
		}
		if packID == "" {
			utils.JSONError(w, http.StatusBadRequest, "pack_id or world_id is required")
			return
		}

		tenantID := resolveTenantIDFromRequest(r, claims)
		if tenantID != "" && !isPlatformAdminClaims(claims) && !hasTenantAccess(sub, tenantID) {
			utils.JSONError(w, http.StatusForbidden, "Forbidden: user does not have active access to this tenant")
			return
		}

		allowed, reason := HasActivePackOrWorldAccess(appModule, packID, sub, tenantID)
		if !allowed {
			utils.JSONError(w, http.StatusPaymentRequired, "Pack or World access requires purchase ("+reason+")")
			return
		}

		ctx := context.WithValue(r.Context(), UserContextKey, sub)
		next(w, r.WithContext(ctx))
	}
}

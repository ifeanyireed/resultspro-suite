package handlers

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/pquerna/otp/totp"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/utils"
)

func ensureRedisInitialized() {
	if utils.GlobalRedis == nil {
		utils.InitRedis()
	}
}

func generateRandomSSOCode() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return "sso_" + hex.EncodeToString(b), nil
}

// HandleCreateSSOCode issues a 60-second single-use Redis-backed SSO handoff code for the authenticated user.
// POST /api/v1/auth/sso-code
func HandleCreateSSOCode(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, err := utils.GetUserIDFromRequest(r)
	if err != nil || strings.TrimSpace(userID) == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	ensureRedisInitialized()
	code, err := generateRandomSSOCode()
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to generate SSO code")
		return
	}

	key := utils.GlobalRedis.BuildKey("users", "global", "sso_code", code)
	if err := utils.GlobalRedis.Set(context.Background(), key, userID, 60); err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to store SSO code")
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":    true,
		"code":       code,
		"expires_in": 60,
	})
}

// HandleExchangeSSOCode exchanges a single-use SSO code for a full user session.
// POST /api/v1/auth/sso-exchange
func HandleExchangeSSOCode(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		Code string `json:"code"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	code := strings.TrimSpace(input.Code)
	if code == "" || !strings.HasPrefix(code, "sso_") {
		utils.JSONError(w, http.StatusUnauthorized, "Invalid or expired SSO code")
		return
	}

	ensureRedisInitialized()
	key := utils.GlobalRedis.BuildKey("users", "global", "sso_code", code)
	userID, ok := utils.GlobalRedis.Get(context.Background(), key)
	if !ok || strings.TrimSpace(userID) == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Invalid or expired SSO code")
		return
	}

	// Single-use: delete immediately before establishing session
	_ = utils.GlobalRedis.Delete(context.Background(), key)

	resp, err := issueUserSession(w, r, userID, "")
	if err != nil {
		utils.JSONError(w, http.StatusUnauthorized, "Failed to establish session")
		return
	}

	utils.JSONResponse(w, http.StatusOK, resp)
}

type accountSubscriptionItem struct {
	ID                string `json:"id"`
	Source            string `json:"source"`
	AppModule         string `json:"app_module"`
	PlanName          string `json:"plan_name"`
	Status            string `json:"status"`
	BillingCycle      string `json:"billing_cycle,omitempty"`
	Price             string `json:"price,omitempty"`
	RenewalOrExpiryAt string `json:"renewal_or_expiry_at,omitempty"`
	TenantID          string `json:"tenant_id,omitempty"`
	TenantName        string `json:"tenant_name,omitempty"`
	CanCancel         bool   `json:"can_cancel"`
	CanManageBilling  bool   `json:"can_manage_billing"`
}

// HandleAccountOverview returns the authenticated user's profile, workspaces, cross-app subscriptions,
// payment history, and referral wallet summary, strictly scoped to the verified JWT subject.
// GET /api/v1/account/overview
func HandleAccountOverview(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, err := utils.GetUserIDFromRequest(r)
	if err != nil || strings.TrimSpace(userID) == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	if db.DB == nil {
		utils.JSONError(w, http.StatusInternalServerError, "Database unavailable")
		return
	}

	var (
		email, accountStatus                     string
		fullName, phone, sex, address, avatarURL sql.NullString
		dob                                      sql.NullString
		mfaEnabled, isPremium, hasIcan           bool
		premiumExpiresAt, icanExpiresAt          sql.NullTime
		icanPlan, referralCode                   sql.NullString
		coinBalance                              int
		createdAt                                sql.NullTime
	)

	err = db.DB.QueryRow(`
		SELECT email, COALESCE(full_name, ''), COALESCE(phone, ''), COALESCE(sex, ''),
		       COALESCE(CAST(date_of_birth AS TEXT), ''), COALESCE(address, ''), COALESCE(avatar_url, ''),
		       COALESCE(account_status, 'active'), COALESCE(mfa_enabled, false),
		       COALESCE(is_premium, false), premium_expires_at,
		       COALESCE(has_ican, false), COALESCE(ican_plan, ''), ican_expires_at,
		       COALESCE(coin_balance, 0), COALESCE(referral_code, ''), created_at
		FROM public.users
		WHERE id = ? AND deleted_at IS NULL`, userID).
		Scan(
			&email, &fullName, &phone, &sex, &dob, &address, &avatarURL,
			&accountStatus, &mfaEnabled,
			&isPremium, &premiumExpiresAt,
			&hasIcan, &icanPlan, &icanExpiresAt,
			&coinBalance, &referralCode, &createdAt,
		)
	if err == sql.ErrNoRows {
		utils.JSONError(w, http.StatusNotFound, "User not found")
		return
	}
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to load account profile")
		return
	}

	profile := map[string]interface{}{
		"id":             userID,
		"email":          email,
		"full_name":      fullName.String,
		"phone":          phone.String,
		"sex":            sex.String,
		"date_of_birth":  dob.String,
		"address":        address.String,
		"avatar_url":     avatarURL.String,
		"account_status": accountStatus,
		"mfa_enabled":    mfaEnabled,
		"referral_code":  referralCode.String,
		"coin_balance":   coinBalance,
		"created_at":     "",
	}
	if createdAt.Valid {
		profile["created_at"] = createdAt.Time.UTC().Format(time.RFC3339)
	}

	// 1. Workspaces & Tenant Memberships
	workspaces := make([]map[string]interface{}, 0)
	subscriptions := make([]accountSubscriptionItem, 0)

	if rows, qErr := db.DB.Query(`
		SELECT ur.tenant_id, COALESCE(t.name, ''), COALESCE(t.slug, ''), COALESCE(t.subscription_tier, ''), ur.role
		FROM user_tenant_roles ur
		LEFT JOIN tenants t ON ur.tenant_id = t.id
		WHERE ur.user_id = ? AND ur.status = 'active'`, userID); qErr == nil {
		defer rows.Close()
		seenTenantBilling := make(map[string]bool)
		for rows.Next() {
			var tID, tName, tSlug, tTier, role string
			if rows.Scan(&tID, &tName, &tSlug, &tTier, &role) == nil {
				lowerRole := strings.ToLower(strings.TrimSpace(role))
				isAdmin := lowerRole == "admin" || lowerRole == "school-admin" || lowerRole == "tenant-admin" || lowerRole == "owner" || lowerRole == "super-admin" || lowerRole == "platform-admin"
				workspaces = append(workspaces, map[string]interface{}{
					"tenant_id":         tID,
					"tenant_name":       tName,
					"slug":              tSlug,
					"subscription_tier": tTier,
					"role":              role,
					"is_admin":          isAdmin,
				})
				if isAdmin && tID != "" && tTier != "" && !seenTenantBilling[tID] {
					seenTenantBilling[tID] = true
					subscriptions = append(subscriptions, accountSubscriptionItem{
						ID:               "tenant_" + tID,
						Source:           "tenant_tier",
						AppModule:        "scholars_ng",
						PlanName:         tTier,
						Status:           "active",
						TenantID:         tID,
						TenantName:       tName,
						CanCancel:        false,
						CanManageBilling: true,
					})
				}
			}
		}
	}

	// 2. ExamsPRO personal subscriptions
	if isPremium {
		exp := ""
		if premiumExpiresAt.Valid {
			exp = premiumExpiresAt.Time.UTC().Format("2006-01-02")
		}
		subscriptions = append(subscriptions, accountSubscriptionItem{
			ID:                "examspro_premium",
			Source:            "examspro_user",
			AppModule:         "examspro",
			PlanName:          "ExamsPRO Premium",
			Status:            "active",
			BillingCycle:      "monthly",
			RenewalOrExpiryAt: exp,
			CanCancel:         false,
			CanManageBilling:  true,
		})
	}
	if hasIcan {
		exp := ""
		if icanExpiresAt.Valid {
			exp = icanExpiresAt.Time.UTC().Format("2006-01-02")
		}
		planLabel := icanPlan.String
		if planLabel == "" {
			planLabel = "ICAN Access"
		}
		subscriptions = append(subscriptions, accountSubscriptionItem{
			ID:                "examspro_ican",
			Source:            "examspro_user",
			AppModule:         "examspro",
			PlanName:          planLabel,
			Status:            "active",
			RenewalOrExpiryAt: exp,
			CanCancel:         false,
			CanManageBilling:  true,
		})
	}

	// 2b. Personal / Family Subscriptions (e.g. FAMILY PLUS)
	if rows, qErr := db.DB.Query(`
		SELECT id, COALESCE(type, 'FAMILY'), COALESCE(tier, ''), COALESCE(status, 'ACTIVE'), expires_at
		FROM user_subscriptions
		WHERE user_id = ?
		ORDER BY created_at DESC LIMIT 20`, userID); qErr == nil {
		defer rows.Close()
		for rows.Next() {
			var id, subType, tier, status string
			var expiresAt sql.NullString
			if rows.Scan(&id, &subType, &tier, &status, &expiresAt) == nil {
				exp := ""
				if expiresAt.Valid && len(expiresAt.String) >= 10 {
					exp = expiresAt.String[:10]
				}
				planLabel := strings.ReplaceAll(strings.TrimSpace(tier), "_", " ")
				if planLabel == "" {
					planLabel = subType
				}
				subscriptions = append(subscriptions, accountSubscriptionItem{
					ID:                id,
					Source:            "user_subscription",
					AppModule:         "suite",
					PlanName:          planLabel,
					Status:            strings.ToLower(status),
					RenewalOrExpiryAt: exp,
					CanCancel:         strings.EqualFold(status, "ACTIVE"),
					CanManageBilling:  true,
				})
			}
		}
	}

	// 3. Suite Pack Entitlements (ClassroomPRO, TutorsPRO, etc.)
	if rows, qErr := db.DB.Query(`
		SELECT id, COALESCE(app_module, ''), COALESCE(pack_id, ''), COALESCE(status, 'ACTIVE'), valid_until
		FROM suite_pack_entitlements
		WHERE buyer_user_id = ? OR student_id = ?
		ORDER BY created_at DESC LIMIT 50`, userID, userID); qErr == nil {
		defer rows.Close()
		for rows.Next() {
			var id, mod, packID, status string
			var validUntil sql.NullTime
			if rows.Scan(&id, &mod, &packID, &status, &validUntil) == nil {
				exp := ""
				if validUntil.Valid {
					exp = validUntil.Time.UTC().Format("2006-01-02")
				}
				subscriptions = append(subscriptions, accountSubscriptionItem{
					ID:                id,
					Source:            "suite_pack",
					AppModule:         mod,
					PlanName:          packID,
					Status:            strings.ToLower(status),
					RenewalOrExpiryAt: exp,
					CanCancel:         strings.EqualFold(status, "ACTIVE"),
					CanManageBilling:  true,
				})
			}
		}
	}

	// 4. PuzzlePRO Subscriptions
	if rows, qErr := db.DB.Query(`
		SELECT id, COALESCE(organisation_id, ''), COALESCE(organisation_name, ''), COALESCE(plan_name, ''), COALESCE(status, ''), COALESCE(price, ''), COALESCE(renewal_date, '')
		FROM puzzle_subscriptions
		WHERE LOWER(user_email) = LOWER(?)
		ORDER BY created_at DESC LIMIT 20`, email); qErr == nil {
		defer rows.Close()
		for rows.Next() {
			var id, orgID, orgName, planName, status, price, renewalDate string
			if rows.Scan(&id, &orgID, &orgName, &planName, &status, &price, &renewalDate) == nil {
				subscriptions = append(subscriptions, accountSubscriptionItem{
					ID:                id,
					Source:            "puzzle_subscription",
					AppModule:         "puzzlepro",
					PlanName:          planName,
					Status:            strings.ToLower(status),
					Price:             price,
					RenewalOrExpiryAt: renewalDate,
					TenantID:          orgID,
					TenantName:        orgName,
					CanCancel:         strings.EqualFold(status, "active") || strings.EqualFold(status, "trialing"),
					CanManageBilling:  true,
				})
			}
		}
	}

	// 5. CoursesPRO Cohort Enrollments (if table present in shared DB)
	if rows, qErr := db.DB.Query(`
		SELECT e.id, COALESCE(c.title, e.cohort_id), COALESCE(e.plan_type, 'upfront'), COALESCE(e.payment_status, ''), COALESCE(e.status, ''), COALESCE(e.billing_cycle, ''), e.next_billing_date, COALESCE(e.tenant_id, '')
		FROM crs_enrollments e
		LEFT JOIN crs_cohorts c ON e.cohort_id = c.id
		WHERE e.user_id = ?
		ORDER BY e.enrolled_at DESC LIMIT 25`, userID); qErr == nil {
		defer rows.Close()
		for rows.Next() {
			var id, title, planType, payStatus, status, cycle, tID string
			var nextBill sql.NullTime
			if rows.Scan(&id, &title, &planType, &payStatus, &status, &cycle, &nextBill, &tID) == nil {
				nextStr := ""
				if nextBill.Valid {
					nextStr = nextBill.Time.UTC().Format("2006-01-02")
				}
				subscriptions = append(subscriptions, accountSubscriptionItem{
					ID:                id,
					Source:            "coursespro_enrollment",
					AppModule:         "coursespro",
					PlanName:          title + " (" + planType + ")",
					Status:            strings.ToLower(status),
					BillingCycle:      cycle,
					RenewalOrExpiryAt: nextStr,
					TenantID:          tID,
					CanCancel:         false,
					CanManageBilling:  true,
				})
			}
		}
	}

	// 6. Central Payment Intents
	payments := make([]models.PaymentIntent, 0)
	if db.GormDB != nil {
		_ = db.GormDB.Where("user_id = ?", userID).Order("created_at desc").Limit(50).Find(&payments).Error
	}

	// 7. Referral Wallet Summary
	var totalEarned, totalWithdrawn int64
	if db.GormDB != nil {
		db.GormDB.Table("referrals").Where("referrer_id = ? AND status = ?", userID, "converted").Select("COALESCE(SUM(fiat_awarded), 0)").Row().Scan(&totalEarned)
		db.GormDB.Table("withdrawals").Where("user_id = ? AND status IN ?", userID, []string{"pending", "approved", "completed"}).Select("COALESCE(SUM(amount_ngn), 0)").Row().Scan(&totalWithdrawn)
	}
	avail := totalEarned - totalWithdrawn
	if avail < 0 {
		avail = 0
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":       true,
		"profile":       profile,
		"workspaces":    workspaces,
		"subscriptions": subscriptions,
		"payments":      payments,
		"wallet": map[string]interface{}{
			"total_earned_ngn":      totalEarned,
			"total_withdrawn_ngn":   totalWithdrawn,
			"available_balance_ngn": avail,
			"coin_balance":          coinBalance,
		},
	})
}

// HandleCancelAccountSubscription performs step-up verified cancellation of a user-owned subscription.
// POST /api/v1/account/subscriptions/cancel
func HandleCancelAccountSubscription(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, err := utils.GetUserIDFromRequest(r)
	if err != nil || strings.TrimSpace(userID) == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	if db.DB == nil {
		utils.JSONError(w, http.StatusInternalServerError, "Database unavailable")
		return
	}

	var input struct {
		SubscriptionID string `json:"subscription_id"`
		Source         string `json:"source"`
		Password       string `json:"password"`
		MFACode        string `json:"mfa_code"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}
	if strings.TrimSpace(input.SubscriptionID) == "" || strings.TrimSpace(input.Source) == "" {
		utils.JSONError(w, http.StatusBadRequest, "subscription_id and source are required")
		return
	}

	// Step-up authentication: verify TOTP if MFA is active, otherwise verify password if set
	var passwordHash, mfaSecret sql.NullString
	var mfaEnabled bool
	var email string
	if err := db.DB.QueryRow(`
		SELECT email, password_hash, COALESCE(mfa_enabled, false), mfa_secret
		FROM public.users WHERE id = ? AND deleted_at IS NULL`, userID).
		Scan(&email, &passwordHash, &mfaEnabled, &mfaSecret); err != nil {
		utils.JSONError(w, http.StatusNotFound, "User not found")
		return
	}

	if mfaEnabled {
		if strings.TrimSpace(input.MFACode) == "" || !mfaSecret.Valid || !totp.Validate(strings.TrimSpace(input.MFACode), mfaSecret.String) {
			utils.JSONError(w, http.StatusUnauthorized, "Valid 6-digit MFA code is required to cancel a subscription")
			return
		}
	} else if passwordHash.Valid && strings.TrimSpace(passwordHash.String) != "" {
		if strings.TrimSpace(input.Password) == "" || !utils.CheckPasswordHash(input.Password, passwordHash.String) {
			utils.JSONError(w, http.StatusUnauthorized, "Current password is required to cancel a subscription")
			return
		}
	}

	var affected int64
	switch strings.ToLower(strings.TrimSpace(input.Source)) {
	case "suite_pack":
		res, execErr := db.DB.Exec(
			"UPDATE suite_pack_entitlements SET status = 'CANCELLED' WHERE id = ? AND (buyer_user_id = ? OR student_id = ?)",
			input.SubscriptionID, userID, userID,
		)
		if execErr != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to cancel subscription")
			return
		}
		affected, _ = res.RowsAffected()
	case "puzzle_subscription":
		res, execErr := db.DB.Exec(
			"UPDATE puzzle_subscriptions SET status = 'cancelled' WHERE id = ? AND LOWER(user_email) = LOWER(?)",
			input.SubscriptionID, email,
		)
		if execErr != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to cancel subscription")
			return
		}
		affected, _ = res.RowsAffected()
	case "user_subscription":
		res, execErr := db.DB.Exec(
			"UPDATE user_subscriptions SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?",
			input.SubscriptionID, userID,
		)
		if execErr != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to cancel subscription")
			return
		}
		affected, _ = res.RowsAffected()
	default:
		utils.JSONError(w, http.StatusBadRequest, "This subscription type cannot be cancelled self-service")
		return
	}

	if affected == 0 {
		utils.JSONError(w, http.StatusNotFound, "Subscription not found for this account")
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "Subscription cancelled",
	})
}

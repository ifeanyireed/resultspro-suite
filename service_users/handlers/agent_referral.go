package handlers

import (
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/utils"
)

var referralSlugCleanRe = regexp.MustCompile(`[^a-z0-9-]+`)

// NormalizeReferralCode cleans user-entered referral codes, ref/ prefixes, or full URLs.
func NormalizeReferralCode(raw string) string {
	s := strings.TrimSpace(raw)
	if s == "" {
		return ""
	}
	if idx := strings.IndexAny(s, "?#"); idx >= 0 {
		s = s[:idx]
	}
	s = strings.TrimSpace(s)
	lower := strings.ToLower(s)
	for _, prefix := range []string{"https://", "http://"} {
		if strings.HasPrefix(lower, prefix) {
			s = s[len(prefix):]
			lower = strings.ToLower(s)
		}
	}
	if strings.HasPrefix(lower, "www.") {
		s = s[4:]
		lower = strings.ToLower(s)
	}
	for _, host := range []string{"resultspro.ng/", "scholars.ng/", "app.resultspro.ng/"} {
		if strings.HasPrefix(lower, host) {
			s = s[len(host):]
			lower = strings.ToLower(s)
		}
	}
	s = strings.Trim(s, "/")
	lower = strings.ToLower(s)
	if strings.HasPrefix(lower, "ref/") {
		s = s[4:]
	}
	return strings.Trim(s, "/")
}

func sanitizeReferralSlug(raw string) string {
	cleaned := strings.ToLower(NormalizeReferralCode(raw))
	cleaned = referralSlugCleanRe.ReplaceAllString(cleaned, "-")
	cleaned = strings.Trim(cleaned, "-")
	if len(cleaned) > 48 {
		cleaned = strings.Trim(cleaned[:48], "-")
	}
	return cleaned
}

// ResolveAgentOrUserByReferralCode looks up a user or agent by users.referral_code or agent_commissions.referral_slug.
func ResolveAgentOrUserByReferralCode(rawCode string) (userID string, displayCode string, fullName string, err error) {
	code := NormalizeReferralCode(rawCode)
	if code == "" || db.DB == nil {
		return "", "", "", sql.ErrNoRows
	}

	var uID, uCode, uName sql.NullString
	qErr := db.DB.QueryRow(`
		SELECT id, COALESCE(referral_code, ''), COALESCE(full_name, '')
		FROM users
		WHERE LOWER(referral_code) = LOWER(?) AND deleted_at IS NULL
		LIMIT 1
	`, code).Scan(&uID, &uCode, &uName)
	if qErr == nil && uID.Valid && strings.TrimSpace(uID.String) != "" {
		disp := strings.TrimSpace(uCode.String)
		if disp == "" {
			disp = code
		}
		return uID.String, disp, strings.TrimSpace(uName.String), nil
	}

	var agID, agSlug, agFallbackCode, agName sql.NullString
	qErr = db.DB.QueryRow(`
		SELECT ac.agent_id, COALESCE(ac.referral_slug, ''), COALESCE(u.referral_code, ''), COALESCE(u.full_name, '')
		FROM agent_commissions ac
		LEFT JOIN users u ON u.id = ac.agent_id
		WHERE LOWER(ac.referral_slug) = LOWER(?)
		LIMIT 1
	`, code).Scan(&agID, &agSlug, &agFallbackCode, &agName)
	if qErr == nil && agID.Valid && strings.TrimSpace(agID.String) != "" {
		disp := strings.TrimSpace(agSlug.String)
		if disp == "" {
			disp = strings.TrimSpace(agFallbackCode.String)
		}
		if disp == "" {
			disp = code
		}
		return agID.String, disp, strings.TrimSpace(agName.String), nil
	}

	if qErr != nil {
		return "", "", "", qErr
	}
	return "", "", "", sql.ErrNoRows
}

func upsertAgentCommissionProfile(agentID, referralSlug, bankName, accountNumber, accountName string, rate float64) error {
	now := time.Now().UTC().Format("2006-01-02 15:04:05")
	if rate <= 0 {
		rate = 10.0
	}
	res, err := db.DB.Exec(`
		UPDATE agent_commissions
		SET referral_slug = COALESCE(NULLIF(?, ''), referral_slug),
		    bank_name = COALESCE(NULLIF(?, ''), bank_name),
		    account_number = COALESCE(NULLIF(?, ''), account_number),
		    account_name = COALESCE(NULLIF(?, ''), account_name),
		    updated_at = ?
		WHERE agent_id = ?
	`, referralSlug, bankName, accountNumber, accountName, now, agentID)
	if err == nil {
		if affected, _ := res.RowsAffected(); affected > 0 {
			return nil
		}
	}

	_, err = db.DB.Exec(`
		INSERT INTO agent_commissions (agent_id, default_rate, referral_slug, bank_name, account_number, account_name, created_at, updated_at)
		VALUES (?, ?, NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''), ?, ?)
	`, agentID, rate, referralSlug, bankName, accountNumber, accountName, now, now)
	return err
}

func ensureUniqueReferralSlug(desired, selfAgentID string) string {
	slug := sanitizeReferralSlug(desired)
	if len(slug) < 3 {
		slug = "agent-" + strings.ToLower(uuid.New().String()[:6])
	}
	if db.DB == nil {
		return slug
	}
	var existingID string
	err := db.DB.QueryRow(`SELECT agent_id FROM agent_commissions WHERE LOWER(referral_slug) = LOWER(?) LIMIT 1`, slug).Scan(&existingID)
	if err == nil && existingID != "" && existingID != selfAgentID {
		return slug + "-" + strings.ToLower(uuid.New().String()[:4])
	}
	return slug
}

// HandleResolveReferralCode validates a referral code or agent slug publicly without leaking PII.
func HandleResolveReferralCode(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	code := strings.TrimSpace(r.URL.Query().Get("code"))
	if code == "" {
		utils.JSONError(w, http.StatusBadRequest, "Referral code is required")
		return
	}

	userID, displayCode, fullName, err := ResolveAgentOrUserByReferralCode(code)
	if err != nil || userID == "" {
		utils.JSONResponse(w, http.StatusNotFound, map[string]interface{}{
			"valid": false,
			"error": "Referral code not found",
		})
		return
	}

	if fullName == "" {
		fullName = "ResultsPRO Partner"
	}
	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"valid":        true,
		"code":         displayCode,
		"agent_name":   fullName,
		"referral_url": "https://resultspro.ng/ref/" + displayCode,
	})
}

// HandlePublicAgentOnboard provisions an agent account, role, and custom referral slug from /onboard/agent.
func HandlePublicAgentOnboard(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		FullName      string `json:"full_name"`
		Email         string `json:"email"`
		Phone         string `json:"phone"`
		Address       string `json:"address"`
		State         string `json:"state"`
		LGA           string `json:"lga"`
		BankName      string `json:"bank_name"`
		AccountNumber string `json:"account_number"`
		AccountName   string `json:"account_name"`
		ReferralSlug  string `json:"referral_slug"`
		Password      string `json:"password"`
	}

	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	fullName := strings.TrimSpace(input.FullName)
	email := strings.ToLower(strings.TrimSpace(input.Email))
	if fullName == "" || email == "" {
		utils.JSONError(w, http.StatusBadRequest, "full_name and email are required")
		return
	}

	if db.DB == nil {
		utils.JSONError(w, http.StatusServiceUnavailable, "Database unavailable")
		return
	}

	now := time.Now().UTC().Format("2006-01-02 15:04:05")
	var userID, referralCode string
	var existingRef sql.NullString
	err := db.DB.QueryRow(`SELECT id, COALESCE(referral_code, '') FROM users WHERE LOWER(email) = LOWER(?) AND deleted_at IS NULL LIMIT 1`, email).
		Scan(&userID, &existingRef)
	if err == sql.ErrNoRows || userID == "" {
		userID = uuid.New().String()
		referralCode = "REF-" + strings.ToUpper(userID[:6])
		rawPass := strings.TrimSpace(input.Password)
		if rawPass == "" {
			buf := make([]byte, 16)
			_, _ = rand.Read(buf)
			rawPass = hex.EncodeToString(buf)
		}
		hashed, hashErr := utils.HashPassword(rawPass)
		if hashErr != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to provision credentials")
			return
		}
		_, insErr := db.DB.Exec(`
			INSERT INTO users (id, email, password_hash, auth_provider, full_name, phone, address, account_status, mfa_enabled, referral_code, coin_balance, created_at, updated_at)
			VALUES (?, ?, ?, 'local', ?, ?, ?, 'active', false, ?, 50, ?, ?)
		`, userID, email, hashed, fullName, sql.NullString{String: strings.TrimSpace(input.Phone), Valid: strings.TrimSpace(input.Phone) != ""},
			sql.NullString{String: strings.TrimSpace(input.Address), Valid: strings.TrimSpace(input.Address) != ""},
			referralCode, now, now)
		if insErr != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to create agent user")
			return
		}
	} else if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Database error")
		return
	} else {
		referralCode = strings.TrimSpace(existingRef.String)
		if referralCode == "" {
			referralCode = "REF-" + strings.ToUpper(userID[:6])
			_, _ = db.DB.Exec(`UPDATE users SET referral_code = ?, updated_at = ? WHERE id = ?`, referralCode, now, userID)
		}
	}

	desiredSlug := strings.TrimSpace(input.ReferralSlug)
	if desiredSlug == "" {
		desiredSlug = fullName
	}
	referralSlug := ensureUniqueReferralSlug(desiredSlug, userID)
	accountName := strings.TrimSpace(input.AccountName)
	if accountName == "" {
		accountName = fullName
	}
	if commErr := upsertAgentCommissionProfile(userID, referralSlug, strings.TrimSpace(input.BankName), strings.TrimSpace(input.AccountNumber), accountName, 10.0); commErr != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to save agent commission profile")
		return
	}

	var existingRoleID string
	if roleErr := db.DB.QueryRow(`SELECT id FROM user_tenant_roles WHERE user_id = ? AND LOWER(role) = 'agent' LIMIT 1`, userID).Scan(&existingRoleID); roleErr != nil || existingRoleID == "" {
		_, _ = db.DB.Exec(`
			INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status, created_at, updated_at)
			VALUES (?, ?, 'platform-global', 'agent', 'ACTIVE', ?, ?)
		`, uuid.New().String(), userID, now, now)
	}

	var existingSubID string
	if subErr := db.DB.QueryRow(`SELECT id FROM user_subscriptions WHERE user_id = ? AND type = 'AGENT' LIMIT 1`, userID).Scan(&existingSubID); subErr != nil || existingSubID == "" {
		_, _ = db.DB.Exec(`
			INSERT INTO user_subscriptions (id, user_id, type, tier, status, created_at, updated_at)
			VALUES (?, ?, 'AGENT', 'STARTER', 'ACTIVE', ?, ?)
		`, "sub-ag-"+uuid.New().String()[:8], userID, now, now)
	}

	utils.JSONResponse(w, http.StatusCreated, map[string]interface{}{
		"success":       true,
		"agent_id":      userID,
		"referral_code": referralCode,
		"referral_slug": referralSlug,
		"referral_url":  "https://resultspro.ng/ref/" + referralSlug,
	})
}

// HandleUpdateAgentReferralSlug lets an authenticated agent customize their referral slug.
func HandleUpdateAgentReferralSlug(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPut && r.Method != http.MethodPatch {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	agentID, err := utils.GetUserIDFromRequest(r)
	if err != nil || strings.TrimSpace(agentID) == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	var input struct {
		ReferralSlug string `json:"referral_slug"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	slug := sanitizeReferralSlug(input.ReferralSlug)
	if len(slug) < 3 {
		utils.JSONError(w, http.StatusBadRequest, "Referral slug must be at least 3 characters (letters, numbers, hyphens)")
		return
	}

	if db.DB != nil {
		var ownerID string
		if qErr := db.DB.QueryRow(`SELECT agent_id FROM agent_commissions WHERE LOWER(referral_slug) = LOWER(?) LIMIT 1`, slug).Scan(&ownerID); qErr == nil && ownerID != "" && ownerID != agentID {
			utils.JSONError(w, http.StatusConflict, "That referral slug is already claimed by another partner")
			return
		}
		if err := upsertAgentCommissionProfile(agentID, slug, "", "", "", 10.0); err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to update referral slug")
			return
		}
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":       true,
		"referral_slug": slug,
		"referral_url":  "https://resultspro.ng/ref/" + slug,
	})
}

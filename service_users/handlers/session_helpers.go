package handlers

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/utils"
)

var (
	ErrUserNotFound       = errors.New("user not found")
	ErrAccountSuspended   = errors.New("account is suspended")
	ErrTenantAccessDenied = errors.New("tenant access denied")
)

type userSessionContext struct {
	User              models.User
	Roles             []string
	AdminTenants      []string
	TenantRolesMap    map[string]map[string]string
	PrimaryTenantID   string
	PrimaryTenantSlug string
	PrimaryRole       string
	CustomClaims      map[string]interface{}
}

func buildUserSessionContext(userID, requestedTenantID string) (*userSessionContext, error) {
	var user models.User
	var isGlobalAdmin bool
	var globalRole sql.NullString

	err := db.DB.QueryRow(`
		SELECT id, email, full_name, avatar_url, account_status,
		       COALESCE(mfa_enabled, false), COALESCE(is_admin, false), role,
		       COALESCE(coin_balance, 0), COALESCE(has_ican, false),
		       ican_expires_at, ican_plan, ican_target
		FROM public.users
		WHERE id = ? AND deleted_at IS NULL`, userID).
		Scan(
			&user.ID, &user.Email, &user.FullName, &user.AvatarURL, &user.AccountStatus,
			&user.MFAEnabled, &isGlobalAdmin, &globalRole,
			&user.CoinBalance, &user.HasIcan,
			&user.IcanExpiresAt, &user.IcanPlan, &user.IcanTarget,
		)
	if err == sql.ErrNoRows {
		return nil, ErrUserNotFound
	}
	if err != nil {
		return nil, err
	}
	if user.AccountStatus == "suspended" {
		return nil, ErrAccountSuspended
	}

	var roles []string
	roleSeen := make(map[string]bool)
	addRole := func(r string) {
		if r != "" && !roleSeen[r] {
			roleSeen[r] = true
			roles = append(roles, r)
		}
	}

	hasTenantAccess := false
	var adminTenants []string
	tenantRolesMap := make(map[string]map[string]string)
	var primaryTenantID, primaryTenantSlug, primaryRole string

	rows, qErr := db.DB.Query(`
		SELECT ur.role, ur.tenant_id, t.slug, t.custom_domain
		FROM user_tenant_roles ur
		LEFT JOIN tenants t ON ur.tenant_id = t.id
		WHERE ur.user_id = ? AND ur.status = 'active'`, user.ID)
	if qErr == nil {
		defer rows.Close()
		for rows.Next() {
			var role string
			var tID sql.NullString
			var tSlug sql.NullString
			var tCustomDomain sql.NullString
			if scanErr := rows.Scan(&role, &tID, &tSlug, &tCustomDomain); scanErr == nil {
				addRole(role)
				if primaryRole == "" {
					primaryRole = role
				}
				if tID.Valid && primaryTenantID == "" {
					primaryTenantID = tID.String
					if tSlug.Valid {
						primaryTenantSlug = tSlug.String
					}
				}
				if tID.Valid && requestedTenantID != "" && tID.String == requestedTenantID {
					hasTenantAccess = true
					primaryTenantID = tID.String
					if tSlug.Valid {
						primaryTenantSlug = tSlug.String
					}
					primaryRole = role
				}
				if role == "platform-admin" || role == "superadmin" || role == "super-admin" {
					hasTenantAccess = true
				}
				if role == "tenant-admin" && tSlug.Valid {
					adminTenants = append(adminTenants, tSlug.String)
				}
				if tSlug.Valid && tID.Valid {
					tenantEntry := map[string]string{
						"id":   tID.String,
						"role": role,
					}
					tenantRolesMap[tSlug.String] = tenantEntry
					if tCustomDomain.Valid && tCustomDomain.String != "" {
						tenantRolesMap[tCustomDomain.String] = tenantEntry
					}
				}
			}
		}
	}

	if globalRole.Valid && globalRole.String != "" {
		addRole(globalRole.String)
		if globalRole.String == "platform-admin" || globalRole.String == "superadmin" || globalRole.String == "super-admin" {
			hasTenantAccess = true
		}
	}
	if isGlobalAdmin {
		addRole("platform-admin")
		hasTenantAccess = true
	}

	if requestedTenantID != "" && !hasTenantAccess {
		return nil, ErrTenantAccessDenied
	}

	if primaryRole == "" && globalRole.Valid && globalRole.String != "" {
		primaryRole = globalRole.String
	}

	customClaims := map[string]interface{}{
		"email":        user.Email,
		"has_ican":     user.HasIcan,
		"coin_balance": user.CoinBalance,
		"tenants":      tenantRolesMap,
		"tenant_id":    primaryTenantID,
		"tenant_slug":  primaryTenantSlug,
	}
	if user.FullName != nil && *user.FullName != "" {
		customClaims["name"] = *user.FullName
	}
	if user.IcanPlan != nil {
		customClaims["ican_plan"] = *user.IcanPlan
	}
	if user.IcanTarget != nil {
		customClaims["ican_target"] = *user.IcanTarget
	}
	if user.IcanExpiresAt != nil {
		customClaims["ican_expires_at"] = user.IcanExpiresAt.Format("2006-01-02T15:04:05Z")
	}

	return &userSessionContext{
		User:              user,
		Roles:             roles,
		AdminTenants:      adminTenants,
		TenantRolesMap:    tenantRolesMap,
		PrimaryTenantID:   primaryTenantID,
		PrimaryTenantSlug: primaryTenantSlug,
		PrimaryRole:       primaryRole,
		CustomClaims:      customClaims,
	}, nil
}

func buildSessionResponse(sess *userSessionContext, accessToken, refreshToken string) map[string]interface{} {
	resp := map[string]interface{}{
		"access_token":  accessToken,
		"refresh_token": refreshToken,
		"admin_tenants": sess.AdminTenants,
		"tenant_id":     sess.PrimaryTenantID,
		"tenant_slug":   sess.PrimaryTenantSlug,
		"tenants":       sess.TenantRolesMap,
		"roles":         sess.Roles,
		"user": map[string]interface{}{
			"id":             sess.User.ID,
			"email":          sess.User.Email,
			"name":           sess.User.FullName,
			"full_name":      sess.User.FullName,
			"avatar_url":     sess.User.AvatarURL,
			"account_status": sess.User.AccountStatus,
			"mfa_enabled":    sess.User.MFAEnabled,
			"role":           sess.PrimaryRole,
			"roles":          sess.Roles,
			"tenant_id":      sess.PrimaryTenantID,
			"tenant_slug":    sess.PrimaryTenantSlug,
			"school_id":      sess.PrimaryTenantID,
			"tenants":        sess.TenantRolesMap,
		},
	}
	return resp
}

func issueUserSession(w http.ResponseWriter, r *http.Request, userID, requestedTenantID string) (map[string]interface{}, error) {
	sess, err := buildUserSessionContext(userID, requestedTenantID)
	if err != nil {
		return nil, err
	}

	accessToken, err := utils.GenerateAccessToken(sess.User.ID, sess.Roles, sess.CustomClaims)
	if err != nil {
		return nil, err
	}

	refreshToken, err := utils.GenerateRefreshToken()
	if err != nil {
		return nil, err
	}

	refreshTokenID := uuid.New().String()
	expiresAt := time.Now().Add(time.Hour * 24 * 7)
	deviceInfo := r.UserAgent()
	_, err = db.DB.Exec(
		"INSERT INTO refresh_tokens (id, user_id, token_hash, device_info, expires_at) VALUES (?, ?, ?, ?, ?)",
		refreshTokenID, sess.User.ID, refreshToken, deviceInfo, expiresAt.UTC().Format("2006-01-02 15:04:05"),
	)
	if err != nil {
		return nil, err
	}

	utils.SetAuthCookies(w, r, accessToken, refreshToken)
	return buildSessionResponse(sess, accessToken, refreshToken), nil
}

// HandleMe validates the active JWT (Bearer header or HttpOnly cookie) and returns canonical user identity + tenant memberships.
func HandleMe(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	tokenString := utils.ExtractAccessToken(r)
	if tokenString == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	token, err := utils.VerifyToken(tokenString)
	if err != nil || !token.Valid {
		if err == utils.ErrTokenBlacklisted {
			utils.JSONError(w, http.StatusUnauthorized, "Token has been revoked")
			return
		}
		utils.JSONError(w, http.StatusUnauthorized, "Invalid or expired token")
		return
	}

	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		utils.JSONError(w, http.StatusUnauthorized, "Invalid token claims")
		return
	}

	userID, err := claims.GetSubject()
	if err != nil || userID == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Invalid token subject")
		return
	}

	requestedTenantID := strings.TrimSpace(r.Header.Get("X-Tenant-ID"))
	if requestedTenantID == "" {
		if slug := strings.TrimSpace(r.Header.Get("X-Tenant-Slug")); slug != "" {
			_ = db.DB.QueryRow("SELECT id FROM tenants WHERE slug = ? OR custom_domain = ? OR default_subdomain = ?", slug, slug, slug).Scan(&requestedTenantID)
		}
	}

	sess, err := buildUserSessionContext(userID, requestedTenantID)
	if err != nil {
		switch {
		case errors.Is(err, ErrUserNotFound):
			utils.JSONError(w, http.StatusUnauthorized, "User not found")
		case errors.Is(err, ErrAccountSuspended):
			utils.JSONError(w, http.StatusForbidden, "Account is suspended")
		case errors.Is(err, ErrTenantAccessDenied):
			utils.JSONError(w, http.StatusForbidden, "You do not have access to this tenant")
		default:
			utils.JSONError(w, http.StatusInternalServerError, "Failed to load user session")
		}
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"authenticated": true,
		"admin_tenants": sess.AdminTenants,
		"tenant_id":     sess.PrimaryTenantID,
		"tenant_slug":   sess.PrimaryTenantSlug,
		"tenants":       sess.TenantRolesMap,
		"roles":         sess.Roles,
		"user": map[string]interface{}{
			"id":             sess.User.ID,
			"email":          sess.User.Email,
			"name":           sess.User.FullName,
			"full_name":      sess.User.FullName,
			"avatar_url":     sess.User.AvatarURL,
			"account_status": sess.User.AccountStatus,
			"mfa_enabled":    sess.User.MFAEnabled,
			"role":           sess.PrimaryRole,
			"roles":          sess.Roles,
			"tenant_id":      sess.PrimaryTenantID,
			"tenant_slug":    sess.PrimaryTenantSlug,
			"school_id":      sess.PrimaryTenantID,
			"tenants":        sess.TenantRolesMap,
		},
	})
}

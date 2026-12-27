package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/utils"
)

// HandleSignup registers a new user and sends an email verification OTP
func HandleSignup(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		Email        string `json:"email"`
		Password     string `json:"password"`
		FullName     string `json:"full_name"`
		Phone        string `json:"phone"`
		Sex          string `json:"sex"`
		DateOfBirth  string `json:"date_of_birth"`
		Address      string `json:"address"`
		ReferralCode string `json:"referral_code"` // Added referral_code
		TenantSlug   string `json:"tenant_slug"`
		TenantID     string `json:"tenant_id"`
		AppModule    string `json:"app_module"`
	}

	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	email := strings.ToLower(strings.TrimSpace(input.Email))
	if email == "" || input.Password == "" {
		utils.JSONError(w, http.StatusBadRequest, "Email and password are required")
		return
	}

	hashedPassword, err := utils.HashPassword(input.Password)
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to process password")
		return
	}

	userID := uuid.New().String()
	now := time.Now()

	// Generate a unique referral code for this new user
	newReferralCode := "REF-" + strings.ToUpper(userID[:6])

	var dob sql.NullString
	if input.DateOfBirth != "" {
		if t, err := time.Parse(time.RFC3339, input.DateOfBirth); err == nil {
			dob = sql.NullString{String: t.UTC().Format("2006-01-02 15:04:05"), Valid: true}
		} else if t, err := time.Parse("2006-01-02", input.DateOfBirth); err == nil {
			dob = sql.NullString{String: t.UTC().Format("2006-01-02 15:04:05"), Valid: true}
		}
	}

	var referredBy sql.NullString
	if input.ReferralCode != "" {
		var referrerID string
		err := db.DB.QueryRow("SELECT id FROM users WHERE referral_code = ?", input.ReferralCode).Scan(&referrerID)
		if err == nil {
			referredBy = sql.NullString{String: referrerID, Valid: true}
		}
	}

	// Fetch signup bonus from system_settings
	signupBonus := 50
	var val string
	settingErr := db.DB.QueryRow("SELECT value FROM system_settings WHERE id = 'signup_reward'").Scan(&val)
	if settingErr == nil {
		fmt.Sscanf(val, "%d", &signupBonus)
	}

	query := `INSERT INTO users (id, email, password_hash, auth_provider, full_name, phone, sex, date_of_birth, address, account_status, mfa_enabled, referral_code, referred_by, coin_balance, created_at, updated_at) 
	          VALUES (?, ?, ?, 'local', ?, ?, ?, ?, ?, 'unverified', false, ?, ?, ?, ?, ?)`

	_, err = db.DB.Exec(query,
		userID,
		email,
		hashedPassword,
		sql.NullString{String: input.FullName, Valid: input.FullName != ""},
		sql.NullString{String: input.Phone, Valid: input.Phone != ""},
		sql.NullString{String: input.Sex, Valid: input.Sex != ""},
		dob,
		sql.NullString{String: input.Address, Valid: input.Address != ""},
		newReferralCode,
		referredBy,
		signupBonus,
		now.UTC().Format("2006-01-02 15:04:05"),
		now.UTC().Format("2006-01-02 15:04:05"),
	)

	if err != nil {
		log.Printf("Signup DB Error: %v", err)
		utils.JSONError(w, http.StatusConflict, "User already exists or database error")
		return
	}

	// Insert into user_apps if an app_module is provided
	if input.AppModule != "" {
		appID := input.AppModule
		if appID == "examspro" {
			appID = "examspro-app-id"
		} else if appID == "coursespro" {
			appID = "coursespro-app-id"
		}
		_, err = db.DB.Exec("INSERT INTO user_apps (user_id, app_id, last_login_at) VALUES (?, ?, ?)",
			userID, appID, now.UTC().Format("2006-01-02 15:04:05"))
		if err != nil {
			log.Printf("Failed to assign app module: %v", err)
		}
	}

	var tenantName, tenantLogo string
	// Assign tenant role if requested
	if input.TenantSlug != "" || input.TenantID != "" {
		tenantID := input.TenantID
		if tenantID == "" && input.TenantSlug != "" {
			db.DB.QueryRow("SELECT id, name, COALESCE(logo_url, '') FROM tenants WHERE slug = ? OR custom_domain = ? OR default_subdomain = ?", input.TenantSlug, input.TenantSlug, input.TenantSlug).Scan(&tenantID, &tenantName, &tenantLogo)
		} else if tenantID != "" {
			db.DB.QueryRow("SELECT name, COALESCE(logo_url, '') FROM tenants WHERE id = ?", tenantID).Scan(&tenantName, &tenantLogo)
		}

		if tenantID != "" {
			_, err = db.DB.Exec("INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status, created_at, updated_at) VALUES (?, ?, ?, 'student', 'active', ?, ?)",
				uuid.New().String(), userID, tenantID, now.UTC().Format("2006-01-02 15:04:05"), now.UTC().Format("2006-01-02 15:04:05"))
			if err != nil {
				log.Printf("Failed to assign tenant role: %v", err)
			} else {
				go AutoProvisionSingleStudent(userID, tenantID)
			}
		}
	}

	// Create a record in referrals table if a referrer exists
	if referredBy.Valid {
		_, refErr := db.DB.Exec("INSERT INTO referrals (id, referrer_id, referee_id, status, coins_awarded, created_at) VALUES (?, ?, ?, 'pending', 0, ?)",
			uuid.New().String(), referredBy.String, userID, now.UTC().Format("2006-01-02 15:04:05"))
		if refErr != nil {
			log.Printf("Failed to create referral record: %v", refErr)
		}
	}

	// Generate and store verification OTP
	otp := utils.GenerateOTP()
	expiresAt := time.Now().Add(time.Hour * 24)
	_, err = db.DB.Exec("INSERT INTO verification_tokens (id, user_id, token_hash, type, expires_at) VALUES (?, ?, ?, 'email_verify', ?)",
		uuid.New().String(), userID, otp, expiresAt.UTC().Format("2006-01-02 15:04:05"))
	if err != nil {
		log.Printf("Failed to create verification token: %v", err)
	}

	if err := utils.SendVerificationEmail(email, otp, tenantName, tenantLogo); err != nil {
		log.Printf("Failed to send verification email to %s: %v", email, err)
	}

	utils.JSONResponse(w, http.StatusCreated, map[string]interface{}{
		"message": "User created. Please check your email for the verification code.",
		"user_id": userID,
		"email":   email,
	})
}

// HandleLogin authenticates users via email and password
func HandleLogin(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		Email      string `json:"email"`
		Password   string `json:"password"`
		TenantID   string `json:"tenant_id,omitempty"`
		TenantSlug string `json:"tenant_slug,omitempty"`
		AppID      string `json:"app_id,omitempty"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	email := strings.ToLower(strings.TrimSpace(input.Email))

	// Rate limiting setup: max 5 failed password attempts per 5 minutes per email/IP
	clientIP := utils.GetClientIP(r)
	rateIdentifier := email
	if rateIdentifier == "" {
		rateIdentifier = clientIP
	}
	rateKey := utils.GlobalRedis.BuildKey("users", "global", "ratelimit:login", rateIdentifier)

	// Check if this identifier is already rate limited (locked out)
	if val, ok := utils.GlobalRedis.Get(r.Context(), rateKey); ok && val != "" {
		var count int
		fmt.Sscanf(val, "%d", &count)
		if count >= 5 {
			utils.JSONError(w, http.StatusTooManyRequests, "Too many failed login attempts. Account temporarily locked for 5 minutes.")
			return
		}
	}

	var user models.User
	var isGlobalAdmin bool
	var globalRole sql.NullString
	err := db.DB.QueryRow("SELECT id, email, password_hash, full_name, avatar_url, account_status, COALESCE(mfa_enabled, false), COALESCE(is_admin, false), role FROM public.users WHERE email = ? AND deleted_at IS NULL", email).
		Scan(&user.ID, &user.Email, &user.PasswordHash, &user.FullName, &user.AvatarURL, &user.AccountStatus, &user.MFAEnabled, &isGlobalAdmin, &globalRole)

	if err == sql.ErrNoRows {
		allowed, _, _ := utils.GlobalRedis.RateLimit(r.Context(), rateKey, 5, 300)
		if !allowed {
			utils.JSONError(w, http.StatusTooManyRequests, "Too many failed login attempts. Account temporarily locked for 5 minutes.")
			return
		}
		utils.JSONError(w, http.StatusUnauthorized, "Invalid email or password")
		return
	} else if err != nil {
		log.Printf("Login error: %v", err)
		utils.JSONError(w, http.StatusInternalServerError, "Database error: "+err.Error())
		return
	}

	if user.PasswordHash == nil || *user.PasswordHash == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Password login not enabled for this OAuth account. Please sign in with Google or Microsoft.")
		return
	}

	if !utils.CheckPasswordHash(input.Password, *user.PasswordHash) {
		allowed, _, _ := utils.GlobalRedis.RateLimit(r.Context(), rateKey, 5, 300)
		if !allowed {
			utils.JSONError(w, http.StatusTooManyRequests, "Too many failed login attempts. Account temporarily locked for 5 minutes.")
			return
		}
		utils.JSONError(w, http.StatusUnauthorized, "Invalid email or password")
		return
	}

	// On successful password check, clear the rate limit counter for that identifier
	_ = utils.GlobalRedis.Delete(r.Context(), rateKey)

	if user.AccountStatus == "unverified" {
		var tenantName, tenantLogo string
		if input.TenantSlug != "" || input.TenantID != "" {
			tenantID := input.TenantID
			if tenantID == "" && input.TenantSlug != "" {
				db.DB.QueryRow("SELECT name, COALESCE(logo_url, '') FROM tenants WHERE slug = ? OR custom_domain = ? OR default_subdomain = ?", input.TenantSlug, input.TenantSlug, input.TenantSlug).Scan(&tenantName, &tenantLogo)
			} else if tenantID != "" {
				db.DB.QueryRow("SELECT name, COALESCE(logo_url, '') FROM tenants WHERE id = ?", tenantID).Scan(&tenantName, &tenantLogo)
			}
		}

		otp := utils.GenerateOTP()
		expiresAt := time.Now().Add(time.Hour * 24)
		_, err = db.DB.Exec("INSERT INTO verification_tokens (id, user_id, token_hash, type, expires_at) VALUES (?, ?, ?, 'email_verify', ?)",
			uuid.New().String(), user.ID, otp, expiresAt.UTC().Format("2006-01-02 15:04:05"))
		if err == nil {
			go func() {
				if err := utils.SendVerificationEmail(user.Email, otp, tenantName, tenantLogo); err != nil {
					log.Printf("Failed to send verification email on login to %s: %v", user.Email, err)
				}
			}()
		}

		utils.JSONResponse(w, http.StatusForbidden, map[string]interface{}{
			"error":   "unverified",
			"code":    "EMAIL_NOT_VERIFIED",
			"message": "Please verify your email address. A new code has been sent.",
			"email":   user.Email,
		})
		return
	}

	if user.AccountStatus == "suspended" {
		utils.JSONError(w, http.StatusForbidden, "Account is suspended. Please contact support.")
		return
	}

	// If MFA is enabled, challenge for TOTP code
	if user.MFAEnabled {
		mfaToken, _ := utils.GenerateRandomString(32)
		utils.JSONResponse(w, http.StatusAccepted, map[string]interface{}{
			"mfa_required": true,
			"mfa_token":    mfaToken,
			"user_id":      user.ID,
		})
		return
	}

	// Resolve TenantID if TenantSlug is provided (supports slug, custom_domain, or default_subdomain)
	if input.TenantID == "" && input.TenantSlug != "" {
		err := db.DB.QueryRow("SELECT id FROM tenants WHERE slug = ? OR custom_domain = ? OR default_subdomain = ?", input.TenantSlug, input.TenantSlug, input.TenantSlug).Scan(&input.TenantID)
		if err != nil {
			utils.JSONError(w, http.StatusNotFound, "Tenant not found")
			return
		}
	}

	resp, err := issueUserSession(w, r, user.ID, input.TenantID)
	if err != nil {
		if errors.Is(err, ErrTenantAccessDenied) {
			utils.JSONError(w, http.StatusForbidden, "You do not have access to this academy")
			return
		}
		if errors.Is(err, ErrAccountSuspended) {
			utils.JSONError(w, http.StatusForbidden, "Account is suspended. Please contact support.")
			return
		}
		log.Printf("Failed to issue session in login: %v", err)
		utils.JSONError(w, http.StatusInternalServerError, "Failed to establish session")
		return
	}

	// Register the user to this app if AppID is provided
	if input.AppID != "" {
		var exists bool
		err := db.DB.QueryRow("SELECT EXISTS(SELECT 1 FROM user_apps WHERE user_id = ? AND app_id = ?)", user.ID, input.AppID).Scan(&exists)
		if err == nil && !exists {
			now := time.Now().UTC().Format("2006-01-02 15:04:05")
			_, err := db.DB.Exec("INSERT INTO user_apps (user_id, app_id, last_login_at) VALUES (?, ?, ?)",
				user.ID, input.AppID, now)
			if err != nil {
				log.Printf("Failed to insert user_apps in login: %v", err)
			}
		}
	}

	utils.JSONResponse(w, http.StatusOK, resp)
}

// HandleTokenRefresh refreshes the access token using a valid refresh token (JSON body or HttpOnly cookie) and rotates the refresh token
func HandleTokenRefresh(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		RefreshToken string `json:"refresh_token"`
		TenantID     string `json:"tenant_id,omitempty"`
		TenantSlug   string `json:"tenant_slug,omitempty"`
	}
	_ = json.NewDecoder(r.Body).Decode(&input)
	refreshToken := utils.ExtractRefreshToken(r, input.RefreshToken)
	if refreshToken == "" {
		utils.JSONError(w, http.StatusBadRequest, "refresh_token is required")
		return
	}

	var userID string
	var expiresAt string
	var revoked bool
	err := db.DB.QueryRow("SELECT user_id, expires_at, revoked FROM refresh_tokens WHERE token_hash = ?", refreshToken).
		Scan(&userID, &expiresAt, &revoked)
	if err != nil {
		utils.ClearAuthCookies(w, r)
		utils.JSONError(w, http.StatusUnauthorized, "Invalid refresh token")
		return
	}

	expTime, err := time.Parse("2006-01-02 15:04:05", expiresAt)
	if err != nil {
		expTime, err = time.Parse(time.RFC3339Nano, expiresAt)
		if err != nil {
			expTime, _ = time.Parse(time.RFC3339, expiresAt)
		}
	}
	if revoked || (!expTime.IsZero() && time.Now().After(expTime)) {
		utils.ClearAuthCookies(w, r)
		utils.JSONError(w, http.StatusUnauthorized, "Token expired or revoked")
		return
	}

	requestedTenantID := strings.TrimSpace(input.TenantID)
	if requestedTenantID == "" && strings.TrimSpace(input.TenantSlug) != "" {
		_ = db.DB.QueryRow("SELECT id FROM tenants WHERE slug = ? OR custom_domain = ? OR default_subdomain = ?", input.TenantSlug, input.TenantSlug, input.TenantSlug).Scan(&requestedTenantID)
	}

	// Revoke old refresh token (rotation)
	_, _ = db.DB.Exec("UPDATE refresh_tokens SET revoked = true WHERE token_hash = ?", refreshToken)

	resp, err := issueUserSession(w, r, userID, requestedTenantID)
	if err != nil {
		if errors.Is(err, ErrAccountSuspended) || errors.Is(err, ErrUserNotFound) {
			utils.ClearAuthCookies(w, r)
			utils.JSONError(w, http.StatusForbidden, "Account suspended or not found")
			return
		}
		if errors.Is(err, ErrTenantAccessDenied) {
			utils.JSONError(w, http.StatusForbidden, "You do not have access to this tenant")
			return
		}
		utils.JSONError(w, http.StatusInternalServerError, "Failed to refresh session")
		return
	}

	utils.JSONResponse(w, http.StatusOK, resp)
}

// HandleLogout logs out from current device by revoking the refresh token and blacklisting the access token
func HandleLogout(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		RefreshToken string `json:"refresh_token"`
	}
	_ = json.NewDecoder(r.Body).Decode(&input)
	refreshToken := utils.ExtractRefreshToken(r, input.RefreshToken)

	if refreshToken != "" {
		if _, err := db.DB.Exec("UPDATE refresh_tokens SET revoked = true WHERE token_hash = ?", refreshToken); err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to revoke token")
			return
		}
	}

	// Blacklist access token in Redis if provided in Authorization header or cookie
	if tokenString := utils.ExtractAccessToken(r); tokenString != "" {
		token, _ := utils.VerifyToken(tokenString)
		if token != nil {
			if claims, ok := token.Claims.(jwt.MapClaims); ok {
				if jti, ok := claims["jti"].(string); ok && jti != "" {
					remainingTTL := 86400
					if exp, err := claims.GetExpirationTime(); err == nil && exp != nil {
						diff := int(time.Until(exp.Time).Seconds())
						if diff > 0 {
							remainingTTL = diff
						}
					}
					_ = utils.BlacklistToken(r.Context(), jti, remainingTTL)
				}
			}
		}
	}

	utils.ClearAuthCookies(w, r)
	utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "Logged out successfully"})
}

// HandleLogoutAll logs out from all devices
func HandleLogoutAll(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, err := utils.GetUserIDFromRequest(r)
	if err != nil {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	_, err = db.DB.Exec("UPDATE refresh_tokens SET revoked = true WHERE user_id = ?", userID)
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to revoke sessions")
		return
	}

	// Blacklist current access token in Redis if provided in Authorization header or cookie
	if tokenString := utils.ExtractAccessToken(r); tokenString != "" {
		token, _ := utils.VerifyToken(tokenString)
		if token != nil {
			if claims, ok := token.Claims.(jwt.MapClaims); ok {
				if jti, ok := claims["jti"].(string); ok && jti != "" {
					remainingTTL := 86400
					if exp, err := claims.GetExpirationTime(); err == nil && exp != nil {
						diff := int(time.Until(exp.Time).Seconds())
						if diff > 0 {
							remainingTTL = diff
						}
					}
					_ = utils.BlacklistToken(r.Context(), jti, remainingTTL)
				}
			}
		}
	}

	utils.ClearAuthCookies(w, r)
	utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "Logged out from all devices"})
}

// HandleIntrospect validates tokens for sub-applications (ClassroomPRO, ResultPRO, examsPRO, etc.)
func HandleIntrospect(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	appID := r.Header.Get("X-App-ID")
	appSecret := r.Header.Get("X-App-Secret")

	if appID != "" || appSecret != "" {
		var secretKey string
		err := db.DB.QueryRow("SELECT secret_key FROM apps WHERE id = ?", appID).Scan(&secretKey)
		if err != nil || secretKey != appSecret {
			utils.JSONError(w, http.StatusUnauthorized, "Unauthorized app credentials")
			return
		}
	}

	var input struct {
		Token  string `json:"token"`
		Domain string `json:"domain"`
	}
	_ = json.NewDecoder(r.Body).Decode(&input)
	rawToken := strings.TrimSpace(input.Token)
	if rawToken == "" {
		rawToken = utils.ExtractAccessToken(r)
	}
	if rawToken == "" {
		utils.JSONError(w, http.StatusBadRequest, "Token is required")
		return
	}

	token, err := utils.VerifyToken(rawToken)
	if err != nil || !token.Valid {
		reason := "token_invalid_or_expired"
		if err == utils.ErrTokenBlacklisted {
			reason = "token_revoked"
		}
		utils.JSONResponse(w, http.StatusOK, models.IntrospectionResponse{
			Active: false,
			Reason: reason,
		})
		return
	}

	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		utils.JSONResponse(w, http.StatusOK, models.IntrospectionResponse{
			Active: false,
			Reason: "invalid_claims",
		})
		return
	}

	// Check token blacklist in Redis for revoked JWT IDs (jti)
	if jti, ok := claims["jti"].(string); ok && jti != "" {
		if utils.IsTokenBlacklisted(r.Context(), jti) {
			utils.JSONResponse(w, http.StatusOK, models.IntrospectionResponse{
				Active: false,
				Reason: "token_revoked",
			})
			return
		}
	}

	userID, err := claims.GetSubject()
	if err != nil || userID == "" {
		if sub, ok := claims["sub"].(string); ok {
			userID = sub
		}
	}

	if userID == "" {
		utils.JSONResponse(w, http.StatusOK, models.IntrospectionResponse{
			Active: false,
			Reason: "subject_missing",
		})
		return
	}

	var user models.UserBrief
	var fullName, avatar sql.NullString
	err = db.DB.QueryRow("SELECT id, email, full_name, avatar_url, account_status FROM users WHERE id = ?", userID).
		Scan(&user.ID, &user.Email, &fullName, &avatar, &user.AccountStatus)
	if err != nil {
		utils.JSONResponse(w, http.StatusOK, models.IntrospectionResponse{
			Active: false,
			Reason: "user_not_found",
		})
		return
	}

	if fullName.Valid {
		user.FullName = &fullName.String
	}
	if avatar.Valid {
		user.AvatarURL = &avatar.String
	}

	if user.AccountStatus == "suspended" {
		utils.JSONResponse(w, http.StatusOK, models.IntrospectionResponse{
			Active: false,
			Reason: "account_suspended",
			User:   &user,
		})
		return
	}

	var tenantID string
	if input.Domain != "" {
		// Try resolving Tenant if Domain is a tenant subdomain or custom domain.
		// When users log in via central app URLs (e.g. resultspro.ng, classroompro.resultspro.ng, localhost),
		// Domain is the app host rather than a tenant subdomain; in that case, fall back to the user's active tenant role.
		slug := strings.Split(input.Domain, ".")[0]
		err = db.DB.QueryRow("SELECT id FROM tenants WHERE id = ? OR slug = ? OR default_subdomain = ? OR custom_domain = ?", input.Domain, slug, input.Domain, input.Domain).Scan(&tenantID)
		if err == nil && tenantID != "" {
			// Check membership for this specific tenant domain
			var role string
			err = db.DB.QueryRow("SELECT role FROM user_tenant_roles WHERE user_id = ? AND tenant_id = ? AND status = 'active'", userID, tenantID).Scan(&role)

			var isGlobalAdmin bool
			var globalRole sql.NullString
			db.DB.QueryRow("SELECT COALESCE(is_admin, false), role FROM users WHERE id = ?", userID).Scan(&isGlobalAdmin, &globalRole)

			isSuperAdmin := isGlobalAdmin || (globalRole.Valid && (globalRole.String == "superadmin" || globalRole.String == "platform-admin"))

			if err != nil && !isSuperAdmin {
				var hasSuperRoleInTenant bool
				db.DB.QueryRow("SELECT 1 FROM user_tenant_roles WHERE user_id = ? AND role = 'super-admin' AND status = 'active' LIMIT 1", userID).Scan(&hasSuperRoleInTenant)
				if !hasSuperRoleInTenant {
					utils.JSONResponse(w, http.StatusOK, models.IntrospectionResponse{
						Active: false,
						Reason: "user_not_in_tenant",
						User:   &user,
					})
					return
				}
			}
		}
	}

	// If no tenant domain was matched (e.g. user logged in at central ClassroomPRO or ResultsPRO URL),
	// resolve tenant_id directly from the user's active user_tenant_roles record or JWT claims.
	if tenantID == "" {
		_ = db.DB.QueryRow(`
			SELECT tenant_id FROM user_tenant_roles
			WHERE user_id = ? AND status = 'active' AND tenant_id IS NOT NULL AND tenant_id != ''
			ORDER BY updated_at DESC, created_at DESC
			LIMIT 1
		`, userID).Scan(&tenantID)
	}
	if tenantID == "" {
		if tid, ok := claims["tenant_id"].(string); ok && tid != "" {
			tenantID = tid
		} else if tenantsMap, ok := claims["tenants"].(map[string]interface{}); ok {
			for _, entry := range tenantsMap {
				if m, ok := entry.(map[string]interface{}); ok {
					if idStr, ok := m["id"].(string); ok && idStr != "" {
						tenantID = idStr
						break
					}
				}
			}
		}
	}

	utils.JSONResponse(w, http.StatusOK, models.IntrospectionResponse{
		Active:   true,
		User:     &user,
		TenantID: tenantID,
	})
}

// HandleResendVerification resends the OTP to an unverified user
func HandleResendVerification(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		Email      string `json:"email"`
		TenantSlug string `json:"tenant_slug,omitempty"`
		TenantID   string `json:"tenant_id,omitempty"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	email := strings.ToLower(strings.TrimSpace(input.Email))
	if email == "" {
		utils.JSONError(w, http.StatusBadRequest, "Email is required")
		return
	}

	var user models.User
	err := db.DB.QueryRow("SELECT id, email, account_status FROM users WHERE email = ?", email).
		Scan(&user.ID, &user.Email, &user.AccountStatus)

	if err == sql.ErrNoRows {
		// Do not leak if email exists
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
			"message": "If the email exists, a verification code has been sent.",
		})
		return
	} else if err != nil {
		log.Printf("Resend verification error: %v", err)
		utils.JSONError(w, http.StatusInternalServerError, "Database error")
		return
	}

	if user.AccountStatus == "active" {
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
			"message": "This account is already verified. You can sign in directly.",
			"already_verified": true,
		})
		return
	}

	// Generate and store new OTP
	otp := utils.GenerateOTP()
	expiresAt := time.Now().Add(time.Hour * 24)

	// Delete any old email_verify tokens for this user
	_, _ = db.DB.Exec("DELETE FROM verification_tokens WHERE user_id = ? AND type = 'email_verify'", user.ID)

	_, err = db.DB.Exec("INSERT INTO verification_tokens (id, user_id, token_hash, type, expires_at) VALUES (?, ?, ?, 'email_verify', ?)",
		uuid.New().String(), user.ID, otp, expiresAt.UTC().Format("2006-01-02 15:04:05"))

	if err != nil {
		log.Printf("Failed to create verification token: %v", err)
		utils.JSONError(w, http.StatusInternalServerError, "Failed to generate token")
		return
	}

	var tenantName, tenantLogo string
	if input.TenantSlug != "" || input.TenantID != "" {
		tenantID := input.TenantID
		if tenantID == "" && input.TenantSlug != "" {
			db.DB.QueryRow("SELECT name, COALESCE(logo_url, '') FROM tenants WHERE slug = ? OR custom_domain = ? OR default_subdomain = ?", input.TenantSlug, input.TenantSlug, input.TenantSlug).Scan(&tenantName, &tenantLogo)
		} else if tenantID != "" {
			db.DB.QueryRow("SELECT name, COALESCE(logo_url, '') FROM tenants WHERE id = ?", tenantID).Scan(&tenantName, &tenantLogo)
		}
	}

	// Fallback to user's registered tenant role if not provided in the request payload
	if tenantName == "" {
		_ = db.DB.QueryRow(`
			SELECT t.name, COALESCE(t.logo_url, '') 
			FROM user_tenant_roles utr 
			JOIN tenants t ON utr.tenant_id = t.id 
			WHERE utr.user_id = ? 
			ORDER BY utr.created_at DESC LIMIT 1`, user.ID).Scan(&tenantName, &tenantLogo)
	}

	if err := utils.SendVerificationEmail(email, otp, tenantName, tenantLogo); err != nil {
		log.Printf("Failed to resend verification email to %s: %v", email, err)
		utils.JSONResponse(w, http.StatusInternalServerError, map[string]interface{}{
			"error": "Failed to send verification email: " + err.Error(),
		})
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"message": "Verification code resent successfully.",
		"email":   email,
	})
}

// HandleTestEmail synchronously tests sending an email and returns the delivery result and diagnostics
func HandleTestEmail(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost && r.Method != http.MethodGet {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	target := strings.TrimSpace(r.URL.Query().Get("to"))
	if r.Method == http.MethodPost && target == "" {
		var input struct {
			To string `json:"to"`
		}
		_ = json.NewDecoder(r.Body).Decode(&input)
		target = strings.TrimSpace(input.To)
	}

	if target == "" {
		target = "ifeanyireed@gmail.com"
	}

	otp := utils.GenerateOTP()
	log.Printf("[TestEmail] Synchronously testing email dispatch to %s with OTP %s...", target, otp)

	smtpHost := os.Getenv("SMTP_HOST")
	smtpPort := os.Getenv("SMTP_PORT")
	smtpUser := os.Getenv("SMTP_USER")
	hasPass := os.Getenv("SMTP_PASS") != ""
	smtpFrom := os.Getenv("SMTP_FROM")

	err := utils.SendVerificationEmail(target, otp, "ResultsPRO", "https://resultspro.ng/logo.png")
	if err != nil {
		log.Printf("[TestEmail] Failed to send email to %s: %v", target, err)
		utils.JSONResponse(w, http.StatusInternalServerError, map[string]interface{}{
			"success": false,
			"error":   err.Error(),
			"diagnostics": map[string]interface{}{
				"smtp_host":            smtpHost,
				"smtp_port":            smtpPort,
				"smtp_user":            smtpUser,
				"smtp_pass_configured": hasPass,
				"smtp_from":            smtpFrom,
			},
		})
		return
	}

	log.Printf("[TestEmail] Successfully sent email to %s", target)
	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "Email sent successfully via SMTP relay",
		"to":      target,
		"otp":     otp,
		"diagnostics": map[string]interface{}{
			"smtp_host":            smtpHost,
			"smtp_port":            smtpPort,
			"smtp_user":            smtpUser,
			"smtp_pass_configured": hasPass,
			"smtp_from":            smtpFrom,
		},
	})
}

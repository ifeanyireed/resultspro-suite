package handlers

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/middleware"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/services"
	"service_users.resultspro.ng/utils"
)

var pushTokensSchemaOnce sync.Once

// FCMClientFactory can be overridden in tests to inject a mock FCM client.
var FCMClientFactory = func() *services.FCMClient {
	return services.NewFCMClientFromConfig()
}

func ensurePushTokensSchema() {
	if db.DB == nil {
		return
	}
	pushTokensSchemaOnce.Do(func() {
		_, _ = db.DB.Exec(`
			CREATE TABLE IF NOT EXISTS mobile_push_tokens (
				id VARCHAR(64) PRIMARY KEY,
				user_id VARCHAR(64) NOT NULL,
				tenant_id VARCHAR(64) DEFAULT '',
				role VARCHAR(64) DEFAULT '',
				token TEXT NOT NULL UNIQUE,
				platform VARCHAR(32) DEFAULT 'unknown',
				is_active BOOLEAN NOT NULL DEFAULT TRUE,
				last_seen_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
				created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
				updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
			)
		`)
		_, _ = db.DB.Exec(`CREATE INDEX IF NOT EXISTS idx_mobile_push_tokens_user ON mobile_push_tokens(user_id, is_active)`)
		_, _ = db.DB.Exec(`CREATE INDEX IF NOT EXISTS idx_mobile_push_tokens_tenant ON mobile_push_tokens(tenant_id, is_active)`)
	})
}

func isValidInternalPushSecret(provided string) bool {
	clean := strings.TrimSpace(provided)
	if clean == "" {
		return false
	}
	for _, envKey := range []string{"INTERNAL_PUSH_SECRET", "INTERNAL_PAYMENT_SECRET", "APP_SECRET"} {
		expected := strings.TrimSpace(os.Getenv(envKey))
		if expected != "" && subtle.ConstantTimeCompare([]byte(clean), []byte(expected)) == 1 {
			return true
		}
	}
	return false
}

func isAuthorizedPushDispatcher(r *http.Request) bool {
	if isValidInternalPushSecret(r.Header.Get("X-Internal-Secret")) {
		return true
	}
	tokenString := utils.ExtractAccessToken(r)
	if tokenString == "" {
		return false
	}
	token, err := utils.VerifyToken(tokenString)
	if err != nil || !token.Valid {
		return false
	}
	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		return false
	}
	rolesRaw, ok := claims["roles"].([]interface{})
	if !ok {
		return false
	}
	for _, item := range rolesRaw {
		role, _ := item.(string)
		switch strings.ToLower(strings.TrimSpace(role)) {
		case "super-admin", "platform-admin", "admin", "school_admin", "tenant-admin", "principal", "owner", "teacher":
			return true
		}
	}
	return false
}

// HandleMobilePushToken registers or unregisters an FCM device token for the authenticated mobile user.
func HandleMobilePushToken(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserContextKey).(string)
	if !ok || strings.TrimSpace(userID) == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	ensurePushTokensSchema()

	switch r.Method {
	case http.MethodPost:
		var input struct {
			Token    string `json:"token"`
			Platform string `json:"platform"`
			TenantID string `json:"tenant_id"`
			Role     string `json:"role"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}
		token := strings.TrimSpace(input.Token)
		if token == "" {
			utils.JSONError(w, http.StatusBadRequest, "token is required")
			return
		}
		platform := strings.ToLower(strings.TrimSpace(input.Platform))
		if platform == "" {
			platform = "unknown"
		}
		tenantID := strings.TrimSpace(input.TenantID)
		role := strings.ToLower(strings.TrimSpace(input.Role))

		if db.DB != nil {
			_, err := db.DB.Exec(`
				INSERT INTO mobile_push_tokens (id, user_id, tenant_id, role, token, platform, is_active, last_seen_at, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
				ON CONFLICT (token) DO UPDATE SET
					user_id = EXCLUDED.user_id,
					tenant_id = EXCLUDED.tenant_id,
					role = EXCLUDED.role,
					platform = EXCLUDED.platform,
					is_active = TRUE,
					last_seen_at = CURRENT_TIMESTAMP,
					updated_at = CURRENT_TIMESTAMP`,
				uuid.New().String(), userID, tenantID, role, token, platform,
			)
			if err != nil {
				utils.JSONError(w, http.StatusInternalServerError, "Failed to register push token")
				return
			}

			if tenantID != "" {
				_, _ = db.DB.Exec(
					"UPDATE campus_mobile_app_accounts SET push_token = ?, push_enabled = TRUE, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND tenant_id = ?",
					token, userID, tenantID,
				)
			}
		}

		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
			"registered": true,
			"platform":   platform,
		})

	case http.MethodDelete:
		var input struct {
			Token string `json:"token"`
		}
		_ = json.NewDecoder(r.Body).Decode(&input)
		token := strings.TrimSpace(input.Token)
		if token == "" {
			token = strings.TrimSpace(r.URL.Query().Get("token"))
		}
		if db.DB != nil {
			if token != "" {
				_, _ = db.DB.Exec(
					"UPDATE mobile_push_tokens SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE token = ? AND user_id = ?",
					token, userID,
				)
			} else {
				_, _ = db.DB.Exec(
					"UPDATE mobile_push_tokens SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?",
					userID,
				)
			}
		}
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{"unregistered": true})

	default:
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func shouldIncludePushToken(
	requestedTenant, tokenTenant, tokenUserID, tokenRole, excludeUserID string,
	userSet, roleSet map[string]bool,
) bool {
	if tokenUserID == "" || tokenUserID == excludeUserID {
		return false
	}
	reqT := strings.TrimSpace(requestedTenant)
	tokT := strings.TrimSpace(tokenTenant)
	if len(userSet) > 0 {
		if !userSet[tokenUserID] {
			return false
		}
		return reqT == "" || tokT == reqT || tokT == ""
	}
	// Strict tenant isolation on role broadcasts: never leak to empty or other-tenant tokens.
	if reqT != "" && tokT != reqT {
		return false
	}
	if len(roleSet) > 0 && !roleSet[strings.ToLower(strings.TrimSpace(tokenRole))] {
		return false
	}
	return true
}

// HandleDispatchPush resolves target mobile tokens, records in-app notifications,
// and dispatches push alerts via Direct FCM HTTP v1.
func HandleDispatchPush(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	if !isAuthorizedPushDispatcher(r) {
		utils.JSONError(w, http.StatusForbidden, "Forbidden: valid internal secret or admin/staff token required")
		return
	}

	var input struct {
		TenantID      string   `json:"tenant_id"`
		UserIDs       []string `json:"user_ids"`
		Emails        []string `json:"emails"`
		Roles         []string `json:"roles"`
		Title         string   `json:"title"`
		Body          string   `json:"body"`
		Route         string   `json:"route"`
		Type          string   `json:"type"`
		ReferenceID   string   `json:"reference_id"`
		ExcludeUserID string   `json:"exclude_user_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	title := strings.TrimSpace(input.Title)
	body := strings.TrimSpace(input.Body)
	if title == "" || body == "" {
		utils.JSONError(w, http.StatusBadRequest, "title and body are required")
		return
	}
	if db.DB == nil {
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
			"sent": 0, "failed": 0, "invalid_removed": 0, "tokens_matched": 0, "configured": false,
		})
		return
	}

	ensurePushTokensSchema()
	tenantID := strings.TrimSpace(input.TenantID)
	excludeID := strings.TrimSpace(input.ExcludeUserID)

	userSet := map[string]bool{}
	for _, id := range input.UserIDs {
		if clean := strings.TrimSpace(id); clean != "" && clean != excludeID {
			userSet[clean] = true
		}
	}
	for _, em := range input.Emails {
		cleanEmail := strings.ToLower(strings.TrimSpace(em))
		if cleanEmail == "" {
			continue
		}
		var uid string
		if err := db.DB.QueryRow("SELECT id FROM public.users WHERE LOWER(email) = ? AND deleted_at IS NULL LIMIT 1", cleanEmail).Scan(&uid); err == nil && uid != "" && uid != excludeID {
			userSet[uid] = true
		}
	}

	roleSet := map[string]bool{}
	for _, rl := range input.Roles {
		if cleanRole := strings.ToLower(strings.TrimSpace(rl)); cleanRole != "" {
			roleSet[cleanRole] = true
		}
	}

	type tokenTarget struct {
		UserID string
		Token  string
	}
	targets := []tokenTarget{}
	seenTokens := map[string]bool{}
	targetUsers := map[string]bool{}

	rows, err := db.DB.Query(`
		SELECT user_id, token, COALESCE(role, ''), COALESCE(tenant_id, '')
		FROM mobile_push_tokens
		WHERE is_active = TRUE AND (? = '' OR tenant_id = ? OR tenant_id = '')`,
		tenantID, tenantID,
	)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var uID, tok, tokRole, tokTenant string
			if scanErr := rows.Scan(&uID, &tok, &tokRole, &tokTenant); scanErr == nil {
				if tok == "" || seenTokens[tok] {
					continue
				}
				if !shouldIncludePushToken(tenantID, tokTenant, uID, tokRole, excludeID, userSet, roleSet) {
					continue
				}
				seenTokens[tok] = true
				targets = append(targets, tokenTarget{UserID: uID, Token: tok})
				targetUsers[uID] = true
			}
		}
	}

	// Also persist in-app notifications best-effort for targeted users (including web-only tenant members)
	for uID := range userSet {
		targetUsers[uID] = true
	}
	if len(userSet) == 0 && len(roleSet) > 0 && tenantID != "" {
		rRows, rErr := db.DB.Query(`SELECT user_id, COALESCE(role, '') FROM user_tenant_roles WHERE tenant_id = ?`, tenantID)
		if rErr == nil {
			defer rRows.Close()
			for rRows.Next() {
				var uID, uRole string
				if scanErr := rRows.Scan(&uID, &uRole); scanErr == nil && uID != "" && uID != excludeID {
					if roleSet[strings.ToLower(strings.TrimSpace(uRole))] {
						targetUsers[uID] = true
					}
				}
			}
		}
	}
	if db.GormDB != nil && len(targetUsers) > 0 {
		EnsureNotificationsSchema()
		now := time.Now().UTC()
		notifType := strings.TrimSpace(input.Type)
		if notifType == "" {
			notifType = "campus_push"
		}
		for uID := range targetUsers {
			_ = db.GormDB.Create(&models.Notification{
				ID:        uuid.New().String(),
				UserID:    uID,
				Type:      notifType,
				Title:     title,
				Message:   body,
				IsRead:    false,
				CreatedAt: now,
			}).Error
		}
	}

	fcm := FCMClientFactory()
	configured := fcm.IsConfigured()
	sent := 0
	failed := 0
	invalidRemoved := 0

	if configured {
		route := strings.TrimSpace(input.Route)
		if route == "" {
			route = "notifications"
		}
		msgType := strings.TrimSpace(input.Type)
		if msgType == "" {
			msgType = "campus_push"
		}
		data := map[string]string{
			"route":        route,
			"type":         msgType,
			"tenant_id":    tenantID,
			"reference_id": strings.TrimSpace(input.ReferenceID),
		}
		for _, tgt := range targets {
			sendErr := fcm.Send(r.Context(), services.FCMMessage{
				Token: tgt.Token,
				Title: title,
				Body:  body,
				Data:  data,
			})
			if sendErr == nil {
				sent++
				continue
			}
			failed++
			if errors.Is(sendErr, services.ErrFCMTokenInvalid) {
				invalidRemoved++
				_, _ = db.DB.Exec(
					"UPDATE mobile_push_tokens SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE token = ?",
					tgt.Token,
				)
			}
		}
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"sent":            sent,
		"failed":          failed,
		"invalid_removed": invalidRemoved,
		"tokens_matched":  len(targets),
		"configured":      configured,
	})
}

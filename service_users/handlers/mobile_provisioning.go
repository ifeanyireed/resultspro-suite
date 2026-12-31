package handlers

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"html"
	"math/big"
	"net/http"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/utils"
)

func normalizeMobileProvisionRole(raw string) (canonicalRole, prefix string, ok bool) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "parent", "guardian":
		return "parent", "MOB-PRN", true
	case "teacher", "instructor", "staff":
		return "teacher", "MOB-TCH", true
	case "student", "pupil":
		return "student", "MOB-STD", true
	case "driver", "bus_driver", "bus driver":
		return "driver", "MOB-DRV", true
	case "assistant_driver", "ass_driver", "assistant driver", "ass driver", "assistant-driver", "bus_attendant", "bus attendant", "attendant":
		return "assistant_driver", "MOB-DRV", true
	case "admin", "school_admin", "school admin", "tenant-admin", "tenant_admin", "principal", "owner":
		return "school_admin", "MOB-ADM", true
	default:
		return "", "", false
	}
}

func generateMobileInviteCode(prefix string) string {
	b := make([]byte, 3)
	if _, err := rand.Read(b); err != nil {
		return fmt.Sprintf("%s-%s", prefix, strings.ToUpper(uuid.New().String()[:6]))
	}
	return fmt.Sprintf("%s-%s", prefix, strings.ToUpper(hex.EncodeToString(b)))
}

func generateTemporaryPassword() string {
	const charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	out := make([]byte, 8)
	for i := range out {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(charset))))
		if err != nil {
			out[i] = charset[i%len(charset)]
			continue
		}
		out[i] = charset[n.Int64()]
	}
	return "RP-" + string(out)
}

func buildMobileInviteLink(tenantSlug, inviteCode string) string {
	slug := strings.TrimSpace(tenantSlug)
	code := strings.TrimSpace(inviteCode)
	if slug == "" {
		return fmt.Sprintf("https://scholars.ng/invite?code=%s", code)
	}
	return fmt.Sprintf("https://%s.scholars.ng/invite?code=%s", slug, code)
}

func buildProvisionedEmail(email, normalizedPhone, tenantSlug string) string {
	clean := strings.ToLower(strings.TrimSpace(email))
	if clean != "" {
		return clean
	}
	return fmt.Sprintf("mobile-%s@mobile.scholars.ng", strings.TrimSpace(normalizedPhone))
}

func generateUniqueMobileReferralCode() string {
	b := make([]byte, 4)
	if _, err := rand.Read(b); err != nil {
		return "RP" + strings.ToUpper(uuid.New().String()[:6])
	}
	return "RP" + strings.ToUpper(hex.EncodeToString(b))
}

func upsertTenantRoleForUser(userID, tenantID, canonicalRole string) error {
	nowStr := time.Now().UTC().Format("2006-01-02 15:04:05")
	var existingRoleID string
	err := db.DB.QueryRow(
		"SELECT id FROM user_tenant_roles WHERE user_id = ? AND tenant_id = ? LIMIT 1",
		userID, tenantID,
	).Scan(&existingRoleID)
	if err == nil && existingRoleID != "" {
		_, err = db.DB.Exec(
			"UPDATE user_tenant_roles SET role = ?, status = 'active', updated_at = ? WHERE id = ?",
			canonicalRole, nowStr, existingRoleID,
		)
		return err
	}
	_, err = db.DB.Exec(
		"INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'active', ?, ?)",
		uuid.New().String(), userID, tenantID, canonicalRole, nowStr, nowStr,
	)
	return err
}

func findOrCreateProvisionedUser(fullName, email, normalizedPhone, tenantSlug string) (userID, loginEmail, tempPassword string, isNewUser bool, err error) {
	cleanEmail := strings.ToLower(strings.TrimSpace(email))
	if cleanEmail != "" {
		var existingID, existingEmail string
		qErr := db.DB.QueryRow(
			"SELECT id, email FROM users WHERE LOWER(email) = ? AND deleted_at IS NULL LIMIT 1",
			cleanEmail,
		).Scan(&existingID, &existingEmail)
		if qErr == nil && existingID != "" {
			return existingID, existingEmail, "", false, nil
		}
	}

	if normalizedPhone != "" {
		var existingID, existingEmail string
		qErr := db.DB.QueryRow(
			"SELECT id, email FROM users WHERE (phone = ? OR phone = ?) AND deleted_at IS NULL LIMIT 1",
			normalizedPhone, "+"+normalizedPhone,
		).Scan(&existingID, &existingEmail)
		if qErr == nil && existingID != "" {
			return existingID, existingEmail, "", false, nil
		}
	}

	userID = uuid.New().String()
	tempPassword = generateTemporaryPassword()
	hashedPassword, err := utils.HashPassword(tempPassword)
	if err != nil {
		return "", "", "", false, err
	}
	loginEmail = buildProvisionedEmail(cleanEmail, normalizedPhone, tenantSlug)
	nowStr := time.Now().UTC().Format("2006-01-02 15:04:05")
	refCode := generateUniqueMobileReferralCode()

	_, err = db.DB.Exec(`
		INSERT INTO users (id, email, password_hash, auth_provider, full_name, phone, account_status, mfa_enabled, referral_code, coin_balance, created_at, updated_at)
		VALUES (?, ?, ?, 'local', ?, ?, 'active', false, ?, 50, ?, ?)`,
		userID,
		loginEmail,
		hashedPassword,
		sql.NullString{String: strings.TrimSpace(fullName), Valid: strings.TrimSpace(fullName) != ""},
		sql.NullString{String: normalizedPhone, Valid: normalizedPhone != ""},
		refCode,
		nowStr,
		nowStr,
	)
	if err != nil {
		return "", "", "", false, err
	}
	return userID, loginEmail, tempPassword, true, nil
}

func dispatchMobileAccountInvites(
	ctx context.Context,
	schoolName, fullName, roleLabel, email, normalizedPhone, inviteCode, inviteLink, loginEmail, tempPassword string,
) (emailSent, smsSent bool, deliveryNotes []string) {
	if strings.TrimSpace(schoolName) == "" {
		schoolName = "Your School"
	}

	if cleanEmail := strings.TrimSpace(email); cleanEmail != "" {
		subject := fmt.Sprintf("Your %s ResultsPro Mobile App Invite (%s)", schoolName, inviteCode)
		credBlockHTML := ""
		credBlockText := ""
		if tempPassword != "" {
			credBlockHTML = fmt.Sprintf(
				`<p style="margin:12px 0;font-size:14px;color:#334155;"><strong>Login Email:</strong> %s<br/><strong>Temporary Password:</strong> %s</p>`,
				html.EscapeString(loginEmail),
				html.EscapeString(tempPassword),
			)
			credBlockText = fmt.Sprintf("Login Email: %s\nTemporary Password: %s\n", loginEmail, tempPassword)
		}
		htmlBody := fmt.Sprintf(
			`<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
				<h2 style="color:#0a2e70;margin:0 0 8px;">Welcome to %s on ResultsPro</h2>
				<p style="font-size:14px;color:#334155;">Hello %s,</p>
				<p style="font-size:14px;color:#334155;">You have been provisioned as <strong>%s</strong> for <strong>%s</strong>.</p>
				<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:16px;margin:16px 0;">
					<div style="font-size:12px;color:#64748b;text-transform:uppercase;font-weight:700;">Mobile Invite Code</div>
					<div style="font-size:22px;font-weight:800;color:#146ef5;letter-spacing:1px;margin-top:4px;">%s</div>
				</div>
				%s
				<p style="margin:16px 0;">
					<a href="%s" style="display:inline-block;background:#146ef5;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:999px;">Activate Mobile Account</a>
				</p>
				<p style="font-size:12px;color:#64748b;">Or open the ResultsPro mobile app and tap <strong>Have a School Invite Code?</strong> to set your password and sign in.</p>
			</div>`,
			html.EscapeString(schoolName),
			html.EscapeString(fullName),
			html.EscapeString(roleLabel),
			html.EscapeString(schoolName),
			html.EscapeString(inviteCode),
			credBlockHTML,
			html.EscapeString(inviteLink),
		)
		textBody := fmt.Sprintf(
			"Welcome to %s on ResultsPro\n\nHello %s,\nRole: %s\nInvite Code: %s\n%sActivate at: %s\n",
			schoolName, fullName, roleLabel, inviteCode, credBlockText, inviteLink,
		)
		if err := utils.SendEmail(cleanEmail, subject, htmlBody, textBody, schoolName+" via ResultsPro"); err != nil {
			deliveryNotes = append(deliveryNotes, "Email delivery skipped: "+err.Error())
		} else {
			emailSent = true
		}
	}

	if strings.TrimSpace(normalizedPhone) != "" {
		smsText := fmt.Sprintf(
			"%s: Your ResultsPro %s mobile invite code is %s. Activate at %s",
			schoolName, roleLabel, inviteCode, inviteLink,
		)
		client := TermiiClientFactory()
		if _, err := client.SendSMS(ctx, normalizedPhone, smsText); err != nil {
			deliveryNotes = append(deliveryNotes, "SMS delivery skipped: "+err.Error())
		} else {
			smsSent = true
		}
	}

	return emailSent, smsSent, deliveryNotes
}

// HandleMobileAccounts provisions real user accounts, tenant roles, and Email/SMS invites
// for Parents, Teachers, Students, Drivers, and School Admins.
func HandleMobileAccounts(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	var tenantName, tenantSlug string
	_ = db.DB.QueryRow(
		"SELECT COALESCE(name, ''), COALESCE(slug, '') FROM tenants WHERE id = ? LIMIT 1",
		tenantID,
	).Scan(&tenantName, &tenantSlug)

	switch r.Method {
	case http.MethodGet:
		roleFilter := strings.TrimSpace(r.URL.Query().Get("role"))
		query := `
			SELECT id, tenant_id, COALESCE(user_id, ''), full_name, COALESCE(email, ''), COALESCE(phone, ''),
			       role, COALESCE(linked_ward_or_class, ''), COALESCE(app_version, 'v2.5.1'),
			       COALESCE(device_platform, 'iOS / Android'), push_enabled, COALESCE(invite_code, ''),
			       COALESCE(account_status, 'ACTIVE'), last_active_at
			FROM campus_mobile_app_accounts
			WHERE tenant_id = ?`
		args := []interface{}{tenantID}
		if roleFilter != "" && !strings.EqualFold(roleFilter, "all") {
			if normRole, _, ok := normalizeMobileProvisionRole(roleFilter); ok {
				query += " AND LOWER(role) = ?"
				args = append(args, normRole)
			} else {
				query += " AND LOWER(role) = ?"
				args = append(args, strings.ToLower(roleFilter))
			}
		}
		query += " ORDER BY created_at DESC"

		rows, err := db.DB.Query(query, args...)
		if err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to load mobile app accounts")
			return
		}
		defer rows.Close()

		accounts := []map[string]interface{}{}
		for rows.Next() {
			var id, tID, uID, name, email, phone, role, linked, ver, dev, code, status string
			var push bool
			var lastActive time.Time
			if err := rows.Scan(&id, &tID, &uID, &name, &email, &phone, &role, &linked, &ver, &dev, &push, &code, &status, &lastActive); err == nil {
				accounts = append(accounts, map[string]interface{}{
					"id":                   id,
					"tenant_id":            tID,
					"user_id":              uID,
					"full_name":            name,
					"email":                email,
					"phone":                phone,
					"role":                 role,
					"linked_ward_or_class": linked,
					"app_version":          ver,
					"device_platform":      dev,
					"push_enabled":         push,
					"invite_code":          code,
					"invite_link":          buildMobileInviteLink(tenantSlug, code),
					"account_status":       status,
					"last_active_at":       lastActive.Format("2006-01-02 15:04"),
				})
			}
		}
		utils.JSONResponse(w, http.StatusOK, accounts)

	case http.MethodPost:
		var input struct {
			FullName          string `json:"full_name"`
			Email             string `json:"email"`
			Phone             string `json:"phone"`
			Role              string `json:"role"`
			LinkedWardOrClass string `json:"linked_ward_or_class"`
			DevicePlatform    string `json:"device_platform"`
			SendInvite        *bool  `json:"send_invite"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		input.FullName = strings.TrimSpace(input.FullName)
		input.Email = strings.ToLower(strings.TrimSpace(input.Email))
		input.Phone = strings.TrimSpace(input.Phone)
		if input.FullName == "" {
			utils.JSONError(w, http.StatusBadRequest, "full_name is required")
			return
		}
		canonicalRole, prefix, ok := normalizeMobileProvisionRole(input.Role)
		if !ok {
			utils.JSONError(w, http.StatusBadRequest, "Invalid role")
			return
		}
		if input.Email == "" && input.Phone == "" {
			utils.JSONError(w, http.StatusBadRequest, "Either email or phone is required to provision a mobile account")
			return
		}

		normalizedPhone := ""
		if input.Phone != "" {
			p, err := utils.NormalizePhoneNumber(input.Phone)
			if err != nil {
				utils.JSONError(w, http.StatusBadRequest, "Invalid phone number: "+err.Error())
				return
			}
			normalizedPhone = p
		}

		userID, loginEmail, tempPassword, isNewUser, err := findOrCreateProvisionedUser(
			input.FullName, input.Email, normalizedPhone, tenantSlug,
		)
		if err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to provision user account")
			return
		}

		if err := upsertTenantRoleForUser(userID, tenantID, canonicalRole); err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to bind user tenant role")
			return
		}

		id := uuid.New().String()
		inviteCode := generateMobileInviteCode(prefix)
		devicePlatform := strings.TrimSpace(input.DevicePlatform)
		if devicePlatform == "" {
			devicePlatform = "Invite Sent · Awaiting Login"
		}

		_, err = db.DB.Exec(`
			INSERT INTO campus_mobile_app_accounts (id, tenant_id, user_id, full_name, email, phone, role, linked_ward_or_class, app_version, device_platform, push_enabled, invite_code, account_status)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'v2.5.1', ?, true, ?, 'INVITE_SENT')`,
			id, tenantID, userID, input.FullName, input.Email, normalizedPhone, canonicalRole, strings.TrimSpace(input.LinkedWardOrClass), devicePlatform, inviteCode,
		)
		if err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to save mobile app account")
			return
		}

		inviteLink := buildMobileInviteLink(tenantSlug, inviteCode)
		shouldSend := input.SendInvite == nil || *input.SendInvite
		var emailSent, smsSent bool
		var deliveryNotes []string
		if shouldSend {
			emailSent, smsSent, deliveryNotes = dispatchMobileAccountInvites(
				r.Context(), tenantName, input.FullName, canonicalRole, input.Email, normalizedPhone, inviteCode, inviteLink, loginEmail, tempPassword,
			)
		}

		utils.JSONResponse(w, http.StatusCreated, map[string]interface{}{
			"id":                 id,
			"user_id":            userID,
			"full_name":          input.FullName,
			"email":              input.Email,
			"phone":              normalizedPhone,
			"role":               canonicalRole,
			"invite_code":        inviteCode,
			"invite_link":        inviteLink,
			"account_status":     "INVITE_SENT",
			"is_new_user":        isNewUser,
			"login_email":        loginEmail,
			"temporary_password": tempPassword,
			"email_sent":         emailSent,
			"sms_sent":           smsSent,
			"delivery_notes":     deliveryNotes,
			"message":            "Mobile app account provisioned",
		})

	case http.MethodPatch, http.MethodPut:
		var input struct {
			ID            string `json:"id"`
			AccountStatus string `json:"account_status"`
			PushEnabled   *bool  `json:"push_enabled"`
			Action        string `json:"action"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil || strings.TrimSpace(input.ID) == "" {
			utils.JSONError(w, http.StatusBadRequest, "id is required")
			return
		}

		var userID, fullName, email, phone, role, inviteCode string
		err := db.DB.QueryRow(
			"SELECT COALESCE(user_id, ''), full_name, COALESCE(email, ''), COALESCE(phone, ''), role, COALESCE(invite_code, '') FROM campus_mobile_app_accounts WHERE id = ? AND tenant_id = ? LIMIT 1",
			input.ID, tenantID,
		).Scan(&userID, &fullName, &email, &phone, &role, &inviteCode)
		if err == sql.ErrNoRows {
			utils.JSONError(w, http.StatusNotFound, "Mobile account not found")
			return
		}
		if err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to load mobile account")
			return
		}

		if strings.EqualFold(strings.TrimSpace(input.Action), "resend") {
			inviteLink := buildMobileInviteLink(tenantSlug, inviteCode)
			emailSent, smsSent, deliveryNotes := dispatchMobileAccountInvites(
				r.Context(), tenantName, fullName, role, email, phone, inviteCode, inviteLink, email, "",
			)
			utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
				"message":        "Invite re-dispatched",
				"email_sent":     emailSent,
				"sms_sent":       smsSent,
				"delivery_notes": deliveryNotes,
			})
			return
		}

		if status := strings.ToUpper(strings.TrimSpace(input.AccountStatus)); status != "" {
			_, _ = db.DB.Exec(
				"UPDATE campus_mobile_app_accounts SET account_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?",
				status, input.ID, tenantID,
			)
			if userID != "" {
				roleStatus := "active"
				if status == "SUSPENDED" || status == "REVOKED" {
					roleStatus = "suspended"
				}
				_, _ = db.DB.Exec(
					"UPDATE user_tenant_roles SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND tenant_id = ?",
					roleStatus, userID, tenantID,
				)
			}
		}

		if input.PushEnabled != nil {
			_, _ = db.DB.Exec(
				"UPDATE campus_mobile_app_accounts SET push_enabled = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?",
				*input.PushEnabled, input.ID, tenantID,
			)
		}

		utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "Mobile account updated"})

	case http.MethodDelete:
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		if id == "" {
			utils.JSONError(w, http.StatusBadRequest, "id is required")
			return
		}
		var userID string
		_ = db.DB.QueryRow(
			"SELECT COALESCE(user_id, '') FROM campus_mobile_app_accounts WHERE id = ? AND tenant_id = ? LIMIT 1",
			id, tenantID,
		).Scan(&userID)

		_, _ = db.DB.Exec("DELETE FROM campus_mobile_app_accounts WHERE id = ? AND tenant_id = ?", id, tenantID)
		if userID != "" {
			_, _ = db.DB.Exec(
				"UPDATE user_tenant_roles SET status = 'revoked', updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND tenant_id = ?",
				userID, tenantID,
			)
		}
		utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "Mobile account revoked"})

	default:
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// HandleMobileInvitePreview returns safe public metadata for an invite code.
func HandleMobileInvitePreview(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("code")))
	if code == "" {
		utils.JSONError(w, http.StatusBadRequest, "code is required")
		return
	}

	var tenantID, fullName, role, linked, accountStatus, schoolName, tenantSlug string
	err := db.DB.QueryRow(`
		SELECT a.tenant_id, a.full_name, a.role, COALESCE(a.linked_ward_or_class, ''),
		       COALESCE(a.account_status, 'ACTIVE'), COALESCE(t.name, ''), COALESCE(t.slug, '')
		FROM campus_mobile_app_accounts a
		LEFT JOIN tenants t ON t.id = a.tenant_id
		WHERE UPPER(a.invite_code) = ?
		LIMIT 1`,
		code,
	).Scan(&tenantID, &fullName, &role, &linked, &accountStatus, &schoolName, &tenantSlug)
	if err == sql.ErrNoRows {
		utils.JSONError(w, http.StatusNotFound, "Invite code not found")
		return
	}
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to verify invite code")
		return
	}

	normStatus := strings.ToUpper(strings.TrimSpace(accountStatus))
	if normStatus == "SUSPENDED" || normStatus == "REVOKED" {
		utils.JSONError(w, http.StatusForbidden, "This mobile invite has been suspended or revoked by your school")
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"invite_code":             code,
		"full_name":               fullName,
		"role":                    role,
		"linked_ward_or_class":    linked,
		"school_name":             schoolName,
		"tenant_id":               tenantID,
		"tenant_slug":             tenantSlug,
		"account_status":          normStatus,
		"requires_password_setup": normStatus == "INVITE_SENT",
	})
}

// HandleMobileInviteRedeem activates a provisioned mobile invite code and issues a real JWT session.
func HandleMobileInviteRedeem(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		InviteCode     string `json:"invite_code"`
		NewPassword    string `json:"new_password"`
		Password       string `json:"password"`
		DevicePlatform string `json:"device_platform"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	code := strings.ToUpper(strings.TrimSpace(input.InviteCode))
	if code == "" {
		utils.JSONError(w, http.StatusBadRequest, "invite_code is required")
		return
	}

	var accID, tenantID, userID, fullName, email, phone, role, accountStatus, tenantSlug string
	err := db.DB.QueryRow(`
		SELECT a.id, a.tenant_id, COALESCE(a.user_id, ''), a.full_name, COALESCE(a.email, ''),
		       COALESCE(a.phone, ''), a.role, COALESCE(a.account_status, 'ACTIVE'), COALESCE(t.slug, '')
		FROM campus_mobile_app_accounts a
		LEFT JOIN tenants t ON t.id = a.tenant_id
		WHERE UPPER(a.invite_code) = ?
		LIMIT 1`,
		code,
	).Scan(&accID, &tenantID, &userID, &fullName, &email, &phone, &role, &accountStatus, &tenantSlug)
	if err == sql.ErrNoRows {
		utils.JSONError(w, http.StatusNotFound, "Invite code not found")
		return
	}
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to redeem invite code")
		return
	}

	normStatus := strings.ToUpper(strings.TrimSpace(accountStatus))
	if normStatus == "SUSPENDED" || normStatus == "REVOKED" {
		utils.JSONError(w, http.StatusForbidden, "This mobile invite has been suspended or revoked by your school")
		return
	}

	canonicalRole, _, ok := normalizeMobileProvisionRole(role)
	if !ok {
		canonicalRole = strings.ToLower(strings.TrimSpace(role))
	}
	devicePlatform := strings.TrimSpace(input.DevicePlatform)
	if devicePlatform == "" {
		devicePlatform = "ResultsPro Mobile"
	}

	// Case A: Signed-in user redeeming from JoinSchoolPage
	var callerUserID string
	if tokenString := utils.ExtractAccessToken(r); tokenString != "" {
		if token, vErr := utils.VerifyToken(tokenString); vErr == nil && token.Valid {
			if claims, ok := token.Claims.(jwt.MapClaims); ok {
				if sub, sErr := claims.GetSubject(); sErr == nil && strings.TrimSpace(sub) != "" {
					callerUserID = strings.TrimSpace(sub)
				}
			}
		}
	}

	if callerUserID != "" {
		targetUserID := userID
		if targetUserID == "" {
			targetUserID = callerUserID
		} else if targetUserID != callerUserID {
			utils.JSONError(w, http.StatusForbidden, "This invite code is bound to another account")
			return
		}
		if err := upsertTenantRoleForUser(targetUserID, tenantID, canonicalRole); err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to activate school workspace role")
			return
		}
		_, _ = db.DB.Exec(
			"UPDATE campus_mobile_app_accounts SET user_id = ?, account_status = 'ACTIVE', device_platform = ?, last_active_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
			targetUserID, devicePlatform, accID,
		)
		resp, err := issueUserSession(w, r, targetUserID, tenantID)
		if err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to create session")
			return
		}
		utils.JSONResponse(w, http.StatusOK, resp)
		return
	}

	// Ensure legacy rows without user_id get a real user created
	if userID == "" {
		createdID, _, _, _, cErr := findOrCreateProvisionedUser(fullName, email, phone, tenantSlug)
		if cErr != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to initialize user account")
			return
		}
		userID = createdID
	}

	if normStatus == "INVITE_SENT" {
		newPw := strings.TrimSpace(input.NewPassword)
		if newPw == "" {
			newPw = strings.TrimSpace(input.Password)
		}
		if len(newPw) < 6 {
			utils.JSONError(w, http.StatusBadRequest, "Please choose a password of at least 6 characters")
			return
		}
		hashed, hErr := utils.HashPassword(newPw)
		if hErr != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to secure password")
			return
		}
		nowStr := time.Now().UTC().Format("2006-01-02 15:04:05")
		if _, err := db.DB.Exec(
			"UPDATE users SET password_hash = ?, account_status = 'active', updated_at = ? WHERE id = ?",
			hashed, nowStr, userID,
		); err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to save password")
			return
		}
	} else {
		pw := strings.TrimSpace(input.Password)
		if pw == "" {
			pw = strings.TrimSpace(input.NewPassword)
		}
		var pwHash string
		if err := db.DB.QueryRow("SELECT password_hash FROM users WHERE id = ? LIMIT 1", userID).Scan(&pwHash); err != nil || !utils.CheckPasswordHash(pw, pwHash) {
			utils.JSONError(w, http.StatusUnauthorized, "Invalid password for this invite account")
			return
		}
	}

	if err := upsertTenantRoleForUser(userID, tenantID, canonicalRole); err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to activate school workspace role")
		return
	}

	_, _ = db.DB.Exec(
		"UPDATE campus_mobile_app_accounts SET user_id = ?, account_status = 'ACTIVE', device_platform = ?, last_active_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
		userID, devicePlatform, accID,
	)

	resp, err := issueUserSession(w, r, userID, tenantID)
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to issue session")
		return
	}
	utils.JSONResponse(w, http.StatusOK, resp)
}

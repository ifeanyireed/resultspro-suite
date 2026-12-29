package handlers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/utils"
)

// HandleCreateTenant registers a new organization/tenant
func HandleCreateTenant(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		ID                 string  `json:"id"`
		Name               string  `json:"name"`
		Slug               string  `json:"slug"`
		CustomDomain       string  `json:"custom_domain"`
		TenantCode         string  `json:"tenant_code"`
		ShortName          string  `json:"short_name"`
		Motto              string  `json:"motto"`
		ContactEmail       string  `json:"contact_email"`
		ContactPhone       string  `json:"contact_phone"`
		ContactPersonName  string  `json:"contact_person_name"`
		FullAddress        string  `json:"full_address"`
		State              string  `json:"state"`
		LGA                string  `json:"lga"`
		AgentID            string  `json:"agent_id"` // referred_by_agent_id
		ReferralCode       string  `json:"referral_code"`
		SubscriptionTier   string  `json:"subscription_tier"`
		Type               string  `json:"type"`
		LogoUrl            string  `json:"logo_url"`
		PrimaryColor       string  `json:"primary_color"`
		SecondaryColor     string  `json:"secondary_color"`
		AccentColor        string  `json:"accent_color"`
		PaymentMode        string  `json:"payment_mode"`
		PlatformFeePercent float64 `json:"platform_fee_percent"`
		EnabledModules     string  `json:"enabled_modules"`
		UserID             string  `json:"user_id"` // Optional creator ID to automatically assign tenant-admin role
	}

	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	if input.Name == "" || input.Slug == "" {
		utils.JSONError(w, http.StatusBadRequest, "Name and slug are required")
		return
	}

	tenantID := input.ID
	if tenantID == "" {
		tenantID = uuid.New().String()
	}

	tier := input.SubscriptionTier
	if tier == "" {
		tier = "FREE"
	}

	now := time.Now().UTC().Format("2006-01-02 15:04:05")

	tenantType := input.Type
	if tenantType == "" {
		tenantType = "SCHOOL"
	}

	input.Slug = strings.ToLower(strings.TrimSpace(input.Slug))
	defaultSubdomain := input.Slug + ".scholars.ng"

	cleanCustomDomain := normalizeDomainInput(input.CustomDomain)

	paymentMode := input.PaymentMode
	if paymentMode == "" {
		paymentMode = "managed"
	}
	platformFee := input.PlatformFeePercent
	if platformFee == 0 {
		platformFee = 5.0
	}

	resolvedAgentID := strings.TrimSpace(input.AgentID)
	if resolvedAgentID == "" && strings.TrimSpace(input.ReferralCode) != "" {
		if agID, _, _, refErr := ResolveAgentOrUserByReferralCode(input.ReferralCode); refErr == nil && agID != "" {
			resolvedAgentID = agID
		}
	}
	if resolvedAgentID == "" && strings.TrimSpace(input.UserID) != "" {
		var creatorReferrer sql.NullString
		if refErr := db.DB.QueryRow(`SELECT referred_by FROM users WHERE id = ?`, strings.TrimSpace(input.UserID)).Scan(&creatorReferrer); refErr == nil && creatorReferrer.Valid {
			resolvedAgentID = strings.TrimSpace(creatorReferrer.String)
		}
	}

	query := `
		INSERT INTO tenants (id, type, name, slug, default_subdomain, custom_domain, tenant_code, short_name, motto, contact_email, contact_phone, contact_person_name, full_address, state, lga, primary_color, secondary_color, accent_color, logo_url, payment_mode, platform_fee_percent, enabled_modules, status, verification_status, referred_by_agent_id, subscription_tier, created_at, updated_at) 
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 'PENDING_VERIFICATION', ?, ?, ?, ?)`

	_, err := db.DB.Exec(query,
		tenantID,
		tenantType,
		input.Name,
		input.Slug,
		defaultSubdomain,
		sql.NullString{String: cleanCustomDomain, Valid: cleanCustomDomain != ""},
		sql.NullString{String: input.TenantCode, Valid: input.TenantCode != ""},
		sql.NullString{String: input.ShortName, Valid: input.ShortName != ""},
		sql.NullString{String: input.Motto, Valid: input.Motto != ""},
		sql.NullString{String: input.ContactEmail, Valid: input.ContactEmail != ""},
		sql.NullString{String: input.ContactPhone, Valid: input.ContactPhone != ""},
		sql.NullString{String: input.ContactPersonName, Valid: input.ContactPersonName != ""},
		sql.NullString{String: input.FullAddress, Valid: input.FullAddress != ""},
		sql.NullString{String: input.State, Valid: input.State != ""},
		sql.NullString{String: input.LGA, Valid: input.LGA != ""},
		sql.NullString{String: input.PrimaryColor, Valid: input.PrimaryColor != ""},
		sql.NullString{String: input.SecondaryColor, Valid: input.SecondaryColor != ""},
		sql.NullString{String: input.AccentColor, Valid: input.AccentColor != ""},
		sql.NullString{String: input.LogoUrl, Valid: input.LogoUrl != ""},
		paymentMode,
		platformFee,
		sql.NullString{String: input.EnabledModules, Valid: input.EnabledModules != ""},
		sql.NullString{String: resolvedAgentID, Valid: resolvedAgentID != ""},
		tier,
		now,
		now,
	)

	if err != nil {
		log.Printf("Error creating tenant: %v", err)
		utils.JSONError(w, http.StatusConflict, "Tenant with this name or slug already exists")
		return
	}


	if input.UserID != "" {
		roleID := uuid.New().String()
		roleQuery := `INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status, created_at, updated_at) VALUES (?, ?, ?, 'tenant-admin', 'active', ?, ?)`
		_, roleErr := db.DB.Exec(roleQuery, roleID, input.UserID, tenantID, now, now)
		if roleErr != nil {
			log.Printf("Error assigning tenant-admin role to user %s for tenant %s: %v", input.UserID, tenantID, roleErr)
		}
	} else if input.ContactEmail != "" {
		// Auto-create or fetch user for ContactEmail and assign tenant-admin
		var existingUserID string
		err := db.DB.QueryRow("SELECT id FROM users WHERE email = ?", input.ContactEmail).Scan(&existingUserID)
		
		if err != nil {
			// User does not exist, create them
			existingUserID = uuid.New().String()
			hashedPass, _ := utils.HashPassword("Password123!")
			db.DB.Exec("INSERT INTO users (id, email, password_hash, auth_provider, account_status, created_at, updated_at) VALUES (?, ?, ?, 'local', 'verified', ?, ?)", 
				existingUserID, input.ContactEmail, hashedPass, now, now)
		}
		
		roleID := uuid.New().String()
		db.DB.Exec("INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status, created_at, updated_at) VALUES (?, ?, ?, 'tenant-admin', 'active', ?, ?)", 
			roleID, existingUserID, tenantID, now, now)
	}

	utils.JSONResponse(w, http.StatusCreated, map[string]interface{}{
		"id":      tenantID,
		"name":    input.Name,
		"slug":    input.Slug,
		"message": "Tenant registered successfully",
	})
}

// HandleGetTenant retrieves a single tenant by ID or slug
func HandleGetTenant(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(r.URL.Path, "/")
	identifier := parts[len(parts)-1]

	var s models.Tenant
	var defaultSubdomain, customDomain, tenantCode, shortName, motto, logoURL, logoEmoji, primaryColor, secondaryColor, accentColor sql.NullString
	var contactEmail, contactPhone, contactPerson, fullAddress, state, lga, agentID, subTier, subExpires, settings sql.NullString

	var tenantType, enabledModules sql.NullString

	query := `
		SELECT id, type, name, slug, default_subdomain, custom_domain, tenant_code, short_name, motto, logo_url, logo_emoji, primary_color, secondary_color, accent_color, contact_email, contact_phone, contact_person_name, full_address, state, lga, status, verification_status, referred_by_agent_id, subscription_tier, subscription_expires_at, enabled_modules, settings, created_at, updated_at 
		FROM tenants WHERE id = ? OR slug = ?`

	err := db.DB.QueryRow(query, identifier, identifier).Scan(
		&s.ID, &tenantType, &s.Name, &s.Slug, &defaultSubdomain, &customDomain, &tenantCode, &shortName, &motto, &logoURL, &logoEmoji, &primaryColor, &secondaryColor, &accentColor,
		&contactEmail, &contactPhone, &contactPerson, &fullAddress, &state, &lga, &s.Status, &s.VerificationStatus, &agentID,
		&subTier, &subExpires, &enabledModules, &settings, &s.CreatedAt, &s.UpdatedAt,
	)

	if err == sql.ErrNoRows {
		utils.JSONError(w, http.StatusNotFound, "Tenant not found")
		return
	} else if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Database error")
		return
	}

	if defaultSubdomain.Valid {
		s.DefaultSubdomain = defaultSubdomain.String
	}
	if customDomain.Valid {
		s.CustomDomain = customDomain.String
	}

	if tenantCode.Valid {
		s.TenantCode = tenantCode.String
	}
	if shortName.Valid {
		s.ShortName = shortName.String
	}
	if motto.Valid {
		s.Motto = motto.String
	}
	if logoURL.Valid {
		s.LogoURL = logoURL.String
	}
	if logoEmoji.Valid {
		s.LogoEmoji = logoEmoji.String
	}
	if primaryColor.Valid {
		s.PrimaryColor = primaryColor.String
	}
	if secondaryColor.Valid {
		s.SecondaryColor = secondaryColor.String
	}
	if accentColor.Valid {
		s.AccentColor = accentColor.String
	}
	if contactEmail.Valid {
		s.ContactEmail = contactEmail.String
	}
	if contactPhone.Valid {
		s.ContactPhone = contactPhone.String
	}
	if contactPerson.Valid {
		s.ContactPersonName = contactPerson.String
	}
	if fullAddress.Valid {
		s.FullAddress = fullAddress.String
	}
	if state.Valid {
		s.State = state.String
	}
	if lga.Valid {
		s.LGA = lga.String
	}
	if agentID.Valid {
		s.ReferredByAgentID = agentID.String
	}
	if subTier.Valid {
		s.SubscriptionTier = subTier.String
	}
	if tenantType.Valid {
		s.Type = tenantType.String
	}
	if enabledModules.Valid {
		s.EnabledModules = enabledModules.String
	}
	if settings.Valid {
		s.Settings = settings.String
	}
	if subExpires.Valid {
		t, _ := time.Parse("2006-01-02 15:04:05", subExpires.String)
		s.SubscriptionExpiresAt = &t
	}

	utils.JSONResponse(w, http.StatusOK, s)
}

// HandleVerifyTenant updates the verification status of a tenant
func HandleVerifyTenant(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPatch && r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	parts := strings.Split(r.URL.Path, "/")
	tenantID := ""
	for i, part := range parts {
		if part == "verify" && i+1 < len(parts) {
			tenantID = parts[i+1]
			break
		}
	}

	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "Tenant ID is required")
		return
	}

	var input struct {
		Status string `json:"status"` // VERIFIED, REJECTED
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil || input.Status == "" {
		utils.JSONError(w, http.StatusBadRequest, "Status is required (VERIFIED, REJECTED)")
		return
	}

	now := time.Now().UTC()
	updates := map[string]interface{}{
		"verification_status": input.Status,
		"status":              "ACTIVE",
		"updated_at":          now,
	}

	if err := db.GormDB.Model(&models.Tenant{}).Where("id = ?", tenantID).Updates(updates).Error; err != nil {
		log.Printf("Verify Tenant DB Error: %v", err)
		utils.JSONError(w, http.StatusInternalServerError, "Database error: "+err.Error())
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]string{
		"tenant_id":           tenantID,
		"verification_status": input.Status,
		"message":             "Tenant verification updated successfully",
	})
}

// HandleGetTenantHierarchy retrieves the full academic structure (classes, sections, subjects)
func HandleGetTenantHierarchy(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(r.URL.Path, "/")
	tenantID := ""
	for i, part := range parts {
		if part == "hierarchy" && i+1 < len(parts) {
			tenantID = parts[i+1]
			break
		}
	}

	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "Tenant ID is required")
		return
	}

	type SectionData struct {
		ID         string `json:"id"`
		Name       string `json:"name"`
		RoomNumber string `json:"room_number"`
	}
	type ClassData struct {
		ID       string        `json:"id"`
		Name     string        `json:"name"`
		Level    int           `json:"level"`
		Sections []SectionData `json:"sections"`
	}
	type SubjectData struct {
		ID   string `json:"id"`
		Name string `json:"name"`
		Code string `json:"code"`
	}
	type HierarchyResponse struct {
		TenantID string        `json:"tenant_id"`
		Classes  []ClassData   `json:"classes"`
		Subjects []SubjectData `json:"subjects"`
	}

	response := HierarchyResponse{TenantID: tenantID, Classes: []ClassData{}, Subjects: []SubjectData{}}

	// Fetch subjects
	subRows, err := db.DB.Query("SELECT id, name, code FROM subjects WHERE tenant_id = ? ORDER BY name ASC", tenantID)
	if err == nil {
		defer subRows.Close()
		for subRows.Next() {
			var sub SubjectData
			var code sql.NullString
			if err := subRows.Scan(&sub.ID, &sub.Name, &code); err == nil {
				if code.Valid {
					sub.Code = code.String
				}
				response.Subjects = append(response.Subjects, sub)
			}
		}
	}

	// Fetch classes
	classRows, err := db.DB.Query("SELECT id, name, level FROM classes WHERE tenant_id = ? ORDER BY level ASC, name ASC", tenantID)
	if err == nil {
		defer classRows.Close()
		for classRows.Next() {
			var cls ClassData
			var level sql.NullInt64
			if err := classRows.Scan(&cls.ID, &cls.Name, &level); err == nil {
				if level.Valid {
					cls.Level = int(level.Int64)
				}
				cls.Sections = []SectionData{}

				secRows, secErr := db.DB.Query("SELECT id, name, room_number FROM sections WHERE class_id = ? ORDER BY name ASC", cls.ID)
				if secErr == nil {
					for secRows.Next() {
						var sec SectionData
						var room sql.NullString
						if err := secRows.Scan(&sec.ID, &sec.Name, &room); err == nil {
							if room.Valid {
								sec.RoomNumber = room.String
							}
							cls.Sections = append(cls.Sections, sec)
						}
					}
					secRows.Close()
				}
				response.Classes = append(response.Classes, cls)
			}
		}
	}

	utils.JSONResponse(w, http.StatusOK, response)
}

// HandleGetTenantBranding returns the branding and layout configuration for TenantHub
func HandleGetTenantBranding(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(r.URL.Path, "/")
	tenantID := ""
	for i, part := range parts {
		if part == "branding" && i+1 < len(parts) {
			tenantID = parts[i+1]
			break
		}
	}

	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "Tenant ID is required")
		return
	}

	var name, slug, primaryColor, secondaryColor, accentColor, logoURL, logoEmoji, motto, contactEmail, contactPhone, contactPerson, fullAddress, settings sql.NullString
	err := db.DB.QueryRow("SELECT name, slug, primary_color, secondary_color, accent_color, logo_url, logo_emoji, motto, contact_email, contact_phone, contact_person_name, full_address, settings FROM tenants WHERE id = ? OR slug = ?", tenantID, tenantID).
		Scan(&name, &slug, &primaryColor, &secondaryColor, &accentColor, &logoURL, &logoEmoji, &motto, &contactEmail, &contactPhone, &contactPerson, &fullAddress, &settings)

	if err != nil {
		utils.JSONError(w, http.StatusNotFound, "Tenant not found")
		return
	}

	response := map[string]interface{}{
		"branding": map[string]interface{}{
			"name":            name.String,
			"slug":            slug.String,
			"logo_url":        logoURL.String,
			"logo_emoji":      logoEmoji.String,
			"primary_color":   primaryColor.String,
			"secondary_color": secondaryColor.String,
			"accent_color":    accentColor.String,
			"motto":           motto.String,
		},
		"content": map[string]interface{}{
			"contact": map[string]interface{}{
				"email":          contactEmail.String,
				"phone":          contactPhone.String,
				"contact_person": contactPerson.String,
				"address":        fullAddress.String,
			},
		},
	}

	if settings.Valid && settings.String != "" {
		var settingsContent map[string]interface{}
		if err := json.Unmarshal([]byte(settings.String), &settingsContent); err == nil {
			for k, v := range settingsContent {
				response["content"].(map[string]interface{})[k] = v
			}
		}
	}

	content := response["content"].(map[string]interface{})
	if _, ok := content["home"]; !ok {
		content["home"] = map[string]interface{}{
			"hero_title":    "Welcome to " + name.String,
			"hero_subtitle": "Excellence in education and character development.",
		}
	}

	utils.JSONResponse(w, http.StatusOK, response)
}

// HandleUpdateTenantBranding updates colors, logos, and custom UI skinning settings
func HandleUpdateTenantBranding(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost && r.Method != http.MethodPatch && r.Method != http.MethodPut {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	parts := strings.Split(r.URL.Path, "/")
	tenantID := ""
	for i, part := range parts {
		if part == "branding" && i+1 < len(parts) {
			tenantID = parts[i+1]
			break
		}
	}

	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "Tenant ID is required")
		return
	}

	var input map[string]interface{}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid JSON input")
		return
	}

	now := time.Now().UTC().Format("2006-01-02 15:04:05")

	if branding, ok := input["branding"].(map[string]interface{}); ok {
		if primary, ok := branding["primary_color"].(string); ok {
			db.DB.Exec("UPDATE tenants SET primary_color = ?, updated_at = ? WHERE id = ?", primary, now, tenantID)
		}
		if secondary, ok := branding["secondary_color"].(string); ok {
			db.DB.Exec("UPDATE tenants SET secondary_color = ?, updated_at = ? WHERE id = ?", secondary, now, tenantID)
		}
		if accent, ok := branding["accent_color"].(string); ok {
			db.DB.Exec("UPDATE tenants SET accent_color = ?, updated_at = ? WHERE id = ?", accent, now, tenantID)
		}
		if logo, ok := branding["logo_url"].(string); ok {
			db.DB.Exec("UPDATE tenants SET logo_url = ?, updated_at = ? WHERE id = ?", logo, now, tenantID)
		}
		if heroBg, ok := branding["hero_bg_url"].(string); ok {
			db.DB.Exec("UPDATE tenants SET hero_bg_url = ?, updated_at = ? WHERE id = ?", heroBg, now, tenantID)
		}
		if emoji, ok := branding["logo_emoji"].(string); ok {
			db.DB.Exec("UPDATE tenants SET logo_emoji = ?, updated_at = ? WHERE id = ?", emoji, now, tenantID)
		}
		if motto, ok := branding["motto"].(string); ok {
			db.DB.Exec("UPDATE tenants SET motto = ?, updated_at = ? WHERE id = ?", motto, now, tenantID)
		}
	}

	if content, ok := input["content"].(map[string]interface{}); ok {
		if contact, ok := content["contact"].(map[string]interface{}); ok {
			if email, ok := contact["email"].(string); ok {
				db.DB.Exec("UPDATE tenants SET contact_email = ?, updated_at = ? WHERE id = ?", email, now, tenantID)
			}
			if phone, ok := contact["phone"].(string); ok {
				db.DB.Exec("UPDATE tenants SET contact_phone = ?, updated_at = ? WHERE id = ?", phone, now, tenantID)
			}
			if person, ok := contact["contact_person"].(string); ok {
				db.DB.Exec("UPDATE tenants SET contact_person_name = ?, updated_at = ? WHERE id = ?", person, now, tenantID)
			}
			if address, ok := contact["address"].(string); ok {
				db.DB.Exec("UPDATE tenants SET full_address = ?, updated_at = ? WHERE id = ?", address, now, tenantID)
			}
		}

		contentJSON, _ := json.Marshal(content)
		db.DB.Exec("UPDATE tenants SET settings = ?, updated_at = ? WHERE id = ?", string(contentJSON), now, tenantID)
	}

	utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "Branding and content updated successfully"})
}

// HandleListTenants returns a paginated/filtered list of tenants
func HandleListTenants(w http.ResponseWriter, r *http.Request) {
	rows, err := db.DB.Query("SELECT id, type, name, slug, default_subdomain, custom_domain, status, verification_status, state, lga, subscription_tier, created_at, contact_email, primary_color, secondary_color, accent_color, logo_url, contact_phone, contact_person_name, full_address, payment_mode, platform_fee_percent, dva_account_number, paystack_status, paystack_public_key, paystack_secret_key FROM tenants ORDER BY created_at DESC LIMIT 200")
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Database error")
		return
	}
	defer rows.Close()

	type TenantSummary struct {
		ID                 string    `json:"id"`
		Type               string    `json:"type"`
		Name               string    `json:"name"`
		Slug               string    `json:"slug"`
		DefaultSubdomain   string    `json:"default_subdomain,omitempty"`
		CustomDomain       string    `json:"custom_domain,omitempty"`
		Status             string    `json:"status"`
		VerificationStatus string    `json:"verification_status"`
		State              string    `json:"state,omitempty"`
		LGA                string    `json:"lga,omitempty"`
		SubscriptionTier   string    `json:"subscription_tier"`
		CreatedAt          time.Time `json:"created_at"`
		ContactEmail       string    `json:"contact_email,omitempty"`
		PrimaryColor       string    `json:"primary_color,omitempty"`
		SecondaryColor     string    `json:"secondary_color,omitempty"`
		AccentColor        string    `json:"accent_color,omitempty"`
		LogoURL            string    `json:"logo_url,omitempty"`
		ContactPhone       string    `json:"contact_phone,omitempty"`
		ContactPersonName  string    `json:"contact_person_name,omitempty"`
		FullAddress        string    `json:"full_address,omitempty"`
		PaymentMode        string    `json:"payment_mode,omitempty"`
		PlatformFeePercent float64   `json:"platform_fee_percent,omitempty"`
		DvaAccountNumber   string    `json:"dva_account_number,omitempty"`
		PaystackStatus     string    `json:"paystack_status,omitempty"`
		PaystackPublicKey  string    `json:"paystack_public_key,omitempty"`
		PaystackSecretKey  string    `json:"paystack_secret_key,omitempty"`
	}

	tenants := []TenantSummary{}
	for rows.Next() {
		var s TenantSummary
		var defaultSubdomain, customDomain, state, lga, tier, tenantType, contactEmail, primaryColor, secondaryColor, accentColor, logoUrl, contactPhone, contactPersonName, fullAddress, paymentMode, dvaAcc, pStatus, paystackPub, paystackSec sql.NullString
		var pFee sql.NullFloat64
		if err := rows.Scan(&s.ID, &tenantType, &s.Name, &s.Slug, &defaultSubdomain, &customDomain, &s.Status, &s.VerificationStatus, &state, &lga, &tier, &s.CreatedAt, &contactEmail, &primaryColor, &secondaryColor, &accentColor, &logoUrl, &contactPhone, &contactPersonName, &fullAddress, &paymentMode, &pFee, &dvaAcc, &pStatus, &paystackPub, &paystackSec); err == nil {
			if defaultSubdomain.Valid {
				s.DefaultSubdomain = defaultSubdomain.String
			}
			if customDomain.Valid {
				s.CustomDomain = customDomain.String
			}
			if tenantType.Valid {
				s.Type = tenantType.String
			}
			if state.Valid {
				s.State = state.String
			}
			if lga.Valid {
				s.LGA = lga.String
			}
			if tier.Valid {
				s.SubscriptionTier = tier.String
			}
			if contactEmail.Valid {
				s.ContactEmail = contactEmail.String
			}
			if primaryColor.Valid {
				s.PrimaryColor = primaryColor.String
			}
			if secondaryColor.Valid {
				s.SecondaryColor = secondaryColor.String
			}
			if accentColor.Valid {
				s.AccentColor = accentColor.String
			}
			if logoUrl.Valid {
				s.LogoURL = logoUrl.String
			}
			if contactPhone.Valid {
				s.ContactPhone = contactPhone.String
			}
			if contactPersonName.Valid {
				s.ContactPersonName = contactPersonName.String
			}
			if fullAddress.Valid {
				s.FullAddress = fullAddress.String
			}
			if paymentMode.Valid {
				s.PaymentMode = paymentMode.String
			} else {
				s.PaymentMode = "managed"
			}
			if pFee.Valid {
				s.PlatformFeePercent = pFee.Float64
			} else {
				s.PlatformFeePercent = 5.0
			}
			if dvaAcc.Valid {
				s.DvaAccountNumber = dvaAcc.String
			}
			if pStatus.Valid {
				s.PaystackStatus = pStatus.String
			} else {
				s.PaystackStatus = "pending"
			}
			if paystackPub.Valid {
				s.PaystackPublicKey = paystackPub.String
			}
			if paystackSec.Valid {
				s.PaystackSecretKey = paystackSec.String
			}
			tenants = append(tenants, s)
		} else {
            // Log error so we don't silently fail in the future
            log.Printf("Scan error in GetTenants: %v", err)
        }
	}

	utils.JSONResponse(w, http.StatusOK, tenants)
}

// HandleAssignTenantRole assigns a user to a tenant with a specific role
func HandleAssignTenantRole(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		UserID   string `json:"user_id"`
		TenantID string `json:"tenant_id"`
		Role     string `json:"role"` // student, teacher, parent, tenant-admin, super-admin, agent, support
		Status   string `json:"status"`
	}

	if err := json.NewDecoder(r.Body).Decode(&input); err != nil || input.UserID == "" || input.TenantID == "" || input.Role == "" {
		utils.JSONError(w, http.StatusBadRequest, "user_id, tenant_id, and role are required")
		return
	}

	status := input.Status
	if status == "" {
		status = "active"
	}

	id := uuid.New().String()
	now := time.Now().UTC().Format("2006-01-02 15:04:05")

	query := `
		INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status, created_at, updated_at) 
		VALUES (?, ?, ?, ?, ?, ?, ?) 
		ON DUPLICATE KEY UPDATE status = VALUES(status), updated_at = VALUES(updated_at)`

	_, err := db.DB.Exec(query, id, input.UserID, input.TenantID, strings.ToLower(input.Role), status, now, now)
	if err != nil {
		log.Printf("Assign role error: %v", err)
		utils.JSONError(w, http.StatusInternalServerError, "Failed to assign role")
		return
	}

	if strings.ToLower(input.Role) == "student" {
		go AutoProvisionSingleStudent(input.UserID, input.TenantID)
	}

	utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "Role assigned successfully"})
}

// HandleGetTenantRoles lists users and their roles for a tenant
func HandleGetTenantRoles(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(r.URL.Path, "/")
	tenantID := ""
	for i, part := range parts {
		if part == "roles" && i+1 < len(parts) {
			tenantID = parts[i+1]
			break
		}
	}

	roleFilter := r.URL.Query().Get("role")

	query := `
		SELECT r.id, r.user_id, u.email, u.full_name, r.role, r.status, r.created_at
		FROM user_tenant_roles r
		JOIN users u ON r.user_id = u.id
		WHERE r.tenant_id = ? AND u.deleted_at IS NULL`

	args := []interface{}{tenantID}
	if roleFilter != "" {
		query += " AND r.role = ?"
		args = append(args, roleFilter)
	}

	rows, err := db.DB.Query(query, args...)
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Database error")
		return
	}
	defer rows.Close()

	type RoleUser struct {
		ID        string    `json:"id"`
		UserID    string    `json:"user_id"`
		Email     string    `json:"email"`
		FullName  string    `json:"full_name"`
		Role      string    `json:"role"`
		Status    string    `json:"status"`
		CreatedAt time.Time `json:"created_at"`
	}

	results := []RoleUser{}
	for rows.Next() {
		var ru RoleUser
		var fullName sql.NullString
		if err := rows.Scan(&ru.ID, &ru.UserID, &ru.Email, &fullName, &ru.Role, &ru.Status, &ru.CreatedAt); err == nil {
			if fullName.Valid {
				ru.FullName = fullName.String
			}
			results = append(results, ru)
		}
	}

	utils.JSONResponse(w, http.StatusOK, results)
}

// HandleRemoveTenantRole deletes a specific role link
func HandleRemoveTenantRole(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	parts := strings.Split(r.URL.Path, "/")
	roleID := parts[len(parts)-1]

	_, err := db.DB.Exec("DELETE FROM user_tenant_roles WHERE id = ?", roleID)
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to delete role")
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "Role removed successfully"})
}

func normalizeDomainInput(raw string) string {
	d := strings.ToLower(strings.TrimSpace(raw))
	d = strings.TrimPrefix(d, "https://")
	d = strings.TrimPrefix(d, "http://")
	d = strings.Split(d, "/")[0]
	d = strings.Split(d, ":")[0]
	d = strings.TrimPrefix(d, "www.")
	return d
}

// HandleResolveTenant resolves a tenant by its id, slug, default_subdomain, or custom_domain
func HandleResolveTenant(w http.ResponseWriter, r *http.Request) {
	rawDomain := r.URL.Query().Get("domain")
	if rawDomain == "" {
		rawDomain = r.Header.Get("X-Tenant-Slug")
	}
	if rawDomain == "" {
		rawDomain = r.Header.Get("X-Tenant-Domain")
	}
	if rawDomain == "" {
		utils.JSONError(w, http.StatusBadRequest, "Domain or slug is required")
		return
	}

	domain := normalizeDomainInput(rawDomain)
	wwwDomain := "www." + domain
	slugCandidate := domain
	for _, suffix := range []string{".scholars.ng", ".resultspro.ng", ".localhost", ".scholars.local"} {
		if strings.HasSuffix(slugCandidate, suffix) {
			slugCandidate = strings.TrimSuffix(slugCandidate, suffix)
			break
		}
	}
	scholarsSubdomain := slugCandidate + ".scholars.ng"
	resultsproSubdomain := slugCandidate + ".resultspro.ng"

	// 1. Fast Redis Cache lookup (L2)
	cacheKey := utils.GlobalRedis.BuildKey("users", "global", "domain", domain)
	if cachedVal, ok := utils.GlobalRedis.Get(r.Context(), cacheKey); ok && cachedVal != "" {
		var cachedTenant models.Tenant
		if err := json.Unmarshal([]byte(cachedVal), &cachedTenant); err == nil && cachedTenant.ID != "" {
			utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
				"tenant": cachedTenant,
				"cached": true,
			})
			return
		}
	}

	var t models.Tenant
	if err := db.GormDB.Where(
		"id = ? OR LOWER(slug) = ? OR LOWER(default_subdomain) IN (?, ?, ?) OR LOWER(custom_domain) IN (?, ?)",
		domain,
		slugCandidate,
		domain,
		scholarsSubdomain,
		resultsproSubdomain,
		domain,
		wwwDomain,
	).First(&t).Error; err != nil {
		// If a valid subdomain slug is requested in dev/staging and not yet in DB, provision the tenant record automatically
		if slugCandidate != "" && !strings.Contains(slugCandidate, ".") && slugCandidate != "localhost" && slugCandidate != "www" && slugCandidate != "api" {
			humanName := strings.Title(strings.ReplaceAll(strings.ReplaceAll(slugCandidate, "-", " "), "_", " ")) + " Academy"
			if slugCandidate == "greenwoodhigh" {
				humanName = "Greenwood High Academy"
			} else if slugCandidate == "royalcrown" {
				humanName = "Royal Crown International College"
			} else if slugCandidate == "lagosbritish" {
				humanName = "Lagos British & STEM Academy"
			}
			now := time.Now().UTC()
			subDom := scholarsSubdomain
			newTenant := models.Tenant{
				ID:                 "tenant-" + slugCandidate,
				Name:               humanName,
				Slug:               slugCandidate,
				DefaultSubdomain:   subDom,
				Status:             "ACTIVE",
				VerificationStatus: "VERIFIED",
				SubscriptionTier:   "enterprise",
				Type:               "school",
				CreatedAt:          now,
				UpdatedAt:          now,
			}
			if createErr := db.GormDB.Create(&newTenant).Error; createErr == nil {
				utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
					"tenant": newTenant,
				})
				return
			}
		}
		utils.JSONError(w, http.StatusNotFound, "Tenant not found")
		return
	}

	// Cache resolved tenant in Redis with 24h TTL
	if tBytes, err := json.Marshal(t); err == nil {
		_ = utils.GlobalRedis.Set(r.Context(), cacheKey, string(tBytes), 86400)
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"tenant": t,
	})
}

// HandleUpdateTenantCustomDomain updates and validates a tenant's custom domain
func HandleUpdateTenantCustomDomain(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost && r.Method != http.MethodPut && r.Method != http.MethodPatch {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	parts := strings.Split(r.URL.Path, "/")
	tenantID := ""
	for i, part := range parts {
		if (part == "tenants" || part == "tenant") && i+1 < len(parts) {
			tenantID = parts[i+1]
			break
		}
	}
	if tenantID == "" {
		tenantID = r.Header.Get("X-Tenant-ID")
	}
	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "Tenant ID is required")
		return
	}

	var input struct {
		CustomDomain string `json:"custom_domain"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	cleaned := normalizeDomainInput(input.CustomDomain)
	now := time.Now().UTC().Format("2006-01-02 15:04:05")

	if cleaned != "" {
		var conflictingID string
		err := db.DB.QueryRow("SELECT id FROM tenants WHERE LOWER(custom_domain) = ? AND id != ?", cleaned, tenantID).Scan(&conflictingID)
		if err == nil && conflictingID != "" {
			utils.JSONError(w, http.StatusConflict, "This custom domain is already linked to another institution")
			return
		}
	}

	var customDomainArg interface{}
	if cleaned == "" {
		customDomainArg = nil
	} else {
		customDomainArg = cleaned
	}

	_, err := db.DB.Exec("UPDATE tenants SET custom_domain = ?, updated_at = ? WHERE id = ? OR slug = ?", customDomainArg, now, tenantID, tenantID)
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to update custom domain: "+err.Error())
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"tenant_id":     tenantID,
		"custom_domain": cleaned,
		"dns_records": []map[string]string{
			{"type": "CNAME", "host": cleaned, "value": "cname.scholars.ng"},
			{"type": "TXT", "host": "_scholars-verify." + cleaned, "value": "scholars-tenant-verify=" + tenantID},
		},
		"message": "Custom domain updated successfully",
	})
}

// HandleUpdateTenant updates basic tenant details
func HandleUpdateTenant(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPatch && r.Method != http.MethodPut {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	parts := strings.Split(r.URL.Path, "/")
	tenantID := ""
	for i, part := range parts {
		if part == "update" && i+1 < len(parts) {
			tenantID = parts[i+1]
			break
		}
	}

	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "Tenant ID required")
		return
	}

	var input map[string]interface{}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	// Remove fields we don't want to blindly update
	delete(input, "id")
	delete(input, "created_at")
	delete(input, "updated_at")

	if val, ok := input["subscription_expires_at"]; ok && val == "" {
		delete(input, "subscription_expires_at")
	}

	if slug, ok := input["slug"].(string); ok {
		slug = strings.ToLower(strings.TrimSpace(slug))
		input["slug"] = slug
		if existingSub, hasSub := input["default_subdomain"].(string); !hasSub || existingSub == "" {
			input["default_subdomain"] = fmt.Sprintf("%s.scholars.ng", slug)
		}
	}
	if customRaw, ok := input["custom_domain"].(string); ok {
		input["custom_domain"] = normalizeDomainInput(customRaw)
	}
	
	// Handle Admin Password update if provided
	if passRaw, ok := input["password"]; ok {
		if passStr, ok := passRaw.(string); ok && passStr != "" {
			var adminEmail string
			if emailRaw, ok := input["contact_email"]; ok {
				adminEmail, _ = emailRaw.(string)
			} else {
				db.DB.QueryRow("SELECT contact_email FROM tenants WHERE id = ?", tenantID).Scan(&adminEmail)
			}
			
			if adminEmail != "" {
				hashedPass, err := utils.HashPassword(passStr)
				if err == nil {
					db.DB.Exec("UPDATE users SET password_hash = ?, updated_at = ? WHERE email = ?", hashedPass, time.Now().UTC().Format("2006-01-02 15:04:05"), adminEmail)
				}
			}
		}
		delete(input, "password")
	}
	
	if len(input) == 0 {
		utils.JSONError(w, http.StatusBadRequest, "No fields to update")
		return
	}


	// Auto-create/assign tenant-admin if contact_email is updated
	if emailRaw, ok := input["contact_email"]; ok {
		if emailStr, ok := emailRaw.(string); ok && emailStr != "" {
			var existingUserID string
			err := db.DB.QueryRow("SELECT id FROM users WHERE email = ?", emailStr).Scan(&existingUserID)
			
			now := time.Now().UTC().Format("2006-01-02 15:04:05")
			if err != nil {
				existingUserID = uuid.New().String()
				hashedPass, _ := utils.HashPassword("Password123!")
				db.DB.Exec("INSERT INTO users (id, email, password_hash, auth_provider, account_status, created_at, updated_at) VALUES (?, ?, ?, 'local', 'verified', ?, ?)", 
					existingUserID, emailStr, hashedPass, now, now)
			}
			
			// Check if role exists
			var count int
			db.DB.QueryRow("SELECT COUNT(*) FROM user_tenant_roles WHERE user_id = ? AND tenant_id = ? AND role = 'tenant-admin'", existingUserID, tenantID).Scan(&count)
			if count == 0 {
				roleID := uuid.New().String()
				db.DB.Exec("INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status, created_at, updated_at) VALUES (?, ?, ?, 'tenant-admin', 'active', ?, ?)", 
					roleID, existingUserID, tenantID, now, now)
			}
		}
	}

	// Update using Gorm for dynamic map updates
	if err := db.GormDB.Model(&models.Tenant{}).Where("id = ?", tenantID).Updates(input).Error; err != nil {
		log.Printf("Error updating tenant %s: %v", tenantID, err)
		utils.JSONError(w, http.StatusInternalServerError, "Failed to update tenant: "+err.Error())
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "Tenant updated successfully",
	})
}

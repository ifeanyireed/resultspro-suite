package handlers

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"math/big"
	"net/http"
	"strings"
	"time"

	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/utils"
)

func randomDigits(n int) string {
	max := new(big.Int).Exp(big.NewInt(10), big.NewInt(int64(n)), nil)
	min := new(big.Int).Exp(big.NewInt(10), big.NewInt(int64(n-1)), nil)
	diff := new(big.Int).Sub(max, min)
	num, err := rand.Int(rand.Reader, diff)
	if err != nil {
		return fmt.Sprintf("%0*d", n, time.Now().UnixNano()%int64(90000000)+10000000)[:n]
	}
	return new(big.Int).Add(num, min).String()
}

func generateUniquePuzzleAccessCode(ctx context.Context) string {
	for i := 0; i < 10; i++ {
		code := randomDigits(8)
		var exists int
		err := db.DB.QueryRowContext(ctx, "SELECT 1 FROM puzzle_users WHERE access_code = $1 LIMIT 1", code).Scan(&exists)
		if err == sql.ErrNoRows {
			return code
		}
	}
	return randomDigits(8)
}

func generateUniqueGroupCode(ctx context.Context) string {
	for i := 0; i < 10; i++ {
		code := randomDigits(6)
		var exists int
		err := db.DB.QueryRowContext(ctx, "SELECT 1 FROM puzzle_groups WHERE code = $1 LIMIT 1", code).Scan(&exists)
		if err == sql.ErrNoRows {
			return code
		}
	}
	return randomDigits(6)
}

func ensurePuzzleOrganisationForTenant(ctx context.Context, tenantID string) error {
	if db.DB == nil || db.DB.DB == nil || strings.TrimSpace(tenantID) == "" {
		return nil
	}

	var exists int
	if err := db.DB.QueryRowContext(ctx, "SELECT 1 FROM puzzle_organisations WHERE id = $1 LIMIT 1", tenantID).Scan(&exists); err == nil {
		return nil
	}

	var id, name, domain, contactEmail, contactPhone, logoURL, tenantType string
	err := db.DB.QueryRowContext(ctx, `
		SELECT id, COALESCE(name, 'School Workspace'), COALESCE(NULLIF(default_subdomain, ''), slug, ''),
		       COALESCE(contact_email, ''), COALESCE(contact_phone, ''),
		       COALESCE(NULLIF(logo_url, ''), '/logo.png'), LOWER(COALESCE(type, 'school'))
		FROM tenants WHERE id = $1 LIMIT 1
	`, tenantID).Scan(&id, &name, &domain, &contactEmail, &contactPhone, &logoURL, &tenantType)
	if err != nil {
		return nil
	}

	orgType := "school"
	if tenantType == "family" {
		orgType = "family"
	}

	_, err = db.DB.ExecContext(ctx, `
		INSERT INTO puzzle_organisations (id, name, domain, contact_email, contact_phone, logo_url, token, google_ads_enabled, type, tenant_id)
		VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8, $1)
		ON CONFLICT (id) DO NOTHING
	`, id, name, domain, contactEmail, contactPhone, logoURL, "org_"+id, orgType)
	return err
}

func ensurePuzzleGroupForCohort(ctx context.Context, orgID, groupName string) *int {
	trimmed := strings.TrimSpace(groupName)
	if trimmed == "" || orgID == "" {
		return nil
	}

	var gID int
	err := db.DB.QueryRowContext(ctx, `
		SELECT id FROM puzzle_groups WHERE organisation_id = $1 AND LOWER(name) = LOWER($2) LIMIT 1
	`, orgID, trimmed).Scan(&gID)
	if err == nil {
		return &gID
	}

	code := generateUniqueGroupCode(ctx)
	err = db.DB.QueryRowContext(ctx, `
		INSERT INTO puzzle_groups (organisation_id, tenant_id, name, code, assigned_world_id)
		VALUES ($1, $1, $2, $3, 1) RETURNING id
	`, orgID, trimmed, code).Scan(&gID)
	if err != nil {
		return nil
	}
	return &gID
}

// ensureDefaultPuzzleGroupForOrg ensures an organisation (school or family) has at least one
// puzzle_groups row with a 6-digit code and attaches any ungrouped learners in that workspace.
func ensureDefaultPuzzleGroupForOrg(ctx context.Context, orgID string) *int {
	trimmedOrgID := strings.TrimSpace(orgID)
	if db.DB == nil || db.DB.DB == nil || trimmedOrgID == "" {
		return nil
	}

	_ = ensurePuzzleOrganisationForTenant(ctx, trimmedOrgID)

	// Backfill any existing groups for this org that have missing/empty codes
	rows, err := db.DB.QueryContext(ctx, `
		SELECT id FROM puzzle_groups
		WHERE organisation_id = $1 AND COALESCE(TRIM(code), '') = ''
	`, trimmedOrgID)
	if err == nil {
		var emptyIDs []int
		for rows.Next() {
			var gid int
			if scanErr := rows.Scan(&gid); scanErr == nil {
				emptyIDs = append(emptyIDs, gid)
			}
		}
		rows.Close()
		for _, gid := range emptyIDs {
			_, _ = db.DB.ExecContext(ctx, `UPDATE puzzle_groups SET code = $1 WHERE id = $2`, generateUniqueGroupCode(ctx), gid)
		}
	}

	var groupID int
	err = db.DB.QueryRowContext(ctx, `
		SELECT id FROM puzzle_groups WHERE organisation_id = $1 ORDER BY id ASC LIMIT 1
	`, trimmedOrgID).Scan(&groupID)

	if err != nil {
		var orgName, orgType string
		_ = db.DB.QueryRowContext(ctx, `
			SELECT COALESCE(NULLIF(TRIM(name), ''), ''), LOWER(COALESCE(type, 'school'))
			FROM puzzle_organisations WHERE id = $1 LIMIT 1
		`, trimmedOrgID).Scan(&orgName, &orgType)

		defaultName := orgName
		if defaultName == "" {
			if orgType == "family" {
				defaultName = "Family Workspace"
			} else {
				defaultName = "Default Cohort"
			}
		}
		createdID := ensurePuzzleGroupForCohort(ctx, trimmedOrgID, defaultName)
		if createdID == nil {
			return nil
		}
		groupID = *createdID
	}

	_, _ = db.DB.ExecContext(ctx, `
		UPDATE puzzle_users SET group_id = $1
		WHERE organisation_id = $2 AND group_id IS NULL
	`, groupID, trimmedOrgID)

	return &groupID
}

func resolveUniquePuzzleUsername(ctx context.Context, fullName, email, code string) string {
	base := strings.TrimSpace(fullName)
	if base == "" && email != "" {
		base = strings.Split(email, "@")[0]
	}
	if base == "" {
		base = "Student"
	}
	if len(base) > 88 {
		base = base[:88]
	}

	var exists int
	if err := db.DB.QueryRowContext(ctx, "SELECT 1 FROM puzzle_users WHERE username = $1 LIMIT 1", base).Scan(&exists); err == sql.ErrNoRows {
		return base
	}

	candidate := fmt.Sprintf("%s (%s)", base, code[len(code)-4:])
	if len(candidate) > 100 {
		candidate = candidate[:100]
	}
	if err := db.DB.QueryRowContext(ctx, "SELECT 1 FROM puzzle_users WHERE username = $1 LIMIT 1", candidate).Scan(&exists); err == sql.ErrNoRows {
		return candidate
	}
	return fmt.Sprintf("%s_%s", base[:min(len(base), 85)], code)
}

func provisionStudentRecord(ctx context.Context, tenantID, userID, fullName, email, avatar, cohortName string) (bool, error) {
	if db.DB == nil || db.DB.DB == nil || strings.TrimSpace(tenantID) == "" {
		return false, nil
	}

	normEmail := strings.TrimSpace(strings.ToLower(email))
	var existingID int
	var existingCode, existingUserID, existingEmail, existingTenantID sql.NullString
	var existingGroupID sql.NullInt64

	var err error
	if userID != "" && normEmail != "" {
		err = db.DB.QueryRowContext(ctx, `
			SELECT id, access_code, user_id, email, tenant_id, group_id
			FROM puzzle_users
			WHERE (user_id = $1 AND organisation_id = $2)
			   OR (LOWER(email) = LOWER($3) AND organisation_id = $2)
			LIMIT 1
		`, userID, tenantID, normEmail).Scan(&existingID, &existingCode, &existingUserID, &existingEmail, &existingTenantID, &existingGroupID)
	} else if userID != "" {
		err = db.DB.QueryRowContext(ctx, `
			SELECT id, access_code, user_id, email, tenant_id, group_id
			FROM puzzle_users
			WHERE user_id = $1 AND organisation_id = $2
			LIMIT 1
		`, userID, tenantID).Scan(&existingID, &existingCode, &existingUserID, &existingEmail, &existingTenantID, &existingGroupID)
	} else if normEmail != "" {
		err = db.DB.QueryRowContext(ctx, `
			SELECT id, access_code, user_id, email, tenant_id, group_id
			FROM puzzle_users
			WHERE LOWER(email) = LOWER($1) AND organisation_id = $2
			LIMIT 1
		`, normEmail, tenantID).Scan(&existingID, &existingCode, &existingUserID, &existingEmail, &existingTenantID, &existingGroupID)
	} else {
		err = sql.ErrNoRows
	}

	var gID *int
	if !existingGroupID.Valid {
		if strings.TrimSpace(cohortName) != "" {
			gID = ensurePuzzleGroupForCohort(ctx, tenantID, cohortName)
		} else {
			gID = ensureDefaultPuzzleGroupForOrg(ctx, tenantID)
		}
	}

	if err == nil && existingID > 0 {
		if strings.TrimSpace(existingCode.String) == "" {
			newCode := generateUniquePuzzleAccessCode(ctx)
			_, updErr := db.DB.ExecContext(ctx, `
				UPDATE puzzle_users
				SET access_code = $1,
				    user_id = COALESCE(NULLIF(user_id, ''), $2),
				    email = COALESCE(NULLIF(email, ''), $3),
				    tenant_id = COALESCE(NULLIF(tenant_id, ''), $4),
				    group_id = COALESCE(group_id, $5)
				WHERE id = $6
			`, newCode, userID, normEmail, tenantID, gID, existingID)
			return updErr == nil, updErr
		}

		if (userID != "" && existingUserID.String == "") || (normEmail != "" && existingEmail.String == "") || existingTenantID.String == "" || (gID != nil && !existingGroupID.Valid) {
			_, _ = db.DB.ExecContext(ctx, `
				UPDATE puzzle_users
				SET user_id = COALESCE(NULLIF(user_id, ''), $1),
				    email = COALESCE(NULLIF(email, ''), $2),
				    tenant_id = COALESCE(NULLIF(tenant_id, ''), $3),
				    group_id = COALESCE(group_id, $4)
				WHERE id = $5
			`, userID, normEmail, tenantID, gID, existingID)
		}
		return false, nil
	}

	code := generateUniquePuzzleAccessCode(ctx)
	username := resolveUniquePuzzleUsername(ctx, fullName, normEmail, code)
	if strings.TrimSpace(avatar) == "" {
		avatar = "/images/character1.jpg"
	}
	if gID == nil {
		if strings.TrimSpace(cohortName) != "" {
			gID = ensurePuzzleGroupForCohort(ctx, tenantID, cohortName)
		} else {
			gID = ensureDefaultPuzzleGroupForOrg(ctx, tenantID)
		}
	}

	_, insErr := db.DB.ExecContext(ctx, `
		INSERT INTO puzzle_users (user_id, username, email, access_code, role, organisation_id, tenant_id, group_id, avatar, assigned_world_id, total_xp, total_stars)
		VALUES ($1, $2, $3, $4, 'student', $5, $5, $6, $7, 1, 0, 0)
	`, userID, username, normEmail, code, tenantID, gID, avatar)
	if insErr != nil {
		return false, insErr
	}
	return true, nil
}

type tenantStudentCandidate struct {
	UserID   string
	FullName string
	Email    string
	Avatar   string
}

// EnsurePuzzleFamilyWorkspaceForParent provisions a dedicated type='family' PuzzlePRO workspace
// (`fam_<parentUserID>`) with its own 6-digit family group code and distinct 8-digit child access codes.
func EnsurePuzzleFamilyWorkspaceForParent(ctx context.Context, parentUserID string) (string, int, error) {
	if db.DB == nil || db.DB.DB == nil || strings.TrimSpace(parentUserID) == "" {
		return "", 0, nil
	}
	parentID := strings.TrimSpace(parentUserID)
	familyOrgID := "fam_" + parentID

	var fullName, email, phone string
	_ = db.DB.QueryRowContext(ctx, `
		SELECT COALESCE(full_name, ''), COALESCE(email, ''), COALESCE(phone, '')
		FROM public.users WHERE id = $1 LIMIT 1
	`, parentID).Scan(&fullName, &email, &phone)

	familyName := strings.TrimSpace(fullName)
	if familyName != "" {
		familyName = familyName + " Family"
	} else {
		familyName = "Family Workspace"
	}

	_, err := db.DB.ExecContext(ctx, `
		INSERT INTO puzzle_organisations (id, name, domain, contact_email, contact_phone, logo_url, token, google_ads_enabled, type, tenant_id)
		VALUES ($1, $2, '', $3, $4, '/logo.png', $5, TRUE, 'family', $1)
		ON CONFLICT (id) DO NOTHING
	`, familyOrgID, familyName, email, phone, "fam_tok_"+parentID)
	if err != nil {
		return "", 0, err
	}

	_ = ensureDefaultPuzzleGroupForOrg(ctx, familyOrgID)

	rows, err := db.DB.QueryContext(ctx, `
		SELECT DISTINCT u.id, COALESCE(u.full_name, ''), COALESCE(u.email, ''), COALESCE(u.avatar_url, '')
		FROM public.users u
		INNER JOIN family_relationships fr ON fr.child_user_id = u.id
		WHERE fr.parent_user_id = $1
	`, parentID)
	if err != nil {
		return familyOrgID, 0, err
	}

	var children []tenantStudentCandidate
	for rows.Next() {
		var c tenantStudentCandidate
		if scanErr := rows.Scan(&c.UserID, &c.FullName, &c.Email, &c.Avatar); scanErr == nil {
			children = append(children, c)
		}
	}
	rows.Close()

	provisioned := 0
	for _, c := range children {
		created, provErr := provisionStudentRecord(ctx, familyOrgID, c.UserID, c.FullName, c.Email, c.Avatar, familyName)
		if provErr == nil && created {
			provisioned++
		}
	}
	return familyOrgID, provisioned, nil
}

// HandlePlayerMyFamilyWorkspace resolves (or auto-provisions) the authenticated parent's dedicated Family workspace.
// GET /api/v1/player/my-family-workspace
func HandlePlayerMyFamilyWorkspace(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	userID, err := utils.GetUserIDFromRequest(r)
	if err != nil || strings.TrimSpace(userID) == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	if db.DB == nil || db.DB.DB == nil {
		utils.JSONError(w, http.StatusInternalServerError, "Database unavailable")
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()

	familyOrgID, _, provErr := EnsurePuzzleFamilyWorkspaceForParent(ctx, userID)
	if provErr != nil || familyOrgID == "" {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to resolve family workspace")
		return
	}

	var org struct {
		ID               string `json:"id"`
		Name             string `json:"name"`
		Domain           string `json:"domain"`
		ContactEmail     string `json:"contact_email"`
		ContactPhone     string `json:"contact_phone"`
		LogoURL          string `json:"logo_url"`
		Token            string `json:"token"`
		GoogleAdsEnabled bool   `json:"google_ads_enabled"`
		Type             string `json:"type"`
	}
	if scanErr := db.DB.QueryRowContext(ctx, `
		SELECT id, name, COALESCE(domain, ''), COALESCE(contact_email, ''), COALESCE(contact_phone, ''),
		       COALESCE(logo_url, '/logo.png'), token, COALESCE(google_ads_enabled, true), COALESCE(type, 'family')
		FROM puzzle_organisations WHERE id = $1 LIMIT 1
	`, familyOrgID).Scan(
		&org.ID, &org.Name, &org.Domain, &org.ContactEmail, &org.ContactPhone,
		&org.LogoURL, &org.Token, &org.GoogleAdsEnabled, &org.Type,
	); scanErr != nil {
		utils.JSONError(w, http.StatusNotFound, "Family workspace not found")
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":      true,
		"org_id":       org.ID,
		"organisation": org,
	})
}

// AutoProvisionTenantStudents ensures every active student or family child in a tenant has a PuzzlePRO record and 8-digit access code.
func AutoProvisionTenantStudents(ctx context.Context, tenantID string) (int, error) {
	if db.DB == nil || db.DB.DB == nil || strings.TrimSpace(tenantID) == "" {
		return 0, nil
	}

	if strings.HasPrefix(strings.TrimSpace(tenantID), "fam_") {
		parentID := strings.TrimPrefix(strings.TrimSpace(tenantID), "fam_")
		_, provisioned, err := EnsurePuzzleFamilyWorkspaceForParent(ctx, parentID)
		return provisioned, err
	}

	_ = ensurePuzzleOrganisationForTenant(ctx, tenantID)

	rows, err := db.DB.QueryContext(ctx, `
		SELECT DISTINCT u.id, COALESCE(u.full_name, ''), COALESCE(u.email, ''), COALESCE(u.avatar_url, '')
		FROM users u
		JOIN user_tenant_roles utr ON utr.user_id = u.id
		WHERE utr.tenant_id = $1
		  AND LOWER(utr.role) = 'student'
		  AND COALESCE(utr.status, 'active') = 'active'
		UNION
		SELECT DISTINCT u.id, COALESCE(u.full_name, ''), COALESCE(u.email, ''), COALESCE(u.avatar_url, '')
		FROM users u
		JOIN family_relationships fr ON fr.child_user_id = u.id
		WHERE fr.tenant_id = $1
	`, tenantID)
	if err != nil {
		return 0, err
	}

	var candidates []tenantStudentCandidate
	for rows.Next() {
		var c tenantStudentCandidate
		if scanErr := rows.Scan(&c.UserID, &c.FullName, &c.Email, &c.Avatar); scanErr == nil {
			candidates = append(candidates, c)
		}
	}
	rows.Close()

	provisioned := 0
	for _, c := range candidates {
		var cohortName string
		_ = db.DB.QueryRowContext(ctx, `
			SELECT TRIM(CONCAT(c.name, ' ', COALESCE(sec.name, '')))
			FROM enrollments e
			JOIN sections sec ON sec.id = e.section_id
			JOIN classes c ON c.id = sec.class_id
			WHERE e.student_id = $1 AND e.tenant_id = $2
			ORDER BY e.created_at DESC
			LIMIT 1
		`, c.UserID, tenantID).Scan(&cohortName)

		created, provErr := provisionStudentRecord(ctx, tenantID, c.UserID, c.FullName, c.Email, c.Avatar, cohortName)
		if provErr == nil && created {
			provisioned++
		}
	}

	return provisioned, nil
}

// AutoProvisionSingleStudent provisions a PuzzlePRO access code for a single tenant student in the background.
func AutoProvisionSingleStudent(userID, tenantID string) {
	if db.DB == nil || db.DB.DB == nil || strings.TrimSpace(userID) == "" || strings.TrimSpace(tenantID) == "" {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_ = ensurePuzzleOrganisationForTenant(ctx, tenantID)

	var fullName, email, avatar string
	err := db.DB.QueryRowContext(ctx, `
		SELECT COALESCE(full_name, ''), COALESCE(email, ''), COALESCE(avatar_url, '')
		FROM users WHERE id = $1 LIMIT 1
	`, userID).Scan(&fullName, &email, &avatar)
	if err != nil {
		return
	}

	var cohortName string
	_ = db.DB.QueryRowContext(ctx, `
		SELECT TRIM(CONCAT(c.name, ' ', COALESCE(sec.name, '')))
		FROM enrollments e
		JOIN sections sec ON sec.id = e.section_id
		JOIN classes c ON c.id = sec.class_id
		WHERE e.student_id = $1 AND e.tenant_id = $2
		ORDER BY e.created_at DESC
		LIMIT 1
	`, userID, tenantID).Scan(&cohortName)

	_, _ = provisionStudentRecord(ctx, tenantID, userID, fullName, email, avatar, cohortName)
}

// BackfillAllTenantStudentsToPuzzlePro provisions PuzzlePRO access codes for all existing tenant students on startup.
func BackfillAllTenantStudentsToPuzzlePro() {
	if db.DB == nil || db.DB.DB == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()

	rows, err := db.DB.QueryContext(ctx, `
		SELECT DISTINCT tenant_id FROM user_tenant_roles
		WHERE LOWER(role) = 'student' AND COALESCE(status, 'active') = 'active' AND tenant_id IS NOT NULL AND tenant_id != ''
		UNION
		SELECT DISTINCT tenant_id FROM family_relationships
		WHERE tenant_id IS NOT NULL AND tenant_id != ''
	`)
	if err != nil {
		return
	}

	var tenantIDs []string
	for rows.Next() {
		var tid string
		if scanErr := rows.Scan(&tid); scanErr == nil && strings.TrimSpace(tid) != "" {
			tenantIDs = append(tenantIDs, tid)
		}
	}
	rows.Close()

	totalProvisioned := 0
	for _, tid := range tenantIDs {
		count, provErr := AutoProvisionTenantStudents(ctx, tid)
		if provErr == nil {
			totalProvisioned += count
		}
	}
	if totalProvisioned > 0 {
		log.Printf("✅ [PuzzlePro] Auto-provisioned %d student access codes across %d tenants.", totalProvisioned, len(tenantIDs))
	}

	// Also ensure every parent in family_relationships has a dedicated fam_<parent_id> workspace
	parentRows, pErr := db.DB.QueryContext(ctx, `
		SELECT DISTINCT parent_user_id FROM family_relationships
		WHERE parent_user_id IS NOT NULL AND parent_user_id != ''
	`)
	if pErr == nil {
		var parentIDs []string
		for parentRows.Next() {
			var pid string
			if scanErr := parentRows.Scan(&pid); scanErr == nil && strings.TrimSpace(pid) != "" {
				parentIDs = append(parentIDs, pid)
			}
		}
		parentRows.Close()

		famProvisioned := 0
		for _, pid := range parentIDs {
			_, count, famErr := EnsurePuzzleFamilyWorkspaceForParent(ctx, pid)
			if famErr == nil {
				famProvisioned += count
			}
		}
		if famProvisioned > 0 {
			log.Printf("✅ [PuzzlePro] Auto-provisioned %d child access codes across %d family workspaces.", famProvisioned, len(parentIDs))
		}
	}
}

// HandlePlayerSyncTenantStudents triggers on-demand PuzzlePRO code provisioning for all students in a tenant.
func HandlePlayerSyncTenantStudents(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost && r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	tenantID := strings.TrimSpace(r.URL.Query().Get("tenant_id"))
	if tenantID == "" {
		tenantID = strings.TrimSpace(r.URL.Query().Get("organisation_id"))
	}
	if tenantID == "" && r.Body != nil {
		var req struct {
			TenantID       string `json:"tenant_id"`
			OrganisationID string `json:"organisation_id"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err == nil {
			tenantID = strings.TrimSpace(req.TenantID)
			if tenantID == "" {
				tenantID = strings.TrimSpace(req.OrganisationID)
			}
		}
	}

	if tenantID == "" {
		utils.JSONError(w, http.StatusBadRequest, "tenant_id or organisation_id is required")
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()

	count, err := AutoProvisionTenantStudents(ctx, tenantID)
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to sync tenant students")
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":     true,
		"tenant_id":   tenantID,
		"provisioned": count,
	})
}

package handlers

import (
	"fmt"
	"net/url"
	"strings"

	"service_campuspro.resultspro.ng/db"
)

func ensureCampusMessagesSchema() {
	if db.DB == nil {
		return
	}
	stmts := []string{
		"ALTER TABLE campus_messages ADD COLUMN IF NOT EXISTS attachment_url TEXT DEFAULT ''",
		"ALTER TABLE campus_messages ADD COLUMN IF NOT EXISTS attachment_type VARCHAR(32) DEFAULT ''",
		"ALTER TABLE campus_messages ADD COLUMN IF NOT EXISTS attachment_name VARCHAR(255) DEFAULT ''",
		"ALTER TABLE campus_messages ADD COLUMN IF NOT EXISTS class_arm_name VARCHAR(128) DEFAULT ''",
	}
	for _, stmt := range stmts {
		_, _ = db.DB.Exec(stmt)
	}
}

// validateMessageAttachment enforces photo (image) and PDF-only attachments with HTTPS/HTTP URLs.
func validateMessageAttachment(attType, attURL string) (string, string, error) {
	cleanURL := strings.TrimSpace(attURL)
	cleanType := strings.ToLower(strings.TrimSpace(attType))
	if cleanURL == "" && cleanType == "" {
		return "", "", nil
	}
	if cleanURL == "" {
		return "", "", fmt.Errorf("attachment_url is required when attachment_type is set")
	}
	parsed, err := url.Parse(cleanURL)
	if err != nil || (parsed.Scheme != "https" && parsed.Scheme != "http") || parsed.Host == "" {
		return "", "", fmt.Errorf("attachment_url must be a valid http(s) URL")
	}
	switch cleanType {
	case "image", "photo":
		return "image", cleanURL, nil
	case "pdf":
		return "pdf", cleanURL, nil
	default:
		return "", "", fmt.Errorf("only image and pdf attachments are allowed")
	}
}

func resolveClassParentContacts(tenantID, classArmName string) (emails []string, userIDs []string) {
	if db.DB == nil || strings.TrimSpace(tenantID) == "" || strings.TrimSpace(classArmName) == "" {
		return nil, nil
	}
	rows, err := db.DB.Query(`
		SELECT DISTINCT LOWER(COALESCE(p.email, '')), COALESCE(p.user_id, '')
		FROM campus_class_students s
		LEFT JOIN campus_class_arms a ON s.arm_id = a.id AND s.tenant_id = a.tenant_id
		LEFT JOIN campus_classes c ON a.class_id = c.id AND s.tenant_id = c.tenant_id
		JOIN campus_parent_wards w ON s.tenant_id = w.tenant_id AND s.student_id = w.student_id
		JOIN campus_parents p ON w.tenant_id = p.tenant_id AND w.parent_id = p.id
		WHERE s.tenant_id = ?
		  AND (LOWER(COALESCE(c.name, '')) = LOWER(?) OR LOWER(TRIM(COALESCE(c.name, '') || ' ' || COALESCE(a.name, ''))) = LOWER(?) OR LOWER(COALESCE(a.name, '')) = LOWER(?))
	`, tenantID, classArmName, classArmName, classArmName)
	if err != nil {
		return nil, nil
	}
	defer rows.Close()
	for rows.Next() {
		var em, uid string
		if scanErr := rows.Scan(&em, &uid); scanErr == nil {
			if strings.TrimSpace(em) != "" {
				emails = append(emails, strings.TrimSpace(em))
			}
			if strings.TrimSpace(uid) != "" {
				userIDs = append(userIDs, strings.TrimSpace(uid))
			}
		}
	}
	return emails, userIDs
}

// isDirectMessage returns true when a message is a 1-to-1 direct message rather than a school broadcast.
func isDirectMessage(recipientGroup, recipientID, recipientEmail string) bool {
	return strings.EqualFold(strings.TrimSpace(recipientGroup), "DIRECT") ||
		strings.TrimSpace(recipientID) != "" ||
		strings.TrimSpace(recipientEmail) != ""
}

// matchesMessageIdentity checks whether a message endpoint (sender or recipient) matches any caller ID or email.
func matchesMessageIdentity(targetID, targetEmail string, myIDs []string, myEmail string) bool {
	cleanTargetEmail := strings.ToLower(strings.TrimSpace(targetEmail))
	cleanMyEmail := strings.ToLower(strings.TrimSpace(myEmail))
	if cleanTargetEmail != "" && cleanMyEmail != "" && cleanTargetEmail == cleanMyEmail {
		return true
	}

	cleanTargetID := strings.TrimSpace(targetID)
	if cleanTargetID == "" {
		return false
	}
	for _, id := range myIDs {
		if cleanID := strings.TrimSpace(id); cleanID != "" && cleanTargetID == cleanID {
			return true
		}
	}
	return false
}

// shouldIncludeMessageForCaller enforces strict 1-to-1 DM privacy and scope filtering.
func shouldIncludeMessageForCaller(
	scope string,
	isDirect bool,
	senderMatches bool,
	recipientMatches bool,
	matchesPeer bool,
	hasPeerFilter bool,
) bool {
	normScope := strings.ToLower(strings.TrimSpace(scope))
	participates := senderMatches || recipientMatches

	switch normScope {
	case "direct":
		if !isDirect || !participates {
			return false
		}
		if hasPeerFilter && !matchesPeer {
			return false
		}
		return true
	case "broadcast":
		return !isDirect
	default:
		if hasPeerFilter {
			return isDirect && participates && matchesPeer
		}
		if !isDirect {
			return true
		}
		return participates
	}
}

func resolveCallerStaffIdentity(tenantID, email string) (staffID, staffName string) {
	if db.DB == nil || strings.TrimSpace(tenantID) == "" || strings.TrimSpace(email) == "" {
		return "", ""
	}
	_ = db.DB.QueryRow(
		"SELECT id, full_name FROM campus_staff WHERE tenant_id = ? AND LOWER(email) = ? LIMIT 1",
		tenantID,
		strings.ToLower(strings.TrimSpace(email)),
	).Scan(&staffID, &staffName)
	return strings.TrimSpace(staffID), strings.TrimSpace(staffName)
}

func resolveStaffContactByID(tenantID, staffID string) (email, fullName string) {
	if db.DB == nil || strings.TrimSpace(tenantID) == "" || strings.TrimSpace(staffID) == "" {
		return "", ""
	}
	_ = db.DB.QueryRow(
		"SELECT COALESCE(email, ''), full_name FROM campus_staff WHERE tenant_id = ? AND id = ? LIMIT 1",
		tenantID,
		strings.TrimSpace(staffID),
	).Scan(&email, &fullName)
	return strings.ToLower(strings.TrimSpace(email)), strings.TrimSpace(fullName)
}

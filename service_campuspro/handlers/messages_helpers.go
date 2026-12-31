package handlers

import (
	"strings"

	"service_campuspro.resultspro.ng/db"
)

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

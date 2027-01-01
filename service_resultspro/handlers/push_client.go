package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"

	"service_resultspro.resultspro.ng/db"
)

// ResultsPushRequest describes a non-blocking push notification dispatched to service_users.
type ResultsPushRequest struct {
	TenantID      string   `json:"tenant_id,omitempty"`
	UserIDs       []string `json:"user_ids,omitempty"`
	Emails        []string `json:"emails,omitempty"`
	Roles         []string `json:"roles,omitempty"`
	Title         string   `json:"title"`
	Body          string   `json:"body"`
	Route         string   `json:"route"`
	Type          string   `json:"type"`
	ReferenceID   string   `json:"reference_id,omitempty"`
	ExcludeUserID string   `json:"exclude_user_id,omitempty"`
}

var resultsPushHTTPClient = &http.Client{Timeout: 5 * time.Second}

func resolveResultsUsersServiceURL() string {
	for _, k := range []string{"USERS_API_URL", "SERVICE_USERS_URL", "NEXT_PUBLIC_USERS_API"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			v = strings.TrimRight(v, "/")
			return strings.TrimSuffix(v, "/api")
		}
	}
	return "https://resultspro-service-users.vercel.app"
}

func resolveResultsInternalPushSecret() string {
	for _, k := range []string{"INTERNAL_PUSH_SECRET", "INTERNAL_PAYMENT_SECRET", "APP_SECRET"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			return v
		}
	}
	return ""
}

func truncateResultsPushBody(raw string, maxLen int) string {
	s := strings.TrimSpace(raw)
	if maxLen <= 0 || len(s) <= maxLen {
		return s
	}
	if maxLen <= 3 {
		return s[:maxLen]
	}
	return strings.TrimSpace(s[:maxLen-3]) + "..."
}

func buildResultsPublishCopy(termName, sessionName string) (title, body string) {
	t := strings.TrimSpace(termName)
	s := strings.TrimSpace(sessionName)
	switch {
	case t != "" && s != "":
		return fmt.Sprintf("%s Report Cards Published", t),
			fmt.Sprintf("Official %s (%s) terminal results are now available to view and download.", t, s)
	case t != "":
		return fmt.Sprintf("%s Report Cards Published", t),
			fmt.Sprintf("Official %s terminal results are now available to view and download.", t)
	default:
		return "Terminal Report Cards Published",
			"Official terminal results are now available to view and download."
	}
}

func buildAuditAlertCopy(anomalyCount int, termName string) (title, body string) {
	t := strings.TrimSpace(termName)
	if t == "" {
		t = "Current Term"
	}
	return fmt.Sprintf("AI Result Audit: %d Flag(s) Detected", anomalyCount),
		fmt.Sprintf("%s audit flagged %d anomaly item(s) for Results Officer review before publishing.", t, anomalyCount)
}

func dedupeResultsUserIDs(ids ...string) []string {
	seen := make(map[string]bool, len(ids))
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		clean := strings.TrimSpace(id)
		if clean != "" && !seen[clean] {
			seen[clean] = true
			out = append(out, clean)
		}
	}
	return out
}

func resolveResultsParentContacts(tenantID, studentID, studentName string) (emails []string, userIDs []string) {
	if db.DB == nil {
		return nil, nil
	}
	cleanStudentID := strings.TrimSpace(studentID)
	cleanStudentName := strings.TrimSpace(studentName)
	if cleanStudentID == "" && cleanStudentName == "" {
		return nil, nil
	}

	emailSeen := map[string]bool{}
	uidSeen := map[string]bool{}

	if strings.TrimSpace(tenantID) != "" {
		rows, err := db.DB.Query(`
			SELECT LOWER(COALESCE(p.email, ''))
			FROM campus_parent_wards w
			JOIN campus_parents p ON w.parent_id = p.id AND w.tenant_id = p.tenant_id
			WHERE w.tenant_id = ?
			  AND ((? != '' AND w.student_id = ?) OR (? != '' AND LOWER(w.student_name) = LOWER(?)))
		`, tenantID, cleanStudentID, cleanStudentID, cleanStudentName, cleanStudentName)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var em string
				if scanErr := rows.Scan(&em); scanErr == nil {
					em = strings.TrimSpace(em)
					if em != "" && !emailSeen[em] {
						emailSeen[em] = true
						emails = append(emails, em)
					}
				}
			}
		}
	}

	if cleanStudentID != "" {
		fRows, fErr := db.DB.Query(`
			SELECT parent_user_id FROM family_relationships WHERE child_user_id = ?
		`, cleanStudentID)
		if fErr == nil {
			defer fRows.Close()
			for fRows.Next() {
				var pUID string
				if scanErr := fRows.Scan(&pUID); scanErr == nil {
					pUID = strings.TrimSpace(pUID)
					if pUID != "" && !uidSeen[pUID] {
						uidSeen[pUID] = true
						userIDs = append(userIDs, pUID)
					}
				}
			}
		}
	}
	return emails, userIDs
}

func sendResultsPushSync(req ResultsPushRequest) {
	if strings.EqualFold(strings.TrimSpace(os.Getenv("DISABLE_PUSH_DISPATCH")), "true") {
		return
	}
	usersURL := resolveResultsUsersServiceURL()
	secret := resolveResultsInternalPushSecret()
	if usersURL == "" || secret == "" {
		return
	}
	if strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.Body) == "" {
		return
	}
	if len(req.UserIDs) == 0 && len(req.Emails) == 0 && len(req.Roles) == 0 {
		return
	}

	bodyBytes, err := json.Marshal(req)
	if err != nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, usersURL+"/api/v1/push/send", bytes.NewReader(bodyBytes))
	if err != nil {
		return
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("X-Internal-Secret", secret)

	resp, err := resultsPushHTTPClient.Do(httpReq)
	if err == nil && resp != nil {
		_ = resp.Body.Close()
	}
}

func dispatchResultsPushAsync(req ResultsPushRequest) {
	if db.DB == nil || strings.EqualFold(strings.TrimSpace(os.Getenv("DISABLE_PUSH_DISPATCH")), "true") {
		return
	}
	usersURL := resolveResultsUsersServiceURL()
	secret := resolveResultsInternalPushSecret()
	if usersURL == "" || secret == "" {
		return
	}
	if strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.Body) == "" {
		return
	}
	if len(req.UserIDs) == 0 && len(req.Emails) == 0 && len(req.Roles) == 0 {
		return
	}
	go sendResultsPushSync(req)
}

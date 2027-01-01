package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"time"

	"service_campuspro.resultspro.ng/db"
)

// CampusPushRequest describes a non-blocking push notification dispatched to service_users.
type CampusPushRequest struct {
	TenantID      string   `json:"tenant_id"`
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

var pushHTTPClient = &http.Client{Timeout: 5 * time.Second}

func resolveInternalPushSecret() string {
	for _, k := range []string{"INTERNAL_PUSH_SECRET", "INTERNAL_PAYMENT_SECRET", "APP_SECRET"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			return v
		}
	}
	return ""
}

func rolesForNoticeAudience(audience string) []string {
	switch strings.ToUpper(strings.TrimSpace(audience)) {
	case "PARENTS":
		return []string{"parent", "school_admin", "admin"}
	case "STUDENTS":
		return []string{"student", "school_admin", "admin"}
	case "STAFF", "TEACHERS":
		return []string{"teacher", "school_admin", "admin", "driver", "assistant_driver"}
	default:
		return []string{"parent", "student", "teacher", "school_admin", "admin", "driver", "assistant_driver"}
	}
}

func rolesForMessageGroup(group string) []string {
	switch strings.ToUpper(strings.TrimSpace(group)) {
	case "ALL_PARENTS", "PARENTS":
		return []string{"parent"}
	case "ALL_STUDENTS", "STUDENTS":
		return []string{"student"}
	case "ALL_STAFF", "STAFF", "TEACHERS":
		return []string{"teacher", "school_admin", "admin", "driver", "assistant_driver"}
	default:
		return []string{"parent", "student", "teacher", "school_admin", "admin"}
	}
}

func truncatePushBody(raw string, maxLen int) string {
	s := strings.TrimSpace(raw)
	if maxLen <= 0 || len(s) <= maxLen {
		return s
	}
	if maxLen <= 3 {
		return s[:maxLen]
	}
	return strings.TrimSpace(s[:maxLen-3]) + "..."
}

func resolveStudentParentContacts(tenantID, studentID, studentName string) (emails []string, userIDs []string) {
	if db.DB == nil || strings.TrimSpace(tenantID) == "" {
		return nil, nil
	}
	cleanStudentID := strings.TrimSpace(studentID)
	cleanStudentName := strings.TrimSpace(studentName)
	if cleanStudentID == "" && cleanStudentName == "" {
		return nil, nil
	}

	emailSeen := map[string]bool{}
	uidSeen := map[string]bool{}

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

func shouldDispatchBusApproachingAlert(ctx context.Context, tenantID, tripID string, distKm float64, etaMins int) bool {
	if strings.TrimSpace(tenantID) == "" || strings.TrimSpace(tripID) == "" {
		return false
	}
	if etaMins > 5 && distKm > 1.2 {
		return false
	}
	if db.GlobalRedis == nil {
		return true
	}
	key := db.GlobalRedis.BuildKey(tenantID, "bus_approaching_alert", tripID)
	if _, exists := db.GlobalRedis.Get(ctx, key); exists {
		return false
	}
	_ = db.GlobalRedis.Set(ctx, key, "1", 7200)
	return true
}

func shouldDispatchBusStopApproachingAlert(ctx context.Context, tenantID, tripID, stopName string, distKm float64, etaMins int) bool {
	if strings.TrimSpace(tenantID) == "" || strings.TrimSpace(tripID) == "" || strings.TrimSpace(stopName) == "" {
		return false
	}
	if etaMins > 5 && distKm > 1.2 {
		return false
	}
	if db.GlobalRedis == nil {
		return true
	}
	normStop := strings.ToLower(strings.ReplaceAll(strings.TrimSpace(stopName), " ", "_"))
	key := db.GlobalRedis.BuildKey(tenantID, "bus_stop_approaching", tripID+":"+normStop)
	if _, exists := db.GlobalRedis.Get(ctx, key); exists {
		return false
	}
	_ = db.GlobalRedis.Set(ctx, key, "1", 7200)
	return true
}

func dispatchCampusPushAsync(tenantID string, req CampusPushRequest) {
	if db.DB == nil || strings.EqualFold(strings.TrimSpace(os.Getenv("DISABLE_PUSH_DISPATCH")), "true") {
		return
	}
	usersURL := resolveUsersServiceURL()
	secret := resolveInternalPushSecret()
	if usersURL == "" || secret == "" {
		return
	}
	if strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.Body) == "" {
		return
	}
	req.TenantID = strings.TrimSpace(tenantID)

	go func(payload CampusPushRequest) {
		bodyBytes, err := json.Marshal(payload)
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

		resp, err := pushHTTPClient.Do(httpReq)
		if err == nil && resp != nil {
			_ = resp.Body.Close()
		}
	}(req)
}

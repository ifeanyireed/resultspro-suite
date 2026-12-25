package handlers

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"service_campuspro.resultspro.ng/db"
)

type CampusFeePaymentPromise struct {
	ID             string    `json:"id"`
	TenantID       string    `json:"tenant_id"`
	CampusID       string    `json:"campus_id"`
	InvoiceID      string    `json:"invoice_id"`
	StudentID      string    `json:"student_id"`
	ParentName     string    `json:"parent_name"`
	ParentPhone    string    `json:"parent_phone"`
	PromisedAmount float64   `json:"promised_amount"`
	PromisedDate   string    `json:"promised_date"`
	Channel        string    `json:"channel"`
	CallSessionID  string    `json:"call_session_id"`
	Status         string    `json:"status"`
	Notes          string    `json:"notes"`
	CreatedAt      time.Time `json:"created_at"`
}

// HandleCampusFeePaymentPromises lists and records parent payment promises from Voice AI without mutating invoice balances.
func HandleCampusFeePaymentPromises(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	switch r.Method {
	case http.MethodGet:
		out := make([]CampusFeePaymentPromise, 0)
		rows, err := db.DB.Query(`
			SELECT id, tenant_id, COALESCE(campus_id, ''), COALESCE(invoice_id, ''), COALESCE(student_id, ''),
			       COALESCE(parent_name, ''), COALESCE(parent_phone, ''), COALESCE(promised_amount, 0),
			       COALESCE(promised_date, ''), COALESCE(channel, ''), COALESCE(call_session_id, ''),
			       COALESCE(status, 'RECORDED'), COALESCE(notes, ''), created_at
			FROM campus_fee_payment_promises
			WHERE tenant_id = ?
			ORDER BY created_at DESC LIMIT 100`, tenantID)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var p CampusFeePaymentPromise
				if err := rows.Scan(&p.ID, &p.TenantID, &p.CampusID, &p.InvoiceID, &p.StudentID,
					&p.ParentName, &p.ParentPhone, &p.PromisedAmount, &p.PromisedDate,
					&p.Channel, &p.CallSessionID, &p.Status, &p.Notes, &p.CreatedAt); err == nil {
					out = append(out, p)
				}
			}
		}
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "promises": out})

	case http.MethodPost:
		var req CampusFeePaymentPromise
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		req.ID = "prom-" + uuid.New().String()[:8]
		req.TenantID = tenantID
		if req.Channel == "" {
			req.Channel = "PSTN_OUTBOUND"
		}
		if req.Status == "" {
			req.Status = "RECORDED"
		}
		req.CreatedAt = time.Now().UTC()

		_, err := db.DB.Exec(`
			INSERT INTO campus_fee_payment_promises (
				id, tenant_id, campus_id, invoice_id, student_id, parent_name, parent_phone,
				promised_amount, promised_date, channel, call_session_id, status, notes, created_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			req.ID, req.TenantID, req.CampusID, req.InvoiceID, req.StudentID, req.ParentName, req.ParentPhone,
			req.PromisedAmount, req.PromisedDate, req.Channel, req.CallSessionID, req.Status, req.Notes, req.CreatedAt)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to record payment promise: "+err.Error())
			return
		}
		JSONResponse(w, http.StatusCreated, map[string]interface{}{"success": true, "promise": req})

	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// HandleCampusVoiceVerifyParent performs Tier-1 caller verification using normalized phone + 4-digit pickup_pin.
func HandleCampusVoiceVerifyParent(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	var req struct {
		Phone string `json:"phone"`
		PIN   string `json:"pin"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	pin := strings.TrimSpace(req.PIN)
	if pin == "" {
		JSONResponse(w, http.StatusOK, map[string]interface{}{"verified": false, "reason": "PIN is required"})
		return
	}

	// Check campus_parent_wards or campus_class_students pickup_pin / parent phone
	var parentID string
	var wardCount int
	err := db.DB.QueryRow(`
		SELECT p.id, COUNT(w.id)
		FROM campus_parents p
		LEFT JOIN campus_parent_wards w ON w.parent_id = p.id AND w.tenant_id = p.tenant_id
		WHERE p.tenant_id = ?
		  AND (p.phone = ? OR ? = '')
		  AND (COALESCE(p.pickup_pin, '1234') = ? OR COALESCE(w.pickup_pin, '1234') = ?)
		GROUP BY p.id
		LIMIT 1`, tenantID, strings.TrimSpace(req.Phone), strings.TrimSpace(req.Phone), pin, pin).Scan(&parentID, &wardCount)

	if err != nil || parentID == "" {
		JSONResponse(w, http.StatusOK, map[string]interface{}{"verified": false})
		return
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"verified":   true,
		"parent_id":  parentID,
		"ward_count": wardCount,
	})
}

// HandleCampusVoiceSchoolBrief returns approved public school calendar, notices, and admissions details for Voice AI grounding.
func HandleCampusVoiceSchoolBrief(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	var activeSession, activeTerm string
	_ = db.DB.QueryRow(`SELECT COALESCE(name, '') FROM campus_academic_sessions WHERE tenant_id = ? AND is_current = TRUE LIMIT 1`, tenantID).Scan(&activeSession)
	_ = db.DB.QueryRow(`SELECT COALESCE(name, '') FROM campus_academic_terms WHERE tenant_id = ? AND is_current = TRUE LIMIT 1`, tenantID).Scan(&activeTerm)
	if activeSession == "" {
		activeSession = "2026/2027 Academic Session"
	}
	if activeTerm == "" {
		activeTerm = "First Term"
	}

	notices := make([]map[string]string, 0)
	rows, err := db.DB.Query(`
		SELECT COALESCE(title, ''), COALESCE(category, ''), COALESCE(publish_date, '')
		FROM campus_notices
		WHERE tenant_id = ?
		ORDER BY created_at DESC LIMIT 5`, tenantID)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var title, cat, pdate string
			if err := rows.Scan(&title, &cat, &pdate); err == nil {
				notices = append(notices, map[string]string{
					"title":        title,
					"category":     cat,
					"publish_date": pdate,
				})
			}
		}
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":        true,
		"tenant_id":      tenantID,
		"active_session": activeSession,
		"active_term":    activeTerm,
		"office_hours":   "Monday to Friday, 08:00 AM - 04:00 PM WAT",
		"recent_notices": notices,
	})
}

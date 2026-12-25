package handlers

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"service_voiceai.resultspro.ng/db"
	"service_voiceai.resultspro.ng/middleware"
)

func HandleVoicePhoneNumbers(w http.ResponseWriter, r *http.Request) {
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}
	campusID := middleware.ResolveCampusID(r)

	switch r.Method {
	case http.MethodGet:
		out := make([]db.VoicePhoneNumber, 0)
		if db.SQLDB != nil {
			rows, err := db.SQLDB.Query(`
				SELECT id, tenant_id, campus_id, e164_number, provider, inbound_agent_id, status, created_at
				FROM voice_phone_numbers WHERE tenant_id = $1 ORDER BY created_at DESC`, tenantID)
			if err == nil {
				defer rows.Close()
				for rows.Next() {
					var n db.VoicePhoneNumber
					if err := rows.Scan(&n.ID, &n.TenantID, &n.CampusID, &n.E164Number, &n.Provider, &n.InboundAgentID, &n.Status, &n.CreatedAt); err == nil {
						out = append(out, n)
					}
				}
			}
		}
		if len(out) == 0 {
			db.Mem.Mu.RLock()
			for _, n := range db.Mem.Numbers {
				if n.TenantID == tenantID {
					out = append(out, n)
				}
			}
			db.Mem.Mu.RUnlock()
		}
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "numbers": out})
	case http.MethodPost:
		var req db.VoicePhoneNumber
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		if strings.TrimSpace(req.E164Number) == "" {
			JSONError(w, http.StatusBadRequest, "e164_number is required")
			return
		}
		if req.ID == "" {
			req.ID = "vpn-" + uuid.New().String()[:8]
		}
		req.TenantID = tenantID
		if req.CampusID == "" && campusID != "all" {
			req.CampusID = campusID
		}
		if req.Provider == "" {
			req.Provider = "SIP_NG"
		}
		if req.Status == "" {
			req.Status = "ACTIVE"
		}
		req.CreatedAt = time.Now().UTC()

		if db.SQLDB != nil {
			_, _ = db.SQLDB.Exec(`
				INSERT INTO voice_phone_numbers (id, tenant_id, campus_id, e164_number, provider, inbound_agent_id, status, created_at)
				VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
				req.ID, req.TenantID, req.CampusID, req.E164Number, req.Provider, req.InboundAgentID, req.Status, req.CreatedAt)
		}
		db.Mem.Mu.Lock()
		db.Mem.Numbers[req.ID] = req
		db.Mem.Mu.Unlock()
		JSONResponse(w, http.StatusCreated, map[string]interface{}{"success": true, "number": req})
	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func addOptOut(tenantID, phone, channel, reason string) db.VoiceOptOut {
	ph := HashPhone(phone)
	rec := db.VoiceOptOut{
		ID:         "voo-" + uuid.New().String()[:8],
		TenantID:   tenantID,
		PhoneHash:  ph,
		Channel:    channel,
		OptedOutAt: time.Now().UTC(),
		Reason:     reason,
	}
	if db.SQLDB != nil {
		_, _ = db.SQLDB.Exec(`
			INSERT INTO voice_opt_outs (id, tenant_id, phone_hash, channel, opted_out_at, reason)
			VALUES ($1,$2,$3,$4,$5,$6)
			ON CONFLICT (tenant_id, phone_hash) DO UPDATE SET opted_out_at = EXCLUDED.opted_out_at, reason = EXCLUDED.reason`,
			rec.ID, rec.TenantID, rec.PhoneHash, rec.Channel, rec.OptedOutAt, rec.Reason)
	}
	db.Mem.Mu.Lock()
	db.Mem.OptOuts[tenantID+"_"+ph] = rec
	db.Mem.Mu.Unlock()
	return rec
}

func isPhoneOptedOut(tenantID, phone string) bool {
	if strings.TrimSpace(phone) == "" {
		return false
	}
	ph := HashPhone(phone)
	if db.SQLDB != nil {
		var count int
		if err := db.SQLDB.QueryRow("SELECT COUNT(1) FROM voice_opt_outs WHERE tenant_id = $1 AND phone_hash = $2", tenantID, ph).Scan(&count); err == nil && count > 0 {
			return true
		}
	}
	db.Mem.Mu.RLock()
	_, ok := db.Mem.OptOuts[tenantID+"_"+ph]
	db.Mem.Mu.RUnlock()
	return ok
}

func HandleVoiceOptOuts(w http.ResponseWriter, r *http.Request) {
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}
	switch r.Method {
	case http.MethodGet:
		out := make([]db.VoiceOptOut, 0)
		if db.SQLDB != nil {
			rows, err := db.SQLDB.Query("SELECT id, tenant_id, phone_hash, channel, opted_out_at, reason FROM voice_opt_outs WHERE tenant_id = $1 ORDER BY opted_out_at DESC", tenantID)
			if err == nil {
				defer rows.Close()
				for rows.Next() {
					var o db.VoiceOptOut
					if err := rows.Scan(&o.ID, &o.TenantID, &o.PhoneHash, &o.Channel, &o.OptedOutAt, &o.Reason); err == nil {
						out = append(out, o)
					}
				}
			}
		}
		if len(out) == 0 {
			db.Mem.Mu.RLock()
			for _, o := range db.Mem.OptOuts {
				if o.TenantID == tenantID {
					out = append(out, o)
				}
			}
			db.Mem.Mu.RUnlock()
		}
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "opt_outs": out})
	case http.MethodPost:
		var req struct {
			Phone   string `json:"phone"`
			Channel string `json:"channel"`
			Reason  string `json:"reason"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		if strings.TrimSpace(req.Phone) == "" {
			JSONError(w, http.StatusBadRequest, "phone is required")
			return
		}
		if req.Channel == "" {
			req.Channel = "ALL"
		}
		rec := addOptOut(tenantID, req.Phone, req.Channel, req.Reason)
		JSONResponse(w, http.StatusCreated, map[string]interface{}{"success": true, "opt_out": rec})
	case http.MethodDelete:
		phone := strings.TrimSpace(r.URL.Query().Get("phone"))
		if phone == "" {
			JSONError(w, http.StatusBadRequest, "phone query parameter required")
			return
		}
		ph := HashPhone(phone)
		if db.SQLDB != nil {
			_, _ = db.SQLDB.Exec("DELETE FROM voice_opt_outs WHERE tenant_id = $1 AND phone_hash = $2", tenantID, ph)
		}
		db.Mem.Mu.Lock()
		delete(db.Mem.OptOuts, tenantID+"_"+ph)
		db.Mem.Mu.Unlock()
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true})
	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func getOrDefaultStudentGuardrail(tenantID, studentID string) db.VoiceStudentGuardrail {
	today := time.Now().UTC().Format("2006-01-02")
	def := db.VoiceStudentGuardrail{
		ID:                   "vsg-" + studentID,
		TenantID:             tenantID,
		StudentID:            studentID,
		ParentConsentGranted: true,
		DailyMinuteCap:       20,
		MinutesUsedToday:     0,
		LastResetDate:        today,
		UpdatedAt:            time.Now().UTC(),
	}
	if db.SQLDB != nil {
		var g db.VoiceStudentGuardrail
		err := db.SQLDB.QueryRow(`
			SELECT id, tenant_id, student_id, parent_consent_granted, daily_minute_cap, minutes_used_today, last_reset_date, updated_at
			FROM voice_student_guardrails WHERE tenant_id = $1 AND student_id = $2`, tenantID, studentID).
			Scan(&g.ID, &g.TenantID, &g.StudentID, &g.ParentConsentGranted, &g.DailyMinuteCap, &g.MinutesUsedToday, &g.LastResetDate, &g.UpdatedAt)
		if err == nil {
			if g.LastResetDate != today {
				g.MinutesUsedToday = 0
				g.LastResetDate = today
			}
			return g
		}
	}
	db.Mem.Mu.RLock()
	if g, ok := db.Mem.Guardrails[tenantID+"_"+studentID]; ok {
		db.Mem.Mu.RUnlock()
		if g.LastResetDate != today {
			g.MinutesUsedToday = 0
			g.LastResetDate = today
		}
		return g
	}
	db.Mem.Mu.RUnlock()
	return def
}

func HandleVoiceGuardrails(w http.ResponseWriter, r *http.Request) {
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}
	switch r.Method {
	case http.MethodGet:
		studentID := strings.TrimSpace(r.URL.Query().Get("student_id"))
		if studentID == "" {
			studentID = middleware.ResolveUserID(r)
		}
		if studentID == "" {
			studentID = "default"
		}
		g := getOrDefaultStudentGuardrail(tenantID, studentID)
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "guardrail": g})
	case http.MethodPut, http.MethodPost:
		var req db.VoiceStudentGuardrail
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		if req.StudentID == "" {
			req.StudentID = "default"
		}
		if req.DailyMinuteCap <= 0 {
			req.DailyMinuteCap = 20
		}
		req.ID = "vsg-" + req.StudentID
		req.TenantID = tenantID
		req.LastResetDate = time.Now().UTC().Format("2006-01-02")
		req.UpdatedAt = time.Now().UTC()

		if db.SQLDB != nil {
			_, _ = db.SQLDB.Exec(`
				INSERT INTO voice_student_guardrails (id, tenant_id, student_id, parent_consent_granted, daily_minute_cap, minutes_used_today, last_reset_date, updated_at)
				VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
				ON CONFLICT (tenant_id, student_id) DO UPDATE SET
					parent_consent_granted = EXCLUDED.parent_consent_granted,
					daily_minute_cap = EXCLUDED.daily_minute_cap,
					updated_at = EXCLUDED.updated_at`,
				req.ID, req.TenantID, req.StudentID, req.ParentConsentGranted, req.DailyMinuteCap, req.MinutesUsedToday, req.LastResetDate, req.UpdatedAt)
		}
		db.Mem.Mu.Lock()
		db.Mem.Guardrails[tenantID+"_"+req.StudentID] = req
		db.Mem.Mu.Unlock()
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "guardrail": req})
	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func HandleTelephonyInbound(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	var req struct {
		ToNumber   string `json:"to_number"`
		FromNumber string `json:"from_number"`
		TenantID   string `json:"tenant_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	tenantID := strings.TrimSpace(req.TenantID)
	if tenantID == "" {
		tenantID = middleware.ResolveTenantID(r)
	}
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "tenant_id or mapped phone number required")
		return
	}

	agents := listAgentsForTenant(tenantID, "")
	greeting := "Good day. This is the automated AI School Assistant. Press 9 to opt out or 0 to speak with our office."
	agentID := ""
	if len(agents) > 0 {
		agentID = agents[0].ID
		greeting = agents[0].Greeting
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":          true,
		"tenant_id":        tenantID,
		"agent_id":         agentID,
		"disclosure":       greeting,
		"opt_out_dtmf":     "9",
		"escalation_dtmf":  "0",
	})
}

package handlers

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"service_voiceai.resultspro.ng/clients"
	"service_voiceai.resultspro.ng/config"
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

func getVoicebipConfig(tenantID string) db.VoicebipConfig {
	cfg := db.VoicebipConfig{
		TenantID:            tenantID,
		VoicebipSIPEndpoint: "sip.voicebip.com:5060",
	}
	if db.SQLDB != nil {
		err := db.SQLDB.QueryRow(`
			SELECT tenant_id, COALESCE(campus_id,''), COALESCE(voicebip_api_key,''), COALESCE(voicebip_api_secret,''),
			       COALESCE(voicebip_workspace_id,''), COALESCE(voicebip_agent_id,''), COALESCE(from_phone_number,''),
			       COALESCE(voicebip_sip_endpoint,'sip.voicebip.com:5060'), updated_at
			FROM voice_provider_configs WHERE tenant_id = $1`, tenantID).
			Scan(&cfg.TenantID, &cfg.CampusID, &cfg.VoicebipAPIKey, &cfg.VoicebipAPISecret,
				&cfg.VoicebipWorkspaceID, &cfg.VoicebipAgentID, &cfg.FromPhoneNumber,
				&cfg.VoicebipSIPEndpoint, &cfg.UpdatedAt)
		if err == nil {
			return cfg
		}
	}
	db.Mem.Mu.RLock()
	if memCfg, ok := db.Mem.ProviderConfigs[tenantID]; ok {
		db.Mem.Mu.RUnlock()
		return memCfg
	}
	db.Mem.Mu.RUnlock()
	return cfg
}

// HandleVoicebipConfig gets (masked) or updates per-tenant Voicebip PSTN credentials.
func HandleVoicebipConfig(w http.ResponseWriter, r *http.Request) {
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}
	campusID := middleware.ResolveCampusID(r)

	switch r.Method {
	case http.MethodGet:
		cfg := getVoicebipConfig(tenantID)
		JSONResponse(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"config": map[string]interface{}{
				"tenant_id":             cfg.TenantID,
				"campus_id":             cfg.CampusID,
				"voicebip_workspace_id": cfg.VoicebipWorkspaceID,
				"voicebip_agent_id":     cfg.VoicebipAgentID,
				"from_phone_number":     cfg.FromPhoneNumber,
				"voicebip_sip_endpoint": cfg.VoicebipSIPEndpoint,
				"has_api_key":           strings.TrimSpace(cfg.VoicebipAPIKey) != "",
				"has_api_secret":        strings.TrimSpace(cfg.VoicebipAPISecret) != "",
			},
		})
	case http.MethodPut, http.MethodPost:
		var req db.VoicebipConfig
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		existing := getVoicebipConfig(tenantID)
		if strings.TrimSpace(req.VoicebipAPIKey) == "" {
			req.VoicebipAPIKey = existing.VoicebipAPIKey
		}
		if strings.TrimSpace(req.VoicebipAPISecret) == "" {
			req.VoicebipAPISecret = existing.VoicebipAPISecret
		}
		if strings.TrimSpace(req.VoicebipSIPEndpoint) == "" {
			req.VoicebipSIPEndpoint = "sip.voicebip.com:5060"
		}
		req.TenantID = tenantID
		if req.CampusID == "" && campusID != "all" {
			req.CampusID = campusID
		}
		req.FromPhoneNumber = clients.FormatNigerianE164(req.FromPhoneNumber)
		req.UpdatedAt = time.Now().UTC()

		if db.SQLDB != nil {
			_, _ = db.SQLDB.Exec(`
				INSERT INTO voice_provider_configs (
					tenant_id, campus_id, voicebip_api_key, voicebip_api_secret,
					voicebip_workspace_id, voicebip_agent_id, from_phone_number, voicebip_sip_endpoint, updated_at
				) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
				ON CONFLICT (tenant_id) DO UPDATE SET
					campus_id = EXCLUDED.campus_id,
					voicebip_api_key = EXCLUDED.voicebip_api_key,
					voicebip_api_secret = EXCLUDED.voicebip_api_secret,
					voicebip_workspace_id = EXCLUDED.voicebip_workspace_id,
					voicebip_agent_id = EXCLUDED.voicebip_agent_id,
					from_phone_number = EXCLUDED.from_phone_number,
					voicebip_sip_endpoint = EXCLUDED.voicebip_sip_endpoint,
					updated_at = EXCLUDED.updated_at`,
				req.TenantID, req.CampusID, req.VoicebipAPIKey, req.VoicebipAPISecret,
				req.VoicebipWorkspaceID, req.VoicebipAgentID, req.FromPhoneNumber, req.VoicebipSIPEndpoint, req.UpdatedAt)
		}
		db.Mem.Mu.Lock()
		db.Mem.ProviderConfigs[tenantID] = req
		db.Mem.Mu.Unlock()

		JSONResponse(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"config": map[string]interface{}{
				"tenant_id":             req.TenantID,
				"voicebip_workspace_id": req.VoicebipWorkspaceID,
				"voicebip_agent_id":     req.VoicebipAgentID,
				"from_phone_number":     req.FromPhoneNumber,
				"voicebip_sip_endpoint": req.VoicebipSIPEndpoint,
				"has_api_key":           strings.TrimSpace(req.VoicebipAPIKey) != "",
				"has_api_secret":        strings.TrimSpace(req.VoicebipAPISecret) != "",
			},
		})
	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// HandleVoicebipOutbound initiates a single compliant outbound PSTN call via Voicebip.
func HandleVoicebipOutbound(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}
	campusID := middleware.ResolveCampusID(r)

	var req struct {
		TargetPhone   string `json:"target_phone"`
		RecipientName string `json:"recipient_name"`
		AgentID       string `json:"agent_id"`
		ForceTest     bool   `json:"force_test"`
		Strict        bool   `json:"strict"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	formattedTo := clients.FormatNigerianE164(req.TargetPhone)
	if !strings.HasPrefix(formattedTo, "+") || len(formattedTo) < 10 {
		JSONError(w, http.StatusBadRequest, "Valid E.164 or Nigerian phone number is required")
		return
	}
	if isPhoneOptedOut(tenantID, formattedTo) {
		JSONError(w, http.StatusForbidden, "Destination phone is on the DNC opt-out list")
		return
	}
	if !req.ForceTest && !IsWithinWATQuietHours(time.Now().UTC(), config.VoiceDefaultQuietStart, config.VoiceDefaultQuietEnd) {
		JSONError(w, http.StatusConflict, "Outbound PSTN calls are restricted to 08:00-19:00 WAT")
		return
	}

	allowed, _, reason, quotaErr := clients.CheckVoiceQuota(r.Context(), tenantID, "pstn", "education")
	if quotaErr == nil && !allowed {
		JSONError(w, http.StatusPaymentRequired, reason)
		return
	}

	cfg := getVoicebipConfig(tenantID)
	callRes, err := clients.InitiateVoicebipCall(r.Context(), cfg, formattedTo, req.AgentID, req.Strict)
	if err != nil {
		JSONError(w, http.StatusBadGateway, err.Error())
		return
	}

	now := time.Now().UTC()
	sess := db.VoiceCallSession{
		ID:              "vsess-" + uuid.New().String()[:10],
		TenantID:        tenantID,
		CampusID:        campusID,
		AgentID:         req.AgentID,
		Channel:         "PSTN_OUTBOUND",
		CallerPhoneHash: HashPhone(formattedTo),
		ExternalRefID:   callRes.CallID,
		Outcome:         "DIALING",
		SummaryJSON:     "{}",
		TranscriptJSON:  "[]",
		CreatedAt:       now,
	}
	saveSession(sess)

	JSONResponse(w, http.StatusCreated, map[string]interface{}{
		"success":    true,
		"session_id": sess.ID,
		"call":       callRes,
	})
}

// HandleVoicebipWebhook processes Voicebip call.inbound routing and idempotent call.completed billing/opt-outs.
func HandleVoicebipWebhook(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := middleware.ResolveTenantID(r)
	var body map[string]interface{}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid webhook JSON")
		return
	}
	if tenantID == "" {
		if t, ok := body["tenant_id"].(string); ok {
			tenantID = strings.TrimSpace(t)
		}
	}
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "tenant_id is required")
		return
	}

	eventType := strings.ToLower(strings.TrimSpace(strFromMap(body, "event", "status")))
	if eventType == "" {
		eventType = "call.completed"
	}
	toNum := clients.FormatNigerianE164(strFromMap(body, "to_number", "toNumber"))
	fromNum := clients.FormatNigerianE164(strFromMap(body, "from_number", "fromNumber"))
	callID := strings.TrimSpace(strFromMap(body, "call_id", "callId", "sid"))

	if eventType == "call.inbound" || eventType == "inbound" {
		agents := listAgentsForTenant(tenantID, "")
		if len(agents) == 0 {
			agents = defaultScholarsTemplates(tenantID, "")
		}
		selected := agents[0]
		sess := db.VoiceCallSession{
			ID:              "vsess-" + uuid.New().String()[:10],
			TenantID:        tenantID,
			AgentID:         selected.ID,
			Channel:         "PSTN_INBOUND",
			CallerPhoneHash: HashPhone(fromNum),
			ExternalRefID:   callID,
			Outcome:         "IN_PROGRESS",
			SummaryJSON:     "{}",
			TranscriptJSON:  "[]",
			CreatedAt:       time.Now().UTC(),
		}
		saveSession(sess)
		JSONResponse(w, http.StatusOK, map[string]interface{}{
			"success":    true,
			"provider":   "voicebip",
			"session_id": sess.ID,
			"to_number":  toNum,
			"agent": map[string]interface{}{
				"id":                selected.ID,
				"name":              selected.Name,
				"voice_id":          selected.VoiceID,
				"greeting":          selected.Greeting,
				"escalation_number": selected.EscalationNumber,
			},
		})
		return
	}

	// Idempotency deduplication for call.completed
	if callID != "" {
		dedupKey := tenantID + "_" + callID
		db.Mem.Mu.Lock()
		if _, exists := db.Mem.WebhookDedup[dedupKey]; exists {
			db.Mem.Mu.Unlock()
			JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "deduplicated": true})
			return
		}
		db.Mem.WebhookDedup[dedupKey] = time.Now().UTC()
		db.Mem.Mu.Unlock()
	}

	durSec := int(numFromMap(body, "duration_seconds", "connectedSeconds"))
	outcome := strings.ToUpper(strings.TrimSpace(strFromMap(body, "outcome")))
	if outcome == "" {
		outcome = "COMPLETED"
	}
	if outcome == "OPT_OUT" && fromNum != "" {
		_ = addOptOut(tenantID, fromNum, "PSTN_INBOUND", "VOICEBIP_WEBHOOK_OPT_OUT")
	}

	mins := (durSec + 59) / 60
	if durSec > 0 && mins < 1 {
		mins = 1
	}
	costKobo := int64(mins) * 3500
	sessionID := callID
	if sessionID == "" {
		sessionID = "vb-" + uuid.New().String()[:8]
	}

	now := time.Now().UTC()
	saveSession(db.VoiceCallSession{
		ID:              sessionID,
		TenantID:        tenantID,
		Channel:         "PSTN_OUTBOUND",
		CallerPhoneHash: HashPhone(fromNum),
		ExternalRefID:   callID,
		DurationSec:     durSec,
		Outcome:         outcome,
		SummaryJSON:     "{}",
		TranscriptJSON:  "[]",
		CostKobo:        costKobo,
		CreatedAt:       now,
		EndedAt:         &now,
	})

	_ = clients.ConsumeVoiceMinutes(r.Context(), tenantID, "", sessionID, "PSTN_OUTBOUND", durSec, costKobo)

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":          true,
		"provider":         "voicebip",
		"billable_minutes": mins,
		"outcome":          outcome,
	})
}

func strFromMap(m map[string]interface{}, keys ...string) string {
	for _, k := range keys {
		if v, ok := m[k].(string); ok && strings.TrimSpace(v) != "" {
			return v
		}
	}
	return ""
}

func numFromMap(m map[string]interface{}, keys ...string) float64 {
	for _, k := range keys {
		if v, ok := m[k].(float64); ok {
			return v
		}
	}
	return 0
}

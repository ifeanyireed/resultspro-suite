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

func defaultScholarsTemplates(tenantID, campusID string) []db.VoiceAgent {
	now := time.Now().UTC()
	return []db.VoiceAgent{
		{
			ID:                 "va-admissions-" + tenantID,
			TenantID:           tenantID,
			CampusID:           campusID,
			ProductLine:        "SCHOLARS",
			TemplateType:       "ADMISSIONS_ASSISTANT",
			Name:               "AI Admissions Assistant",
			VoiceID:            "nigerian-female-warm",
			Language:           "en-NG",
			Greeting:           "Good day, thank you for calling our school. This is our automated AI Admissions Assistant. Are you calling to enquire about enrolling your child or booking a campus tour?",
			OperatingHoursJSON: `{"start":8,"end":19,"tz":"Africa/Lagos"}`,
			EscalationNumber:   "+2348000000001",
			AllowedToolsJSON:   `["get_school_brief","create_admission_inquiry","book_campus_tour"]`,
			IsActive:           true,
			CreatedAt:          now,
			UpdatedAt:          now,
		},
		{
			ID:                 "va-parent-" + tenantID,
			TenantID:           tenantID,
			CampusID:           campusID,
			ProductLine:        "SCHOLARS",
			TemplateType:       "PARENT_ENGAGEMENT",
			Name:               "AI Parent Engagement & Receptionist",
			VoiceID:            "nigerian-female-warm",
			Language:           "en-NG",
			Greeting:           "Hello, welcome to the school office. This is our automated AI Parent Assistant. I can help with resumption dates, PTA meetings, circulars, or route you to the right department.",
			OperatingHoursJSON: `{"start":8,"end":19,"tz":"Africa/Lagos"}`,
			EscalationNumber:   "+2348000000002",
			AllowedToolsJSON:   `["get_school_brief","verify_parent_pin","route_department"]`,
			IsActive:           true,
			CreatedAt:          now,
			UpdatedAt:          now,
		},
		{
			ID:                 "va-fees-" + tenantID,
			TenantID:           tenantID,
			CampusID:           campusID,
			ProductLine:        "SCHOLARS",
			TemplateType:       "FEES_RECEIVABLES",
			Name:               "AI Fees & Receivables Assistant",
			VoiceID:            "nigerian-male-calm",
			Language:           "en-NG",
			Greeting:           "Good day. This is the automated bursary assistant calling on behalf of the school regarding tuition and fee schedules. Press 9 to opt out or 0 to speak with the bursar.",
			OperatingHoursJSON: `{"start":8,"end":19,"tz":"Africa/Lagos"}`,
			EscalationNumber:   "+2348000000003",
			AllowedToolsJSON:   `["verify_parent_pin","lookup_live_fee_balance","record_payment_promise"]`,
			IsActive:           true,
			CreatedAt:          now,
			UpdatedAt:          now,
		},
		{
			ID:                 "va-staff-" + tenantID,
			TenantID:           tenantID,
			CampusID:           campusID,
			ProductLine:        "SCHOLARS",
			TemplateType:       "STAFF_ASSISTANT",
			Name:               "AI Internal Staff Assistant",
			VoiceID:            "nigerian-male-calm",
			Language:           "en-NG",
			Greeting:           "Hello, this is your AI School Operations Assistant. Ask for today's attendance summary, timetable reminders, or pending admissions tasks.",
			OperatingHoursJSON: `{"start":7,"end":20,"tz":"Africa/Lagos"}`,
			EscalationNumber:   "+2348000000004",
			AllowedToolsJSON:   `["get_school_brief","get_staff_timetable"]`,
			IsActive:           true,
			CreatedAt:          now,
			UpdatedAt:          now,
		},
		{
			ID:                 "va-tutor-" + tenantID,
			TenantID:           tenantID,
			CampusID:           campusID,
			ProductLine:        "SCHOLARS",
			TemplateType:       "LEARNING_TUTOR",
			Name:               "ClassroomPRO AI Learning Tutor",
			VoiceID:            "nigerian-female-warm",
			Language:           "en-NG",
			Greeting:           "Hi! I am your ClassroomPRO AI Study Tutor. Tell me which NERDC topic you want to revise, or say 'quiz me' to practice together.",
			OperatingHoursJSON: `{"start":6,"end":22,"tz":"Africa/Lagos"}`,
			EscalationNumber:   "",
			AllowedToolsJSON:   `["get_nerdc_context","evaluate_oral_answer","log_formative_session"]`,
			IsActive:           true,
			CreatedAt:          now,
			UpdatedAt:          now,
		},
	}
}

func saveAgent(agent db.VoiceAgent) error {
	if db.SQLDB != nil {
		_, err := db.SQLDB.Exec(`
			INSERT INTO voice_agents (
				id, tenant_id, campus_id, product_line, template_type, name, voice_id, language,
				greeting, operating_hours_json, escalation_number, allowed_tools_json, is_active, created_at, updated_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
			ON CONFLICT (id) DO UPDATE SET
				name = EXCLUDED.name,
				voice_id = EXCLUDED.voice_id,
				language = EXCLUDED.language,
				greeting = EXCLUDED.greeting,
				operating_hours_json = EXCLUDED.operating_hours_json,
				escalation_number = EXCLUDED.escalation_number,
				allowed_tools_json = EXCLUDED.allowed_tools_json,
				is_active = EXCLUDED.is_active,
				updated_at = EXCLUDED.updated_at
		`, agent.ID, agent.TenantID, agent.CampusID, agent.ProductLine, agent.TemplateType, agent.Name,
			agent.VoiceID, agent.Language, agent.Greeting, agent.OperatingHoursJSON, agent.EscalationNumber,
			agent.AllowedToolsJSON, agent.IsActive, agent.CreatedAt, agent.UpdatedAt)
		if err != nil {
			return err
		}
	}
	db.Mem.Mu.Lock()
	db.Mem.Agents[agent.ID] = agent
	db.Mem.Mu.Unlock()
	return nil
}

func listAgentsForTenant(tenantID, campusID string) []db.VoiceAgent {
	out := make([]db.VoiceAgent, 0)
	if db.SQLDB != nil {
		q := `SELECT id, tenant_id, campus_id, product_line, template_type, name, voice_id, language,
			greeting, operating_hours_json, escalation_number, allowed_tools_json, is_active, created_at, updated_at
			FROM voice_agents WHERE tenant_id = $1`
		args := []interface{}{tenantID}
		if campusID != "" && campusID != "all" {
			q += " AND (campus_id = '' OR campus_id = $2)"
			args = append(args, campusID)
		}
		q += " ORDER BY created_at ASC"
		rows, err := db.SQLDB.Query(q, args...)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var a db.VoiceAgent
				if err := rows.Scan(&a.ID, &a.TenantID, &a.CampusID, &a.ProductLine, &a.TemplateType,
					&a.Name, &a.VoiceID, &a.Language, &a.Greeting, &a.OperatingHoursJSON,
					&a.EscalationNumber, &a.AllowedToolsJSON, &a.IsActive, &a.CreatedAt, &a.UpdatedAt); err == nil {
					out = append(out, a)
				}
			}
		}
		if len(out) > 0 {
			return out
		}
	}

	db.Mem.Mu.RLock()
	for _, a := range db.Mem.Agents {
		if a.TenantID == tenantID && (campusID == "" || campusID == "all" || a.CampusID == "" || a.CampusID == campusID) {
			out = append(out, a)
		}
	}
	db.Mem.Mu.RUnlock()
	return out
}

func HandleVoiceAgents(w http.ResponseWriter, r *http.Request) {
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}
	campusID := middleware.ResolveCampusID(r)

	switch r.Method {
	case http.MethodGet:
		agents := listAgentsForTenant(tenantID, campusID)
		if len(agents) == 0 {
			for _, tpl := range defaultScholarsTemplates(tenantID, "") {
				_ = saveAgent(tpl)
			}
			agents = listAgentsForTenant(tenantID, campusID)
		}
		JSONResponse(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"agents":  agents,
			"ofia_catalog": []string{
				"RETAIL_SALES_AGENT",
				"HOTEL_RECEPTIONIST",
				"HEALTHCARE_PATIENT_RECEPTIONIST",
				"REAL_ESTATE_SALES_ASSISTANT",
				"PROFESSIONAL_SERVICES_RECEPTIONIST",
				"LOGISTICS_DISPATCH_AGENT",
			},
		})
	case http.MethodPost:
		var req db.VoiceAgent
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		if req.ID == "" {
			req.ID = "va-" + uuid.New().String()[:8]
		}
		req.TenantID = tenantID
		if req.CampusID == "" && campusID != "all" {
			req.CampusID = campusID
		}
		if req.ProductLine == "" {
			req.ProductLine = "SCHOLARS"
		}
		if req.VoiceID == "" {
			req.VoiceID = "nigerian-female-warm"
		}
		if req.Language == "" {
			req.Language = "en-NG"
		}
		if req.OperatingHoursJSON == "" {
			req.OperatingHoursJSON = `{"start":8,"end":19,"tz":"Africa/Lagos"}`
		}
		if req.AllowedToolsJSON == "" {
			req.AllowedToolsJSON = `["get_school_brief"]`
		}
		req.IsActive = true
		now := time.Now().UTC()
		if req.CreatedAt.IsZero() {
			req.CreatedAt = now
		}
		req.UpdatedAt = now
		if err := saveAgent(req); err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to save voice agent")
			return
		}
		JSONResponse(w, http.StatusCreated, map[string]interface{}{"success": true, "agent": req})
	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func HandleVoiceAgentByID(w http.ResponseWriter, r *http.Request) {
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}
	id := strings.TrimPrefix(r.URL.Path, "/api/v1/voice/agents/")
	id = strings.TrimSpace(strings.TrimSuffix(id, "/"))
	if id == "" {
		JSONError(w, http.StatusBadRequest, "Agent ID required")
		return
	}

	switch r.Method {
	case http.MethodPut, http.MethodPatch:
		var req db.VoiceAgent
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		req.ID = id
		req.TenantID = tenantID
		req.UpdatedAt = time.Now().UTC()
		if req.CreatedAt.IsZero() {
			req.CreatedAt = req.UpdatedAt
		}
		if err := saveAgent(req); err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to update agent")
			return
		}
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "agent": req})
	case http.MethodDelete:
		if db.SQLDB != nil {
			_, _ = db.SQLDB.Exec("DELETE FROM voice_agents WHERE id = $1 AND tenant_id = $2", id, tenantID)
		}
		db.Mem.Mu.Lock()
		if a, ok := db.Mem.Agents[id]; ok && a.TenantID == tenantID {
			delete(db.Mem.Agents, id)
		}
		db.Mem.Mu.Unlock()
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true})
	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func HandleSeedVoiceTemplates(w http.ResponseWriter, r *http.Request) {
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
	if campusID == "all" {
		campusID = ""
	}
	templates := defaultScholarsTemplates(tenantID, campusID)
	for _, tpl := range templates {
		_ = saveAgent(tpl)
	}
	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"seeded":  len(templates),
		"agents":  templates,
	})
}

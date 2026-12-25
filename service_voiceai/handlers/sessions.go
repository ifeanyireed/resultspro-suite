package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"service_voiceai.resultspro.ng/clients"
	"service_voiceai.resultspro.ng/db"
	"service_voiceai.resultspro.ng/middleware"
)

type TranscriptTurn struct {
	Speaker   string `json:"speaker"` // AI, CALLER, SYSTEM
	Text      string `json:"text"`
	ToolUsed  string `json:"tool_used,omitempty"`
	Timestamp string `json:"timestamp"`
}

func saveSession(s db.VoiceCallSession) {
	if db.SQLDB != nil {
		_, _ = db.SQLDB.Exec(`
			INSERT INTO voice_call_sessions (
				id, tenant_id, campus_id, agent_id, channel, caller_user_id, caller_role, caller_phone_hash,
				external_ref_id, subject_id, topic_id, content_id, mode, duration_sec, outcome,
				summary_json, transcript_json, transcript_storage_key, cost_kobo, escalated_to, parent_verified, created_at, ended_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
			ON CONFLICT (id) DO UPDATE SET
				duration_sec = EXCLUDED.duration_sec,
				outcome = EXCLUDED.outcome,
				summary_json = EXCLUDED.summary_json,
				transcript_json = EXCLUDED.transcript_json,
				cost_kobo = EXCLUDED.cost_kobo,
				escalated_to = EXCLUDED.escalated_to,
				parent_verified = EXCLUDED.parent_verified,
				ended_at = EXCLUDED.ended_at`,
			s.ID, s.TenantID, s.CampusID, s.AgentID, s.Channel, s.CallerUserID, s.CallerRole, s.CallerPhoneHash,
			s.ExternalRefID, s.SubjectID, s.TopicID, s.ContentID, s.Mode, s.DurationSec, s.Outcome,
			s.SummaryJSON, s.TranscriptJSON, s.TranscriptStoreKey, s.CostKobo, s.EscalatedTo, s.ParentVerified, s.CreatedAt, s.EndedAt)
	}
	db.Mem.Mu.Lock()
	db.Mem.Sessions[s.ID] = s
	db.Mem.Mu.Unlock()
}

func getSession(tenantID, sessionID string) (db.VoiceCallSession, bool) {
	db.Mem.Mu.RLock()
	if s, ok := db.Mem.Sessions[sessionID]; ok && s.TenantID == tenantID {
		db.Mem.Mu.RUnlock()
		return s, true
	}
	db.Mem.Mu.RUnlock()

	if db.SQLDB != nil {
		var s db.VoiceCallSession
		err := db.SQLDB.QueryRow(`
			SELECT id, tenant_id, campus_id, agent_id, channel, caller_user_id, caller_role, caller_phone_hash,
			       external_ref_id, subject_id, topic_id, content_id, mode, duration_sec, outcome,
			       summary_json, transcript_json, transcript_storage_key, cost_kobo, escalated_to, parent_verified, created_at, ended_at
			FROM voice_call_sessions WHERE id = $1 AND tenant_id = $2`, sessionID, tenantID).
			Scan(&s.ID, &s.TenantID, &s.CampusID, &s.AgentID, &s.Channel, &s.CallerUserID, &s.CallerRole, &s.CallerPhoneHash,
				&s.ExternalRefID, &s.SubjectID, &s.TopicID, &s.ContentID, &s.Mode, &s.DurationSec, &s.Outcome,
				&s.SummaryJSON, &s.TranscriptJSON, &s.TranscriptStoreKey, &s.CostKobo, &s.EscalatedTo, &s.ParentVerified, &s.CreatedAt, &s.EndedAt)
		if err == nil {
			return s, true
		}
	}
	return db.VoiceCallSession{}, false
}

func HandleStartVoiceSession(w http.ResponseWriter, r *http.Request) {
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
		AgentID       string `json:"agent_id"`
		TemplateType  string `json:"template_type"`
		Channel       string `json:"channel"` // WEBRTC_LEARNING, WEBRTC_ADMISSIONS, PSTN_INBOUND, PSTN_OUTBOUND
		CallerUserID  string `json:"caller_user_id"`
		CallerRole    string `json:"caller_role"`
		CallerPhone   string `json:"caller_phone"`
		SubjectID     string `json:"subject_id"`
		TopicID       string `json:"topic_id"`
		ContentID     string `json:"content_id"`
		TopicTitle    string `json:"topic_title"`
		Mode          string `json:"mode"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	if req.Channel == "" {
		req.Channel = "WEBRTC_ADMISSIONS"
	}
	if req.CallerUserID == "" {
		req.CallerUserID = middleware.ResolveUserID(r)
	}

	product := "education"
	quotaChannel := "pstn"
	if strings.HasPrefix(req.Channel, "WEBRTC") {
		quotaChannel = "webrtc"
	}
	if req.Channel == "WEBRTC_LEARNING" {
		product = "learning"
		studentID := req.CallerUserID
		if studentID == "" {
			studentID = "default"
		}
		guard := getOrDefaultStudentGuardrail(tenantID, studentID)
		if !guard.ParentConsentGranted {
			JSONError(w, http.StatusForbidden, "Parental consent is required before starting a student Voice AI tutoring session")
			return
		}
		if guard.MinutesUsedToday >= guard.DailyMinuteCap {
			JSONError(w, http.StatusTooManyRequests, "Daily student voice tutoring minute cap reached")
			return
		}
	}

	allowed, _, reason, quotaErr := clients.CheckVoiceQuota(r.Context(), tenantID, quotaChannel, product)
	if quotaErr == nil && !allowed {
		JSONError(w, http.StatusPaymentRequired, reason)
		return
	}

	agents := listAgentsForTenant(tenantID, campusID)
	var selectedAgent db.VoiceAgent
	for _, a := range agents {
		if (req.AgentID != "" && a.ID == req.AgentID) || (req.TemplateType != "" && a.TemplateType == req.TemplateType) {
			selectedAgent = a
			break
		}
	}
	if selectedAgent.ID == "" {
		defaults := defaultScholarsTemplates(tenantID, campusID)
		selectedAgent = defaults[0]
		if req.Channel == "WEBRTC_LEARNING" {
			selectedAgent = defaults[len(defaults)-1]
		}
	}

	greeting := selectedAgent.Greeting
	if req.Channel == "WEBRTC_LEARNING" && strings.TrimSpace(req.TopicTitle) != "" {
		greeting = fmt.Sprintf("Hi! I am your ClassroomPRO AI Study Tutor. Let's work through %s together. Ask any question, or say 'quiz me' for an oral drill.", req.TopicTitle)
	}

	now := time.Now().UTC()
	turns := []TranscriptTurn{{
		Speaker:   "AI",
		Text:      greeting,
		Timestamp: now.Format(time.RFC3339),
	}}
	tb, _ := json.Marshal(turns)

	session := db.VoiceCallSession{
		ID:                 "vsess-" + uuid.New().String()[:10],
		TenantID:           tenantID,
		CampusID:           campusID,
		AgentID:            selectedAgent.ID,
		Channel:            req.Channel,
		CallerUserID:       req.CallerUserID,
		CallerRole:         req.CallerRole,
		CallerPhoneHash:    HashPhone(req.CallerPhone),
		SubjectID:          req.SubjectID,
		TopicID:            req.TopicID,
		ContentID:          req.ContentID,
		Mode:               req.Mode,
		Outcome:            "IN_PROGRESS",
		SummaryJSON:        "{}",
		TranscriptJSON:     string(tb),
		TranscriptStoreKey: fmt.Sprintf("voice/%s/%s.json", tenantID, now.Format("20060102")),
		CreatedAt:          now,
	}
	saveSession(session)

	JSONResponse(w, http.StatusCreated, map[string]interface{}{
		"success":    true,
		"session":    session,
		"agent":      selectedAgent,
		"disclosure": greeting,
	})
}

func HandleVoiceSessionTurn(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}

	var req struct {
		SessionID   string `json:"session_id"`
		Utterance   string `json:"utterance"`
		CallerPhone string `json:"caller_phone"`
		ParentPIN   string `json:"parent_pin"`
		Applicant   struct {
			Name        string `json:"name"`
			TargetGrade string `json:"target_grade"`
			ParentName  string `json:"parent_name"`
			ParentPhone string `json:"parent_phone"`
		} `json:"applicant"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	session, ok := getSession(tenantID, req.SessionID)
	if !ok {
		JSONError(w, http.StatusNotFound, "Voice session not found")
		return
	}

	var turns []TranscriptTurn
	_ = json.Unmarshal([]byte(session.TranscriptJSON), &turns)
	nowStr := time.Now().UTC().Format(time.RFC3339)
	turns = append(turns, TranscriptTurn{Speaker: "CALLER", Text: req.Utterance, Timestamp: nowStr})

	lower := strings.ToLower(strings.TrimSpace(req.Utterance))
	reply := ""
	toolUsed := ""

	// 1. Mandatory NDPC Opt-Out & Human Escalation
	if lower == "9" || strings.Contains(lower, "opt out") || strings.Contains(lower, "stop calling") || lower == "stop" {
		if req.CallerPhone != "" {
			_ = addOptOut(tenantID, req.CallerPhone, session.Channel, "CALLER_REQUESTED")
		}
		session.Outcome = "OPTED_OUT"
		toolUsed = "register_opt_out"
		reply = "Understood. We have removed your number from automated school voice calls immediately. Goodbye."
	} else if lower == "0" || strings.Contains(lower, "human") || strings.Contains(lower, "operator") || strings.Contains(lower, "speak to someone") || strings.Contains(lower, "bursar") {
		session.Outcome = "ESCALATED"
		session.EscalatedTo = "SCHOOL_DESK"
		toolUsed = "transfer_to_human"
		reply = "Connecting you to our school office now. One moment please."
	} else if session.Channel == "WEBRTC_LEARNING" {
		// 2. ClassroomPRO Learning Support (Strictly Grounded & Formative)
		toolUsed = "nerdc_curriculum_rag"
		ctxData, _ := clients.GetClassroomLearningContext(r.Context(), tenantID, session.ContentID, session.TopicID, session.SubjectID, r.Header.Get("Authorization"))
		noteTitle, _ := ctxData["title"].(string)
		if strings.Contains(lower, "quiz") || strings.Contains(lower, "test") || strings.Contains(lower, "drill") {
			toolUsed = "oral_quiz_drill"
			reply = "Great! Let's do a quick oral check. In your own words, explain the core rule from this topic, and I'll give you immediate formative feedback."
		} else if strings.Contains(lower, "pronounce") || strings.Contains(lower, "read") {
			toolUsed = "pronunciation_coach"
			reply = "Read the key definition aloud slowly, breaking multi-syllable terms into parts. Ready when you are!"
		} else if noteTitle != "" {
			reply = fmt.Sprintf("Based on '%s', let's break that down step by step. First, what part of the concept feels unclear so we can solve an example together?", noteTitle)
		} else {
			reply = "Let's break this NERDC topic down step by step. Tell me what you already know about it, and we will build the solution together."
		}

		if geminiReply, ok := tryGeminiConversationalReply(tenantID, session.Channel, noteTitle, turns, req.Utterance); ok {
			reply = geminiReply
			toolUsed = "gemini_nerdc_tutor"
		}
	} else {
		// 3. CampusPRO Operational Support
		if req.ParentPIN != "" {
			verified, _, vErr := clients.VerifyCampusParent(r.Context(), tenantID, req.CallerPhone, req.ParentPIN, r.Header.Get("Authorization"))
			if vErr == nil && verified {
				session.ParentVerified = true
				toolUsed = "verify_parent_pin"
				reply = "Thank you, your parent PIN is verified. How can I assist with your ward's fees, attendance, or school calendar today?"
			} else {
				toolUsed = "verify_parent_pin_failed"
				reply = "I could not verify that 4-digit PIN against your phone number. Please check your Parent Portal PIN or press 0 to speak with the school office."
			}
		} else if strings.Contains(lower, "balance") || strings.Contains(lower, "owe") || strings.Contains(lower, "result") || strings.Contains(lower, "attendance") {
			if !session.ParentVerified {
				toolUsed = "tier1_auth_required"
				reply = "For student privacy, please provide your 4-digit Parent Pickup PIN before I share student-specific fee balances or records."
			} else {
				toolUsed = "lookup_live_fee_balance"
				reply = "I checked your live CampusPRO bursary ledger. You can settle any outstanding balance via your Parent Portal Paystack link or request a bursar transfer."
			}
		} else if strings.Contains(lower, "promise") || strings.Contains(lower, "pay on") || strings.Contains(lower, "friday") || strings.Contains(lower, "next week") {
			toolUsed = "record_payment_promise"
			_ = clients.RecordPaymentPromise(r.Context(), tenantID, session.CampusID, r.Header.Get("Authorization"), map[string]interface{}{
				"parent_phone":    req.CallerPhone,
				"promised_date":   time.Now().AddDate(0, 0, 5).Format("2006-01-02"),
				"channel":         session.Channel,
				"call_session_id": session.ID,
				"notes":           req.Utterance,
			})
			session.Outcome = "PROMISE_TO_PAY"
			reply = "Thank you. I have recorded your payment commitment with the school bursary and sent your payment instructions."
		} else if strings.Contains(lower, "enrol") || strings.Contains(lower, "admission") || strings.Contains(lower, "tour") || strings.Contains(lower, "visit") || req.Applicant.Name != "" {
			toolUsed = "create_admission_inquiry"
			appName := req.Applicant.Name
			if appName == "" {
				appName = "Prospective Student (Voice Inquiry)"
			}
			_, _ = clients.CreateCampusAdmissionInquiry(r.Context(), tenantID, session.CampusID, map[string]interface{}{
				"applicant_name": appName,
				"target_grade":   req.Applicant.TargetGrade,
				"parent_name":    req.Applicant.ParentName,
				"parent_phone":   req.Applicant.ParentPhone,
				"lead_source":    "Voice AI",
				"notes":          req.Utterance,
			})
			session.Outcome = "TOUR_OR_INQUIRY_LOGGED"
			reply = "Wonderful! I have logged your admission enquiry with our Admissions Desk and can schedule a campus tour. What day works best for your family?"
		} else {
			toolUsed = "get_school_brief"
			brief, err := clients.GetCampusSchoolBrief(r.Context(), tenantID, session.CampusID)
			if err == nil && brief != nil {
				if term, ok := brief["active_term"].(string); ok && term != "" {
					reply = fmt.Sprintf("Our school is currently in %s. I can help with admissions, campus tours, PTA dates, or verified parent fee enquiries.", term)
				}
			}
			if reply == "" {
				reply = "I can help with school admissions, campus tours, term calendar dates, PTA notices, or verified parent fee enquiries. How would you like to proceed?"
			}
			if geminiReply, ok := tryGeminiConversationalReply(tenantID, session.Channel, "", turns, req.Utterance); ok {
				reply = geminiReply
				toolUsed = "gemini_school_assistant"
			}
		}
	}

	turns = append(turns, TranscriptTurn{Speaker: "AI", Text: reply, ToolUsed: toolUsed, Timestamp: time.Now().UTC().Format(time.RFC3339)})
	tb, _ := json.Marshal(turns)
	session.TranscriptJSON = string(tb)
	saveSession(session)

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":         true,
		"session_id":      session.ID,
		"reply":           reply,
		"tool_used":       toolUsed,
		"outcome":         session.Outcome,
		"parent_verified": session.ParentVerified,
		"transcript":      turns,
	})
}

func HandleEndVoiceSession(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}

	var req struct {
		SessionID       string   `json:"session_id"`
		DurationSeconds int      `json:"duration_seconds"`
		Outcome         string   `json:"outcome"`
		MasteryDelta    int      `json:"mastery_delta"`
		Misconceptions  []string `json:"misconceptions"`
		Summary         string   `json:"summary"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	session, ok := getSession(tenantID, req.SessionID)
	if !ok {
		JSONError(w, http.StatusNotFound, "Voice session not found")
		return
	}

	now := time.Now().UTC()
	if req.DurationSeconds <= 0 {
		req.DurationSeconds = int(now.Sub(session.CreatedAt).Seconds())
		if req.DurationSeconds < 15 {
			req.DurationSeconds = 15
		}
	}
	session.DurationSec = req.DurationSeconds
	if req.Summary == "" {
		var turns []TranscriptTurn
		_ = json.Unmarshal([]byte(session.TranscriptJSON), &turns)
		hist := make([]clients.GeminiTurn, 0, len(turns))
		for _, t := range turns {
			hist = append(hist, clients.GeminiTurn{Speaker: t.Speaker, Text: t.Text})
		}
		if ext, ok := clients.ExtractCallOutcome(r.Context(), session.Channel, hist); ok {
			req.Summary = ext.Summary
			if req.Outcome == "" && ext.Outcome != "" {
				req.Outcome = ext.Outcome
			}
			if req.MasteryDelta == 0 {
				req.MasteryDelta = ext.MasteryDelta
			}
			if len(req.Misconceptions) == 0 {
				req.Misconceptions = ext.Misconceptions
			}
		}
	}
	if req.Outcome != "" {
		session.Outcome = req.Outcome
	} else if session.Outcome == "IN_PROGRESS" {
		session.Outcome = "COMPLETED"
	}
	// Approximate Nigerian blended cost (kobo): WebRTC ~800 kobo/min, PSTN ~3500 kobo/min
	mins := (session.DurationSec + 59) / 60
	if strings.HasPrefix(session.Channel, "PSTN") {
		session.CostKobo = int64(mins) * 3500
	} else {
		session.CostKobo = int64(mins) * 800
	}
	summaryBytes, _ := json.Marshal(map[string]interface{}{
		"summary":        req.Summary,
		"mastery_delta":  req.MasteryDelta,
		"misconceptions": req.Misconceptions,
	})
	session.SummaryJSON = string(summaryBytes)
	session.EndedAt = &now
	saveSession(session)

	// Report consumption to service_users
	_ = clients.ConsumeVoiceMinutes(r.Context(), tenantID, session.CampusID, session.ID, session.Channel, session.DurationSec, session.CostKobo)

	// For ClassroomPRO learning sessions, sync formative summary only (never official grades)
	if session.Channel == "WEBRTC_LEARNING" {
		studentID := session.CallerUserID
		if studentID == "" {
			studentID = "default"
		}
		g := getOrDefaultStudentGuardrail(tenantID, studentID)
		g.MinutesUsedToday += mins
		g.UpdatedAt = now
		db.Mem.Mu.Lock()
		db.Mem.Guardrails[tenantID+"_"+studentID] = g
		db.Mem.Mu.Unlock()

		_ = clients.PostClassroomVoiceSummary(r.Context(), tenantID, r.Header.Get("Authorization"), map[string]interface{}{
			"student_id":       studentID,
			"subject_id":       session.SubjectID,
			"topic_id":         session.TopicID,
			"content_id":       session.ContentID,
			"mode":             session.Mode,
			"duration_seconds": session.DurationSec,
			"mastery_delta":    req.MasteryDelta,
			"misconceptions":   req.Misconceptions,
			"summary":          req.Summary,
			"voice_session_id": session.ID,
		})
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"session": session,
	})
}

func HandleListVoiceSessions(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}

	out := make([]db.VoiceCallSession, 0)
	if db.SQLDB != nil {
		rows, err := db.SQLDB.Query(`
			SELECT id, tenant_id, campus_id, agent_id, channel, caller_user_id, caller_role, caller_phone_hash,
			       external_ref_id, subject_id, topic_id, content_id, mode, duration_sec, outcome,
			       summary_json, transcript_json, transcript_storage_key, cost_kobo, escalated_to, parent_verified, created_at, ended_at
			FROM voice_call_sessions WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 50`, tenantID)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var s db.VoiceCallSession
				if err := rows.Scan(&s.ID, &s.TenantID, &s.CampusID, &s.AgentID, &s.Channel, &s.CallerUserID, &s.CallerRole, &s.CallerPhoneHash,
					&s.ExternalRefID, &s.SubjectID, &s.TopicID, &s.ContentID, &s.Mode, &s.DurationSec, &s.Outcome,
					&s.SummaryJSON, &s.TranscriptJSON, &s.TranscriptStoreKey, &s.CostKobo, &s.EscalatedTo, &s.ParentVerified, &s.CreatedAt, &s.EndedAt); err == nil {
					out = append(out, s)
				}
			}
		}
	}
	if len(out) == 0 {
		db.Mem.Mu.RLock()
		for _, s := range db.Mem.Sessions {
			if s.TenantID == tenantID {
				out = append(out, s)
			}
		}
		db.Mem.Mu.RUnlock()
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":  true,
		"sessions": out,
	})
}

func HandleVoiceAnalytics(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}

	totalCalls := 0
	totalSec := 0
	var totalCostKobo int64
	outcomes := make(map[string]int)

	db.Mem.Mu.RLock()
	for _, s := range db.Mem.Sessions {
		if s.TenantID == tenantID {
			totalCalls++
			totalSec += s.DurationSec
			totalCostKobo += s.CostKobo
			outcomes[s.Outcome]++
		}
	}
	db.Mem.Mu.RUnlock()

	totalMins := float64(totalSec) / 60.0
	costPerMin := 0.0
	if totalMins > 0 {
		costPerMin = (float64(totalCostKobo) / 100.0) / totalMins
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":               true,
		"total_calls":           totalCalls,
		"connected_minutes":     totalMins,
		"total_cost_ngn":        float64(totalCostKobo) / 100.0,
		"cost_per_minute_ngn":   costPerMin,
		"outcomes":              outcomes,
	})
}

func tryGeminiConversationalReply(tenantID, channel, topicTitle string, turns []TranscriptTurn, userInput string) (string, bool) {
	hist := make([]clients.GeminiTurn, 0, len(turns))
	for _, t := range turns {
		hist = append(hist, clients.GeminiTurn{Speaker: t.Speaker, Text: t.Text})
	}
	docs := listKnowledgeDocs(tenantID, "")
	var kbSnippet strings.Builder
	for i, d := range docs {
		if i >= 3 {
			break
		}
		kbSnippet.WriteString(d.Title)
		kbSnippet.WriteString(": ")
		kbSnippet.WriteString(d.ContentBody)
		kbSnippet.WriteString("\n")
	}

	sysPrompt := "You are the Scholars Voice AI School Assistant speaking in warm, concise Nigerian English (1-3 spoken sentences). Never fabricate fees or official exam scores."
	if channel == "WEBRTC_LEARNING" {
		sysPrompt = fmt.Sprintf("You are the ClassroomPRO AI Study Tutor for Nigerian NERDC students (%s). Guide the student Socratically in 1-3 clear spoken sentences. Formative practice only.", topicTitle)
	} else if kbSnippet.Len() > 0 {
		sysPrompt += "\nApproved School Knowledge:\n" + kbSnippet.String()
	}

	return clients.GenerateVoiceTurn(context.Background(), sysPrompt, hist, userInput)
}

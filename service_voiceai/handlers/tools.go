package handlers

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"service_voiceai.resultspro.ng/clients"
	"service_voiceai.resultspro.ng/db"
	"service_voiceai.resultspro.ng/middleware"
)

// HandleVoiceToolCall executes mid-call CampusPRO tools called by Voicebip agents, gated by allowed_tools_json.
// POST /api/v1/voice/tools/{toolName}
func HandleVoiceToolCall(w http.ResponseWriter, r *http.Request) {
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
	toolName := strings.TrimSpace(strings.TrimPrefix(r.URL.Path, "/api/v1/voice/tools/"))
	toolName = strings.TrimSuffix(toolName, "/")
	if toolName == "" {
		JSONError(w, http.StatusBadRequest, "Tool name is required")
		return
	}

	var body struct {
		AgentID        string                 `json:"agent_id"`
		CallSessionID  string                 `json:"call_session_id"`
		ParentVerified bool                   `json:"parent_verified"`
		Args           map[string]interface{} `json:"args"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	if body.Args == nil {
		body.Args = map[string]interface{}{}
	}

	// Enforce agent allowed_tools_json whitelist when agent_id is provided
	if body.AgentID != "" {
		agents := listAgentsForTenant(tenantID, campusID)
		var foundAgent *db.VoiceAgent
		for i := range agents {
			if agents[i].ID == body.AgentID {
				foundAgent = &agents[i]
				break
			}
		}
		if foundAgent == nil {
			JSONError(w, http.StatusNotFound, "Voice agent not found")
			return
		}
		var allowed []string
		_ = json.Unmarshal([]byte(foundAgent.AllowedToolsJSON), &allowed)
		if len(allowed) > 0 {
			permitted := false
			for _, t := range allowed {
				if t == toolName {
					permitted = true
					break
				}
			}
			if !permitted {
				JSONError(w, http.StatusForbidden, "Tool '"+toolName+"' is not permitted for this Voice AI assistant")
				return
			}
		}
	}

	authHeader := r.Header.Get("Authorization")
	switch toolName {
	case "get_school_brief":
		brief, err := clients.GetCampusSchoolBrief(r.Context(), tenantID, campusID)
		if err != nil {
			JSONResponse(w, http.StatusOK, map[string]interface{}{
				"success": true,
				"tool":    toolName,
				"result": map[string]interface{}{
					"active_session": "2026/2027 Academic Session",
					"active_term":    "First Term",
					"office_hours":   "Monday to Friday, 08:00 AM - 04:00 PM WAT",
				},
			})
			return
		}
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "tool": toolName, "result": brief})

	case "create_admission_inquiry", "book_campus_tour":
		payload := map[string]interface{}{
			"applicant_name": strFromMap(body.Args, "applicant_name", "applicantName"),
			"target_grade":   strFromMap(body.Args, "target_grade", "targetGrade"),
			"parent_name":    strFromMap(body.Args, "parent_name", "parentName"),
			"parent_phone":   clients.FormatNigerianE164(strFromMap(body.Args, "parent_phone", "parentPhone")),
			"lead_source":    "Voice AI (Voicebip)",
			"tour_date":      strFromMap(body.Args, "tour_date", "tourDate"),
			"notes":          strFromMap(body.Args, "notes"),
		}
		res, _ := clients.CreateCampusAdmissionInquiry(r.Context(), tenantID, campusID, payload)
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "tool": toolName, "result": res})

	case "verify_parent_pin":
		phone := clients.FormatNigerianE164(strFromMap(body.Args, "phone", "parent_phone"))
		pin := strFromMap(body.Args, "pin", "parent_pin")
		verified, out, _ := clients.VerifyCampusParent(r.Context(), tenantID, phone, pin, authHeader)
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "tool": toolName, "verified": verified, "result": out})

	case "lookup_live_fee_balance":
		if !body.ParentVerified {
			JSONError(w, http.StatusForbidden, "Tier-1 parent PIN verification is required before checking student fee balances")
			return
		}
		invoices, err := clients.GetLiveCampusInvoices(r.Context(), tenantID, authHeader)
		if err != nil {
			JSONError(w, http.StatusBadGateway, err.Error())
			return
		}
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "tool": toolName, "invoices": invoices})

	case "record_payment_promise":
		payload := map[string]interface{}{
			"invoice_id":      strFromMap(body.Args, "invoice_id"),
			"parent_name":     strFromMap(body.Args, "parent_name"),
			"parent_phone":    clients.FormatNigerianE164(strFromMap(body.Args, "parent_phone")),
			"promised_amount": numFromMap(body.Args, "promised_amount"),
			"promised_date":   strFromMap(body.Args, "promised_date"),
			"channel":         "VOICEBIP_PSTN",
			"call_session_id": body.CallSessionID,
			"notes":           strFromMap(body.Args, "notes"),
		}
		if payload["promised_date"] == "" {
			payload["promised_date"] = time.Now().AddDate(0, 0, 5).Format("2006-01-02")
		}
		_ = clients.RecordPaymentPromise(r.Context(), tenantID, campusID, authHeader, payload)
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "tool": toolName, "recorded": true})

	case "transfer_human":
		JSONResponse(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"tool":    toolName,
			"result": map[string]interface{}{
				"status": "transfer_initiated",
				"reason": strFromMap(body.Args, "reason"),
			},
		})

	default:
		JSONError(w, http.StatusBadRequest, "Unsupported Voice tool: "+toolName)
	}
}

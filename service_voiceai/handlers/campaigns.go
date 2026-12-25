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
	"service_voiceai.resultspro.ng/config"
	"service_voiceai.resultspro.ng/db"
	"service_voiceai.resultspro.ng/middleware"
)

func saveCampaign(c db.VoiceCampaign) error {
	if db.SQLDB != nil {
		_, err := db.SQLDB.Exec(`
			INSERT INTO voice_campaigns (
				id, tenant_id, campus_id, agent_id, campaign_type, target_filter_json,
				schedule_at, quiet_hours_json, status, max_budget_minutes, dispatched_count, skipped_count, created_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
			ON CONFLICT (id) DO UPDATE SET
				status = EXCLUDED.status,
				dispatched_count = EXCLUDED.dispatched_count,
				skipped_count = EXCLUDED.skipped_count`,
			c.ID, c.TenantID, c.CampusID, c.AgentID, c.CampaignType, c.TargetFilterJSON,
			c.ScheduleAt, c.QuietHoursJSON, c.Status, c.MaxBudgetMinutes, c.DispatchedCount, c.SkippedCount, c.CreatedAt)
		if err != nil {
			return err
		}
	}
	db.Mem.Mu.Lock()
	db.Mem.Campaigns[c.ID] = c
	db.Mem.Mu.Unlock()
	return nil
}

func HandleVoiceCampaigns(w http.ResponseWriter, r *http.Request) {
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}
	campusID := middleware.ResolveCampusID(r)

	switch r.Method {
	case http.MethodGet:
		out := make([]db.VoiceCampaign, 0)
		if db.SQLDB != nil {
			rows, err := db.SQLDB.Query(`
				SELECT id, tenant_id, campus_id, agent_id, campaign_type, target_filter_json,
				       schedule_at, quiet_hours_json, status, max_budget_minutes, dispatched_count, skipped_count, created_at
				FROM voice_campaigns WHERE tenant_id = $1 ORDER BY created_at DESC`, tenantID)
			if err == nil {
				defer rows.Close()
				for rows.Next() {
					var c db.VoiceCampaign
					if err := rows.Scan(&c.ID, &c.TenantID, &c.CampusID, &c.AgentID, &c.CampaignType, &c.TargetFilterJSON,
						&c.ScheduleAt, &c.QuietHoursJSON, &c.Status, &c.MaxBudgetMinutes, &c.DispatchedCount, &c.SkippedCount, &c.CreatedAt); err == nil {
						out = append(out, c)
					}
				}
			}
		}
		if len(out) == 0 {
			db.Mem.Mu.RLock()
			for _, c := range db.Mem.Campaigns {
				if c.TenantID == tenantID {
					out = append(out, c)
				}
			}
			db.Mem.Mu.RUnlock()
		}
		JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "campaigns": out})
	case http.MethodPost:
		var req db.VoiceCampaign
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		if req.ID == "" {
			req.ID = "vcamp-" + uuid.New().String()[:8]
		}
		req.TenantID = tenantID
		if req.CampusID == "" && campusID != "all" {
			req.CampusID = campusID
		}
		if req.CampaignType == "" {
			req.CampaignType = "ADMISSIONS_FOLLOWUP"
		}
		if req.TargetFilterJSON == "" {
			req.TargetFilterJSON = "{}"
		}
		if req.QuietHoursJSON == "" {
			req.QuietHoursJSON = fmt.Sprintf(`{"start":%d,"end":%d,"tz":"Africa/Lagos"}`, config.VoiceDefaultQuietStart, config.VoiceDefaultQuietEnd)
		}
		if req.Status == "" {
			req.Status = "DRAFT"
		}
		if req.MaxBudgetMinutes <= 0 {
			req.MaxBudgetMinutes = 100
		}
		req.CreatedAt = time.Now().UTC()
		if err := saveCampaign(req); err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to create campaign")
			return
		}
		JSONResponse(w, http.StatusCreated, map[string]interface{}{"success": true, "campaign": req})
	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

type DispatchCandidate struct {
	RecipientName string  `json:"recipient_name"`
	Phone         string  `json:"phone"`
	InvoiceID     string  `json:"invoice_id,omitempty"`
	BalanceDue    float64 `json:"balance_due,omitempty"`
	InvoiceStatus string  `json:"invoice_status,omitempty"`
}

type DispatchResult struct {
	Dispatched []DispatchCandidate `json:"dispatched"`
	Skipped    []map[string]string `json:"skipped"`
}

// EvaluateCampaignDispatch enforces WAT quiet hours, opt-outs, and live-invoice-only fee checks.
func EvaluateCampaignDispatch(
	ctx context.Context,
	tenantID, campaignType string,
	nowUTC time.Time,
	forceTest bool,
	candidates []DispatchCandidate,
) (DispatchResult, error) {
	if !forceTest && !IsWithinWATQuietHours(nowUTC, config.VoiceDefaultQuietStart, config.VoiceDefaultQuietEnd) {
		return DispatchResult{}, fmt.Errorf("outbound PSTN campaigns are restricted to %02d:00-%02d:00 WAT", config.VoiceDefaultQuietStart, config.VoiceDefaultQuietEnd)
	}

	res := DispatchResult{
		Dispatched: make([]DispatchCandidate, 0),
		Skipped:    make([]map[string]string, 0),
	}

	for _, cand := range candidates {
		if strings.TrimSpace(cand.Phone) == "" {
			res.Skipped = append(res.Skipped, map[string]string{"name": cand.RecipientName, "reason": "MISSING_PHONE"})
			continue
		}
		if isPhoneOptedOut(tenantID, cand.Phone) {
			res.Skipped = append(res.Skipped, map[string]string{"name": cand.RecipientName, "reason": "OPTED_OUT"})
			continue
		}
		if strings.EqualFold(campaignType, "FEE_REMINDER") {
			if strings.EqualFold(cand.InvoiceStatus, "PAID") || cand.BalanceDue <= 0 {
				res.Skipped = append(res.Skipped, map[string]string{"name": cand.RecipientName, "reason": "ZERO_BALANCE_OR_PAID"})
				continue
			}
		}
		res.Dispatched = append(res.Dispatched, cand)
	}

	return res, nil
}

func HandleDispatchVoiceCampaign(w http.ResponseWriter, r *http.Request) {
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
		CampaignID   string              `json:"campaign_id"`
		CampaignType string              `json:"campaign_type"`
		ForceTest    bool                `json:"force_test"`
		Candidates   []DispatchCandidate `json:"candidates"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	// Fail-closed quota check when service_users is reachable
	allowed, _, reason, quotaErr := clients.CheckVoiceQuota(r.Context(), tenantID, "pstn", "education")
	if quotaErr == nil && !allowed {
		JSONError(w, http.StatusPaymentRequired, reason)
		return
	}

	// For FEE_REMINDER without explicit candidates, fetch live invoices from service_campuspro
	if strings.EqualFold(req.CampaignType, "FEE_REMINDER") && len(req.Candidates) == 0 {
		invoices, err := clients.GetLiveCampusInvoices(r.Context(), tenantID, r.Header.Get("Authorization"))
		if err == nil {
			for _, inv := range invoices {
				name, _ := inv["student_name"].(string)
				phone, _ := inv["parent_phone"].(string)
				invID, _ := inv["id"].(string)
				status, _ := inv["status"].(string)
				bal, _ := inv["balance_due"].(float64)
				req.Candidates = append(req.Candidates, DispatchCandidate{
					RecipientName: name,
					Phone:         phone,
					InvoiceID:     invID,
					BalanceDue:    bal,
					InvoiceStatus: status,
				})
			}
		}
	}

	if eval, err := EvaluateCampaignDispatch(r.Context(), tenantID, req.CampaignType, time.Now().UTC(), req.ForceTest, req.Candidates); err != nil {
		JSONError(w, http.StatusConflict, err.Error())
		return
	} else {
		vbCfg := getVoicebipConfig(tenantID)
		for _, cand := range eval.Dispatched {
			callRes, callErr := clients.InitiateVoicebipCall(r.Context(), vbCfg, cand.Phone, "", false)
			if callErr == nil {
				saveSession(db.VoiceCallSession{
					ID:              "vsess-" + uuid.New().String()[:10],
					TenantID:        tenantID,
					AgentID:         req.CampaignID,
					Channel:         "PSTN_OUTBOUND",
					CallerPhoneHash: HashPhone(cand.Phone),
					ExternalRefID:   callRes.CallID,
					Outcome:         "DIALING",
					SummaryJSON:     "{}",
					TranscriptJSON:  "[]",
					CreatedAt:       time.Now().UTC(),
				})
			}
		}

		if req.CampaignID != "" {
			db.Mem.Mu.Lock()
			if c, ok := db.Mem.Campaigns[req.CampaignID]; ok && c.TenantID == tenantID {
				c.Status = "DISPATCHED"
				c.DispatchedCount = len(eval.Dispatched)
				c.SkippedCount = len(eval.Skipped)
				db.Mem.Campaigns[req.CampaignID] = c
			}
			db.Mem.Mu.Unlock()
			if db.SQLDB != nil {
				_, _ = db.SQLDB.Exec("UPDATE voice_campaigns SET status = 'DISPATCHED', dispatched_count = $1, skipped_count = $2 WHERE id = $3 AND tenant_id = $4",
					len(eval.Dispatched), len(eval.Skipped), req.CampaignID, tenantID)
			}
		}

		JSONResponse(w, http.StatusOK, map[string]interface{}{
			"success":          true,
			"dispatched_count": len(eval.Dispatched),
			"skipped_count":    len(eval.Skipped),
			"dispatched":       eval.Dispatched,
			"skipped":          eval.Skipped,
		})
	}
}

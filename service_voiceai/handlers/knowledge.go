package handlers

import (
	"crypto/sha256"
	"encoding/hex"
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

func saveKnowledgeDoc(doc db.VoiceKnowledgeDoc) error {
	sum := sha256.Sum256([]byte(doc.ContentBody))
	doc.ContentChecksum = hex.EncodeToString(sum[:])
	if doc.EmbeddingStatus == "" {
		doc.EmbeddingStatus = "READY"
	}
	if db.SQLDB != nil {
		_, err := db.SQLDB.Exec(`
			INSERT INTO voice_knowledge_docs (
				id, tenant_id, campus_id, agent_id, source_type, title, content_body, content_checksum, embedding_status, created_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
			ON CONFLICT (id) DO UPDATE SET
				title = EXCLUDED.title,
				content_body = EXCLUDED.content_body,
				content_checksum = EXCLUDED.content_checksum,
				embedding_status = EXCLUDED.embedding_status
		`, doc.ID, doc.TenantID, doc.CampusID, doc.AgentID, doc.SourceType, doc.Title, doc.ContentBody, doc.ContentChecksum, doc.EmbeddingStatus, doc.CreatedAt)
		if err != nil {
			return err
		}
	}
	db.Mem.Mu.Lock()
	db.Mem.Docs[doc.ID] = doc
	db.Mem.Mu.Unlock()
	return nil
}

func listKnowledgeDocs(tenantID, agentID string) []db.VoiceKnowledgeDoc {
	out := make([]db.VoiceKnowledgeDoc, 0)
	if db.SQLDB != nil {
		q := `SELECT id, tenant_id, campus_id, agent_id, source_type, title, content_body, content_checksum, embedding_status, created_at
			FROM voice_knowledge_docs WHERE tenant_id = $1`
		args := []interface{}{tenantID}
		if agentID != "" {
			q += " AND (agent_id = '' OR agent_id = $2)"
			args = append(args, agentID)
		}
		q += " ORDER BY created_at DESC"
		rows, err := db.SQLDB.Query(q, args...)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var d db.VoiceKnowledgeDoc
				if err := rows.Scan(&d.ID, &d.TenantID, &d.CampusID, &d.AgentID, &d.SourceType, &d.Title, &d.ContentBody, &d.ContentChecksum, &d.EmbeddingStatus, &d.CreatedAt); err == nil {
					out = append(out, d)
				}
			}
			return out
		}
	}
	db.Mem.Mu.RLock()
	for _, d := range db.Mem.Docs {
		if d.TenantID == tenantID && (agentID == "" || d.AgentID == "" || d.AgentID == agentID) {
			out = append(out, d)
		}
	}
	db.Mem.Mu.RUnlock()
	return out
}

func HandleVoiceKnowledge(w http.ResponseWriter, r *http.Request) {
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}
	campusID := middleware.ResolveCampusID(r)

	switch r.Method {
	case http.MethodGet:
		agentID := strings.TrimSpace(r.URL.Query().Get("agent_id"))
		JSONResponse(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"docs":    listKnowledgeDocs(tenantID, agentID),
		})
	case http.MethodPost:
		var req db.VoiceKnowledgeDoc
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		if strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.ContentBody) == "" {
			JSONError(w, http.StatusBadRequest, "title and content_body are required")
			return
		}
		if req.ID == "" {
			req.ID = "vkd-" + uuid.New().String()[:8]
		}
		req.TenantID = tenantID
		if req.CampusID == "" && campusID != "all" {
			req.CampusID = campusID
		}
		if req.SourceType == "" {
			req.SourceType = "UPLOAD"
		}
		req.CreatedAt = time.Now().UTC()
		if err := saveKnowledgeDoc(req); err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to save knowledge doc")
			return
		}
		JSONResponse(w, http.StatusCreated, map[string]interface{}{"success": true, "doc": req})
	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func HandleVoiceKnowledgeByID(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := middleware.ResolveTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "X-Tenant-ID is required")
		return
	}
	id := strings.TrimSpace(strings.TrimPrefix(r.URL.Path, "/api/v1/voice/knowledge/"))
	if db.SQLDB != nil {
		_, _ = db.SQLDB.Exec("DELETE FROM voice_knowledge_docs WHERE id = $1 AND tenant_id = $2", id, tenantID)
	}
	db.Mem.Mu.Lock()
	if d, ok := db.Mem.Docs[id]; ok && d.TenantID == tenantID {
		delete(db.Mem.Docs, id)
	}
	db.Mem.Mu.Unlock()
	JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true})
}

// HandleSyncVoiceKnowledge pulls live school calendar/notices/admissions brief from service_campuspro.
func HandleSyncVoiceKnowledge(w http.ResponseWriter, r *http.Request) {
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

	brief, err := clients.GetCampusSchoolBrief(r.Context(), tenantID, campusID)
	bodyText := "Approved CampusPRO School Operations Brief synced for Voice AI."
	if err == nil && brief != nil {
		if b, mErr := json.MarshalIndent(brief, "", "  "); mErr == nil {
			bodyText = string(b)
		}
	} else if err != nil {
		bodyText = fmt.Sprintf("Synced CampusPRO baseline brief (live endpoint unavailable during sync: %v)", err)
	}

	doc := db.VoiceKnowledgeDoc{
		ID:          "vkd-campus-sync-" + tenantID,
		TenantID:    tenantID,
		CampusID:    campusID,
		AgentID:     "",
		SourceType:  "CAMPUSPRO_SYNC",
		Title:       "CampusPRO Live Academic Calendar, Notices & Admissions Brief",
		ContentBody: bodyText,
		CreatedAt:   time.Now().UTC(),
	}
	_ = saveKnowledgeDoc(doc)
	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"doc":     doc,
	})
}

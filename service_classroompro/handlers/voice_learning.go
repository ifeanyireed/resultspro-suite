package handlers

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"service_classroompro/db"
	"service_classroompro/models"
)

var (
	voiceLearnMu         sync.RWMutex
	voiceSessionsMem     = make([]models.VoiceLearningSession, 0)
	voiceGuardrailsMem   = make(map[string]models.VoiceLearningGuardrail)
)

func resolveClassroomTenant(c *gin.Context) string {
	if t, ok := c.Get("tenant_id"); ok {
		if s, ok := t.(string); ok && strings.TrimSpace(s) != "" {
			return strings.TrimSpace(s)
		}
	}
	if t := strings.TrimSpace(c.GetHeader("X-Tenant-ID")); t != "" {
		return t
	}
	return "default"
}

// GetVoiceCurriculumContext returns explicit NERDC note/lesson/flashcard context for Voice AI grounding.
// GET /api/voice/context?note_id=...&topic_id=...&subject_id=...
func (h *Handler) GetVoiceCurriculumContext(c *gin.Context) {
	noteID := strings.TrimSpace(c.Query("note_id"))
	topicID := strings.TrimSpace(c.Query("topic_id"))
	subjectID := strings.TrimSpace(c.Query("subject_id"))

	var title, body string
	if db.DB != nil && noteID != "" {
		var note models.Note
		q := db.WithTenant(c)
		if q != nil {
			if err := q.Select("id, title, content, subject_id").Where("id = ?", noteID).First(&note).Error; err == nil {
				title = note.Title
				body = note.Content
			}
		}
	}

	flashcards := make([]models.Flashcard, 0)
	if db.DB != nil {
		q := db.WithTenant(c)
		if q != nil {
			fcQuery := q.Select("id, subject_id, topic_id, front, back, hint").Limit(10)
			if subjectID != "" {
				fcQuery = fcQuery.Where("subject_id = ?", subjectID)
			}
			if topicID != "" {
				fcQuery = fcQuery.Where("topic_id = ?", topicID)
			}
			_ = fcQuery.Find(&flashcards).Error
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"success":    true,
		"note_id":    noteID,
		"topic_id":   topicID,
		"subject_id": subjectID,
		"title":      title,
		"content":    body,
		"flashcards": flashcards,
	})
}

// RecordVoiceSessionSummary logs formative-only Voice Tutor progress and study XP (never mutates official exam scores).
// POST /api/voice/session-summary
func (h *Handler) RecordVoiceSessionSummary(c *gin.Context) {
	var req struct {
		StudentID       string   `json:"student_id"`
		SubjectID       string   `json:"subject_id"`
		TopicID         string   `json:"topic_id"`
		ContentID       string   `json:"content_id"`
		Mode            string   `json:"mode"`
		DurationSeconds int      `json:"duration_seconds"`
		MasteryDelta    int      `json:"mastery_delta"`
		Misconceptions  []string `json:"misconceptions"`
		Summary         string   `json:"summary"`
		VoiceSessionID  string   `json:"voice_session_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid voice session summary payload"})
		return
	}

	tenantID := resolveClassroomTenant(c)
	if req.StudentID == "" {
		if uid, ok := c.Get("user_id"); ok {
			if s, ok := uid.(string); ok {
				req.StudentID = s
			}
		}
	}
	if req.StudentID == "" {
		req.StudentID = "default-student"
	}
	if req.Mode == "" {
		req.Mode = "CONCEPT_WALKTHROUGH"
	}

	miscBytes, _ := json.Marshal(req.Misconceptions)
	now := time.Now().UTC()
	rec := models.VoiceLearningSession{
		ID:                 "vls-" + uuid.New().String()[:8],
		TenantID:           tenantID,
		StudentID:          req.StudentID,
		SubjectID:          req.SubjectID,
		TopicID:            req.TopicID,
		ContentID:          req.ContentID,
		Mode:               req.Mode,
		DurationSeconds:    req.DurationSeconds,
		MasteryDelta:       req.MasteryDelta,
		MisconceptionsJSON: string(miscBytes),
		Summary:            req.Summary,
		VoiceSessionID:     req.VoiceSessionID,
		CreatedAt:          now,
	}

	if db.DB != nil {
		_ = db.DB.Create(&rec).Error
		_ = db.DB.Create(&models.StudySession{
			TenantID:  tenantID,
			ID:        "ss-" + uuid.New().String()[:8],
			UserID:    req.StudentID,
			SubjectID: req.SubjectID,
			Duration:  req.DurationSeconds,
			Activity:  "VOICE_TUTOR",
			CreatedAt: now,
		}).Error
	}

	voiceLearnMu.Lock()
	voiceSessionsMem = append([]models.VoiceLearningSession{rec}, voiceSessionsMem...)
	voiceLearnMu.Unlock()

	if strings.TrimSpace(req.StudentID) != "" && req.StudentID != "default-student" {
		summaryText := truncateClassroomPushBody(req.Summary, 120)
		if summaryText == "" {
			summaryText = "Great work completing your AI Voice Tutor study session."
		}
		dispatchClassroomPushAsync(ClassroomPushRequest{
			TenantID:    tenantID,
			UserIDs:     []string{req.StudentID},
			Title:       "Voice Tutor Session Completed",
			Body:        summaryText,
			Route:       "classroom_learning",
			Type:        "classroom_voice_summary",
			ReferenceID: rec.ID,
		})
	}

	c.JSON(http.StatusCreated, gin.H{
		"success":        true,
		"formative_only": true,
		"session":        rec,
	})
}

// ListVoiceLearningSessions returns recent formative Voice Tutor sessions for a student/ward/class.
// GET /api/voice/sessions
func (h *Handler) ListVoiceLearningSessions(c *gin.Context) {
	tenantID := resolveClassroomTenant(c)
	studentID := strings.TrimSpace(c.Query("student_id"))

	out := make([]models.VoiceLearningSession, 0)
	if db.DB != nil {
		q := db.WithTenant(c)
		if q != nil {
			query := q.Select("id, tenant_id, student_id, subject_id, topic_id, content_id, mode, duration_seconds, mastery_delta, misconceptions_json, summary, voice_session_id, created_at").
				Order("created_at DESC").Limit(50)
			if studentID != "" {
				query = query.Where("student_id = ?", studentID)
			}
			_ = query.Find(&out).Error
		}
	}

	if len(out) == 0 {
		voiceLearnMu.RLock()
		for _, s := range voiceSessionsMem {
			if s.TenantID == tenantID && (studentID == "" || s.StudentID == studentID) {
				out = append(out, s)
			}
		}
		voiceLearnMu.RUnlock()
	}

	c.JSON(http.StatusOK, gin.H{
		"success":  true,
		"sessions": out,
	})
}

// GetVoiceGuardrails returns parental consent & daily voice minute limits for a student.
// GET /api/voice/guardrails
func (h *Handler) GetVoiceGuardrails(c *gin.Context) {
	tenantID := resolveClassroomTenant(c)
	studentID := strings.TrimSpace(c.Query("student_id"))
	if studentID == "" {
		if uid, ok := c.Get("user_id"); ok {
			if s, ok := uid.(string); ok {
				studentID = s
			}
		}
	}
	if studentID == "" {
		studentID = "default-student"
	}

	var g models.VoiceLearningGuardrail
	found := false
	if db.DB != nil {
		q := db.WithTenant(c)
		if q != nil {
			if err := q.Where("student_id = ?", studentID).First(&g).Error; err == nil {
				found = true
			}
		}
	}
	if !found {
		voiceLearnMu.RLock()
		if memG, ok := voiceGuardrailsMem[tenantID+"_"+studentID]; ok {
			g = memG
			found = true
		}
		voiceLearnMu.RUnlock()
	}
	if !found {
		g = models.VoiceLearningGuardrail{
			ID:                   "vlg-" + studentID,
			TenantID:             tenantID,
			StudentID:            studentID,
			ParentConsentGranted: true,
			DailyMinuteCap:       20,
			AllowedModesJSON:     `["CONCEPT_WALKTHROUGH","ORAL_QUIZ","PRONUNCIATION_COACH"]`,
			UpdatedAt:            time.Now().UTC(),
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "guardrail": g})
}

// UpdateVoiceGuardrails updates parental consent & daily voice minute caps.
// PUT /api/voice/guardrails
func (h *Handler) UpdateVoiceGuardrails(c *gin.Context) {
	tenantID := resolveClassroomTenant(c)
	var req models.VoiceLearningGuardrail
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid guardrail payload"})
		return
	}
	if req.StudentID == "" {
		req.StudentID = "default-student"
	}
	if req.DailyMinuteCap <= 0 {
		req.DailyMinuteCap = 20
	}
	if req.AllowedModesJSON == "" {
		req.AllowedModesJSON = `["CONCEPT_WALKTHROUGH","ORAL_QUIZ","PRONUNCIATION_COACH"]`
	}
	req.ID = "vlg-" + req.StudentID
	req.TenantID = tenantID
	req.UpdatedAt = time.Now().UTC()

	if db.DB != nil {
		_ = db.DB.Save(&req).Error
	}
	voiceLearnMu.Lock()
	voiceGuardrailsMem[tenantID+"_"+req.StudentID] = req
	voiceLearnMu.Unlock()

	c.JSON(http.StatusOK, gin.H{"success": true, "guardrail": req})
}

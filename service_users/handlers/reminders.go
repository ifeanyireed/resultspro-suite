package handlers

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/middleware"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/services"
	"service_users.resultspro.ng/utils"
)

var (
	userRemindersSchemaOnce sync.Once
	userRemindersWorkerOnce sync.Once
)

func ensureUserRemindersSchema() {
	if db.DB == nil {
		return
	}
	userRemindersSchemaOnce.Do(func() {
		_, _ = db.DB.Exec(`
			CREATE TABLE IF NOT EXISTS user_reminders (
				id VARCHAR(64) PRIMARY KEY,
				user_id VARCHAR(64) NOT NULL,
				tenant_id VARCHAR(64) DEFAULT '',
				category VARCHAR(32) NOT NULL DEFAULT 'CUSTOM',
				title VARCHAR(255) NOT NULL,
				notes TEXT DEFAULT '',
				remind_at TIMESTAMP WITH TIME ZONE NOT NULL,
				repeat_rule VARCHAR(24) NOT NULL DEFAULT 'NONE',
				reference_id VARCHAR(64) DEFAULT '',
				is_completed BOOLEAN NOT NULL DEFAULT FALSE,
				last_notified_at TIMESTAMP WITH TIME ZONE,
				created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
				updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
			)
		`)
		_, _ = db.DB.Exec(`CREATE INDEX IF NOT EXISTS idx_user_reminders_due ON user_reminders(is_completed, remind_at)`)
		_, _ = db.DB.Exec(`CREATE INDEX IF NOT EXISTS idx_user_reminders_user ON user_reminders(user_id, is_completed, remind_at)`)
	})
}

func normalizeReminderCategory(raw string) string {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "FEE_PAYMENT", "FEE", "FEES", "FEE PAYMENT":
		return "FEE_PAYMENT"
	case "CLASS_SESSION", "CLASS", "TIMETABLE", "CLASS SESSION":
		return "CLASS_SESSION"
	case "SCHOOL_EVENT", "EVENT", "EVENTS", "SCHOOL EVENT":
		return "SCHOOL_EVENT"
	case "EXAM", "EXAMS":
		return "EXAM"
	default:
		return "CUSTOM"
	}
}

func normalizeReminderRepeat(raw string) string {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "DAILY":
		return "DAILY"
	case "WEEKLY":
		return "WEEKLY"
	default:
		return "NONE"
	}
}

func reminderPushRoute(category string) string {
	switch normalizeReminderCategory(category) {
	case "FEE_PAYMENT":
		return "fees"
	case "CLASS_SESSION":
		return "timetable"
	case "SCHOOL_EVENT":
		return "community"
	case "EXAM":
		return "exams"
	default:
		return "notifications"
	}
}

func nextRecurringRemindAt(current time.Time, repeatRule string, now time.Time) time.Time {
	next := current.UTC()
	switch normalizeReminderRepeat(repeatRule) {
	case "DAILY":
		for !next.After(now) {
			next = next.Add(24 * time.Hour)
		}
	case "WEEKLY":
		for !next.After(now) {
			next = next.Add(7 * 24 * time.Hour)
		}
	}
	return next
}

// HandleUserReminders handles GET and POST /api/v1/reminders.
func HandleUserReminders(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserContextKey).(string)
	if !ok || strings.TrimSpace(userID) == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	ensureUserRemindersSchema()

	switch r.Method {
	case http.MethodGet:
		if db.DB == nil {
			utils.JSONResponse(w, http.StatusOK, map[string]interface{}{"reminders": []interface{}{}})
			return
		}
		rows, err := db.DB.Query(`
			SELECT id, user_id, COALESCE(tenant_id, ''), category, title, COALESCE(notes, ''),
			       remind_at, repeat_rule, COALESCE(reference_id, ''), is_completed, created_at, updated_at
			FROM user_reminders
			WHERE user_id = ?
			ORDER BY is_completed ASC, remind_at ASC
			LIMIT 100
		`, userID)
		if err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to load reminders")
			return
		}
		defer rows.Close()

		items := []map[string]interface{}{}
		for rows.Next() {
			var id, uID, tID, cat, title, notes, rep, refID string
			var remindAt, createdAt, updatedAt time.Time
			var completed bool
			if err := rows.Scan(&id, &uID, &tID, &cat, &title, &notes, &remindAt, &rep, &refID, &completed, &createdAt, &updatedAt); err == nil {
				items = append(items, map[string]interface{}{
					"id":           id,
					"user_id":      uID,
					"tenant_id":    tID,
					"category":     cat,
					"title":        title,
					"notes":        notes,
					"remind_at":    remindAt.UTC().Format(time.RFC3339),
					"repeat_rule":  rep,
					"reference_id": refID,
					"is_completed": completed,
					"created_at":   createdAt.UTC().Format(time.RFC3339),
					"updated_at":   updatedAt.UTC().Format(time.RFC3339),
				})
			}
		}
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{"reminders": items})

	case http.MethodPost:
		var input struct {
			TenantID    string `json:"tenant_id"`
			Category    string `json:"category"`
			Title       string `json:"title"`
			Notes       string `json:"notes"`
			RemindAt    string `json:"remind_at"`
			RepeatRule  string `json:"repeat_rule"`
			ReferenceID string `json:"reference_id"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			utils.JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		title := strings.TrimSpace(input.Title)
		if title == "" || len(title) > 200 {
			utils.JSONError(w, http.StatusBadRequest, "title is required and must be 200 characters or fewer")
			return
		}
		remindAt, err := time.Parse(time.RFC3339, strings.TrimSpace(input.RemindAt))
		if err != nil {
			utils.JSONError(w, http.StatusBadRequest, "remind_at must be a valid RFC3339 timestamp")
			return
		}
		category := normalizeReminderCategory(input.Category)
		repeatRule := normalizeReminderRepeat(input.RepeatRule)
		tenantID := strings.TrimSpace(input.TenantID)
		if tenantID == "" {
			tenantID = strings.TrimSpace(r.Header.Get("X-Tenant-ID"))
		}

		id := uuid.New().String()
		now := time.Now().UTC()
		if db.DB != nil {
			_, err := db.DB.Exec(`
				INSERT INTO user_reminders (
					id, user_id, tenant_id, category, title, notes, remind_at, repeat_rule, reference_id, is_completed, created_at, updated_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE, ?, ?)
			`, id, userID, tenantID, category, title, strings.TrimSpace(input.Notes), remindAt.UTC(), repeatRule, strings.TrimSpace(input.ReferenceID), now, now)
			if err != nil {
				utils.JSONError(w, http.StatusInternalServerError, "Failed to save reminder")
				return
			}
		}

		utils.JSONResponse(w, http.StatusCreated, map[string]interface{}{
			"reminder": map[string]interface{}{
				"id":           id,
				"user_id":      userID,
				"tenant_id":    tenantID,
				"category":     category,
				"title":        title,
				"notes":        strings.TrimSpace(input.Notes),
				"remind_at":    remindAt.UTC().Format(time.RFC3339),
				"repeat_rule":  repeatRule,
				"reference_id": strings.TrimSpace(input.ReferenceID),
				"is_completed": false,
				"created_at":   now.Format(time.RFC3339),
				"updated_at":   now.Format(time.RFC3339),
			},
		})

	default:
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// HandleUserReminderByID handles PATCH and DELETE /api/v1/reminders/{id}.
func HandleUserReminderByID(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserContextKey).(string)
	if !ok || strings.TrimSpace(userID) == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	ensureUserRemindersSchema()

	id := strings.TrimPrefix(r.URL.Path, "/api/v1/reminders/")
	id = strings.TrimPrefix(id, "/api/reminders/")
	id = strings.Trim(id, "/")
	if id == "" || strings.Contains(id, "/") {
		utils.JSONError(w, http.StatusBadRequest, "Valid reminder ID required")
		return
	}

	switch r.Method {
	case http.MethodPatch:
		var input struct {
			Title       *string `json:"title"`
			Notes       *string `json:"notes"`
			Category    *string `json:"category"`
			RemindAt    *string `json:"remind_at"`
			RepeatRule  *string `json:"repeat_rule"`
			IsCompleted *bool   `json:"is_completed"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			utils.JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		if db.DB == nil {
			utils.JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "id": id})
			return
		}

		var existingID string
		if err := db.DB.QueryRow(`SELECT id FROM user_reminders WHERE id = ? AND user_id = ?`, id, userID).Scan(&existingID); err != nil {
			utils.JSONError(w, http.StatusNotFound, "Reminder not found")
			return
		}

		if input.Title != nil {
			t := strings.TrimSpace(*input.Title)
			if t == "" || len(t) > 200 {
				utils.JSONError(w, http.StatusBadRequest, "title must be 1..200 chars")
				return
			}
			_, _ = db.DB.Exec(`UPDATE user_reminders SET title = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, t, id, userID)
		}
		if input.Notes != nil {
			_, _ = db.DB.Exec(`UPDATE user_reminders SET notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, strings.TrimSpace(*input.Notes), id, userID)
		}
		if input.Category != nil {
			_, _ = db.DB.Exec(`UPDATE user_reminders SET category = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, normalizeReminderCategory(*input.Category), id, userID)
		}
		if input.RepeatRule != nil {
			_, _ = db.DB.Exec(`UPDATE user_reminders SET repeat_rule = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, normalizeReminderRepeat(*input.RepeatRule), id, userID)
		}
		if input.RemindAt != nil {
			t, err := time.Parse(time.RFC3339, strings.TrimSpace(*input.RemindAt))
			if err != nil {
				utils.JSONError(w, http.StatusBadRequest, "remind_at must be valid RFC3339")
				return
			}
			_, _ = db.DB.Exec(`UPDATE user_reminders SET remind_at = ?, last_notified_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, t.UTC(), id, userID)
		}
		if input.IsCompleted != nil {
			_, _ = db.DB.Exec(`UPDATE user_reminders SET is_completed = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, *input.IsCompleted, id, userID)
		}

		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "id": id})

	case http.MethodDelete:
		if db.DB != nil {
			_, _ = db.DB.Exec(`DELETE FROM user_reminders WHERE id = ? AND user_id = ?`, id, userID)
		}
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "id": id})

	default:
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// DispatchDueUserReminders finds due personal reminders, records in-app notifications,
// dispatches Direct FCM HTTP v1 pushes, and advances recurring schedules.
func DispatchDueUserReminders(ctx context.Context) int {
	if db.DB == nil {
		return 0
	}
	ensureUserRemindersSchema()
	ensurePushTokensSchema()

	rows, err := db.DB.Query(`
		SELECT id, user_id, COALESCE(tenant_id, ''), category, title, COALESCE(notes, ''),
		       remind_at, repeat_rule, COALESCE(reference_id, '')
		FROM user_reminders
		WHERE is_completed = FALSE
		  AND remind_at <= CURRENT_TIMESTAMP
		  AND (last_notified_at IS NULL OR last_notified_at < remind_at)
		ORDER BY remind_at ASC
		LIMIT 100
	`)
	if err != nil {
		return 0
	}
	defer rows.Close()

	type dueReminder struct {
		ID, UserID, TenantID, Category, Title, Notes, RepeatRule, ReferenceID string
		RemindAt                                                            time.Time
	}
	var due []dueReminder
	for rows.Next() {
		var r dueReminder
		if scanErr := rows.Scan(&r.ID, &r.UserID, &r.TenantID, &r.Category, &r.Title, &r.Notes, &r.RemindAt, &r.RepeatRule, &r.ReferenceID); scanErr == nil {
			due = append(due, r)
		}
	}
	if len(due) == 0 {
		return 0
	}

	fcm := FCMClientFactory()
	configured := fcm.IsConfigured()
	now := time.Now().UTC()
	dispatched := 0

	for _, r := range due {
		body := strings.TrimSpace(r.Notes)
		if body == "" {
			body = "Scheduled reminder: " + r.Title
		}
		notifType := "reminder_" + strings.ToLower(r.Category)
		route := reminderPushRoute(r.Category)

		if db.GormDB != nil {
			EnsureNotificationsSchema()
			_ = db.GormDB.Create(&models.Notification{
				ID:        uuid.New().String(),
				UserID:    r.UserID,
				Type:      notifType,
				Title:     "Reminder: " + r.Title,
				Message:   body,
				IsRead:    false,
				CreatedAt: now,
			}).Error
		}

		if configured {
			tRows, tErr := db.DB.Query(`
				SELECT token FROM mobile_push_tokens
				WHERE user_id = ? AND is_active = TRUE
			`, r.UserID)
			if tErr == nil {
				for tRows.Next() {
					var tok string
					if err := tRows.Scan(&tok); err == nil && tok != "" {
						sendErr := fcm.Send(ctx, services.FCMMessage{
							Token: tok,
							Title: "Reminder: " + r.Title,
							Body:  body,
							Data: map[string]string{
								"route":        route,
								"type":         notifType,
								"tenant_id":    r.TenantID,
								"reference_id": r.ReferenceID,
							},
						})
						if errors.Is(sendErr, services.ErrFCMTokenInvalid) {
							_, _ = db.DB.Exec(`UPDATE mobile_push_tokens SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE token = ?`, tok)
						}
					}
				}
				_ = tRows.Close()
			}
		}

		if r.RepeatRule == "DAILY" || r.RepeatRule == "WEEKLY" {
			nextAt := nextRecurringRemindAt(r.RemindAt, r.RepeatRule, now)
			_, _ = db.DB.Exec(`
				UPDATE user_reminders
				SET last_notified_at = ?, remind_at = ?, updated_at = CURRENT_TIMESTAMP
				WHERE id = ?
			`, now, nextAt, r.ID)
		} else {
			_, _ = db.DB.Exec(`
				UPDATE user_reminders
				SET last_notified_at = ?, updated_at = CURRENT_TIMESTAMP
				WHERE id = ?
			`, now, r.ID)
		}
		dispatched++
	}
	return dispatched
}

// HandleInternalRemindersDispatch handles POST /api/internal/reminders/dispatch.
func HandleInternalRemindersDispatch(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	if !isValidInternalPushSecret(r.Header.Get("X-Internal-Secret")) {
		utils.JSONError(w, http.StatusForbidden, "Forbidden: valid internal secret required")
		return
	}
	count := DispatchDueUserReminders(r.Context())
	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":    true,
		"dispatched": count,
	})
}

// StartUserRemindersWorker runs a 60-second background sweep for due personal reminders.
func StartUserRemindersWorker() {
	if db.DB == nil || strings.EqualFold(strings.TrimSpace(os.Getenv("DISABLE_REMINDER_WORKER")), "true") {
		return
	}
	userRemindersWorkerOnce.Do(func() {
		go func() {
			ticker := time.NewTicker(60 * time.Second)
			defer ticker.Stop()
			for range ticker.C {
				ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
				_ = DispatchDueUserReminders(ctx)
				cancel()
			}
		}()
	})
}

var _ = sql.ErrNoRows

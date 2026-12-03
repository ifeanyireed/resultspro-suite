package handlers

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/middleware"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/utils"
)

var notificationsSchemaOnce sync.Once

// EnsureNotificationsSchema creates or auto-migrates notification tables when GORM is initialized.
func EnsureNotificationsSchema() {
	if db.GormDB == nil {
		return
	}
	notificationsSchemaOnce.Do(func() {
		_ = db.GormDB.AutoMigrate(
			&models.Notification{},
			&models.NotificationLog{},
			&models.NotificationCampaign{},
			&models.PopupNotification{},
		)
	})
}

func requireNotificationUserID(w http.ResponseWriter, r *http.Request) (string, bool) {
	userIDVal := r.Context().Value(middleware.UserContextKey)
	userID, ok := userIDVal.(string)
	if !ok || strings.TrimSpace(userID) == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return "", false
	}
	return userID, true
}

// HandleGetUnreadNotificationsCount returns the unread notification count for the authenticated user.
func HandleGetUnreadNotificationsCount(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, ok := requireNotificationUserID(w, r)
	if !ok {
		return
	}

	EnsureNotificationsSchema()
	if db.GormDB == nil {
		utils.JSONResponse(w, http.StatusOK, map[string]int64{"count": 0})
		return
	}

	var count int64
	if err := db.GormDB.Model(&models.Notification{}).
		Where("user_id = ? AND is_read = ?", userID, false).
		Count(&count).Error; err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to fetch unread count")
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]int64{"count": count})
}

// HandleGetActivePopupNotifications returns active popup announcements for the authenticated user.
func HandleGetActivePopupNotifications(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, ok := requireNotificationUserID(w, r)
	if !ok {
		return
	}

	EnsureNotificationsSchema()
	if db.GormDB == nil {
		utils.JSONResponse(w, http.StatusOK, []models.PopupNotification{})
		return
	}

	now := time.Now().UTC()
	popups := []models.PopupNotification{}
	if err := db.GormDB.
		Where("is_active = ? AND (start_time IS NULL OR start_time <= ?) AND (end_time IS NULL OR end_time >= ?)", true, now, now).
		Find(&popups).Error; err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to fetch active popups")
		return
	}

	needsExamFilter := false
	for _, p := range popups {
		if p.TargetExamID != nil {
			needsExamFilter = true
			break
		}
	}

	if !needsExamFilter {
		utils.JSONResponse(w, http.StatusOK, popups)
		return
	}

	userExamSet := map[int]struct{}{}
	var userExamIDs []int
	if err := db.GormDB.Table("nat_exams_user_answers").
		Joins("JOIN nat_exams_questions ON nat_exams_user_answers.question_id = nat_exams_questions.id").
		Joins("JOIN nat_exams_topics ON nat_exams_questions.topic_id = nat_exams_topics.id").
		Joins("JOIN nat_exams_subjects ON nat_exams_topics.subject_id = nat_exams_subjects.id").
		Where("nat_exams_user_answers.user_id = ?", userID).
		Distinct("nat_exams_subjects.exam_id").
		Pluck("exam_id", &userExamIDs).Error; err == nil {
		for _, examID := range userExamIDs {
			userExamSet[examID] = struct{}{}
		}
	}

	filtered := make([]models.PopupNotification, 0, len(popups))
	for _, p := range popups {
		if p.TargetExamID == nil {
			filtered = append(filtered, p)
			continue
		}
		if _, matched := userExamSet[*p.TargetExamID]; matched {
			filtered = append(filtered, p)
		}
	}

	utils.JSONResponse(w, http.StatusOK, filtered)
}

// HandleGetNotifications returns the latest notifications for the authenticated user.
func HandleGetNotifications(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, ok := requireNotificationUserID(w, r)
	if !ok {
		return
	}

	EnsureNotificationsSchema()
	if db.GormDB == nil {
		utils.JSONResponse(w, http.StatusOK, []models.Notification{})
		return
	}

	notifications := []models.Notification{}
	if err := db.GormDB.Where("user_id = ?", userID).
		Order("created_at desc").
		Limit(50).
		Find(&notifications).Error; err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to fetch notifications")
		return
	}

	utils.JSONResponse(w, http.StatusOK, notifications)
}

// HandleMarkAllNotificationsRead marks all notifications for the authenticated user as read.
func HandleMarkAllNotificationsRead(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, ok := requireNotificationUserID(w, r)
	if !ok {
		return
	}

	EnsureNotificationsSchema()
	if db.GormDB == nil {
		utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "All notifications marked as read"})
		return
	}

	if err := db.GormDB.Model(&models.Notification{}).
		Where("user_id = ?", userID).
		Update("is_read", true).Error; err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to mark all as read")
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "All notifications marked as read"})
}

// HandleNotificationSubroutes handles /api/notifications/{id}/read and /api/v1/notifications/{id}/read.
func HandleNotificationSubroutes(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPatch && r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, ok := requireNotificationUserID(w, r)
	if !ok {
		return
	}

	trimmed := strings.TrimPrefix(r.URL.Path, "/api/v1/notifications/")
	trimmed = strings.TrimPrefix(trimmed, "/api/notifications/")
	parts := strings.Split(strings.Trim(trimmed, "/"), "/")
	if len(parts) != 2 || parts[0] == "" || parts[1] != "read" {
		utils.JSONError(w, http.StatusNotFound, "Notification endpoint not found")
		return
	}

	notificationID := parts[0]
	EnsureNotificationsSchema()
	if db.GormDB == nil {
		utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "Notification marked as read"})
		return
	}

	if err := db.GormDB.Model(&models.Notification{}).
		Where("id = ? AND user_id = ?", notificationID, userID).
		Update("is_read", true).Error; err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to mark notification as read")
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "Notification marked as read"})
}

// HandleAdminNotificationLogs returns recent notification delivery logs for admins.
func HandleAdminNotificationLogs(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	EnsureNotificationsSchema()
	if db.GormDB == nil {
		utils.JSONResponse(w, http.StatusOK, []models.NotificationLog{})
		return
	}

	logs := []models.NotificationLog{}
	if err := db.GormDB.Order("created_at desc").Limit(100).Find(&logs).Error; err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to fetch notification logs")
		return
	}

	utils.JSONResponse(w, http.StatusOK, logs)
}

// HandleAdminNotificationCampaigns handles GET (list) and POST (create & dispatch) for admin campaigns.
func HandleAdminNotificationCampaigns(w http.ResponseWriter, r *http.Request) {
	EnsureNotificationsSchema()

	switch r.Method {
	case http.MethodGet:
		if db.GormDB == nil {
			utils.JSONResponse(w, http.StatusOK, []models.NotificationCampaign{})
			return
		}
		campaigns := []models.NotificationCampaign{}
		if err := db.GormDB.Order("created_at desc").Find(&campaigns).Error; err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to fetch notification campaigns")
			return
		}
		utils.JSONResponse(w, http.StatusOK, campaigns)

	case http.MethodPost:
		var input struct {
			Title        string     `json:"title"`
			Message      string     `json:"message"`
			Type         string     `json:"type"`
			Route        string     `json:"route"`
			Target       string     `json:"target"`
			TargetValue  string     `json:"targetValue"`
			TargetExamID *int       `json:"targetExamId"`
			IsPopup      bool       `json:"isPopup"`
			DisplayPages string     `json:"displayPages"`
			ScheduledAt  *time.Time `json:"scheduledAt"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			utils.JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		if strings.TrimSpace(input.Title) == "" || strings.TrimSpace(input.Message) == "" ||
			strings.TrimSpace(input.Type) == "" || strings.TrimSpace(input.Route) == "" ||
			strings.TrimSpace(input.Target) == "" {
			utils.JSONError(w, http.StatusBadRequest, "title, message, type, route, and target are required")
			return
		}

		now := time.Now().UTC()
		campaign := models.NotificationCampaign{
			ID:           uuid.New().String(),
			Title:        input.Title,
			Message:      input.Message,
			Type:         input.Type,
			Route:        input.Route,
			Target:       input.Target,
			TargetValue:  &input.TargetValue,
			TargetExamID: input.TargetExamID,
			IsPopup:      input.IsPopup,
			DisplayPages: &input.DisplayPages,
			Status:       "pending",
			ScheduledAt:  input.ScheduledAt,
			CreatedAt:    now,
			UpdatedAt:    now,
		}

		if db.GormDB != nil {
			if err := db.GormDB.Create(&campaign).Error; err != nil {
				utils.JSONError(w, http.StatusInternalServerError, "Failed to create campaign")
				return
			}

			if campaign.IsPopup && (campaign.ScheduledAt == nil || campaign.ScheduledAt.Before(time.Now().UTC())) {
				createPopupFromCampaign(&campaign)
			}

			if campaign.ScheduledAt == nil || campaign.ScheduledAt.Before(time.Now().UTC()) {
				cCopy := campaign
				go processNotificationCampaign(&cCopy)
			}
		}

		utils.JSONResponse(w, http.StatusCreated, campaign)

	default:
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func createPopupFromCampaign(campaign *models.NotificationCampaign) {
	if db.GormDB == nil {
		return
	}
	displayPages := "*"
	if campaign.DisplayPages != nil && strings.TrimSpace(*campaign.DisplayPages) != "" {
		displayPages = *campaign.DisplayPages
	}
	popup := models.PopupNotification{
		ID:           uuid.New().String(),
		Title:        campaign.Title,
		Message:      campaign.Message,
		Type:         campaign.Type,
		DisplayPages: displayPages,
		TargetExamID: campaign.TargetExamID,
		IsActive:     true,
		StartTime:    campaign.ScheduledAt,
	}
	_ = db.GormDB.Create(&popup).Error
}

type campaignRecipient struct {
	ID                 string
	Email              string
	FullName           *string
	EmailNotifications bool
}

func processNotificationCampaign(campaign *models.NotificationCampaign) {
	if db.GormDB == nil {
		return
	}

	_ = db.GormDB.Model(&models.NotificationCampaign{}).Where("id = ?", campaign.ID).Update("status", "processing").Error

	tx := db.GormDB.Table("users").Select("id, email, full_name, COALESCE(email_notifications, true) AS email_notifications")
	switch campaign.Target {
	case "all":
		// no filter
	case "pro":
		tx = tx.Where("is_premium = ?", true)
	case "free":
		tx = tx.Where("COALESCE(is_premium, false) = ?", false)
	case "individual":
		if campaign.TargetValue != nil && strings.TrimSpace(*campaign.TargetValue) != "" {
			tx = tx.Where("id = ?", strings.TrimSpace(*campaign.TargetValue))
		}
	case "exam":
		if campaign.TargetExamID != nil {
			var userIDs []string
			_ = db.GormDB.Table("nat_exams_user_answers").
				Joins("JOIN nat_exams_questions ON nat_exams_user_answers.question_id = nat_exams_questions.id").
				Joins("JOIN nat_exams_topics ON nat_exams_questions.topic_id = nat_exams_topics.id").
				Joins("JOIN nat_exams_subjects ON nat_exams_topics.subject_id = nat_exams_subjects.id").
				Where("nat_exams_subjects.exam_id = ?", *campaign.TargetExamID).
				Distinct("nat_exams_user_answers.user_id").
				Pluck("user_id", &userIDs).Error
			if len(userIDs) == 0 {
				_ = db.GormDB.Model(&models.NotificationCampaign{}).Where("id = ?", campaign.ID).Update("status", "completed").Error
				return
			}
			tx = tx.Where("id IN ?", userIDs)
		}
	}

	var recipients []campaignRecipient
	if err := tx.Scan(&recipients).Error; err != nil {
		log.Printf("[Notifications] Failed to load campaign recipients for %s: %v", campaign.ID, err)
		_ = db.GormDB.Model(&models.NotificationCampaign{}).Where("id = ?", campaign.ID).Update("status", "failed").Error
		return
	}

	for _, recipient := range recipients {
		dispatchUserNotification(recipient, campaign.Title, campaign.Message, campaign.Type, campaign.Route)
	}

	_ = db.GormDB.Model(&models.NotificationCampaign{}).Where("id = ?", campaign.ID).Update("status", "completed").Error
}

func dispatchUserNotification(recipient campaignRecipient, title, message, nType, route string) {
	if db.GormDB == nil {
		return
	}

	now := time.Now().UTC()
	userID := recipient.ID

	if route == "in-app" || route == "both" {
		notif := models.Notification{
			ID:        uuid.New().String(),
			UserID:    userID,
			Title:     title,
			Message:   message,
			Type:      nType,
			IsRead:    false,
			CreatedAt: now,
			UpdatedAt: now,
		}
		if err := db.GormDB.Create(&notif).Error; err != nil {
			log.Printf("[Notifications] Failed to create in-app notification for user %s: %v", userID, err)
		} else {
			_ = db.GormDB.Create(&models.NotificationLog{
				ID:        uuid.New().String(),
				UserID:    &userID,
				Title:     title,
				Message:   message,
				Type:      nType,
				Route:     "in-app",
				Status:    "sent",
				CreatedAt: now,
			}).Error
		}
	}

	if (route == "email" || route == "both") && recipient.Email != "" && recipient.EmailNotifications {
		displayName := recipient.Email
		if recipient.FullName != nil && strings.TrimSpace(*recipient.FullName) != "" {
			displayName = *recipient.FullName
		}

		htmlBody := fmt.Sprintf(`
			<div style="font-family: sans-serif; padding: 20px; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 12px;">
				<h2 style="color: #00C853;">%s</h2>
				<p>Hello %s,</p>
				<p>%s</p>
				<div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #888;">
					You are receiving this because you enabled email notifications on ResultsPRO.
				</div>
			</div>
		`, title, displayName, message)
		textBody := fmt.Sprintf("Hello %s,\n\n%s\n\n%s", displayName, title, message)

		err := utils.SendEmail(recipient.Email, title, htmlBody, textBody, "ResultsPRO")
		status := "sent"
		var errMsg *string
		if err != nil {
			status = "failed"
			msg := err.Error()
			errMsg = &msg
		}
		_ = db.GormDB.Create(&models.NotificationLog{
			ID:        uuid.New().String(),
			UserID:    &userID,
			Title:     title,
			Message:   message,
			Type:      nType,
			Route:     "email",
			Status:    status,
			Error:     errMsg,
			CreatedAt: time.Now().UTC(),
		}).Error
	}
}

// HandleAdminNotificationPopups handles GET (list) and POST (create) for popup notifications.
func HandleAdminNotificationPopups(w http.ResponseWriter, r *http.Request) {
	EnsureNotificationsSchema()

	switch r.Method {
	case http.MethodGet:
		if db.GormDB == nil {
			utils.JSONResponse(w, http.StatusOK, []models.PopupNotification{})
			return
		}
		popups := []models.PopupNotification{}
		if err := db.GormDB.Order("created_at desc").Find(&popups).Error; err != nil {
			utils.JSONError(w, http.StatusInternalServerError, "Failed to fetch popups")
			return
		}
		utils.JSONResponse(w, http.StatusOK, popups)

	case http.MethodPost:
		var popup models.PopupNotification
		if err := json.NewDecoder(r.Body).Decode(&popup); err != nil {
			utils.JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		if strings.TrimSpace(popup.Title) == "" || strings.TrimSpace(popup.Message) == "" {
			utils.JSONError(w, http.StatusBadRequest, "title and message are required")
			return
		}
		popup.ID = uuid.New().String()
		if strings.TrimSpace(popup.DisplayPages) == "" {
			popup.DisplayPages = "*"
		}
		if strings.TrimSpace(popup.Type) == "" {
			popup.Type = "info"
		}
		now := time.Now().UTC()
		popup.CreatedAt = now
		popup.UpdatedAt = now

		if db.GormDB != nil {
			if err := db.GormDB.Create(&popup).Error; err != nil {
				utils.JSONError(w, http.StatusInternalServerError, "Failed to create popup")
				return
			}
		}

		utils.JSONResponse(w, http.StatusCreated, popup)

	default:
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// HandleAdminNotificationPopupByID handles PUT/PATCH (update) and DELETE for a popup notification.
func HandleAdminNotificationPopupByID(w http.ResponseWriter, r *http.Request) {
	trimmed := strings.TrimPrefix(r.URL.Path, "/api/v1/admin/notifications/popups/")
	trimmed = strings.TrimPrefix(trimmed, "/api/admin/notifications/popups/")
	id := strings.Trim(trimmed, "/")
	if id == "" || strings.Contains(id, "/") {
		utils.JSONError(w, http.StatusNotFound, "Popup endpoint not found")
		return
	}

	EnsureNotificationsSchema()

	switch r.Method {
	case http.MethodPut, http.MethodPatch:
		var rawInput map[string]interface{}
		if err := json.NewDecoder(r.Body).Decode(&rawInput); err != nil {
			utils.JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}

		allowed := map[string]string{
			"title":        "title",
			"message":      "message",
			"type":         "type",
			"displayPages": "display_pages",
			"display_pages": "display_pages",
			"targetExamId": "target_exam_id",
			"target_exam_id": "target_exam_id",
			"isActive":     "is_active",
			"is_active":    "is_active",
			"startTime":    "start_time",
			"start_time":   "start_time",
			"endTime":      "end_time",
			"end_time":     "end_time",
		}
		updates := map[string]interface{}{}
		for k, v := range rawInput {
			if col, ok := allowed[k]; ok {
				updates[col] = v
			}
		}
		updates["updated_at"] = time.Now().UTC()

		if db.GormDB != nil {
			if err := db.GormDB.Model(&models.PopupNotification{}).Where("id = ?", id).Updates(updates).Error; err != nil {
				utils.JSONError(w, http.StatusInternalServerError, "Failed to update popup")
				return
			}
		}
		utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "Popup updated"})

	case http.MethodDelete:
		if db.GormDB != nil {
			if err := db.GormDB.Delete(&models.PopupNotification{}, "id = ?", id).Error; err != nil {
				utils.JSONError(w, http.StatusInternalServerError, "Failed to delete popup")
				return
			}
		}
		utils.JSONResponse(w, http.StatusOK, map[string]string{"message": "Popup deleted"})

	default:
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

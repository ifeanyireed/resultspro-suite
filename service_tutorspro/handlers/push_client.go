package handlers

import (
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"service_tutorspro/db"
	"service_tutorspro/models"
)

// TutorsPushRequest describes a non-blocking push notification dispatched to service_users.
type TutorsPushRequest struct {
	TenantID      string   `json:"tenant_id,omitempty"`
	UserIDs       []string `json:"user_ids,omitempty"`
	Emails        []string `json:"emails,omitempty"`
	Roles         []string `json:"roles,omitempty"`
	Title         string   `json:"title"`
	Body          string   `json:"body"`
	Route         string   `json:"route"`
	Type          string   `json:"type"`
	ReferenceID   string   `json:"reference_id,omitempty"`
	ExcludeUserID string   `json:"exclude_user_id,omitempty"`
}

var tutorsPushHTTPClient = &http.Client{Timeout: 5 * time.Second}

func resolveTutorsUsersServiceURL() string {
	for _, k := range []string{"USERS_API_URL", "SERVICE_USERS_URL", "NEXT_PUBLIC_USERS_API"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			v = strings.TrimRight(v, "/")
			return strings.TrimSuffix(v, "/api")
		}
	}
	return "https://resultspro-service-users.vercel.app"
}

func resolveTutorsInternalPushSecret() string {
	for _, k := range []string{"INTERNAL_PUSH_SECRET", "INTERNAL_PAYMENT_SECRET", "APP_SECRET"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			return v
		}
	}
	return ""
}

func truncateTutorsPushBody(raw string, maxLen int) string {
	s := strings.TrimSpace(raw)
	if maxLen <= 0 || len(s) <= maxLen {
		return s
	}
	if maxLen <= 3 {
		return s[:maxLen]
	}
	return strings.TrimSpace(s[:maxLen-3]) + "..."
}

func dedupeTutorsUserIDs(ids ...string) []string {
	seen := make(map[string]bool, len(ids))
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		clean := strings.TrimSpace(id)
		if clean != "" && !seen[clean] {
			seen[clean] = true
			out = append(out, clean)
		}
	}
	return out
}

func resolveTutorUserID(tutorID string) string {
	clean := strings.TrimSpace(tutorID)
	if clean == "" || db.DB == nil {
		return clean
	}
	var profile models.TutorProfile
	if err := db.DB.Select("user_id").Where("id = ?", clean).First(&profile).Error; err == nil {
		if uid := strings.TrimSpace(profile.UserID); uid != "" {
			return uid
		}
	}
	return clean
}

func dispatchTutorsPushAsync(req TutorsPushRequest) {
	if db.DB == nil || strings.EqualFold(strings.TrimSpace(os.Getenv("DISABLE_PUSH_DISPATCH")), "true") {
		return
	}
	usersURL := resolveTutorsUsersServiceURL()
	secret := resolveTutorsInternalPushSecret()
	if usersURL == "" || secret == "" {
		return
	}
	if strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.Body) == "" {
		return
	}
	if len(req.UserIDs) == 0 && len(req.Emails) == 0 && len(req.Roles) == 0 {
		return
	}

	go func(payload TutorsPushRequest) {
		bodyBytes, err := json.Marshal(payload)
		if err != nil {
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, usersURL+"/api/v1/push/send", bytes.NewReader(bodyBytes))
		if err != nil {
			return
		}
		httpReq.Header.Set("Content-Type", "application/json")
		httpReq.Header.Set("X-Internal-Secret", secret)

		resp, err := tutorsPushHTTPClient.Do(httpReq)
		if err == nil && resp != nil {
			_ = resp.Body.Close()
		}
	}(req)
}

func isBookingStartingSoon(scheduledDate time.Time, startTime string, now time.Time) bool {
	cleanTime := strings.TrimSpace(startTime)
	if cleanTime == "" {
		return false
	}
	var parsedClock time.Time
	var err error
	for _, layout := range []string{"15:04", "3:04 PM", "03:04 PM", "15:04:05"} {
		parsedClock, err = time.Parse(layout, cleanTime)
		if err == nil {
			break
		}
	}
	if err != nil {
		return false
	}
	loc := scheduledDate.Location()
	if loc == nil {
		loc = time.UTC
	}
	startAt := time.Date(
		scheduledDate.Year(), scheduledDate.Month(), scheduledDate.Day(),
		parsedClock.Hour(), parsedClock.Minute(), 0, 0, loc,
	)
	diff := startAt.Sub(now)
	return diff >= 0 && diff <= 30*time.Minute
}

func claimTutorReminderOnce(ctx context.Context, tenantID, bookingID string) bool {
	scope := strings.TrimSpace(tenantID)
	if scope == "" {
		scope = "global"
	}
	key := db.BuildKey("tutors", scope, "session_reminder", bookingID)
	if _, exists := db.Get(ctx, key); exists {
		return false
	}
	_ = db.Set(ctx, key, "1", 7200)
	return true
}

// RunTutorSessionReminders sweeps CONFIRMED bookings starting within 30 minutes and sends push reminders.
func RunTutorSessionReminders(ctx context.Context) int {
	if db.DB == nil {
		return 0
	}
	now := time.Now().UTC()
	var bookings []models.Booking
	if err := db.DB.Where("status = ? AND scheduled_date >= ? AND scheduled_date <= ?",
		"CONFIRMED", now.Add(-24*time.Hour), now.Add(24*time.Hour),
	).Find(&bookings).Error; err != nil {
		return 0
	}

	sent := 0
	for _, b := range bookings {
		if !isBookingStartingSoon(b.ScheduledDate, b.StartTime, now) {
			continue
		}
		if !claimTutorReminderOnce(ctx, b.TenantID, b.ID) {
			continue
		}
		parentID := ""
		if b.ParentID != nil {
			parentID = *b.ParentID
		}
		targets := dedupeTutorsUserIDs(resolveTutorUserID(b.TutorID), b.StudentID, parentID)
		if len(targets) == 0 {
			continue
		}
		dispatchTutorsPushAsync(TutorsPushRequest{
			TenantID:    b.TenantID,
			UserIDs:     targets,
			Title:       fmt.Sprintf("%s Tutoring Starting Soon", b.Subject),
			Body:        fmt.Sprintf("Your %s session starts at %s. Join link is ready.", b.Subject, b.StartTime),
			Route:       "tutor_sessions",
			Type:        "tutor_session_starting",
			ReferenceID: b.ID,
		})
		sent++
	}
	return sent
}

// HandleInternalTutorRemindersDispatch allows external cron schedulers to trigger upcoming session reminders.
func (h *Handler) HandleInternalTutorRemindersDispatch(c *gin.Context) {
	expected := resolveTutorsInternalPushSecret()
	provided := strings.TrimSpace(c.GetHeader("X-Internal-Secret"))
	if expected == "" || provided == "" || subtle.ConstantTimeCompare([]byte(provided), []byte(expected)) != 1 {
		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden: invalid internal secret"})
		return
	}
	dispatched := RunTutorSessionReminders(c.Request.Context())
	c.JSON(http.StatusOK, gin.H{
		"success":    true,
		"dispatched": dispatched,
	})
}

// StartTutorRemindersWorker runs a periodic 5-minute sweep for upcoming confirmed tutoring sessions.
func StartTutorRemindersWorker() {
	go func() {
		ticker := time.NewTicker(5 * time.Minute)
		defer ticker.Stop()
		for range ticker.C {
			RunTutorSessionReminders(context.Background())
		}
	}()
}

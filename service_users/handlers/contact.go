package handlers

import (
	"encoding/json"
	"fmt"
	"html"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/utils"
)

type PublicContactRequest struct {
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Email     string `json:"email"`
	Subject   string `json:"subject"`
	Message   string `json:"message"`
	Source    string `json:"source"`
}

// HandlePublicContact saves a public contact inquiry into support_tickets (visible in admin /support/tickets)
// and dispatches an email notification to admin@resultspro.ng.
func HandlePublicContact(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var req PublicContactRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	req.FirstName = strings.TrimSpace(req.FirstName)
	req.LastName = strings.TrimSpace(req.LastName)
	req.Email = strings.TrimSpace(req.Email)
	req.Subject = strings.TrimSpace(req.Subject)
	req.Message = strings.TrimSpace(req.Message)
	if req.Source == "" {
		req.Source = "landing_page"
	}

	if req.Email == "" || req.Message == "" {
		utils.JSONError(w, http.StatusBadRequest, "Email and message are required")
		return
	}
	if req.Subject == "" {
		req.Subject = "General Inquiry"
	}

	fullName := strings.TrimSpace(req.FirstName + " " + req.LastName)
	if fullName == "" {
		fullName = req.Email
	}

	ticketID := "tkt_" + uuid.New().String()[:12]
	now := time.Now().UTC()
	ticketSubject := fmt.Sprintf("[%s] %s — %s", req.Subject, fullName, req.Email)
	ticketMessage := fmt.Sprintf("From: %s <%s>\nSource: %s\nSubject: %s\n\n%s",
		fullName, req.Email, req.Source, req.Subject, req.Message)

	if db.GormDB != nil {
		if err := db.GormDB.Exec(`
			INSERT INTO support_tickets (id, user_id, assigned_to, subject, category, message, status, priority, app_module, created_at, updated_at)
			VALUES (?, NULL, NULL, ?, 'CONTACT_INQUIRY', ?, 'open', 'medium', 'LANDING_PAGE', ?, ?)`,
			ticketID, ticketSubject, ticketMessage, now, now,
		).Error; err != nil {
			log.Printf("⚠️ [PublicContact] Error saving support_ticket: %v", err)
		}
	}

	go func(name, email, subj, msg, tID string) {
		emailSubject := fmt.Sprintf("New Contact Inquiry: %s (%s)", subj, name)
		htmlBody := fmt.Sprintf(`
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.6;">
  <div style="max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px;">
    <h2 style="margin-top: 0; color: #0D1060;">New Contact Message</h2>
    <p><strong>Ticket ID:</strong> %s</p>
    <p><strong>From:</strong> %s (%s)</p>
    <p><strong>Subject:</strong> %s</p>
    <div style="background: #f8fafc; border-radius: 8px; padding: 16px; margin: 16px 0; white-space: pre-wrap;">%s</div>
    <p style="margin-bottom: 0;">
      <a href="https://admin.resultspro.ng/support/tickets" style="display: inline-block; background: #0D1060; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600;">
        View in Admin Dashboard
      </a>
    </p>
  </div>
</body>
</html>`,
			html.EscapeString(tID),
			html.EscapeString(name),
			html.EscapeString(email),
			html.EscapeString(subj),
			html.EscapeString(msg),
		)
		textBody := fmt.Sprintf("New Contact Message (%s)\nFrom: %s <%s>\nSubject: %s\n\n%s\n\nView in Admin: https://admin.resultspro.ng/support/tickets",
			tID, name, email, subj, msg)

		if err := utils.SendEmail("admin@resultspro.ng", emailSubject, htmlBody, textBody, "ResultsPRO Contact Form"); err != nil {
			log.Printf("⚠️ [PublicContact] Failed to email admin@resultspro.ng: %v", err)
		}
	}(fullName, req.Email, req.Subject, req.Message, ticketID)

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":   true,
		"ticket_id": ticketID,
		"message":   "Thank you for reaching out! Your message has been received.",
	})
}

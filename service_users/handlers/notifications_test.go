package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"service_users.resultspro.ng/middleware"
	"service_users.resultspro.ng/utils"
)

func TestNotificationHandlersAuthAndResponses(t *testing.T) {
	// 1. Missing user context returns 401
	req := httptest.NewRequest(http.MethodGet, "/api/notifs/unread", nil)
	rec := httptest.NewRecorder()
	HandleGetUnreadNotificationsCount(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 when user context missing, got %d", rec.Code)
	}

	// 2. Method not allowed returns 405
	reqMethod := httptest.NewRequest(http.MethodPost, "/api/notifs/unread", nil)
	recMethod := httptest.NewRecorder()
	HandleGetUnreadNotificationsCount(recMethod, reqMethod)
	if recMethod.Code != http.StatusMethodNotAllowed {
		t.Fatalf("expected 405 for POST on /api/notifs/unread, got %d", recMethod.Code)
	}

	// 3. Valid user context returns 200 JSON {"count": 0}
	ctx := context.WithValue(context.Background(), middleware.UserContextKey, "user-123")
	reqOK := httptest.NewRequest(http.MethodGet, "/api/notifs/unread", nil).WithContext(ctx)
	recOK := httptest.NewRecorder()
	HandleGetUnreadNotificationsCount(recOK, reqOK)
	if recOK.Code != http.StatusOK {
		t.Fatalf("expected 200 for authenticated unread count, got %d", recOK.Code)
	}
	var unreadResp map[string]int64
	if err := json.Unmarshal(recOK.Body.Bytes(), &unreadResp); err != nil {
		t.Fatalf("failed to decode unread response: %v", err)
	}
	if unreadResp["count"] != 0 {
		t.Fatalf("expected count 0, got %d", unreadResp["count"])
	}

	// 4. Active popups & list notifications return JSON arrays
	reqPopups := httptest.NewRequest(http.MethodGet, "/api/notifs/popups", nil).WithContext(ctx)
	recPopups := httptest.NewRecorder()
	HandleGetActivePopupNotifications(recPopups, reqPopups)
	if recPopups.Code != http.StatusOK {
		t.Fatalf("expected 200 for active popups, got %d", recPopups.Code)
	}

	reqList := httptest.NewRequest(http.MethodGet, "/api/notifications", nil).WithContext(ctx)
	recList := httptest.NewRecorder()
	HandleGetNotifications(recList, reqList)
	if recList.Code != http.StatusOK {
		t.Fatalf("expected 200 for notifications list, got %d", recList.Code)
	}

	// 5. Mark read and read-all subroutes
	reqReadOne := httptest.NewRequest(http.MethodPatch, "/api/notifications/notif-1/read", nil).WithContext(ctx)
	recReadOne := httptest.NewRecorder()
	HandleNotificationSubroutes(recReadOne, reqReadOne)
	if recReadOne.Code != http.StatusOK {
		t.Fatalf("expected 200 for mark read, got %d", recReadOne.Code)
	}

	reqBadSub := httptest.NewRequest(http.MethodPatch, "/api/notifications/bad", nil).WithContext(ctx)
	recBadSub := httptest.NewRecorder()
	HandleNotificationSubroutes(recBadSub, reqBadSub)
	if recBadSub.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for unknown notification subroute, got %d", recBadSub.Code)
	}

	reqReadAll := httptest.NewRequest(http.MethodPost, "/api/notifications/read-all", nil).WithContext(ctx)
	recReadAll := httptest.NewRecorder()
	HandleMarkAllNotificationsRead(recReadAll, reqReadAll)
	if recReadAll.Code != http.StatusOK {
		t.Fatalf("expected 200 for read-all, got %d", recReadAll.Code)
	}

	// 6. Full RequireAuth middleware integration with JWT
	token, err := utils.GenerateAccessToken("user-123", []string{"student"}, nil)
	if err != nil {
		t.Fatalf("failed to generate test token: %v", err)
	}
	protectedHandler := middleware.RequireAuth(HandleGetUnreadNotificationsCount)

	reqNoAuth := httptest.NewRequest(http.MethodGet, "/api/notifs/unread", nil)
	recNoAuth := httptest.NewRecorder()
	protectedHandler(recNoAuth, reqNoAuth)
	if recNoAuth.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 from RequireAuth without token, got %d", recNoAuth.Code)
	}

	reqWithAuth := httptest.NewRequest(http.MethodGet, "/api/notifs/unread", nil)
	reqWithAuth.Header.Set("Authorization", "Bearer "+token)
	recWithAuth := httptest.NewRecorder()
	protectedHandler(recWithAuth, reqWithAuth)
	if recWithAuth.Code != http.StatusOK {
		t.Fatalf("expected 200 from RequireAuth with valid token, got %d", recWithAuth.Code)
	}
}

func TestAdminNotificationHandlers(t *testing.T) {
	studentToken, err := utils.GenerateAccessToken("student-1", []string{"student"}, nil)
	if err != nil {
		t.Fatalf("failed to generate student token: %v", err)
	}
	adminToken, err := utils.GenerateAccessToken("admin-1", []string{"admin"}, nil)
	if err != nil {
		t.Fatalf("failed to generate admin token: %v", err)
	}

	adminAuth := middleware.RequireRole("admin", "ADMIN")

	// 1. Non-admin gets 403 on admin logs
	reqForbidden := httptest.NewRequest(http.MethodGet, "/api/v1/admin/notifications/logs", nil)
	reqForbidden.Header.Set("Authorization", "Bearer "+studentToken)
	recForbidden := httptest.NewRecorder()
	adminAuth(HandleAdminNotificationLogs)(recForbidden, reqForbidden)
	if recForbidden.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for student on admin logs, got %d", recForbidden.Code)
	}

	// 2. Admin can fetch logs
	reqLogs := httptest.NewRequest(http.MethodGet, "/api/v1/admin/notifications/logs", nil)
	reqLogs.Header.Set("Authorization", "Bearer "+adminToken)
	recLogs := httptest.NewRecorder()
	adminAuth(HandleAdminNotificationLogs)(recLogs, reqLogs)
	if recLogs.Code != http.StatusOK {
		t.Fatalf("expected 200 for admin logs, got %d", recLogs.Code)
	}

	// 3. Campaigns GET & POST validation + creation
	reqCampList := httptest.NewRequest(http.MethodGet, "/api/v1/admin/notifications/campaigns", nil)
	reqCampList.Header.Set("Authorization", "Bearer "+adminToken)
	recCampList := httptest.NewRecorder()
	adminAuth(HandleAdminNotificationCampaigns)(recCampList, reqCampList)
	if recCampList.Code != http.StatusOK {
		t.Fatalf("expected 200 for campaigns list, got %d", recCampList.Code)
	}

	reqCampBad := httptest.NewRequest(http.MethodPost, "/api/v1/admin/notifications/campaigns", bytes.NewBufferString(`{"title":"Only title"}`))
	reqCampBad.Header.Set("Authorization", "Bearer "+adminToken)
	recCampBad := httptest.NewRecorder()
	adminAuth(HandleAdminNotificationCampaigns)(recCampBad, reqCampBad)
	if recCampBad.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for incomplete campaign payload, got %d", recCampBad.Code)
	}

	campBody := `{"title":"Mock Exam","message":"Starts soon","type":"info","route":"in-app","target":"all"}`
	reqCampCreate := httptest.NewRequest(http.MethodPost, "/api/v1/admin/notifications/campaigns", bytes.NewBufferString(campBody))
	reqCampCreate.Header.Set("Authorization", "Bearer "+adminToken)
	recCampCreate := httptest.NewRecorder()
	adminAuth(HandleAdminNotificationCampaigns)(recCampCreate, reqCampCreate)
	if recCampCreate.Code != http.StatusCreated {
		t.Fatalf("expected 201 for campaign create, got %d", recCampCreate.Code)
	}

	// 4. Popups GET, POST, PUT, DELETE
	reqPopupsList := httptest.NewRequest(http.MethodGet, "/api/v1/admin/notifications/popups", nil)
	reqPopupsList.Header.Set("Authorization", "Bearer "+adminToken)
	recPopupsList := httptest.NewRecorder()
	adminAuth(HandleAdminNotificationPopups)(recPopupsList, reqPopupsList)
	if recPopupsList.Code != http.StatusOK {
		t.Fatalf("expected 200 for popups list, got %d", recPopupsList.Code)
	}

	popupBody := `{"title":"Promo","message":"Upgrade today","type":"reward","isActive":true}`
	reqPopupCreate := httptest.NewRequest(http.MethodPost, "/api/v1/admin/notifications/popups", bytes.NewBufferString(popupBody))
	reqPopupCreate.Header.Set("Authorization", "Bearer "+adminToken)
	recPopupCreate := httptest.NewRecorder()
	adminAuth(HandleAdminNotificationPopups)(recPopupCreate, reqPopupCreate)
	if recPopupCreate.Code != http.StatusCreated {
		t.Fatalf("expected 201 for popup create, got %d", recPopupCreate.Code)
	}

	reqPopupUpdate := httptest.NewRequest(http.MethodPut, "/api/v1/admin/notifications/popups/popup-1", bytes.NewBufferString(`{"isActive":false}`))
	reqPopupUpdate.Header.Set("Authorization", "Bearer "+adminToken)
	recPopupUpdate := httptest.NewRecorder()
	adminAuth(HandleAdminNotificationPopupByID)(recPopupUpdate, reqPopupUpdate)
	if recPopupUpdate.Code != http.StatusOK {
		t.Fatalf("expected 200 for popup update, got %d", recPopupUpdate.Code)
	}

	reqPopupDelete := httptest.NewRequest(http.MethodDelete, "/api/v1/admin/notifications/popups/popup-1", nil)
	reqPopupDelete.Header.Set("Authorization", "Bearer "+adminToken)
	recPopupDelete := httptest.NewRecorder()
	adminAuth(HandleAdminNotificationPopupByID)(recPopupDelete, reqPopupDelete)
	if recPopupDelete.Code != http.StatusOK {
		t.Fatalf("expected 200 for popup delete, got %d", recPopupDelete.Code)
	}
}

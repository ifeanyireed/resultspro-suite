package utils

import (
	"testing"

	"exams-resultspro-backend/internal/models"
)

func TestExamsPushHelpers(t *testing.T) {
	t.Setenv("USERS_API_URL", "https://users.example.com/api/")
	if got := resolveUsersServiceURL(); got != "https://users.example.com" {
		t.Fatalf("expected trimmed base URL, got %q", got)
	}

	t.Setenv("INTERNAL_PUSH_SECRET", "sec-exams-1")
	if got := resolveInternalPushSecret(); got != "sec-exams-1" {
		t.Fatalf("expected secret sec-exams-1, got %q", got)
	}

	route, pType := mapExamsNotificationMeta(models.NotificationTypeBattle)
	if route != "exams_battle" || pType != "exams_battle" {
		t.Fatalf("unexpected battle meta: route=%q type=%q", route, pType)
	}
	route2, pType2 := mapExamsNotificationMeta(models.NotificationTypeReward)
	if route2 != "exams" || pType2 != "exams_reward" {
		t.Fatalf("unexpected reward meta: route=%q type=%q", route2, pType2)
	}
}

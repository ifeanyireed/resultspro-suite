package handlers

import (
	"testing"

	"service_users.resultspro.ng/middleware"
	"service_users.resultspro.ng/utils"
)

func TestFamilyPlusPlanNormalizationAndLimits(t *testing.T) {
	for _, alias := range []string{"FAMILY PLUS", "FAMILY_PLUS", "family_plus", "family plus"} {
		limits := utils.SubHelper.GetPlanLimits(alias)
		if limits.MaxStudents != 5 || limits.MonthlyAICredits != 100 {
			t.Fatalf("GetPlanLimits(%q) = %+v, want MaxStudents=5, MonthlyAICredits=100", alias, limits)
		}
		if len(limits.Features) == 0 {
			t.Fatalf("expected FAMILY PLUS (%q) to have features populated", alias)
		}
	}
}

func TestHasActivePackOrWorldAccessMissingParamsGuard(t *testing.T) {
	allowed, reason := middleware.HasActivePackOrWorldAccess("PuzzlePRO", "", "student-1", "")
	if allowed || reason != "MISSING_PARAMETERS" {
		t.Fatalf("expected (false, MISSING_PARAMETERS), got (%v, %q)", allowed, reason)
	}

	allowed, reason = middleware.HasActivePackOrWorldAccess("ClassroomPRO", "pack-1", "", "")
	if allowed || reason != "MISSING_PARAMETERS" {
		t.Fatalf("expected (false, MISSING_PARAMETERS) for empty studentID, got (%v, %q)", allowed, reason)
	}
}

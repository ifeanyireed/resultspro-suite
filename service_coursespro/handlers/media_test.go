package handlers

import "testing"

func TestGetCoursesProPlanLimits(t *testing.T) {
	tests := []struct {
		input        string
		wantPlan     string
		wantQuota    int64
		wantMaxBytes int64
	}{
		{"ACADEMY_PLUS", "ACADEMY_PLUS", 0, 0},
		{"academy plus", "ACADEMY_PLUS", 0, 0},
		{"ACADEMY_PRO", "ACADEMY_PRO", 25 * bytesPerGB, 500 * bytesPerMB},
		{"academy pro", "ACADEMY_PRO", 25 * bytesPerGB, 500 * bytesPerMB},
		{"ACADEMY", "ACADEMY_PRO", 25 * bytesPerGB, 500 * bytesPerMB},
		{"SCHOOL_PRO", "PRO", 25 * bytesPerGB, 500 * bytesPerMB},
		{"PRO", "PRO", 25 * bytesPerGB, 500 * bytesPerMB},
		{"ENTERPRISE", "ENTERPRISE", 100 * bytesPerGB, 2048 * bytesPerMB},
		{"FREE", "STARTER", 5 * bytesPerGB, 250 * bytesPerMB},
		{"", "STARTER", 5 * bytesPerGB, 250 * bytesPerMB},
	}

	for _, tc := range tests {
		plan, quota, maxFile := GetCoursesProPlanLimits(tc.input)
		if plan != tc.wantPlan || quota != tc.wantQuota || maxFile != tc.wantMaxBytes {
			t.Fatalf("GetCoursesProPlanLimits(%q) = (%q, %d, %d), want (%q, %d, %d)",
				tc.input, plan, quota, maxFile, tc.wantPlan, tc.wantQuota, tc.wantMaxBytes)
		}
	}
}

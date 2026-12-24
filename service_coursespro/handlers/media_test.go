package handlers

import "testing"

func TestGetCoursesProPlanLimits(t *testing.T) {
	tests := []struct {
		input        string
		wantPlan     string
		wantQuotaGB  int64
		wantMaxMB    int64
	}{
		{"STARTER", "STARTER", 5, 250},
		{"", "STARTER", 5, 250},
		{"PRO", "PRO", 25, 500},
		{"scale", "PRO", 25, 500},
		{"ENTERPRISE", "ENTERPRISE", 100, 2048},
		{"institutional", "ENTERPRISE", 100, 2048},
	}

	for _, tc := range tests {
		plan, quotaBytes, maxFileBytes := GetCoursesProPlanLimits(tc.input)
		if plan != tc.wantPlan {
			t.Errorf("GetCoursesProPlanLimits(%q) plan = %s, want %s", tc.input, plan, tc.wantPlan)
		}
		if quotaBytes != tc.wantQuotaGB*bytesPerGB {
			t.Errorf("GetCoursesProPlanLimits(%q) quotaBytes = %d, want %d", tc.input, quotaBytes, tc.wantQuotaGB*bytesPerGB)
		}
		if maxFileBytes != tc.wantMaxMB*bytesPerMB {
			t.Errorf("GetCoursesProPlanLimits(%q) maxFileBytes = %d, want %d", tc.input, maxFileBytes, tc.wantMaxMB*bytesPerMB)
		}
	}
}

func TestIsAllowedMediaMime(t *testing.T) {
	allowed := []string{"video/mp4", "audio/mpeg", "application/pdf", "image/png", "video/webm; codecs=vp9"}
	for _, m := range allowed {
		if !isAllowedMediaMime(m) {
			t.Errorf("expected %q to be allowed", m)
		}
	}

	disallowed := []string{"application/x-msdownload", "application/x-sh", "text/x-python"}
	for _, m := range disallowed {
		if isAllowedMediaMime(m) {
			t.Errorf("expected %q to be disallowed", m)
		}
	}
}

package handlers

import (
	"strings"
	"testing"
)

func TestMobileProvisionRoleNormalization(t *testing.T) {
	cases := []struct {
		raw      string
		wantRole string
		wantPref string
		wantOK   bool
	}{
		{"Parent", "parent", "MOB-PRN", true},
		{"teacher", "teacher", "MOB-TCH", true},
		{"student", "student", "MOB-STD", true},
		{"driver", "driver", "MOB-DRV", true},
		{"assistant_driver", "assistant_driver", "MOB-DRV", true},
		{"bus_attendant", "assistant_driver", "MOB-DRV", true},
		{"admin", "school_admin", "MOB-ADM", true},
		{"school_admin", "school_admin", "MOB-ADM", true},
		{"super-admin", "", "", false},
		{"unknown", "", "", false},
	}

	for _, tc := range cases {
		role, pref, ok := normalizeMobileProvisionRole(tc.raw)
		if ok != tc.wantOK || role != tc.wantRole || pref != tc.wantPref {
			t.Fatalf("normalizeMobileProvisionRole(%q) = (%q, %q, %v), want (%q, %q, %v)",
				tc.raw, role, pref, ok, tc.wantRole, tc.wantPref, tc.wantOK)
		}
	}
}

func TestMobileProvisionGenerators(t *testing.T) {
	c1 := generateMobileInviteCode("MOB-PRN")
	c2 := generateMobileInviteCode("MOB-PRN")
	if !strings.HasPrefix(c1, "MOB-PRN-") || len(c1) != len("MOB-PRN-")+6 {
		t.Fatalf("unexpected invite code format: %q", c1)
	}
	if c1 == c2 {
		t.Fatalf("expected distinct invite codes, got %q twice", c1)
	}

	pw := generateTemporaryPassword()
	if !strings.HasPrefix(pw, "RP-") || len(pw) != 11 {
		t.Fatalf("unexpected temporary password format: %q", pw)
	}

	if got := buildMobileInviteLink("greenwood", c1); got != "https://greenwood.scholars.ng/invite?code="+c1 {
		t.Fatalf("unexpected invite link: %q", got)
	}
	if got := buildMobileInviteLink("", c1); got != "https://scholars.ng/invite?code="+c1 {
		t.Fatalf("unexpected fallback invite link: %q", got)
	}

	if got := buildProvisionedEmail("Parent@Example.com", "2348030000000", "greenwood"); got != "parent@example.com" {
		t.Fatalf("unexpected explicit email: %q", got)
	}
	if got := buildProvisionedEmail("", "2348030000000", "greenwood"); got != "mobile-2348030000000@mobile.scholars.ng" {
		t.Fatalf("unexpected phone-only fallback email: %q", got)
	}
}

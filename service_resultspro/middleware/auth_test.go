package middleware

import "testing"

func TestResolveCanonicalTenantID_NoCrossTenantLaurelAlias(t *testing.T) {
	cases := []struct {
		input string
		want  string
	}{
		{"greenwoodhigh", "tenant-greenwoodhigh"},
		{"tenant-1", "tenant-greenwoodhigh"},
		{"laurel", "laurel"},
		{"laurelacademy", "laurelacademy"},
		{"laurel-academy", "laurel-academy"},
	}

	for _, tc := range cases {
		got := ResolveCanonicalTenantID(tc.input)
		if got != tc.want {
			t.Errorf("ResolveCanonicalTenantID(%q) = %q, want %q", tc.input, got, tc.want)
		}
	}
}

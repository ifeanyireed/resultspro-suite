package middleware

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"service_campuspro.resultspro.ng/config"
)

func signTestJWT(t *testing.T, secret string, claims map[string]interface{}) string {
	t.Helper()
	headerJSON, err := json.Marshal(map[string]string{"alg": "HS256", "typ": "JWT"})
	if err != nil {
		t.Fatalf("marshal header: %v", err)
	}
	payloadJSON, err := json.Marshal(claims)
	if err != nil {
		t.Fatalf("marshal payload: %v", err)
	}
	h := base64.RawURLEncoding.EncodeToString(headerJSON)
	p := base64.RawURLEncoding.EncodeToString(payloadJSON)
	signingInput := h + "." + p
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(signingInput))
	sig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	return signingInput + "." + sig
}

func TestRequireAuthAndTenantIsolation(t *testing.T) {
	config.JWTSecret = "test-campuspro-secret"

	okHandler := RequireTenantScope(RequireAuth(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(GetUserID(r) + "|" + GetTenantID(r)))
	}))

	t.Run("missing token returns 401", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rr.Code)
		}
	})

	t.Run("invalid signature returns 401", func(t *testing.T) {
		tok := signTestJWT(t, "wrong-secret", map[string]interface{}{
			"sub":       "usr-1",
			"tenant_id": "tenant-greenwoodhigh",
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rr.Code)
		}
	})

	t.Run("expired token returns 401", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":       "usr-1",
			"tenant_id": "tenant-greenwoodhigh",
			"exp":       time.Now().Add(-time.Minute).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rr.Code)
		}
	})

	t.Run("mismatched tenant returns 403", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":       "usr-1",
			"tenant_id": "tenant-laurel",
			"roles":     []string{"teacher"},
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusForbidden {
			t.Fatalf("expected 403, got %d", rr.Code)
		}
	})

	t.Run("matching tenant via Bearer returns 200", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":       "usr-42",
			"tenant_id": "greenwoodhigh",
			"roles":     []string{"admin"},
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d (%s)", rr.Code, rr.Body.String())
		}
		if rr.Body.String() != "usr-42|tenant-greenwoodhigh" {
			t.Fatalf("unexpected body: %q", rr.Body.String())
		}
	})

	t.Run("matching tenant via rp_access_token cookie returns 200", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":       "usr-cookie",
			"tenant_id": "tenant-alpha",
			"roles":     []string{"student"},
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/student/dashboard", nil)
		req.AddCookie(&http.Cookie{Name: "rp_access_token", Value: tok})
		req.Header.Set("X-Tenant-ID", "tenant-alpha")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d", rr.Code)
		}
	})

	t.Run("super-admin can access any tenant", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":       "usr-super",
			"tenant_id": "tenant-1",
			"roles":     []string{"super-admin"},
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/staff", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-other")
		rr := httptest.NewRecorder()
		okHandler(rr, req)
		if rr.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d", rr.Code)
		}
	})
}

func TestTransportCrewAndAdminRoleHelpers(t *testing.T) {
	config.JWTSecret = "test-campuspro-secret"

	t.Run("IsTransportCrewRole accepts only driver and assistant driver variants", func(t *testing.T) {
		for _, allowed := range []string{
			"driver", "Driver", "bus_driver", "bus driver",
			"assistant_driver", "ass_driver", "assistant-driver",
			"assistant driver", "ass driver", "bus_attendant", "attendant",
		} {
			if !IsTransportCrewRole([]string{allowed}) {
				t.Fatalf("expected %q to be transport crew role", allowed)
			}
		}
		for _, denied := range []string{"parent", "student", "teacher", "tutor", "admin", "school_admin", "agent", "super-admin"} {
			if IsTransportCrewRole([]string{denied}) {
				t.Fatalf("expected %q NOT to be transport crew role", denied)
			}
		}
	})

	t.Run("IsPrincipalOrAdminRole accepts principal and admin roles", func(t *testing.T) {
		for _, allowed := range []string{"admin", "school_admin", "School Admin", "tenant-admin", "principal", "super-admin", "platform-admin"} {
			if !IsPrincipalOrAdminRole([]string{allowed}) {
				t.Fatalf("expected %q to be principal/admin role", allowed)
			}
		}
		for _, denied := range []string{"driver", "assistant_driver", "parent", "student", "teacher"} {
			if IsPrincipalOrAdminRole([]string{denied}) {
				t.Fatalf("expected %q NOT to be principal/admin role", denied)
			}
		}
	})

	t.Run("RequireAuth populates tenant-scoped roles and email", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":   "usr-drv-1",
			"email": "Driver1@School.ng",
			"role":  "user",
			"tenants": map[string]interface{}{
				"greenwoodhigh": map[string]interface{}{
					"id":   "tenant-greenwoodhigh",
					"role": "assistant_driver",
				},
			},
			"exp": time.Now().Add(time.Hour).Unix(),
		})
		var gotRoles []string
		var gotEmail string
		h := RequireTenantScope(RequireAuth(func(w http.ResponseWriter, r *http.Request) {
			gotRoles = GetUserRoles(r)
			gotEmail = GetUserEmail(r)
			w.WriteHeader(http.StatusOK)
		}))
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/transport/live", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		h(rr, req)
		if rr.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d (%s)", rr.Code, rr.Body.String())
		}
		if gotEmail != "driver1@school.ng" {
			t.Fatalf("expected lowercased email, got %q", gotEmail)
		}
		if !IsTransportCrewRole(gotRoles) {
			t.Fatalf("expected transport crew role in %v", gotRoles)
		}
	})
}

func TestRequireVerifiedTenantMemberAndStaffHelpers(t *testing.T) {
	config.JWTSecret = "test-campuspro-secret"

	verifiedHandler := RequireTenantScope(RequireAuth(RequireVerifiedTenantMember(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(GetUserName(r) + "|" + GetUserAvatar(r)))
	})))

	t.Run("unaffiliated JWT without tenant claims gets 403", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":   "usr-free",
			"email": "free@example.com",
			"roles": []string{"student"},
			"exp":   time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/feed/posts", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		verifiedHandler(rr, req)
		if rr.Code != http.StatusForbidden {
			t.Fatalf("expected 403 for unaffiliated token, got %d (%s)", rr.Code, rr.Body.String())
		}
	})

	t.Run("mismatched tenant JWT gets 403", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":       "usr-other",
			"tenant_id": "tenant-other-school",
			"roles":     []string{"student"},
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/feed/posts", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		verifiedHandler(rr, req)
		if rr.Code != http.StatusForbidden {
			t.Fatalf("expected 403 for mismatched tenant, got %d", rr.Code)
		}
	})

	t.Run("matching tenant JWT gets 200 with name and avatar", func(t *testing.T) {
		tok := signTestJWT(t, config.JWTSecret, map[string]interface{}{
			"sub":        "usr-ok",
			"full_name":  "Ada Obi",
			"avatar_url": "https://res.cloudinary.com/demo/ada.jpg",
			"tenants": map[string]interface{}{
				"greenwoodhigh": map[string]interface{}{
					"id":   "tenant-greenwoodhigh",
					"role": "student",
				},
			},
			"exp": time.Now().Add(time.Hour).Unix(),
		})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/feed/posts", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		verifiedHandler(rr, req)
		if rr.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d (%s)", rr.Code, rr.Body.String())
		}
		if rr.Body.String() != "Ada Obi|https://res.cloudinary.com/demo/ada.jpg" {
			t.Fatalf("unexpected body %q", rr.Body.String())
		}
	})

	t.Run("IsCampusStaffOrAdminRole and CanonicalFeedRole", func(t *testing.T) {
		if !IsCampusStaffOrAdminRole([]string{"teacher"}) || !IsCampusStaffOrAdminRole([]string{"principal"}) {
			t.Fatal("expected teacher and principal to be staff/admin")
		}
		if IsCampusStaffOrAdminRole([]string{"student"}) || IsCampusStaffOrAdminRole([]string{"parent"}) || IsCampusStaffOrAdminRole([]string{"driver"}) {
			t.Fatal("did not expect student/parent/driver to be staff/admin")
		}
		if got := CanonicalFeedRole([]string{"school_admin"}); got != "admin" {
			t.Fatalf("expected admin, got %q", got)
		}
		if got := CanonicalFeedRole([]string{"form_teacher"}); got != "teacher" {
			t.Fatalf("expected teacher, got %q", got)
		}
		if got := CanonicalFeedRole([]string{"parent"}); got != "parent" {
			t.Fatalf("expected parent, got %q", got)
		}
		if got := CanonicalFeedRole([]string{"student"}); got != "student" {
			t.Fatalf("expected student, got %q", got)
		}
	})
}

package middleware

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"strings"
	"time"

	"service_campuspro.resultspro.ng/config"
)

const (
	UserContextKey           contextKey = "current_user_id"
	UserRolesContextKey      contextKey = "current_user_roles"
	UserEmailContextKey      contextKey = "current_user_email"
	UserNameContextKey       contextKey = "current_user_name"
	UserAvatarContextKey     contextKey = "current_user_avatar"
	TenantVerifiedContextKey contextKey = "current_tenant_verified"
)

// GetUserID extracts the authenticated user ID from context.
func GetUserID(r *http.Request) string {
	if val, ok := r.Context().Value(UserContextKey).(string); ok {
		return val
	}
	return ""
}

// GetUserRoles extracts the deduplicated, lowercased role list from context.
func GetUserRoles(r *http.Request) []string {
	if val, ok := r.Context().Value(UserRolesContextKey).([]string); ok {
		return val
	}
	return nil
}

// GetUserEmail extracts the authenticated user email from context.
func GetUserEmail(r *http.Request) string {
	if val, ok := r.Context().Value(UserEmailContextKey).(string); ok {
		return val
	}
	return ""
}

// GetUserName extracts the authenticated user's display name from context.
func GetUserName(r *http.Request) string {
	if val, ok := r.Context().Value(UserNameContextKey).(string); ok {
		return val
	}
	return ""
}

// GetUserAvatar extracts the authenticated user's avatar URL from context.
func GetUserAvatar(r *http.Request) string {
	if val, ok := r.Context().Value(UserAvatarContextKey).(string); ok {
		return val
	}
	return ""
}

// IsVerifiedTenantMember returns true when the JWT explicitly carried a matching tenant claim (or platform admin).
func IsVerifiedTenantMember(r *http.Request) bool {
	if val, ok := r.Context().Value(TenantVerifiedContextKey).(bool); ok {
		return val
	}
	return false
}

// normalizeRoleKey lowercases and trims a role string for consistent comparison.
func normalizeRoleKey(role string) string {
	return strings.ToLower(strings.TrimSpace(role))
}

// IsTransportCrewRole returns true ONLY for bus driver / assistant driver / attendant roles.
func IsTransportCrewRole(roles []string) bool {
	for _, r := range roles {
		switch normalizeRoleKey(r) {
		case "driver", "bus_driver", "bus driver",
			"assistant_driver", "ass_driver", "assistant-driver",
			"assistant driver", "ass driver",
			"bus_attendant", "bus attendant", "attendant":
			return true
		}
	}
	return false
}

// IsPrincipalOrAdminRole returns true for school admin / principal / platform admin roles.
func IsPrincipalOrAdminRole(roles []string) bool {
	for _, r := range roles {
		switch normalizeRoleKey(r) {
		case "admin", "school_admin", "school admin",
			"tenant-admin", "tenant_admin",
			"principal", "super-admin", "platform-admin":
			return true
		}
	}
	return false
}

// IsCampusStaffOrAdminRole returns true for school admin, principal, teacher, and campus staff roles.
func IsCampusStaffOrAdminRole(roles []string) bool {
	if IsPrincipalOrAdminRole(roles) {
		return true
	}
	for _, r := range roles {
		switch normalizeRoleKey(r) {
		case "teacher", "staff", "form_teacher", "hod", "head_of_department", "registrar", "bursar":
			return true
		}
	}
	return false
}

// CanonicalFeedRole maps JWT roles to a single canonical display role for campus feed posts/comments.
func CanonicalFeedRole(roles []string) string {
	if IsPrincipalOrAdminRole(roles) {
		return "admin"
	}
	if IsCampusStaffOrAdminRole(roles) {
		return "teacher"
	}
	for _, r := range roles {
		switch normalizeRoleKey(r) {
		case "parent", "guardian":
			return "parent"
		}
	}
	return "student"
}

func extractRolesFromClaims(claims map[string]interface{}, requestedTenantID string) []string {
	seen := make(map[string]bool)
	var out []string
	add := func(raw string) {
		norm := normalizeRoleKey(raw)
		if norm != "" && !seen[norm] {
			seen[norm] = true
			out = append(out, norm)
		}
	}

	if rolesSlice, ok := claims["roles"].([]interface{}); ok {
		for _, item := range rolesSlice {
			if s, ok := item.(string); ok {
				add(s)
			}
		}
	}
	if singleRole, ok := claims["role"].(string); ok {
		add(singleRole)
	}

	if tenantsMap, ok := claims["tenants"].(map[string]interface{}); ok && len(tenantsMap) > 0 {
		canonicalReq := ""
		if requestedTenantID != "" {
			canonicalReq = ResolveCanonicalTenantID(requestedTenantID)
		}
		for k, v := range tenantsMap {
			entry, ok := v.(map[string]interface{})
			if !ok {
				continue
			}
			matches := canonicalReq == "" || ResolveCanonicalTenantID(k) == canonicalReq
			if !matches {
				if idStr, ok := entry["id"].(string); ok && strings.TrimSpace(idStr) != "" {
					matches = ResolveCanonicalTenantID(idStr) == canonicalReq
				}
			}
			if !matches {
				if slugStr, ok := entry["slug"].(string); ok && strings.TrimSpace(slugStr) != "" {
					matches = ResolveCanonicalTenantID(slugStr) == canonicalReq
				}
			}
			if matches {
				if roleStr, ok := entry["role"].(string); ok {
					add(roleStr)
				}
			}
		}
	}

	return out
}

func extractAccessToken(r *http.Request) string {
	authHeader := r.Header.Get("Authorization")
	if strings.HasPrefix(authHeader, "Bearer ") {
		token := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
		if token != "" {
			return token
		}
	}

	cookieName := strings.TrimSpace(os.Getenv("ACCESS_TOKEN_COOKIE_NAME"))
	if cookieName == "" {
		cookieName = "rp_access_token"
	}
	if c, err := r.Cookie(cookieName); err == nil && strings.TrimSpace(c.Value) != "" {
		return strings.TrimSpace(c.Value)
	}
	return ""
}

func verifyHS256JWT(tokenString, secret string) (map[string]interface{}, error) {
	parts := strings.Split(strings.TrimSpace(tokenString), ".")
	if len(parts) != 3 {
		return nil, errors.New("invalid token format")
	}

	headerBytes, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return nil, errors.New("invalid token header")
	}
	var header map[string]interface{}
	if err := json.Unmarshal(headerBytes, &header); err != nil {
		return nil, errors.New("invalid token header json")
	}
	if alg, _ := header["alg"].(string); alg != "HS256" {
		return nil, errors.New("unsupported signing algorithm")
	}

	signingInput := parts[0] + "." + parts[1]
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(signingInput))
	expectedSig := mac.Sum(nil)

	actualSig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return nil, errors.New("invalid token signature encoding")
	}
	if !hmac.Equal(expectedSig, actualSig) {
		return nil, errors.New("invalid token signature")
	}

	payloadBytes, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return nil, errors.New("invalid token payload")
	}
	var claims map[string]interface{}
	if err := json.Unmarshal(payloadBytes, &claims); err != nil {
		return nil, errors.New("invalid token payload json")
	}

	if expVal, ok := claims["exp"]; ok {
		expFloat, ok := expVal.(float64)
		if !ok || time.Now().Unix() > int64(expFloat) {
			return nil, errors.New("token expired")
		}
	}

	sub, _ := claims["sub"].(string)
	if strings.TrimSpace(sub) == "" {
		return nil, errors.New("missing subject claim")
	}

	return claims, nil
}

func isPlatformAdmin(claims map[string]interface{}) bool {
	roles, ok := claims["roles"].([]interface{})
	if !ok {
		return false
	}
	for _, r := range roles {
		if roleStr, ok := r.(string); ok {
			if roleStr == "super-admin" || roleStr == "platform-admin" {
				return true
			}
		}
	}
	return false
}

func checkTenantAuthorization(claims map[string]interface{}, requestedTenantID string) (allowed bool, explicitlyVerified bool) {
	if isPlatformAdmin(claims) {
		return true, true
	}
	if requestedTenantID == "" {
		return true, false
	}

	canonicalReq := ResolveCanonicalTenantID(requestedTenantID)
	hasTenantClaim := false

	if tid, ok := claims["tenant_id"].(string); ok && strings.TrimSpace(tid) != "" {
		hasTenantClaim = true
		if ResolveCanonicalTenantID(tid) == canonicalReq {
			return true, true
		}
	}

	if tenantsMap, ok := claims["tenants"].(map[string]interface{}); ok && len(tenantsMap) > 0 {
		hasTenantClaim = true
		for k, v := range tenantsMap {
			if ResolveCanonicalTenantID(k) == canonicalReq {
				return true, true
			}
			if entry, ok := v.(map[string]interface{}); ok {
				if idStr, ok := entry["id"].(string); ok && strings.TrimSpace(idStr) != "" {
					if ResolveCanonicalTenantID(idStr) == canonicalReq {
						return true, true
					}
				}
				if slugStr, ok := entry["slug"].(string); ok && strings.TrimSpace(slugStr) != "" {
					if ResolveCanonicalTenantID(slugStr) == canonicalReq {
						return true, true
					}
				}
			}
		}
	}

	// If the JWT carries explicit tenant claims and none match the requested tenant, deny access.
	if hasTenantClaim {
		return false, false
	}
	// Preserve legacy non-feed route compatibility when JWT has no tenant claims, but mark as unverified.
	return true, false
}

func userAuthorizedForTenant(claims map[string]interface{}, requestedTenantID string) bool {
	allowed, _ := checkTenantAuthorization(claims, requestedTenantID)
	return allowed
}

func extractDisplayNameFromClaims(claims map[string]interface{}, email string) string {
	for _, key := range []string{"full_name", "name"} {
		if val, ok := claims[key].(string); ok && strings.TrimSpace(val) != "" {
			return strings.TrimSpace(val)
		}
	}
	if idx := strings.Index(email, "@"); idx > 0 {
		return email[:idx]
	}
	return ""
}

func extractAvatarFromClaims(claims map[string]interface{}) string {
	for _, key := range []string{"avatar_url", "avatarUrl"} {
		if val, ok := claims[key].(string); ok && strings.TrimSpace(val) != "" {
			return strings.TrimSpace(val)
		}
	}
	return ""
}

func writeJSONError(w http.ResponseWriter, status int, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"error":   msg,
		"message": msg,
	})
}

// RequireAuth validates a service_users HS256 JWT from Authorization Bearer or rp_access_token cookie
// and enforces tenant-scope membership when tenant claims are present.
func RequireAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		tokenString := extractAccessToken(r)
		if tokenString == "" {
			writeJSONError(w, http.StatusUnauthorized, "Unauthorized: valid Bearer token or session cookie required")
			return
		}

		claims, err := verifyHS256JWT(tokenString, config.JWTSecret)
		if err != nil {
			writeJSONError(w, http.StatusUnauthorized, "Unauthorized: "+err.Error())
			return
		}

		requestedTenant := GetTenantID(r)
		allowed, explicitlyVerified := checkTenantAuthorization(claims, requestedTenant)
		if !allowed {
			writeJSONError(w, http.StatusForbidden, "Forbidden: user does not belong to requested tenant")
			return
		}

		sub, _ := claims["sub"].(string)
		emailRaw, _ := claims["email"].(string)
		email := strings.ToLower(strings.TrimSpace(emailRaw))
		roles := extractRolesFromClaims(claims, requestedTenant)
		userName := extractDisplayNameFromClaims(claims, email)
		avatarURL := extractAvatarFromClaims(claims)

		ctx := context.WithValue(r.Context(), UserContextKey, strings.TrimSpace(sub))
		ctx = context.WithValue(ctx, UserRolesContextKey, roles)
		ctx = context.WithValue(ctx, UserEmailContextKey, email)
		ctx = context.WithValue(ctx, UserNameContextKey, userName)
		ctx = context.WithValue(ctx, UserAvatarContextKey, avatarURL)
		ctx = context.WithValue(ctx, TenantVerifiedContextKey, explicitlyVerified)
		next(w, r.WithContext(ctx))
	}
}

// RequireVerifiedTenantMember fails closed when the caller does not have an explicit tenant membership claim.
func RequireVerifiedTenantMember(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if strings.TrimSpace(GetTenantID(r)) == "" {
			writeJSONError(w, http.StatusBadRequest, "Tenant context required")
			return
		}
		if !IsVerifiedTenantMember(r) {
			writeJSONError(w, http.StatusForbidden, "Forbidden: verified tenant membership required")
			return
		}
		next(w, r)
	}
}

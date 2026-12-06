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

const UserContextKey contextKey = "current_user_id"

// GetUserID extracts the authenticated user ID from context.
func GetUserID(r *http.Request) string {
	if val, ok := r.Context().Value(UserContextKey).(string); ok {
		return val
	}
	return ""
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

func userAuthorizedForTenant(claims map[string]interface{}, requestedTenantID string) bool {
	if requestedTenantID == "" || isPlatformAdmin(claims) {
		return true
	}

	canonicalReq := ResolveCanonicalTenantID(requestedTenantID)
	hasTenantClaim := false

	if tid, ok := claims["tenant_id"].(string); ok && strings.TrimSpace(tid) != "" {
		hasTenantClaim = true
		if ResolveCanonicalTenantID(tid) == canonicalReq {
			return true
		}
	}

	if tenantsMap, ok := claims["tenants"].(map[string]interface{}); ok && len(tenantsMap) > 0 {
		hasTenantClaim = true
		for k, v := range tenantsMap {
			if ResolveCanonicalTenantID(k) == canonicalReq {
				return true
			}
			if entry, ok := v.(map[string]interface{}); ok {
				if idStr, ok := entry["id"].(string); ok && strings.TrimSpace(idStr) != "" {
					if ResolveCanonicalTenantID(idStr) == canonicalReq {
						return true
					}
				}
				if slugStr, ok := entry["slug"].(string); ok && strings.TrimSpace(slugStr) != "" {
					if ResolveCanonicalTenantID(slugStr) == canonicalReq {
						return true
					}
				}
			}
		}
	}

	// If the JWT carries explicit tenant claims and none match the requested tenant, deny access.
	return !hasTenantClaim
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
		if !userAuthorizedForTenant(claims, requestedTenant) {
			writeJSONError(w, http.StatusForbidden, "Forbidden: user does not belong to requested tenant")
			return
		}

		sub, _ := claims["sub"].(string)
		ctx := context.WithValue(r.Context(), UserContextKey, strings.TrimSpace(sub))
		next(w, r.WithContext(ctx))
	}
}

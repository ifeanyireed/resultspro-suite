package middleware

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"time"
)

func getJWTSecret() string {
	if s := strings.TrimSpace(os.Getenv("JWT_SECRET")); s != "" {
		return s
	}
	return strings.TrimSpace(os.Getenv("AUTH_JWT_SECRET"))
}

func extractBearerOrCookie(r *http.Request) string {
	authHeader := strings.TrimSpace(r.Header.Get("Authorization"))
	if strings.HasPrefix(strings.ToLower(authHeader), "bearer ") {
		return strings.TrimSpace(authHeader[7:])
	}
	if c, err := r.Cookie("rp_access_token"); err == nil && strings.TrimSpace(c.Value) != "" {
		return strings.TrimSpace(c.Value)
	}
	return ""
}

func verifyHS256JWT(tokenStr, secret string) (map[string]interface{}, bool) {
	parts := strings.Split(tokenStr, ".")
	if len(parts) != 3 {
		return nil, false
	}
	signingInput := parts[0] + "." + parts[1]
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(signingInput))
	expectedSig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	if !hmac.Equal([]byte(parts[2]), []byte(expectedSig)) {
		return nil, false
	}
	payloadBytes, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return nil, false
	}
	var claims map[string]interface{}
	if err := json.Unmarshal(payloadBytes, &claims); err != nil {
		return nil, false
	}
	if expVal, ok := claims["exp"].(float64); ok && expVal > 0 {
		if time.Now().Unix() > int64(expVal) {
			return nil, false
		}
	}
	return claims, true
}

func hasAdminRole(claims map[string]interface{}) bool {
	allowed := map[string]bool{
		"admin":          true,
		"super-admin":    true,
		"superadmin":     true,
		"platform-admin": true,
		"school_admin":   true,
		"school":         true,
		"teacher":        true,
	}
	if role, ok := claims["role"].(string); ok && allowed[strings.ToLower(strings.TrimSpace(role))] {
		return true
	}
	if roles, ok := claims["roles"].([]interface{}); ok {
		for _, r := range roles {
			if rs, ok := r.(string); ok && allowed[strings.ToLower(strings.TrimSpace(rs))] {
				return true
			}
		}
	}
	return false
}

// RequireAdminAuth enforces a valid HS256 JWT with an admin/educator role.
func RequireAdminAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodOptions {
			next(w, r)
			return
		}
		secret := getJWTSecret()
		if secret == "" {
			http.Error(w, `{"success":false,"error":"JWT_SECRET not configured"}`, http.StatusInternalServerError)
			return
		}
		token := extractBearerOrCookie(r)
		if token == "" {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = w.Write([]byte(`{"success":false,"error":"Authentication required"}`))
			return
		}
		claims, ok := verifyHS256JWT(token, secret)
		if !ok {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = w.Write([]byte(`{"success":false,"error":"Invalid or expired token"}`))
			return
		}
		if !hasAdminRole(claims) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusForbidden)
			_, _ = w.Write([]byte(`{"success":false,"error":"Admin or educator role required"}`))
			return
		}
		next(w, r)
	}
}

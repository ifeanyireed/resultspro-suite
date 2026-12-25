package middleware

import (
	"context"
	"net/http"
	"strings"

	"github.com/golang-jwt/jwt/v5"
	"service_voiceai.resultspro.ng/config"
)

type contextKey string

const (
	TenantContextKey contextKey = "tenant_id"
	CampusContextKey contextKey = "campus_id"
	UserContextKey   contextKey = "user_id"
	RoleContextKey   contextKey = "user_role"
)

func EnableCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin == "" {
			origin = "*"
		}
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Origin, Content-Type, Accept, Authorization, X-App-ID, X-App-Secret, X-Tenant-ID, x-tenant-id, X-Tenant-Slug, x-tenant-slug, X-Tenant-Domain, x-tenant-domain, X-Campus-ID, x-campus-id")
		w.Header().Set("Access-Control-Allow-Credentials", "true")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func RequireTenantAndOptionalAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()

		tenantID := strings.TrimSpace(r.Header.Get("X-Tenant-ID"))
		if tenantID == "" {
			tenantID = strings.TrimSpace(r.Header.Get("x-tenant-id"))
		}
		if tenantID == "" {
			tenantID = strings.TrimSpace(r.URL.Query().Get("tenant_id"))
		}

		campusID := strings.TrimSpace(r.Header.Get("X-Campus-ID"))
		if campusID == "" {
			campusID = strings.TrimSpace(r.URL.Query().Get("campus_id"))
		}

		var userID, userRole string
		authHeader := strings.TrimSpace(r.Header.Get("Authorization"))
		if strings.HasPrefix(strings.ToLower(authHeader), "bearer ") {
			tokenStr := strings.TrimSpace(authHeader[7:])
			if tokenStr != "" {
				parsed, err := jwt.Parse(tokenStr, func(t *jwt.Token) (interface{}, error) {
					return []byte(config.JWTSecret), nil
				})
				if err == nil && parsed != nil && parsed.Valid {
					if claims, ok := parsed.Claims.(jwt.MapClaims); ok {
						if sub, err := claims.GetSubject(); err == nil {
							userID = sub
						}
						if roleVal, ok := claims["role"].(string); ok {
							userRole = roleVal
						}
						if tenantID == "" {
							if tid, ok := claims["tenant_id"].(string); ok {
								tenantID = tid
							}
						}
					}
				}
			}
		}

		ctx = context.WithValue(ctx, TenantContextKey, tenantID)
		ctx = context.WithValue(ctx, CampusContextKey, campusID)
		ctx = context.WithValue(ctx, UserContextKey, userID)
		ctx = context.WithValue(ctx, RoleContextKey, userRole)
		next.ServeHTTP(w, r.WithContext(ctx))
	}
}

func ResolveTenantID(r *http.Request) string {
	if v, ok := r.Context().Value(TenantContextKey).(string); ok && strings.TrimSpace(v) != "" {
		return strings.TrimSpace(v)
	}
	if t := strings.TrimSpace(r.Header.Get("X-Tenant-ID")); t != "" {
		return t
	}
	return strings.TrimSpace(r.URL.Query().Get("tenant_id"))
}

func ResolveCampusID(r *http.Request) string {
	if v, ok := r.Context().Value(CampusContextKey).(string); ok && strings.TrimSpace(v) != "" {
		return strings.TrimSpace(v)
	}
	if c := strings.TrimSpace(r.Header.Get("X-Campus-ID")); c != "" {
		return c
	}
	return strings.TrimSpace(r.URL.Query().Get("campus_id"))
}

func ResolveUserID(r *http.Request) string {
	if v, ok := r.Context().Value(UserContextKey).(string); ok && strings.TrimSpace(v) != "" {
		return strings.TrimSpace(v)
	}
	return strings.TrimSpace(r.Header.Get("X-User-ID"))
}

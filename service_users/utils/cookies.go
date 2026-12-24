package utils

import (
	"net/http"
	"strings"
	"time"

	"service_users.resultspro.ng/config"
)

// ExtractAccessToken retrieves a JWT access token from the Authorization Bearer header
// or falls back to the configured HttpOnly access token cookie.
func ExtractAccessToken(r *http.Request) string {
	authHeader := r.Header.Get("Authorization")
	if strings.HasPrefix(authHeader, "Bearer ") {
		token := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
		if token != "" {
			return token
		}
	}

	if cookieName := config.AccessTokenCookieName; cookieName != "" {
		if c, err := r.Cookie(cookieName); err == nil && strings.TrimSpace(c.Value) != "" {
			return strings.TrimSpace(c.Value)
		}
	}
	return ""
}

// ExtractRefreshToken returns bodyToken if provided, otherwise reads the refresh cookie.
func ExtractRefreshToken(r *http.Request, bodyToken string) string {
	if strings.TrimSpace(bodyToken) != "" {
		return strings.TrimSpace(bodyToken)
	}
	if cookieName := config.RefreshTokenCookieName; cookieName != "" {
		if c, err := r.Cookie(cookieName); err == nil && strings.TrimSpace(c.Value) != "" {
			return strings.TrimSpace(c.Value)
		}
	}
	return ""
}

func resolveCookieSecurity(r *http.Request) (bool, http.SameSite) {
	isHTTPS := r.TLS != nil || strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https")
	secure := config.CookieSecure
	if !isHTTPS && config.CookieDomain == "" {
		// Allow local HTTP development on localhost without forcing Secure
		secure = false
	}

	sameSite := http.SameSiteLaxMode
	switch strings.ToLower(config.CookieSameSite) {
	case "none":
		if secure {
			sameSite = http.SameSiteNoneMode
		}
	case "strict":
		sameSite = http.SameSiteStrictMode
	default:
		sameSite = http.SameSiteLaxMode
	}
	return secure, sameSite
}

// SetAuthCookies writes HttpOnly SSO cookies for access and refresh tokens.
func SetAuthCookies(w http.ResponseWriter, r *http.Request, accessToken, refreshToken string) {
	secure, sameSite := resolveCookieSecurity(r)
	domain := config.CookieDomain

	if accessToken != "" && config.AccessTokenCookieName != "" {
		http.SetCookie(w, &http.Cookie{
			Name:     config.AccessTokenCookieName,
			Value:    accessToken,
			Path:     "/",
			Domain:   domain,
			Expires:  time.Now().Add(60 * time.Minute),
			MaxAge:   3600,
			HttpOnly: true,
			Secure:   secure,
			SameSite: sameSite,
		})
	}

	if refreshToken != "" && config.RefreshTokenCookieName != "" {
		http.SetCookie(w, &http.Cookie{
			Name:     config.RefreshTokenCookieName,
			Value:    refreshToken,
			Path:     "/",
			Domain:   domain,
			Expires:  time.Now().Add(7 * 24 * time.Hour),
			MaxAge:   7 * 86400,
			HttpOnly: true,
			Secure:   secure,
			SameSite: sameSite,
		})
	}
}

// ClearAuthCookies expires both access and refresh SSO cookies.
func ClearAuthCookies(w http.ResponseWriter, r *http.Request) {
	secure, sameSite := resolveCookieSecurity(r)
	domain := config.CookieDomain

	for _, name := range []string{config.AccessTokenCookieName, config.RefreshTokenCookieName} {
		if name == "" {
			continue
		}
		http.SetCookie(w, &http.Cookie{
			Name:     name,
			Value:    "",
			Path:     "/",
			Domain:   domain,
			Expires:  time.Unix(0, 0),
			MaxAge:   -1,
			HttpOnly: true,
			Secure:   secure,
			SameSite: sameSite,
		})
	}
}

package config

import (
	"os"

	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
	"golang.org/x/oauth2/microsoft"
)

var (
	Port                  string
	DatabaseURL           string
	JWTSecret             string
	GoogleOAuthConfig     *oauth2.Config
	MicrosoftOAuthConfig  *oauth2.Config
	SMTPFrom              string
	CDNURL                string
	CDNSecret             string
	CookieDomain          string
	CookieSecure          bool
	CookieSameSite        string
	AccessTokenCookieName string
	RefreshTokenCookieName string
)

func InitConfig() {
	Port = os.Getenv("PORT")
	if Port == "" {
		Port = "7005"
	}

	DatabaseURL = os.Getenv("DATABASE_URL")

	JWTSecret = os.Getenv("JWT_SECRET")
	if JWTSecret == "" {
		JWTSecret = "resultspro-central-secret-key-change-in-production"
	}

	CookieDomain = os.Getenv("COOKIE_DOMAIN")
	CookieSameSite = os.Getenv("COOKIE_SAMESITE")
	if CookieSameSite == "" {
		CookieSameSite = "lax"
	}
	if envSecure := os.Getenv("COOKIE_SECURE"); envSecure != "" {
		CookieSecure = envSecure == "true" || envSecure == "1"
	} else {
		CookieSecure = CookieDomain != "" || os.Getenv("ENV") == "production"
	}
	AccessTokenCookieName = os.Getenv("ACCESS_TOKEN_COOKIE_NAME")
	if AccessTokenCookieName == "" {
		AccessTokenCookieName = "rp_access_token"
	}
	RefreshTokenCookieName = os.Getenv("REFRESH_TOKEN_COOKIE_NAME")
	if RefreshTokenCookieName == "" {
		RefreshTokenCookieName = "rp_refresh_token"
	}

	SMTPFrom = os.Getenv("SMTP_FROM")
	if SMTPFrom == "" {
		SMTPFrom = "hello@resultspro.ng"
	}

	CDNURL = os.Getenv("CDN_URL")
	CDNSecret = os.Getenv("CDN_SECRET")

	GoogleOAuthConfig = &oauth2.Config{
		ClientID:     os.Getenv("GOOGLE_CLIENT_ID"),
		ClientSecret: os.Getenv("GOOGLE_CLIENT_SECRET"),
		RedirectURL:  os.Getenv("GOOGLE_REDIRECT_URL"),
		Scopes: []string{
			"https://www.googleapis.com/auth/userinfo.profile",
			"https://www.googleapis.com/auth/userinfo.email",
		},
		Endpoint: google.Endpoint,
	}

	MicrosoftOAuthConfig = &oauth2.Config{
		ClientID:     os.Getenv("MICROSOFT_CLIENT_ID"),
		ClientSecret: os.Getenv("MICROSOFT_CLIENT_SECRET"),
		RedirectURL:  os.Getenv("MICROSOFT_REDIRECT_URL"),
		Scopes:       []string{"User.Read"},
		Endpoint:     microsoft.AzureADEndpoint("common"),
	}
}

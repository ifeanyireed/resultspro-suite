package services

import (
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"
)

const (
	defaultFCMTokenURL   = "https://oauth2.googleapis.com/token"
	defaultFCMBaseURL    = "https://fcm.googleapis.com/v1"
	fcmScope             = "https://www.googleapis.com/auth/firebase.messaging"
	defaultAndroidChanID = "resultspro_campus_alerts"
)

var (
	ErrFCMNotConfigured = errors.New("fcm service account is not configured")
	ErrFCMTokenInvalid  = errors.New("fcm device token is invalid or unregistered")
)

type firebaseServiceAccount struct {
	ProjectID   string `json:"project_id"`
	ClientEmail string `json:"client_email"`
	PrivateKey  string `json:"private_key"`
}

// FCMMessage represents a single device push notification payload.
type FCMMessage struct {
	Token string
	Title string
	Body  string
	Data  map[string]string
}

// FCMClient sends push notifications directly via Firebase Cloud Messaging HTTP v1.
type FCMClient struct {
	ProjectID   string
	ClientEmail string
	PrivateKey  *rsa.PrivateKey
	TokenURL    string
	BaseURL     string
	HTTPClient  *http.Client

	mu          sync.Mutex
	cachedToken string
	tokenExpiry time.Time
}

// NewFCMClientFromConfig loads Firebase service account credentials from
// FIREBASE_SERVICE_ACCOUNT_JSON (raw JSON or base64) or FIREBASE_PROJECT_ID +
// FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY.
func NewFCMClientFromConfig() *FCMClient {
	var sa firebaseServiceAccount

	if raw := strings.TrimSpace(os.Getenv("FIREBASE_SERVICE_ACCOUNT_JSON")); raw != "" {
		if err := json.Unmarshal([]byte(raw), &sa); err != nil {
			if decoded, decErr := base64.StdEncoding.DecodeString(raw); decErr == nil {
				_ = json.Unmarshal(decoded, &sa)
			}
		}
	}

	if strings.TrimSpace(sa.ProjectID) == "" {
		sa.ProjectID = strings.TrimSpace(os.Getenv("FIREBASE_PROJECT_ID"))
	}
	if strings.TrimSpace(sa.ClientEmail) == "" {
		sa.ClientEmail = strings.TrimSpace(os.Getenv("FIREBASE_CLIENT_EMAIL"))
	}
	if strings.TrimSpace(sa.PrivateKey) == "" {
		sa.PrivateKey = strings.TrimSpace(os.Getenv("FIREBASE_PRIVATE_KEY"))
	}
	sa.PrivateKey = strings.ReplaceAll(sa.PrivateKey, `\n`, "\n")

	var parsedKey *rsa.PrivateKey
	if sa.PrivateKey != "" {
		parsedKey, _ = parseRSAPrivateKey(sa.PrivateKey)
	}

	return &FCMClient{
		ProjectID:   strings.TrimSpace(sa.ProjectID),
		ClientEmail: strings.TrimSpace(sa.ClientEmail),
		PrivateKey:  parsedKey,
		TokenURL:    defaultFCMTokenURL,
		BaseURL:     defaultFCMBaseURL,
		HTTPClient:  &http.Client{Timeout: 10 * time.Second},
	}
}

func parseRSAPrivateKey(pemStr string) (*rsa.PrivateKey, error) {
	block, _ := pem.Decode([]byte(pemStr))
	if block == nil {
		return nil, errors.New("invalid PEM private key")
	}
	if key, err := x509.ParsePKCS8PrivateKey(block.Bytes); err == nil {
		if rsaKey, ok := key.(*rsa.PrivateKey); ok {
			return rsaKey, nil
		}
		return nil, errors.New("private key is not RSA")
	}
	return x509.ParsePKCS1PrivateKey(block.Bytes)
}

func (c *FCMClient) IsConfigured() bool {
	return c != nil &&
		strings.TrimSpace(c.ProjectID) != "" &&
		strings.TrimSpace(c.ClientEmail) != "" &&
		c.PrivateKey != nil
}

func (c *FCMClient) getAccessToken(ctx context.Context) (string, error) {
	if !c.IsConfigured() {
		return "", ErrFCMNotConfigured
	}

	c.mu.Lock()
	if c.cachedToken != "" && time.Now().Before(c.tokenExpiry) {
		tok := c.cachedToken
		c.mu.Unlock()
		return tok, nil
	}
	c.mu.Unlock()

	now := time.Now().UTC()
	headerJSON, _ := json.Marshal(map[string]string{"alg": "RS256", "typ": "JWT"})
	claimsJSON, _ := json.Marshal(map[string]interface{}{
		"iss":   c.ClientEmail,
		"scope": fcmScope,
		"aud":   c.TokenURL,
		"iat":   now.Unix(),
		"exp":   now.Add(55 * time.Minute).Unix(),
	})

	signingInput := base64.RawURLEncoding.EncodeToString(headerJSON) + "." +
		base64.RawURLEncoding.EncodeToString(claimsJSON)
	digest := sha256.Sum256([]byte(signingInput))
	sig, err := rsa.SignPKCS1v15(rand.Reader, c.PrivateKey, crypto.SHA256, digest[:])
	if err != nil {
		return "", fmt.Errorf("failed to sign service account jwt: %w", err)
	}
	assertion := signingInput + "." + base64.RawURLEncoding.EncodeToString(sig)

	form := url.Values{}
	form.Set("grant_type", "urn:ietf:params:oauth:grant-type:jwt-bearer")
	form.Set("assertion", assertion)

	tokenURL := c.TokenURL
	if tokenURL == "" {
		tokenURL = defaultFCMTokenURL
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, tokenURL, strings.NewReader(form.Encode()))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	httpClient := c.HTTPClient
	if httpClient == nil {
		httpClient = &http.Client{Timeout: 10 * time.Second}
	}
	resp, err := httpClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 16384))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("oauth token exchange failed (%d): %s", resp.StatusCode, strings.TrimSpace(string(bodyBytes)))
	}

	var tokenResp struct {
		AccessToken string `json:"access_token"`
		ExpiresIn   int    `json:"expires_in"`
	}
	if err := json.Unmarshal(bodyBytes, &tokenResp); err != nil || strings.TrimSpace(tokenResp.AccessToken) == "" {
		return "", errors.New("oauth token response missing access_token")
	}

	ttl := 50 * time.Minute
	if tokenResp.ExpiresIn > 120 {
		ttl = time.Duration(tokenResp.ExpiresIn-60) * time.Second
		if ttl > 50*time.Minute {
			ttl = 50 * time.Minute
		}
	}

	c.mu.Lock()
	c.cachedToken = tokenResp.AccessToken
	c.tokenExpiry = time.Now().Add(ttl)
	c.mu.Unlock()

	return tokenResp.AccessToken, nil
}

// Send dispatches a single push message via FCM HTTP v1.
func (c *FCMClient) Send(ctx context.Context, msg FCMMessage) error {
	if !c.IsConfigured() {
		return ErrFCMNotConfigured
	}
	if strings.TrimSpace(msg.Token) == "" {
		return ErrFCMTokenInvalid
	}

	accessToken, err := c.getAccessToken(ctx)
	if err != nil {
		return err
	}

	dataMap := map[string]string{}
	for k, v := range msg.Data {
		if strings.TrimSpace(k) != "" {
			dataMap[k] = v
		}
	}

	payload := map[string]interface{}{
		"message": map[string]interface{}{
			"token": strings.TrimSpace(msg.Token),
			"notification": map[string]string{
				"title": msg.Title,
				"body":  msg.Body,
			},
			"data": dataMap,
			"android": map[string]interface{}{
				"priority": "HIGH",
				"notification": map[string]string{
					"channel_id": defaultAndroidChanID,
					"sound":      "default",
				},
			},
			"apns": map[string]interface{}{
				"payload": map[string]interface{}{
					"aps": map[string]interface{}{
						"sound": "default",
					},
				},
			},
		},
	}

	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	baseURL := strings.TrimRight(c.BaseURL, "/")
	if baseURL == "" {
		baseURL = defaultFCMBaseURL
	}
	endpoint := fmt.Sprintf("%s/projects/%s/messages:send", baseURL, url.PathEscape(c.ProjectID))

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+accessToken)
	req.Header.Set("Content-Type", "application/json")

	httpClient := c.HTTPClient
	if httpClient == nil {
		httpClient = &http.Client{Timeout: 10 * time.Second}
	}
	resp, err := httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 16384))
	if resp.StatusCode >= 200 && resp.StatusCode < 300 {
		return nil
	}

	upperBody := strings.ToUpper(string(respBytes))
	if resp.StatusCode == http.StatusNotFound ||
		(resp.StatusCode == http.StatusBadRequest && (strings.Contains(upperBody, "UNREGISTERED") || strings.Contains(upperBody, "INVALID_ARGUMENT"))) ||
		strings.Contains(upperBody, "UNREGISTERED") {
		return fmt.Errorf("%w: %s", ErrFCMTokenInvalid, strings.TrimSpace(string(respBytes)))
	}

	return fmt.Errorf("fcm send failed (%d): %s", resp.StatusCode, strings.TrimSpace(string(respBytes)))
}

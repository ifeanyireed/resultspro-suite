package storage

import (
	"context"
	"crypto"
	"crypto/hmac"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha1"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/pem"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

const emptyPayloadHash = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"

type Config struct {
	Bucket                  string
	Region                  string
	Endpoint                string
	AccessKeyID             string
	SecretAccessKey         string
	SessionToken            string
	CloudFrontDomain        string
	CloudFrontKeyPairID     string
	CloudFrontPrivateKeyPEM string
}

type Client struct {
	mu           sync.RWMutex
	cfg          Config
	configured   bool
	cfPrivateKey *rsa.PrivateKey
	httpClient   *http.Client
}

var (
	GlobalS3 = NewClient()
	initOnce sync.Once
)

func NewClient() *Client {
	return &Client{
		httpClient: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
}

// Init loads Amazon S3 configuration from standard AWS environment variables.
func Init() {
	initOnce.Do(func() {
		GlobalS3.LoadFromEnv()
	})
}

func (c *Client) LoadFromEnv() {
	bucket := strings.TrimSpace(os.Getenv("AWS_S3_BUCKET"))
	region := strings.TrimSpace(os.Getenv("AWS_REGION"))
	if region == "" {
		region = strings.TrimSpace(os.Getenv("AWS_DEFAULT_REGION"))
	}
	if region == "" {
		region = "us-east-1"
	}
	keyID := strings.TrimSpace(os.Getenv("AWS_ACCESS_KEY_ID"))
	secret := strings.TrimSpace(os.Getenv("AWS_SECRET_ACCESS_KEY"))
	sessionToken := strings.TrimSpace(os.Getenv("AWS_SESSION_TOKEN"))
	endpoint := strings.TrimSpace(os.Getenv("AWS_S3_ENDPOINT"))
	if endpoint == "" {
		endpoint = fmt.Sprintf("https://s3.%s.amazonaws.com", region)
	}

	cfDomain := strings.TrimSpace(os.Getenv("CLOUDFRONT_DOMAIN"))
	cfDomain = strings.TrimPrefix(cfDomain, "https://")
	cfDomain = strings.TrimPrefix(cfDomain, "http://")
	cfDomain = strings.TrimRight(cfDomain, "/")
	cfKeyPairID := strings.TrimSpace(os.Getenv("CLOUDFRONT_KEY_PAIR_ID"))
	cfPrivateKeyPEM := strings.ReplaceAll(strings.TrimSpace(os.Getenv("CLOUDFRONT_PRIVATE_KEY")), `\n`, "\n")
	if cfPrivateKeyPEM == "" {
		if b64 := strings.TrimSpace(os.Getenv("CLOUDFRONT_PRIVATE_KEY_BASE64")); b64 != "" {
			if decoded, err := base64.StdEncoding.DecodeString(b64); err == nil {
				cfPrivateKeyPEM = string(decoded)
			} else {
				log.Printf("⚠️ [service_coursespro] Invalid CLOUDFRONT_PRIVATE_KEY_BASE64: %v", err)
			}
		}
	}

	c.Configure(Config{
		Bucket:                  bucket,
		Region:                  region,
		Endpoint:                endpoint,
		AccessKeyID:             keyID,
		SecretAccessKey:         secret,
		SessionToken:            sessionToken,
		CloudFrontDomain:        cfDomain,
		CloudFrontKeyPairID:     cfKeyPairID,
		CloudFrontPrivateKeyPEM: cfPrivateKeyPEM,
	})

	if c.IsConfigured() {
		log.Printf("⚡ [service_coursespro] Amazon S3 storage initialized (bucket=%s, region=%s, cloudfront=%v)", bucket, region, c.HasCloudFront())
	} else {
		log.Println("ℹ️ [service_coursespro] Amazon S3 not configured (set AWS_S3_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)")
	}
}

func (c *Client) Configure(cfg Config) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if cfg.Region == "" {
		cfg.Region = "us-east-1"
	}
	if cfg.Endpoint == "" {
		cfg.Endpoint = fmt.Sprintf("https://s3.%s.amazonaws.com", cfg.Region)
	}
	cfg.CloudFrontDomain = strings.TrimRight(strings.TrimPrefix(strings.TrimPrefix(strings.TrimSpace(cfg.CloudFrontDomain), "https://"), "http://"), "/")
	c.cfg = cfg
	c.configured = cfg.Bucket != "" && cfg.AccessKeyID != "" && cfg.SecretAccessKey != ""
	c.cfPrivateKey = nil
	if cfg.CloudFrontPrivateKeyPEM != "" {
		if key, err := parseRSAPrivateKey(cfg.CloudFrontPrivateKeyPEM); err == nil {
			c.cfPrivateKey = key
		} else {
			log.Printf("⚠️ [service_coursespro] Failed to parse CloudFront RSA private key: %v", err)
		}
	}
}

func parseRSAPrivateKey(pemStr string) (*rsa.PrivateKey, error) {
	block, _ := pem.Decode([]byte(pemStr))
	if block == nil {
		return nil, errors.New("invalid PEM block")
	}
	if key, err := x509.ParsePKCS1PrivateKey(block.Bytes); err == nil {
		return key, nil
	}
	parsed, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		return nil, err
	}
	rsaKey, ok := parsed.(*rsa.PrivateKey)
	if !ok {
		return nil, errors.New("PKCS8 key is not an RSA private key")
	}
	return rsaKey, nil
}

func (c *Client) HasCloudFront() bool {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.cfg.CloudFrontDomain != "" && c.cfg.CloudFrontKeyPairID != "" && c.cfPrivateKey != nil
}

func (c *Client) IsConfigured() bool {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.configured
}

func (c *Client) Bucket() string {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.cfg.Bucket
}

func (c *Client) Region() string {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.cfg.Region
}

// PresignPut creates a short-lived SigV4 presigned PUT URL locked to Content-Length and Content-Type.
// Note: Content-Type is returned in required_headers for the browser; Content-Length is signed in SigV4
// and sent automatically by the browser's XHR/fetch body (browsers forbid setting Content-Length manually).
func (c *Client) PresignPut(key, contentType string, contentLength int64, expires time.Duration) (string, map[string]string, error) {
	c.mu.RLock()
	cfg := c.cfg
	ok := c.configured
	c.mu.RUnlock()

	if !ok {
		return "", nil, errors.New("Amazon S3 storage is not configured on the server")
	}
	if contentType == "" {
		contentType = "application/octet-stream"
	}

	signedHeaders := map[string]string{
		"content-length": strconv.FormatInt(contentLength, 10),
		"content-type":   contentType,
	}

	signedURL, err := presignURL(cfg, http.MethodPut, key, signedHeaders, expires, time.Now().UTC())
	if err != nil {
		return "", nil, err
	}

	return signedURL, map[string]string{
		"Content-Type": contentType,
	}, nil
}

// PresignGet creates a short-lived SigV4 presigned GET URL for streaming/downloading an object.
func (c *Client) PresignGet(key string, expires time.Duration) (string, error) {
	c.mu.RLock()
	cfg := c.cfg
	ok := c.configured
	c.mu.RUnlock()

	if !ok {
		return "", errors.New("Amazon S3 storage is not configured on the server")
	}
	return presignURL(cfg, http.MethodGet, key, nil, expires, time.Now().UTC())
}

// PresignPlayback returns a CloudFront Signed URL when CloudFront OAC signing is configured
// (for 1 TB/mo free egress), or falls back to an S3 presigned GET URL otherwise.
func (c *Client) PresignPlayback(key string, expires time.Duration) (string, error) {
	c.mu.RLock()
	cfg := c.cfg
	cfKey := c.cfPrivateKey
	ok := c.configured
	c.mu.RUnlock()

	if cfg.CloudFrontDomain != "" && cfg.CloudFrontKeyPairID != "" && cfKey != nil {
		if expires <= 0 {
			expires = 2 * time.Hour
		}
		expiresUnix := time.Now().UTC().Add(expires).Unix()
		resourceURL := "https://" + cfg.CloudFrontDomain + encodeS3Path("/"+strings.TrimLeft(key, "/"))
		policy := fmt.Sprintf(`{"Statement":[{"Resource":"%s","Condition":{"DateLessThan":{"AWS:EpochTime":%d}}}]}`, resourceURL, expiresUnix)

		sum := sha1.Sum([]byte(policy))
		sig, err := rsa.SignPKCS1v15(rand.Reader, cfKey, crypto.SHA1, sum[:])
		if err != nil {
			return "", fmt.Errorf("failed to sign CloudFront policy: %w", err)
		}
		cfSig := base64.StdEncoding.EncodeToString(sig)
		cfSig = strings.NewReplacer("+", "-", "=", "_", "/", "~").Replace(cfSig)

		return fmt.Sprintf("%s?Expires=%d&Signature=%s&Key-Pair-Id=%s", resourceURL, expiresUnix, cfSig, cfg.CloudFrontKeyPairID), nil
	}

	if !ok {
		return "", errors.New("Amazon S3 storage is not configured on the server")
	}
	return presignURL(cfg, http.MethodGet, key, nil, expires, time.Now().UTC())
}

// HeadObject verifies an object exists in the S3 bucket and returns its Content-Length.
func (c *Client) HeadObject(ctx context.Context, key string) (bool, int64, error) {
	c.mu.RLock()
	cfg := c.cfg
	ok := c.configured
	c.mu.RUnlock()

	if !ok {
		return false, 0, errors.New("Amazon S3 storage is not configured on the server")
	}

	req, err := newSignedRequest(ctx, cfg, http.MethodHead, key, time.Now().UTC())
	if err != nil {
		return false, 0, err
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return false, 0, err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound {
		return false, 0, nil
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return false, 0, fmt.Errorf("HeadObject returned status %d", resp.StatusCode)
	}

	return true, resp.ContentLength, nil
}

// DeleteObject removes an object from the S3 bucket.
func (c *Client) DeleteObject(ctx context.Context, key string) error {
	c.mu.RLock()
	cfg := c.cfg
	ok := c.configured
	c.mu.RUnlock()

	if !ok {
		return errors.New("Amazon S3 storage is not configured on the server")
	}

	req, err := newSignedRequest(ctx, cfg, http.MethodDelete, key, time.Now().UTC())
	if err != nil {
		return err
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound || (resp.StatusCode >= 200 && resp.StatusCode < 300) {
		return nil
	}
	return fmt.Errorf("DeleteObject returned status %d", resp.StatusCode)
}

func buildObjectTarget(cfg Config, key string) (*url.URL, string, error) {
	base, err := url.Parse(strings.TrimRight(cfg.Endpoint, "/"))
	if err != nil {
		return nil, "", err
	}
	cleanKey := strings.TrimLeft(key, "/")
	canonicalURI := encodeS3Path("/" + cfg.Bucket + "/" + cleanKey)
	target := &url.URL{
		Scheme:  base.Scheme,
		Host:    base.Host,
		RawPath: canonicalURI,
		Path:    "/" + cfg.Bucket + "/" + cleanKey,
	}
	return target, canonicalURI, nil
}

func presignURL(cfg Config, method, key string, extraSignedHeaders map[string]string, expires time.Duration, now time.Time) (string, error) {
	target, canonicalURI, err := buildObjectTarget(cfg, key)
	if err != nil {
		return "", err
	}

	expSeconds := int64(expires.Seconds())
	if expSeconds <= 0 {
		expSeconds = 900
	}

	amzDate := now.Format("20060102T150405Z")
	dateStamp := now.Format("20060102")
	credentialScope := fmt.Sprintf("%s/%s/s3/aws4_request", dateStamp, cfg.Region)

	headers := map[string]string{
		"host": target.Host,
	}
	for k, v := range extraSignedHeaders {
		headers[strings.ToLower(strings.TrimSpace(k))] = strings.TrimSpace(v)
	}

	signedHeaderNames := make([]string, 0, len(headers))
	for k := range headers {
		signedHeaderNames = append(signedHeaderNames, k)
	}
	sort.Strings(signedHeaderNames)

	var canonicalHeaders strings.Builder
	for _, k := range signedHeaderNames {
		canonicalHeaders.WriteString(k)
		canonicalHeaders.WriteByte(':')
		canonicalHeaders.WriteString(headers[k])
		canonicalHeaders.WriteByte('\n')
	}
	signedHeadersStr := strings.Join(signedHeaderNames, ";")

	queryParams := map[string]string{
		"X-Amz-Algorithm":     "AWS4-HMAC-SHA256",
		"X-Amz-Credential":    cfg.AccessKeyID + "/" + credentialScope,
		"X-Amz-Date":          amzDate,
		"X-Amz-Expires":       strconv.FormatInt(expSeconds, 10),
		"X-Amz-SignedHeaders": signedHeadersStr,
	}
	if cfg.SessionToken != "" {
		queryParams["X-Amz-Security-Token"] = cfg.SessionToken
	}
	canonicalQuery := encodeCanonicalQuery(queryParams)

	canonicalRequest := strings.Join([]string{
		method,
		canonicalURI,
		canonicalQuery,
		canonicalHeaders.String(),
		signedHeadersStr,
		"UNSIGNED-PAYLOAD",
	}, "\n")

	stringToSign := strings.Join([]string{
		"AWS4-HMAC-SHA256",
		amzDate,
		credentialScope,
		sha256Hex([]byte(canonicalRequest)),
	}, "\n")

	signingKey := deriveSigningKey(cfg.SecretAccessKey, dateStamp, cfg.Region, "s3")
	signature := hex.EncodeToString(hmacSHA256(signingKey, stringToSign))

	return fmt.Sprintf("%s://%s%s?%s&X-Amz-Signature=%s", target.Scheme, target.Host, canonicalURI, canonicalQuery, signature), nil
}

func newSignedRequest(ctx context.Context, cfg Config, method, key string, now time.Time) (*http.Request, error) {
	target, canonicalURI, err := buildObjectTarget(cfg, key)
	if err != nil {
		return nil, err
	}

	amzDate := now.Format("20060102T150405Z")
	dateStamp := now.Format("20060102")
	credentialScope := fmt.Sprintf("%s/%s/s3/aws4_request", dateStamp, cfg.Region)

	headers := map[string]string{
		"host":                 target.Host,
		"x-amz-content-sha256": emptyPayloadHash,
		"x-amz-date":           amzDate,
	}
	if cfg.SessionToken != "" {
		headers["x-amz-security-token"] = cfg.SessionToken
	}

	signedHeaderNames := make([]string, 0, len(headers))
	for k := range headers {
		signedHeaderNames = append(signedHeaderNames, k)
	}
	sort.Strings(signedHeaderNames)

	var canonicalHeaders strings.Builder
	for _, k := range signedHeaderNames {
		canonicalHeaders.WriteString(k)
		canonicalHeaders.WriteByte(':')
		canonicalHeaders.WriteString(headers[k])
		canonicalHeaders.WriteByte('\n')
	}
	signedHeadersStr := strings.Join(signedHeaderNames, ";")

	canonicalRequest := strings.Join([]string{
		method,
		canonicalURI,
		"",
		canonicalHeaders.String(),
		signedHeadersStr,
		emptyPayloadHash,
	}, "\n")

	stringToSign := strings.Join([]string{
		"AWS4-HMAC-SHA256",
		amzDate,
		credentialScope,
		sha256Hex([]byte(canonicalRequest)),
	}, "\n")

	signingKey := deriveSigningKey(cfg.SecretAccessKey, dateStamp, cfg.Region, "s3")
	signature := hex.EncodeToString(hmacSHA256(signingKey, stringToSign))

	authHeader := fmt.Sprintf(
		"AWS4-HMAC-SHA256 Credential=%s/%s, SignedHeaders=%s, Signature=%s",
		cfg.AccessKeyID, credentialScope, signedHeadersStr, signature,
	)

	req, err := http.NewRequestWithContext(ctx, method, target.Scheme+"://"+target.Host+canonicalURI, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("x-amz-content-sha256", emptyPayloadHash)
	req.Header.Set("x-amz-date", amzDate)
	if cfg.SessionToken != "" {
		req.Header.Set("x-amz-security-token", cfg.SessionToken)
	}
	req.Header.Set("Authorization", authHeader)
	return req, nil
}

func encodeCanonicalQuery(params map[string]string) string {
	keys := make([]string, 0, len(params))
	for k := range params {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	parts := make([]string, 0, len(keys))
	for _, k := range keys {
		parts = append(parts, awsURIEncode(k, true)+"="+awsURIEncode(params[k], true))
	}
	return strings.Join(parts, "&")
}

func encodeS3Path(path string) string {
	segments := strings.Split(path, "/")
	for i, seg := range segments {
		segments[i] = awsURIEncode(seg, false)
	}
	return strings.Join(segments, "/")
}

func awsURIEncode(s string, encodeSlash bool) string {
	var b strings.Builder
	for i := 0; i < len(s); i++ {
		c := s[i]
		isUnreserved := (c >= 'A' && c <= 'Z') ||
			(c >= 'a' && c <= 'z') ||
			(c >= '0' && c <= '9') ||
			c == '-' || c == '_' || c == '.' || c == '~'
		if isUnreserved || (c == '/' && !encodeSlash) {
			b.WriteByte(c)
		} else {
			fmt.Fprintf(&b, "%%%02X", c)
		}
	}
	return b.String()
}

func deriveSigningKey(secret, dateStamp, region, service string) []byte {
	kDate := hmacSHA256([]byte("AWS4"+secret), dateStamp)
	kRegion := hmacSHA256(kDate, region)
	kService := hmacSHA256(kRegion, service)
	return hmacSHA256(kService, "aws4_request")
}

func hmacSHA256(key []byte, data string) []byte {
	h := hmac.New(sha256.New, key)
	h.Write([]byte(data))
	return h.Sum(nil)
}

func sha256Hex(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

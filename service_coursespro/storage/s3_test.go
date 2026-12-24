package storage

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha1"
	"crypto/x509"
	"encoding/base64"
	"encoding/pem"
	"fmt"
	"net/url"
	"strings"
	"testing"
	"time"
)

func TestUnconfiguredClientReturnsError(t *testing.T) {
	c := NewClient()
	if c.IsConfigured() {
		t.Fatal("expected new client to be unconfigured")
	}
	if _, _, err := c.PresignPut("tenants/t1/video.mp4", "video/mp4", 1024, 15*time.Minute); err == nil {
		t.Fatal("expected error from PresignPut when unconfigured")
	}
	if _, err := c.PresignGet("tenants/t1/video.mp4", time.Hour); err == nil {
		t.Fatal("expected error from PresignGet when unconfigured")
	}
}

func TestPresignPutAndGetAmazonS3(t *testing.T) {
	c := NewClient()
	c.Configure(Config{
		Bucket:          "coursespro-media-prod",
		Region:          "eu-west-1",
		AccessKeyID:     "AKIAIOSFODNN7EXAMPLE",
		SecretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
		SessionToken:    "session-token-123",
	})

	if !c.IsConfigured() {
		t.Fatal("expected client to be configured")
	}

	putURL, headers, err := c.PresignPut("tenants/t1/modules/m1/lesson 1.mp4", "video/mp4", 1048576, 15*time.Minute)
	if err != nil {
		t.Fatalf("PresignPut failed: %v", err)
	}
	if headers["Content-Type"] != "video/mp4" {
		t.Fatalf("expected Content-Type header, got %v", headers)
	}
	if _, hasContentLen := headers["Content-Length"]; hasContentLen {
		t.Fatal("Content-Length must not be returned in browser required_headers")
	}

	parsedPut, err := url.Parse(putURL)
	if err != nil {
		t.Fatalf("failed to parse presigned PUT URL: %v", err)
	}
	if parsedPut.Host != "s3.eu-west-1.amazonaws.com" {
		t.Fatalf("unexpected host: %s", parsedPut.Host)
	}
	q := parsedPut.Query()
	if q.Get("X-Amz-Algorithm") != "AWS4-HMAC-SHA256" {
		t.Fatalf("unexpected algorithm: %s", q.Get("X-Amz-Algorithm"))
	}
	if q.Get("X-Amz-SignedHeaders") != "content-length;content-type;host" {
		t.Fatalf("unexpected signed headers: %s", q.Get("X-Amz-SignedHeaders"))
	}
	if q.Get("X-Amz-Security-Token") != "session-token-123" {
		t.Fatalf("expected X-Amz-Security-Token, got %q", q.Get("X-Amz-Security-Token"))
	}
	if len(q.Get("X-Amz-Signature")) != 64 {
		t.Fatalf("expected 64-char hex signature, got %q", q.Get("X-Amz-Signature"))
	}
	if !strings.Contains(parsedPut.EscapedPath(), "/coursespro-media-prod/tenants/t1/modules/m1/lesson%201.mp4") {
		t.Fatalf("unexpected escaped path: %s", parsedPut.EscapedPath())
	}

	getURL, err := c.PresignGet("tenants/t1/modules/m1/lesson 1.mp4", 2*time.Hour)
	if err != nil {
		t.Fatalf("PresignGet failed: %v", err)
	}
	parsedGet, err := url.Parse(getURL)
	if err != nil {
		t.Fatalf("failed to parse presigned GET URL: %v", err)
	}
	if parsedGet.Query().Get("X-Amz-Expires") != "7200" {
		t.Fatalf("expected 7200s expiry, got %s", parsedGet.Query().Get("X-Amz-Expires"))
	}
	if parsedGet.Query().Get("X-Amz-Security-Token") != "session-token-123" {
		t.Fatalf("expected X-Amz-Security-Token on GET URL")
	}
}

func TestCloudFrontSignedPlaybackURL(t *testing.T) {
	privKey, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatalf("failed to generate RSA key: %v", err)
	}
	pemBytes := pem.EncodeToMemory(&pem.Block{
		Type:  "RSA PRIVATE KEY",
		Bytes: x509.MarshalPKCS1PrivateKey(privKey),
	})

	c := NewClient()
	c.Configure(Config{
		Bucket:                  "coursespro-media-prod",
		Region:                  "us-east-1",
		AccessKeyID:             "AKIAIOSFODNN7EXAMPLE",
		SecretAccessKey:         "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
		CloudFrontDomain:        "https://d123456abcdef.cloudfront.net/",
		CloudFrontKeyPairID:     "K2JCJMDEHXQW5F",
		CloudFrontPrivateKeyPEM: string(pemBytes),
	})

	if !c.HasCloudFront() {
		t.Fatal("expected HasCloudFront() to be true")
	}

	signedURL, err := c.PresignPlayback("tenants/t1/modules/m1/lesson 1.mp4", 2*time.Hour)
	if err != nil {
		t.Fatalf("PresignPlayback failed: %v", err)
	}

	parsed, err := url.Parse(signedURL)
	if err != nil {
		t.Fatalf("failed to parse CloudFront signed URL: %v", err)
	}
	if parsed.Host != "d123456abcdef.cloudfront.net" {
		t.Fatalf("unexpected CloudFront host: %s", parsed.Host)
	}

	q := parsed.Query()
	expiresStr := q.Get("Expires")
	cfSig := q.Get("Signature")
	keyPairID := q.Get("Key-Pair-Id")
	if expiresStr == "" || cfSig == "" || keyPairID != "K2JCJMDEHXQW5F" {
		t.Fatalf("missing CloudFront query params: Expires=%q Signature=%q Key-Pair-Id=%q", expiresStr, cfSig, keyPairID)
	}

	stdB64 := strings.NewReplacer("-", "+", "_", "=", "~", "/").Replace(cfSig)
	sigBytes, err := base64.StdEncoding.DecodeString(stdB64)
	if err != nil {
		t.Fatalf("failed to decode CloudFront signature: %v", err)
	}

	resourceURL := "https://" + parsed.Host + parsed.EscapedPath()
	policy := fmt.Sprintf(`{"Statement":[{"Resource":"%s","Condition":{"DateLessThan":{"AWS:EpochTime":%s}}}]}`, resourceURL, expiresStr)
	sum := sha1.Sum([]byte(policy))
	if err := rsa.VerifyPKCS1v15(&privKey.PublicKey, crypto.SHA1, sum[:], sigBytes); err != nil {
		t.Fatalf("CloudFront RSA signature verification failed: %v", err)
	}
}

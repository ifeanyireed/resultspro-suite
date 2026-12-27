package handlers

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

type aiRoundTripFunc func(*http.Request) (*http.Response, error)

func (f aiRoundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func TestAICreditsGuard(t *testing.T) {
	gin.SetMode(gin.TestMode)
	origClient := aiCreditsHTTPClient
	defer func() { aiCreditsHTTPClient = origClient }()

	// 1. 402 from service_users -> aborts with 402 AI_CREDITS_EXHAUSTED
	t.Setenv("USERS_SERVICE_URL", "https://users.internal")
	aiCreditsHTTPClient = &http.Client{
		Transport: aiRoundTripFunc(func(r *http.Request) (*http.Response, error) {
			return &http.Response{
				StatusCode: http.StatusPaymentRequired,
				Body:       io.NopCloser(bytes.NewBufferString(`{"success":false,"error":"Monthly AI credit quota exhausted","remaining":0,"limit":100}`)),
				Header:     make(http.Header),
			}, nil
		}),
	}
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodPost, "/api/v1/results/ocr/extract", nil)
	if ok := enforceAndConsumeAICredits(c, "tenant-1", "RESULTSPRO_OCR_EXTRACT", 5); ok {
		t.Fatalf("expected false when service_users returns 402")
	}
	if w.Code != http.StatusPaymentRequired {
		t.Fatalf("expected HTTP 402, got %d", w.Code)
	}
	var resp map[string]interface{}
	_ = json.Unmarshal(w.Body.Bytes(), &resp)
	if resp["code"] != "AI_CREDITS_EXHAUSTED" {
		t.Fatalf("expected AI_CREDITS_EXHAUSTED, got %v", resp["code"])
	}

	// 2. 200 OK -> permits AI action
	aiCreditsHTTPClient = &http.Client{
		Transport: aiRoundTripFunc(func(r *http.Request) (*http.Response, error) {
			return &http.Response{
				StatusCode: http.StatusOK,
				Body:       io.NopCloser(bytes.NewBufferString(`{"success":true,"remaining":95}`)),
				Header:     make(http.Header),
			}, nil
		}),
	}
	w2 := httptest.NewRecorder()
	c2, _ := gin.CreateTestContext(w2)
	c2.Request = httptest.NewRequest(http.MethodPost, "/api/v1/results/ocr/extract", nil)
	if ok := enforceAndConsumeAICredits(c2, "tenant-1", "RESULTSPRO_OCR_EXTRACT", 5); !ok {
		t.Fatalf("expected true when credits available")
	}

	// 3. Unconfigured URL fails open by default and fails closed when ENFORCE_AI_CREDITS=strict
	t.Setenv("USERS_SERVICE_URL", "")
	t.Setenv("SERVICE_USERS_URL", "")
	t.Setenv("NEXT_PUBLIC_USERS_API", "")
	t.Setenv("ENFORCE_AI_CREDITS", "")
	w3 := httptest.NewRecorder()
	c3, _ := gin.CreateTestContext(w3)
	c3.Request = httptest.NewRequest(http.MethodPost, "/api/v1/results/ocr/extract", nil)
	if ok := enforceAndConsumeAICredits(c3, "tenant-1", "RESULTSPRO_OCR_EXTRACT", 5); !ok {
		t.Fatalf("expected fail-open when unconfigured and non-strict")
	}

	t.Setenv("ENFORCE_AI_CREDITS", "strict")
	w4 := httptest.NewRecorder()
	c4, _ := gin.CreateTestContext(w4)
	c4.Request = httptest.NewRequest(http.MethodPost, "/api/v1/results/ocr/extract", nil)
	if ok := enforceAndConsumeAICredits(c4, "tenant-1", "RESULTSPRO_OCR_EXTRACT", 5); ok || w4.Code != http.StatusPaymentRequired {
		t.Fatalf("expected 402 fail-closed when ENFORCE_AI_CREDITS=strict, ok=%v code=%d", ok, w4.Code)
	}
}

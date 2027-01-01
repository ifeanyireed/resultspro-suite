package handlers

import (
	"bytes"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"service_users.resultspro.ng/config"
)

func signUploadTestJWT(t *testing.T, claims jwt.MapClaims) string {
	t.Helper()
	tok := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	s, err := tok.SignedString([]byte(config.JWTSecret))
	if err != nil {
		t.Fatalf("sign jwt: %v", err)
	}
	return s
}

func makeMultipartUploadReq(t *testing.T, folder, scope, filename string, payload []byte) *http.Request {
	t.Helper()
	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	if folder != "" {
		_ = mw.WriteField("folder", folder)
	}
	if scope != "" {
		_ = mw.WriteField("scope", scope)
	}
	fw, err := mw.CreateFormFile("file", filename)
	if err != nil {
		t.Fatalf("create form file: %v", err)
	}
	_, _ = fw.Write(payload)
	_ = mw.Close()

	req := httptest.NewRequest(http.MethodPost, "/api/v1/upload", &buf)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	return req
}

func TestUploadHardening(t *testing.T) {
	config.JWTSecret = "test-users-upload-secret"

	t.Run("folder traversal is rejected", func(t *testing.T) {
		if _, ok := sanitizeUploadFolder("../secrets"); ok {
			t.Fatal("expected .. traversal to be rejected")
		}
		if _, ok := sanitizeUploadFolder("uploads/../../etc"); ok {
			t.Fatal("expected nested .. traversal to be rejected")
		}
		if got, ok := sanitizeUploadFolder("uploads/campus-feed/greenwood"); !ok || got != "uploads/campus-feed/greenwood" {
			t.Fatalf("expected valid folder, got %q ok=%v", got, ok)
		}
	})

	t.Run("campus feed upload rejects mismatched or missing tenant claim with 403", func(t *testing.T) {
		tok := signUploadTestJWT(t, jwt.MapClaims{
			"sub":       "usr-1",
			"tenant_id": "tenant-other",
			"exp":       time.Now().Add(time.Hour).Unix(),
		})
		pngHeader := []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A}
		req := makeMultipartUploadReq(t, "uploads/campus-feed/tenant-greenwoodhigh", "campus_feed", "photo.png", pngHeader)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		HandleUploadFile(rr, req)
		if rr.Code != http.StatusForbidden {
			t.Fatalf("expected 403 for mismatched tenant, got %d (%s)", rr.Code, rr.Body.String())
		}

		// Unaffiliated token without tenant claim
		tokNoTenant := signUploadTestJWT(t, jwt.MapClaims{
			"sub": "usr-2",
			"exp": time.Now().Add(time.Hour).Unix(),
		})
		req2 := makeMultipartUploadReq(t, "uploads/campus-feed", "campus_feed", "photo.png", pngHeader)
		req2.Header.Set("Authorization", "Bearer "+tokNoTenant)
		req2.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr2 := httptest.NewRecorder()
		HandleUploadFile(rr2, req2)
		if rr2.Code != http.StatusForbidden {
			t.Fatalf("expected 403 for missing tenant claim, got %d", rr2.Code)
		}
	})

	t.Run("disallowed MIME types and oversized images return 400", func(t *testing.T) {
		tok := signUploadTestJWT(t, jwt.MapClaims{
			"sub":       "usr-1",
			"tenant_id": "tenant-greenwoodhigh",
			"exp":       time.Now().Add(time.Hour).Unix(),
		})

		htmlPayload := []byte("<html><body><script>alert(1)</script></body></html>")
		req := makeMultipartUploadReq(t, "uploads/campus-feed", "campus_feed", "evil.html", htmlPayload)
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rr := httptest.NewRecorder()
		HandleUploadFile(rr, req)
		if rr.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for HTML upload, got %d (%s)", rr.Code, rr.Body.String())
		}

		// Oversized image check (>5 MB)
		pngHeader := []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A}
		if _, status, _ := validateUploadFileContent(pngHeader, "big.png", campusFeedMaxImageBytes+1, true); status != http.StatusBadRequest {
			t.Fatalf("expected 400 for oversized image, got %d", status)
		}
	})

	t.Run("campus_chat scope rejects mismatched tenant 403 and audio/video 400, accepts PNG & PDF", func(t *testing.T) {
		tok := signUploadTestJWT(t, jwt.MapClaims{
			"sub":       "usr-1",
			"tenant_id": "tenant-greenwoodhigh",
			"exp":       time.Now().Add(time.Hour).Unix(),
		})

		pngHeader := []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A}
		reqForbidden := makeMultipartUploadReq(t, "uploads/campus-chat", "campus_chat", "photo.png", pngHeader)
		reqForbidden.Header.Set("Authorization", "Bearer "+tok)
		reqForbidden.Header.Set("X-Tenant-ID", "tenant-other")
		rrForbidden := httptest.NewRecorder()
		HandleUploadFile(rrForbidden, reqForbidden)
		if rrForbidden.Code != http.StatusForbidden {
			t.Fatalf("expected 403 for mismatched tenant on campus_chat, got %d", rrForbidden.Code)
		}

		// Reject audio/video uploads
		mp4Header := []byte{0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6D, 0x70, 0x34, 0x32}
		reqVideo := makeMultipartUploadReq(t, "uploads/campus-chat", "campus_chat", "clip.mp4", mp4Header)
		reqVideo.Header.Set("Authorization", "Bearer "+tok)
		reqVideo.Header.Set("X-Tenant-ID", "tenant-greenwoodhigh")
		rrVideo := httptest.NewRecorder()
		HandleUploadFile(rrVideo, reqVideo)
		if rrVideo.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for mp4 upload in campus_chat, got %d", rrVideo.Code)
		}

		mp3Header := []byte("ID3\x03\x00\x00\x00\x00\x00\x21")
		if _, status, _ := validateUploadFileContent(mp3Header, "voice.mp3", 1024, true); status != http.StatusBadRequest {
			t.Fatalf("expected 400 for mp3 upload in campus_chat, got %d", status)
		}

		// Accept valid PNG and PDF
		if ct, status, msg := validateUploadFileContent(pngHeader, "photo.png", 1024, true); status != 0 || ct != "image/png" {
			t.Fatalf("expected valid PNG, got status=%d ct=%s msg=%s", status, ct, msg)
		}
		pdfHeader := []byte("%PDF-1.7\n1 0 obj\n")
		if ct, status, msg := validateUploadFileContent(pdfHeader, "circular.pdf", 2048, true); status != 0 || ct != "application/pdf" {
			t.Fatalf("expected valid PDF, got status=%d ct=%s msg=%s", status, ct, msg)
		}
	})
}

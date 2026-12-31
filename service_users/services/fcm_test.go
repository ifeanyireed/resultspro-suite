package services

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
)

func TestFCMClientNotConfigured(t *testing.T) {
	t.Setenv("FIREBASE_SERVICE_ACCOUNT_JSON", "")
	t.Setenv("FIREBASE_PROJECT_ID", "")
	t.Setenv("FIREBASE_CLIENT_EMAIL", "")
	t.Setenv("FIREBASE_PRIVATE_KEY", "")

	client := NewFCMClientFromConfig()
	if client.IsConfigured() {
		t.Fatal("expected unconfigured FCM client")
	}
	err := client.Send(context.Background(), FCMMessage{
		Token: "tok-1",
		Title: "Test",
		Body:  "Body",
	})
	if !errors.Is(err, ErrFCMNotConfigured) {
		t.Fatalf("expected ErrFCMNotConfigured, got %v", err)
	}
}

func TestFCMClientSendAndTokenCaching(t *testing.T) {
	privKey, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatalf("failed to generate RSA key: %v", err)
	}

	var tokenCalls int32
	var sendCalls int32
	var capturedPath string
	var capturedAuth string
	var capturedChannel string
	var capturedSound string

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/token" {
			atomic.AddInt32(&tokenCalls, 1)
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`{"access_token":"ya29.mock-token","expires_in":3600}`))
			return
		}
		if r.URL.Path == "/v1/projects/resultspro-test/messages:send" {
			n := atomic.AddInt32(&sendCalls, 1)
			capturedPath = r.URL.Path
			capturedAuth = r.Header.Get("Authorization")

			var body map[string]interface{}
			_ = json.NewDecoder(r.Body).Decode(&body)
			msg := body["message"].(map[string]interface{})
			android := msg["android"].(map[string]interface{})
			androidNotif := android["notification"].(map[string]interface{})
			capturedChannel, _ = androidNotif["channel_id"].(string)
			apns := msg["apns"].(map[string]interface{})
			aps := apns["payload"].(map[string]interface{})["aps"].(map[string]interface{})
			capturedSound, _ = aps["sound"].(string)

			if n == 2 {
				w.WriteHeader(http.StatusNotFound)
				_, _ = w.Write([]byte(`{"error":{"code":404,"status":"NOT_FOUND","details":[{"errorCode":"UNREGISTERED"}]}}`))
				return
			}
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`{"name":"projects/resultspro-test/messages/msg-1"}`))
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer srv.Close()

	client := &FCMClient{
		ProjectID:   "resultspro-test",
		ClientEmail: "firebase-adminsdk@resultspro-test.iam.gserviceaccount.com",
		PrivateKey:  privKey,
		TokenURL:    srv.URL + "/token",
		BaseURL:     srv.URL + "/v1",
		HTTPClient:  srv.Client(),
	}

	if err := client.Send(context.Background(), FCMMessage{
		Token: "device-token-1",
		Title: "Bus En Route",
		Body:  "Bus #42 has departed",
		Data:  map[string]string{"route": "transport", "tenant_id": "t-1"},
	}); err != nil {
		t.Fatalf("expected send to succeed, got %v", err)
	}

	if capturedPath != "/v1/projects/resultspro-test/messages:send" {
		t.Fatalf("unexpected FCM path: %s", capturedPath)
	}
	if capturedAuth != "Bearer ya29.mock-token" {
		t.Fatalf("unexpected auth header: %s", capturedAuth)
	}
	if capturedChannel != "resultspro_campus_alerts" {
		t.Fatalf("expected Android channel_id resultspro_campus_alerts, got %q", capturedChannel)
	}
	if capturedSound != "default" {
		t.Fatalf("expected APNs sound default, got %q", capturedSound)
	}

	// Second send should reuse cached OAuth2 token and map UNREGISTERED -> ErrFCMTokenInvalid
	err = client.Send(context.Background(), FCMMessage{
		Token: "stale-token",
		Title: "Alert",
		Body:  "Test",
	})
	if !errors.Is(err, ErrFCMTokenInvalid) {
		t.Fatalf("expected ErrFCMTokenInvalid, got %v", err)
	}
	if got := atomic.LoadInt32(&tokenCalls); got != 1 {
		t.Fatalf("expected 1 cached OAuth token call, got %d", got)
	}
}

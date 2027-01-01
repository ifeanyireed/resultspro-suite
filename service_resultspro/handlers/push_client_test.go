package handlers

import (
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"testing"
)

type resultsRoundTripFunc func(*http.Request) (*http.Response, error)

func (f resultsRoundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func TestResultsPushHelpersAndDispatch(t *testing.T) {
	title, body := buildResultsPublishCopy("Second Term", "2026/2027")
	if title != "Second Term Report Cards Published" || !strings.Contains(body, "2026/2027") {
		t.Fatalf("unexpected publish copy: %q | %q", title, body)
	}

	aTitle, aBody := buildAuditAlertCopy(3, "First Term")
	if !strings.Contains(aTitle, "3 Flag(s)") || !strings.Contains(aBody, "First Term") {
		t.Fatalf("unexpected audit copy: %q | %q", aTitle, aBody)
	}

	if got := truncateResultsPushBody("  Report card accessed with PIN  ", 16); got != "Report card a..." {
		t.Fatalf("unexpected truncated body: %q", got)
	}

	origClient := resultsPushHTTPClient
	defer func() { resultsPushHTTPClient = origClient }()

	var capturedSecret string
	var capturedPayload ResultsPushRequest
	resultsPushHTTPClient = &http.Client{
		Transport: resultsRoundTripFunc(func(r *http.Request) (*http.Response, error) {
			capturedSecret = r.Header.Get("X-Internal-Secret")
			raw, _ := io.ReadAll(r.Body)
			_ = json.Unmarshal(raw, &capturedPayload)
			return &http.Response{
				StatusCode: http.StatusOK,
				Body:       io.NopCloser(strings.NewReader(`{"sent":1}`)),
			}, nil
		}),
	}

	t.Setenv("USERS_API_URL", "https://users.example.com")
	t.Setenv("INTERNAL_PUSH_SECRET", "results-push-secret")
	t.Setenv("DISABLE_PUSH_DISPATCH", "false")

	sendResultsPushSync(ResultsPushRequest{
		TenantID: "tenant-greenwoodhigh",
		Roles:    []string{"parent", "student"},
		Title:    title,
		Body:     body,
		Route:    "results",
		Type:     "results_published",
	})

	if capturedSecret != "results-push-secret" {
		t.Fatalf("expected X-Internal-Secret results-push-secret, got %q", capturedSecret)
	}
	if capturedPayload.TenantID != "tenant-greenwoodhigh" || capturedPayload.Route != "results" {
		t.Fatalf("unexpected payload: %+v", capturedPayload)
	}
}

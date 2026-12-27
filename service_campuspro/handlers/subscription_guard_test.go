package handlers

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func TestCampusPlanLimitGuard(t *testing.T) {
	origClient := subscriptionHTTPClient
	defer func() { subscriptionHTTPClient = origClient }()

	// 1. Allowed = false -> returns false + PLAN_LIMIT_EXCEEDED payload
	t.Setenv("USERS_SERVICE_URL", "https://users.internal")
	subscriptionHTTPClient = &http.Client{
		Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
			return &http.Response{
				StatusCode: http.StatusOK,
				Body:       io.NopCloser(bytes.NewBufferString(`{"allowed":false,"current_used":500,"limit":500,"plan":"FREE"}`)),
				Header:     make(http.Header),
			}, nil
		}),
	}
	req := httptest.NewRequest(http.MethodPost, "/api/v1/campus/students", nil)
	allowed, payload := checkCampusPlanLimit(req, "tenant-1", "students")
	if allowed {
		t.Fatalf("expected allowed=false when 500/500 students used")
	}
	if payload["code"] != "PLAN_LIMIT_EXCEEDED" {
		t.Fatalf("expected PLAN_LIMIT_EXCEEDED, got %v", payload["code"])
	}

	// 2. Allowed = true -> permits write
	subscriptionHTTPClient = &http.Client{
		Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
			return &http.Response{
				StatusCode: http.StatusOK,
				Body:       io.NopCloser(bytes.NewBufferString(`{"allowed":true,"current_used":12,"limit":500,"plan":"FREE"}`)),
				Header:     make(http.Header),
			}, nil
		}),
	}
	allowed, _ = checkCampusPlanLimit(req, "tenant-1", "students")
	if !allowed {
		t.Fatalf("expected allowed=true when under limit")
	}

	// 3. Unconfigured URL fails open by default and fails closed when strict
	t.Setenv("USERS_SERVICE_URL", "")
	t.Setenv("SERVICE_USERS_URL", "")
	t.Setenv("NEXT_PUBLIC_USERS_API", "")
	t.Setenv("ENFORCE_SUBSCRIPTION_LIMITS", "")
	if ok, _ := checkCampusPlanLimit(req, "tenant-1", "campuses"); !ok {
		t.Fatalf("expected fail-open when unconfigured and non-strict")
	}

	t.Setenv("ENFORCE_SUBSCRIPTION_LIMITS", "strict")
	if ok, _ := checkCampusPlanLimit(req, "tenant-1", "campuses"); ok {
		t.Fatalf("expected fail-closed when ENFORCE_SUBSCRIPTION_LIMITS=strict")
	}
}

package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

var subscriptionHTTPClient = &http.Client{Timeout: 3 * time.Second}

func resolveUsersServiceURL() string {
	for _, k := range []string{"USERS_SERVICE_URL", "SERVICE_USERS_URL", "NEXT_PUBLIC_USERS_API"} {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			return strings.TrimRight(v, "/")
		}
	}
	return ""
}

// checkCampusPlanLimit queries service_users /api/v1/subscriptions/limits before creating
// billable resources (students, teachers, campuses). Fails open if service_users is unconfigured
// or unreachable unless ENFORCE_SUBSCRIPTION_LIMITS=strict.
func checkCampusPlanLimit(r *http.Request, tenantID, resource string) (bool, map[string]interface{}) {
	usersURL := resolveUsersServiceURL()
	strict := strings.EqualFold(strings.TrimSpace(os.Getenv("ENFORCE_SUBSCRIPTION_LIMITS")), "strict")
	if usersURL == "" {
		if strict {
			return false, map[string]interface{}{
				"error":       "Subscription verification unavailable",
				"code":        "PLAN_LIMIT_EXCEEDED",
				"resource":    resource,
				"upgrade_url": "https://www.resultspro.ng/pricing",
			}
		}
		return true, nil
	}

	endpoint := fmt.Sprintf(
		"%s/api/v1/subscriptions/limits?tenant_id=%s&resource=%s",
		usersURL,
		url.QueryEscape(tenantID),
		url.QueryEscape(resource),
	)
	req, err := http.NewRequest(http.MethodGet, endpoint, nil)
	if err != nil {
		return !strict, nil
	}
	if r != nil {
		if auth := strings.TrimSpace(r.Header.Get("Authorization")); auth != "" {
			req.Header.Set("Authorization", auth)
		}
	}

	resp, err := subscriptionHTTPClient.Do(req)
	if err != nil {
		if strict {
			return false, map[string]interface{}{
				"error":       "Unable to verify subscription quota",
				"code":        "PLAN_LIMIT_EXCEEDED",
				"resource":    resource,
				"upgrade_url": "https://www.resultspro.ng/pricing",
			}
		}
		return true, nil
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return !strict, nil
	}

	var body struct {
		Allowed     bool   `json:"allowed"`
		CurrentUsed int    `json:"current_used"`
		Limit       int    `json:"limit"`
		Plan        string `json:"plan"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		return !strict, nil
	}

	if !body.Allowed {
		return false, map[string]interface{}{
			"error":        fmt.Sprintf("Your %s plan limit of %d %s has been reached (%d used). Upgrade to add more.", body.Plan, body.Limit, resource, body.CurrentUsed),
			"code":         "PLAN_LIMIT_EXCEEDED",
			"resource":     resource,
			"current_used": body.CurrentUsed,
			"limit":        body.Limit,
			"plan":         body.Plan,
			"upgrade_url":  "https://www.resultspro.ng/pricing",
		}
	}

	return true, nil
}

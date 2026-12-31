package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"service_campuspro.resultspro.ng/db"
)

func TestCampusFeedValidationAndRBAC(t *testing.T) {
	db.InitRedis()

	t.Run("students and parents are forbidden on moderation endpoints", func(t *testing.T) {
		for _, role := range []string{"student", "parent", "driver", "tutor"} {
			req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/feed/moderation/reports", nil)
			req = withAuthContext(req, "tenant-greenwoodhigh", "usr-1", []string{role})
			rr := httptest.NewRecorder()
			HandleCampusFeedModerationReports(rr, req)
			if rr.Code != http.StatusForbidden {
				t.Fatalf("role=%s expected 403 on moderation reports, got %d", role, rr.Code)
			}

			body := `{"target_type":"POST","target_id":"p-1","action":"HIDE"}`
			req2 := httptest.NewRequest(http.MethodPost, "/api/v1/campus/feed/moderation/action", bytes.NewBufferString(body))
			req2 = withAuthContext(req2, "tenant-greenwoodhigh", "usr-1", []string{role})
			rr2 := httptest.NewRecorder()
			HandleCampusFeedModerationAction(rr2, req2)
			if rr2.Code != http.StatusForbidden {
				t.Fatalf("role=%s expected 403 on moderation action, got %d", role, rr2.Code)
			}
		}
	})

	t.Run("students and parents are forbidden on POST and DELETE /api/v1/campus/notices", func(t *testing.T) {
		for _, role := range []string{"student", "parent", "driver"} {
			req := httptest.NewRequest(http.MethodPost, "/api/v1/campus/notices", bytes.NewBufferString(`{"title":"Fake"}`))
			req = withAuthContext(req, "tenant-greenwoodhigh", "usr-1", []string{role})
			rr := httptest.NewRecorder()
			HandleCampusNotices(rr, req)
			if rr.Code != http.StatusForbidden {
				t.Fatalf("role=%s expected 403 on POST notices, got %d", role, rr.Code)
			}

			reqDel := httptest.NewRequest(http.MethodDelete, "/api/v1/campus/notices?id=n-1", nil)
			reqDel = withAuthContext(reqDel, "tenant-greenwoodhigh", "usr-1", []string{role})
			rrDel := httptest.NewRecorder()
			HandleCampusNotices(rrDel, reqDel)
			if rrDel.Code != http.StatusForbidden {
				t.Fatalf("role=%s expected 403 on DELETE notices, got %d", role, rrDel.Code)
			}
		}
	})

	t.Run("media validation enforces limits and safe URLs", func(t *testing.T) {
		if err := validateFeedMedia([]FeedMediaItem{
			{Type: "image", URL: "https://res.cloudinary.com/a.jpg"},
			{Type: "image", URL: "https://res.cloudinary.com/b.jpg"},
			{Type: "image", URL: "https://res.cloudinary.com/c.jpg"},
			{Type: "image", URL: "https://res.cloudinary.com/d.jpg"},
			{Type: "pdf", URL: "https://res.cloudinary.com/e.pdf"},
		}); err != nil {
			t.Fatalf("expected valid media, got %v", err)
		}

		if err := validateFeedMedia([]FeedMediaItem{
			{Type: "image", URL: "https://res.cloudinary.com/1.jpg"},
			{Type: "image", URL: "https://res.cloudinary.com/2.jpg"},
			{Type: "image", URL: "https://res.cloudinary.com/3.jpg"},
			{Type: "image", URL: "https://res.cloudinary.com/4.jpg"},
			{Type: "image", URL: "https://res.cloudinary.com/5.jpg"},
		}); err == nil {
			t.Fatal("expected error for >4 images")
		}

		if err := validateFeedMedia([]FeedMediaItem{
			{Type: "pdf", URL: "https://res.cloudinary.com/1.pdf"},
			{Type: "pdf", URL: "https://res.cloudinary.com/2.pdf"},
			{Type: "pdf", URL: "https://res.cloudinary.com/3.pdf"},
		}); err == nil {
			t.Fatal("expected error for >2 PDFs")
		}

		if err := validateFeedMedia([]FeedMediaItem{
			{Type: "image", URL: "javascript:alert(1)"},
		}); err == nil {
			t.Fatal("expected error for non-https URL")
		}

		if err := validateFeedMedia([]FeedMediaItem{
			{Type: "video", URL: "https://res.cloudinary.com/v.mp4"},
		}); err == nil {
			t.Fatal("expected error for unsupported media type")
		}
	})

	t.Run("audience normalization and role visibility", func(t *testing.T) {
		if got := normalizeFeedAudience("STAFF", false); got != "ALL" {
			t.Fatalf("non-staff must be forced to ALL, got %q", got)
		}
		if got := normalizeFeedAudience("PARENTS", true); got != "PARENTS" {
			t.Fatalf("staff should be able to set PARENTS, got %q", got)
		}
		studentAllowed := allowedAudiencesForRoles([]string{"student"})
		if isAudienceAllowed("PARENTS", studentAllowed) || isAudienceAllowed("STAFF", studentAllowed) {
			t.Fatalf("student should not see PARENTS/STAFF: %v", studentAllowed)
		}
		if !isAudienceAllowed("STUDENTS", studentAllowed) || !isAudienceAllowed("ALL", studentAllowed) {
			t.Fatalf("student should see ALL and STUDENTS: %v", studentAllowed)
		}
	})

	t.Run("rate limiter blocks students after threshold and exempts staff", func(t *testing.T) {
		ctx := context.Background()
		for i := 0; i < feedRateLimitPosts; i++ {
			if !checkFeedRateLimit(ctx, "tenant-rl-test", "usr-stu-1", "post", feedRateLimitPosts, 3600, false) {
				t.Fatalf("expected post %d to be allowed", i+1)
			}
		}
		if checkFeedRateLimit(ctx, "tenant-rl-test", "usr-stu-1", "post", feedRateLimitPosts, 3600, false) {
			t.Fatal("expected student to be rate-limited on 6th post")
		}
		// Tenant isolation: same user ID in another tenant is not blocked
		if !checkFeedRateLimit(ctx, "tenant-rl-other", "usr-stu-1", "post", feedRateLimitPosts, 3600, false) {
			t.Fatal("rate limit must be isolated per tenant")
		}
		// Staff bypasses rate limit
		for i := 0; i < 10; i++ {
			if !checkFeedRateLimit(ctx, "tenant-rl-test", "usr-staff-1", "post", feedRateLimitPosts, 3600, true) {
				t.Fatal("staff should bypass rate limit")
			}
		}
	})

	t.Run("invalid poll options, reaction, rsvp, report, moderation, and missing tenant", func(t *testing.T) {
		pollBody, _ := json.Marshal(map[string]interface{}{
			"post_type":    "POLL",
			"title":        "Pick sports day",
			"poll_options": []string{"Only One"},
		})
		req := httptest.NewRequest(http.MethodPost, "/api/v1/campus/feed/posts", bytes.NewReader(pollBody))
		req = withAuthContext(req, "tenant-greenwoodhigh", "usr-1", []string{"admin"})
		rr := httptest.NewRecorder()
		HandleCampusFeedPosts(rr, req)
		if rr.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for <2 poll options, got %d", rr.Code)
		}

		reqReact := httptest.NewRequest(http.MethodPut, "/api/v1/campus/feed/posts/p-1/reaction", bytes.NewBufferString(`{"type":"ANGRY"}`))
		reqReact = withAuthContext(reqReact, "tenant-greenwoodhigh", "usr-1", []string{"student"})
		rrReact := httptest.NewRecorder()
		HandleCampusFeedPostByID(rrReact, reqReact)
		if rrReact.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for invalid reaction, got %d", rrReact.Code)
		}

		reqRsvp := httptest.NewRequest(http.MethodPut, "/api/v1/campus/feed/posts/p-1/rsvp", bytes.NewBufferString(`{"status":"MAYBE"}`))
		reqRsvp = withAuthContext(reqRsvp, "tenant-greenwoodhigh", "usr-1", []string{"student"})
		rrRsvp := httptest.NewRecorder()
		HandleCampusFeedPostByID(rrRsvp, reqRsvp)
		if rrRsvp.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for invalid RSVP, got %d", rrRsvp.Code)
		}

		reqRep := httptest.NewRequest(http.MethodPost, "/api/v1/campus/feed/reports", bytes.NewBufferString(`{"target_type":"POST","target_id":"p-1","reason":"BORING"}`))
		reqRep = withAuthContext(reqRep, "tenant-greenwoodhigh", "usr-1", []string{"student"})
		rrRep := httptest.NewRecorder()
		HandleCampusFeedReports(rrRep, reqRep)
		if rrRep.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for invalid report reason, got %d", rrRep.Code)
		}

		reqMod := httptest.NewRequest(http.MethodPost, "/api/v1/campus/feed/moderation/action", bytes.NewBufferString(`{"target_type":"POST","target_id":"p-1","action":"NUKE"}`))
		reqMod = withAuthContext(reqMod, "tenant-greenwoodhigh", "usr-1", []string{"admin"})
		rrMod := httptest.NewRecorder()
		HandleCampusFeedModerationAction(rrMod, reqMod)
		if rrMod.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for invalid moderation action, got %d", rrMod.Code)
		}

		reqPub := httptest.NewRequest(http.MethodGet, "/api/public/campus/feed", nil)
		rrPub := httptest.NewRecorder()
		HandlePublicCampusFeed(rrPub, reqPub)
		if rrPub.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 when tenant missing on public feed, got %d", rrPub.Code)
		}
	})
}

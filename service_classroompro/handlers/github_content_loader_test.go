package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/gin-gonic/gin"
	"service_classroompro/db"
)

func setupGitHubContentTestRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	db.InitRedis()
	h := NewHandler()
	r := gin.New()
	api := r.Group("/api")
	{
		api.GET("/content/manifests", h.GetContentManifests)
		api.GET("/content/packages/:packageId", h.GetContentPackage)
		api.POST("/admin/content/refresh", h.RefreshGitHubContent)
		api.GET("/packs/catalog", h.GetStudyPacksCatalog)
		api.GET("/notes", h.GetNotes)
		api.GET("/notes/:id", h.GetNoteByID)
		api.GET("/quizzes", h.GetQuizzes)
		api.GET("/flashcards", h.GetFlashcards)
		api.GET("/topics", h.GetTopics)
	}
	return r
}

func TestGitHubContentLoaderAndRefreshWebhook(t *testing.T) {
	var manifestVersion atomic.Int32
	manifestVersion.Store(1)

	var srv *httptest.Server
	srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/content-manifests/nerdc-manifest.json":
			ver := manifestVersion.Load()
			verStr := "2027.01.01-v1"
			if ver > 1 {
				verStr = "2027.01.01-v2"
			}
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"manifest_version": verStr,
				"generated_at":     "2027-01-01T00:00:00Z",
				"curriculum":       "NERDC",
				"cloudinary_delivery": map[string]string{
					"cloud_name": "testcloud",
				},
				"asset_registry": map[string]interface{}{
					"asset://cld-jss1-math-whole-numbers": map[string]interface{}{
						"public_id":     "resultspro/classroom/jss-1/mathematics/whole_numbers",
						"delivery_url":  "https://res.cloudinary.com/testcloud/image/upload/f_auto,q_auto,w_800/whole_numbers.webp",
						"thumbnail_url": "https://res.cloudinary.com/testcloud/image/upload/f_auto,q_auto,w_320/whole_numbers.webp",
						"format":        "webp",
						"alt":           "Whole numbers place value visual",
						"size_bytes":    12400,
					},
				},
				"packages": []map[string]interface{}{
					{
						"package_id":      "pkg-nerdc-jss1-mathematics-t1",
						"title":           "JSS 1 Mathematics — First Term",
						"subtitle":        "NERDC Weeks 1-2",
						"pricing_type":    "FREE",
						"price_kobo":      0,
						"bundle_url":      srv.URL + "/dist/packs/pkg-nerdc-jss1-mathematics-t1.json",
						"bundle_path":     "dist/packs/pkg-nerdc-jss1-mathematics-t1.json",
						"curriculum":      "NERDC",
						"education_level": "junior-secondary",
						"class_code":      "jss-1",
						"class_label":     "JSS 1",
						"subject_id":      "mathematics",
						"subject_name":    "Mathematics",
						"term":            "first-term",
						"term_label":      "First Term",
						"package_version": int(ver),
						"size_bytes":      2048,
						"checksum_sha256": "sha256:abc123",
						"updated_at":      "2027-01-01T00:00:00Z",
						"lessons": []map[string]interface{}{
							{
								"content_id": "nerdc-jss1-math-t1-w01",
								"week":       1,
								"topic":      "Whole Numbers",
								"subtopic":   "Place value and ordering",
								"version":    int(ver),
								"status":     "published",
								"path":       "curriculum/nerdc/junior-secondary/jss-1/mathematics/first-term/week-01.md",
								"assets":     []string{"asset://cld-jss1-math-whole-numbers"},
							},
						},
					},
				},
			})
		case "/dist/packs/pkg-nerdc-jss1-mathematics-t1.json":
			ver := int(manifestVersion.Load())
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"pack_id":         "pkg-nerdc-jss1-mathematics-t1",
				"package_id":      "pkg-nerdc-jss1-mathematics-t1",
				"slug":            "pkg-nerdc-jss1-mathematics-t1",
				"title":           "JSS 1 Mathematics — First Term",
				"subtitle":        "NERDC Weeks 1-2",
				"curriculum":      "NERDC",
				"education_level": "junior-secondary",
				"class_code":      "jss-1",
				"class_label":     "JSS 1",
				"subject_id":      "mathematics",
				"subject_name":    "Mathematics",
				"term":            "first-term",
				"term_label":      "First Term",
				"pricing_type":    "FREE",
				"price_kobo":      0,
				"currency":        "NGN",
				"pack_version":    ver,
				"package_version": ver,
				"total_xp_reward": 300,
				"scheme_of_work": []map[string]interface{}{
					{"week": 1, "topic_id": "nerdc-jss1-math-t1-w01", "topic": "Whole Numbers", "is_preview": true},
				},
				"lessons": []map[string]interface{}{
					{
						"content_id":       "nerdc-jss1-math-t1-w01",
						"week":             1,
						"topic":            "Whole Numbers",
						"subtopic":         "Place value and ordering",
						"version":          ver,
						"status":           "published",
						"assets":           []string{"asset://cld-jss1-math-whole-numbers"},
						"markdown_content": "---\ncontent_id: nerdc-jss1-math-t1-w01\n---\n# Whole Numbers\n![Chart](asset://cld-jss1-math-whole-numbers)\nPlace value $10^3 = 1000$.",
					},
				},
				"quizzes": []map[string]interface{}{
					{
						"id":           "quiz-nerdc-jss1-math-t1-w01",
						"topic_id":     "nerdc-jss1-math-t1-w01",
						"title":        "Whole Numbers Quiz",
						"duration_min": 10,
						"questions": []map[string]interface{}{
							{
								"id":            "q1",
								"question":      "What is the place value of 5 in 5,420?",
								"options":       []string{"5", "50", "500", "5,000"},
								"correct_index": 3,
								"explanation":   "5 is in the thousands column.",
							},
						},
					},
				},
				"flashcards": []map[string]interface{}{
					{
						"id":       "fc-nerdc-jss1-math-t1-w01-1",
						"topic_id": "nerdc-jss1-math-t1-w01",
						"front":    "What is place value?",
						"back":     "The value of a digit based on its position in a number.",
						"hint":     "Units, Tens, Hundreds, Thousands",
					},
				},
			})
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()

	oldBase := os.Getenv("CLASSROOM_CONTENT_BASE_URL")
	oldSecret := os.Getenv("CLASSROOM_CONTENT_WEBHOOK_SECRET")
	_ = os.Setenv("CLASSROOM_CONTENT_BASE_URL", srv.URL)
	_ = os.Setenv("CLASSROOM_CONTENT_WEBHOOK_SECRET", "test-refresh-secret")
	ResetRemoteContentCache()

	t.Cleanup(func() {
		_ = os.Setenv("CLASSROOM_CONTENT_BASE_URL", oldBase)
		_ = os.Setenv("CLASSROOM_CONTENT_WEBHOOK_SECRET", oldSecret)
		ResetRemoteContentCache()
		packsMu.Lock()
		delete(studyPacksStore, "pkg-nerdc-jss1-mathematics-t1")
		delete(studyPackBundles, "pkg-nerdc-jss1-mathematics-t1")
		packsMu.Unlock()
	})

	r := setupGitHubContentTestRouter()

	// 1. Manifest endpoint loads from remote GitHub/jsDelivr CDN
	reqM, _ := http.NewRequest(http.MethodGet, "/api/content/manifests?class_code=jss-1", nil)
	wM := httptest.NewRecorder()
	r.ServeHTTP(wM, reqM)
	if wM.Code != http.StatusOK {
		t.Fatalf("Expected 200 for remote manifest, got %d: %s", wM.Code, wM.Body.String())
	}
	if !strings.Contains(wM.Body.String(), "pkg-nerdc-jss1-mathematics-t1") || !strings.Contains(wM.Body.String(), "2027.01.01-v1") {
		t.Fatalf("Expected remote package in manifest, got: %s", wM.Body.String())
	}

	// 2. Package endpoint resolves Cloudinary asset:// URLs in resolved_markdown
	reqP, _ := http.NewRequest(http.MethodGet, "/api/content/packages/pkg-nerdc-jss1-mathematics-t1", nil)
	wP := httptest.NewRecorder()
	r.ServeHTTP(wP, reqP)
	if wP.Code != http.StatusOK {
		t.Fatalf("Expected 200 for remote package, got %d: %s", wP.Code, wP.Body.String())
	}
	if !strings.Contains(wP.Body.String(), "https://res.cloudinary.com/testcloud/image/upload/f_auto,q_auto,w_800/whole_numbers.webp") {
		t.Fatalf("Expected Cloudinary URL resolved in package response, got: %s", wP.Body.String())
	}

	// 3. Catalog, notes, quizzes, flashcards, and topics reflect the remote GitHub bundle
	for _, ep := range []string{"/api/packs/catalog", "/api/notes", "/api/quizzes", "/api/flashcards", "/api/topics"} {
		req, _ := http.NewRequest(http.MethodGet, ep, nil)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("Expected 200 for %s, got %d", ep, w.Code)
		}
		if !strings.Contains(w.Body.String(), "nerdc-jss1-math-t1-w01") {
			t.Fatalf("Expected remote nerdc-jss1-math-t1-w01 content in %s, got: %s", ep, w.Body.String())
		}
	}

	// 3b. Single note detail returns {"note": ...} with resolved Cloudinary URL (not raw asset://)
	reqNote, _ := http.NewRequest(http.MethodGet, "/api/notes/nerdc-jss1-math-t1-w01", nil)
	wNote := httptest.NewRecorder()
	r.ServeHTTP(wNote, reqNote)
	if wNote.Code != http.StatusOK {
		t.Fatalf("Expected 200 for /api/notes/nerdc-jss1-math-t1-w01, got %d: %s", wNote.Code, wNote.Body.String())
	}
	noteBody := wNote.Body.String()
	if !strings.Contains(noteBody, `"note"`) || !strings.Contains(noteBody, "https://res.cloudinary.com/testcloud/image/upload/f_auto,q_auto,w_800/whole_numbers.webp") || strings.Contains(noteBody, "asset://cld-jss1-math-whole-numbers") {
		t.Fatalf("Expected /api/notes/:id to resolve Cloudinary URL, got: %s", noteBody)
	}

	// 4. Refresh webhook rejects invalid secret (401) and accepts valid secret (200)
	reqBad, _ := http.NewRequest(http.MethodPost, "/api/admin/content/refresh", nil)
	reqBad.Header.Set("X-Internal-Content-Secret", "wrong-secret")
	wBad := httptest.NewRecorder()
	r.ServeHTTP(wBad, reqBad)
	if wBad.Code != http.StatusUnauthorized {
		t.Fatalf("Expected 401 for wrong secret, got %d", wBad.Code)
	}

	manifestVersion.Store(2)
	reqOk, _ := http.NewRequest(http.MethodPost, "/api/admin/content/refresh", nil)
	reqOk.Header.Set("X-Internal-Content-Secret", "test-refresh-secret")
	wOk := httptest.NewRecorder()
	r.ServeHTTP(wOk, reqOk)
	if wOk.Code != http.StatusOK {
		t.Fatalf("Expected 200 for valid refresh secret, got %d: %s", wOk.Code, wOk.Body.String())
	}
	if !strings.Contains(wOk.Body.String(), "2027.01.01-v2") {
		t.Fatalf("Expected refreshed manifest_version 2027.01.01-v2, got: %s", wOk.Body.String())
	}
}

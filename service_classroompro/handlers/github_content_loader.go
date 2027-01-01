package handlers

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"service_classroompro/db"
	"service_classroompro/models"
)

type remoteBundleCacheEntry struct {
	bundle    CompiledStudyPackBundle
	fetchedAt time.Time
}

var (
	remoteContentMu        sync.RWMutex
	cachedRemoteManifest   *NERDCManifestFile
	cachedRemoteManifestAt time.Time
	cachedRemoteBundles    = make(map[string]remoteBundleCacheEntry)
	remotePacksSyncedAt    time.Time
)

func getRemoteContentBaseURL() string {
	return strings.TrimRight(strings.TrimSpace(os.Getenv("CLASSROOM_CONTENT_BASE_URL")), "/")
}

func getRemoteContentFallbackURL() string {
	return strings.TrimRight(strings.TrimSpace(os.Getenv("CLASSROOM_CONTENT_FALLBACK_URL")), "/")
}

func getRemoteContentCacheTTL() time.Duration {
	raw := strings.TrimSpace(os.Getenv("CLASSROOM_CONTENT_CACHE_TTL_SEC"))
	if raw != "" {
		if sec, err := strconv.Atoi(raw); err == nil && sec > 0 {
			return time.Duration(sec) * time.Second
		}
	}
	return 300 * time.Second
}

// ResetRemoteContentCache clears all in-memory remote GitHub/jsDelivr manifest and bundle caches.
func ResetRemoteContentCache() {
	remoteContentMu.Lock()
	cachedRemoteManifest = nil
	cachedRemoteManifestAt = time.Time{}
	cachedRemoteBundles = make(map[string]remoteBundleCacheEntry)
	remotePacksSyncedAt = time.Time{}
	remoteContentMu.Unlock()
}

func isGitHubAPIHost(rawURL string) bool {
	u, err := url.Parse(rawURL)
	if err != nil {
		return false
	}
	host := strings.ToLower(u.Hostname())
	return host == "raw.githubusercontent.com" || host == "api.github.com"
}

func doRemoteGET(targetURL string) ([]byte, error) {
	req, err := http.NewRequest(http.MethodGet, targetURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json, text/markdown, text/plain, */*")
	req.Header.Set("User-Agent", "service_classroompro/1.0")
	if token := strings.TrimSpace(os.Getenv("GITHUB_TOKEN")); token != "" && isGitHubAPIHost(targetURL) {
		req.Header.Set("Authorization", "Bearer "+token)
	}

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("remote content HTTP %d for %s", resp.StatusCode, targetURL)
	}
	return io.ReadAll(resp.Body)
}

// fetchRemoteBytes tries CLASSROOM_CONTENT_BASE_URL/<relPath> and falls back to CLASSROOM_CONTENT_FALLBACK_URL/<relPath>.
func fetchRemoteBytes(relPath string) ([]byte, error) {
	cleanRel := strings.TrimLeft(strings.TrimSpace(relPath), "/")
	base := getRemoteContentBaseURL()
	fallback := getRemoteContentFallbackURL()
	if base == "" && fallback == "" {
		return nil, fmt.Errorf("CLASSROOM_CONTENT_BASE_URL is not configured")
	}

	var lastErr error
	for _, root := range []string{base, fallback} {
		if root == "" {
			continue
		}
		target := root + "/" + cleanRel
		data, err := doRemoteGET(target)
		if err == nil {
			return data, nil
		}
		lastErr = err
	}
	return nil, lastErr
}

func loadRemoteNERDCManifest() (*NERDCManifestFile, error) {
	base := getRemoteContentBaseURL()
	fallback := getRemoteContentFallbackURL()
	if base == "" && fallback == "" {
		return nil, fmt.Errorf("remote content URL not configured")
	}

	ttl := getRemoteContentCacheTTL()

	remoteContentMu.RLock()
	if cachedRemoteManifest != nil && time.Since(cachedRemoteManifestAt) < ttl {
		cp := *cachedRemoteManifest
		remoteContentMu.RUnlock()
		return &cp, nil
	}
	remoteContentMu.RUnlock()

	if db.GlobalRedis != nil {
		var redisManifest NERDCManifestFile
		if db.GlobalRedis.GetJSON(context.Background(), db.GlobalRedis.BuildNamespaceKey("curriculum", "remote_manifest"), &redisManifest) {
			remoteContentMu.Lock()
			cachedRemoteManifest = &redisManifest
			cachedRemoteManifestAt = time.Now()
			remoteContentMu.Unlock()
			return &redisManifest, nil
		}
	}

	raw, err := fetchRemoteBytes("content-manifests/nerdc-manifest.json")
	if err != nil {
		return nil, err
	}

	var manifest NERDCManifestFile
	if err := json.Unmarshal(raw, &manifest); err != nil {
		return nil, fmt.Errorf("invalid remote nerdc-manifest.json: %w", err)
	}

	remoteContentMu.Lock()
	cachedRemoteManifest = &manifest
	cachedRemoteManifestAt = time.Now()
	remoteContentMu.Unlock()

	if db.GlobalRedis != nil {
		_ = db.GlobalRedis.SetJSON(context.Background(), db.GlobalRedis.BuildNamespaceKey("curriculum", "remote_manifest"), &manifest, int(ttl.Seconds()))
	}

	return &manifest, nil
}

func resolveBundleAssets(bundle *CompiledStudyPackBundle, manifest *NERDCManifestFile) {
	if bundle == nil || manifest == nil {
		return
	}
	if len(bundle.AssetRegistry) == 0 && len(manifest.AssetRegistry) > 0 {
		bundle.AssetRegistry = manifest.AssetRegistry
	}
	for i := range bundle.Lessons {
		lesson := &bundle.Lessons[i]
		resolvedMap := make(map[string]string)
		resolvedMd := lesson.MarkdownContent
		for _, assetRef := range lesson.Assets {
			if meta, ok := manifest.AssetRegistry[assetRef]; ok {
				resolvedMap[assetRef] = meta.DeliveryURL
				resolvedMd = strings.ReplaceAll(resolvedMd, assetRef, meta.DeliveryURL)
			} else if meta, ok := bundle.AssetRegistry[assetRef]; ok {
				resolvedMap[assetRef] = meta.DeliveryURL
				resolvedMd = strings.ReplaceAll(resolvedMd, assetRef, meta.DeliveryURL)
			}
		}
		lesson.ResolvedAssets = resolvedMap
		lesson.ResolvedMarkdown = resolvedMd
	}
}

func loadRemoteCompiledBundle(pkg PackageEntry, manifest *NERDCManifestFile) (*CompiledStudyPackBundle, error) {
	ttl := getRemoteContentCacheTTL()

	remoteContentMu.RLock()
	if entry, ok := cachedRemoteBundles[pkg.PackageID]; ok && time.Since(entry.fetchedAt) < ttl {
		cp := entry.bundle
		remoteContentMu.RUnlock()
		return &cp, nil
	}
	remoteContentMu.RUnlock()

	if db.GlobalRedis != nil {
		var cached CompiledStudyPackBundle
		if db.GlobalRedis.GetJSON(context.Background(), db.GlobalRedis.BuildNamespaceKey("lessons", "remote_bundle:"+pkg.PackageID), &cached) {
			remoteContentMu.Lock()
			cachedRemoteBundles[pkg.PackageID] = remoteBundleCacheEntry{bundle: cached, fetchedAt: time.Now()}
			remoteContentMu.Unlock()
			return &cached, nil
		}
	}

	var raw []byte
	var err error
	if strings.HasPrefix(pkg.BundleURL, "http://") || strings.HasPrefix(pkg.BundleURL, "https://") {
		raw, err = doRemoteGET(pkg.BundleURL)
		if err != nil && pkg.BundlePath != "" {
			raw, err = fetchRemoteBytes(pkg.BundlePath)
		}
	} else {
		relPath := strings.TrimSpace(pkg.BundlePath)
		if relPath == "" {
			relPath = "dist/packs/" + pkg.PackageID + ".json"
		}
		raw, err = fetchRemoteBytes(relPath)
	}
	if err != nil {
		return nil, err
	}

	var bundle CompiledStudyPackBundle
	if err := json.Unmarshal(raw, &bundle); err != nil {
		return nil, fmt.Errorf("invalid remote bundle %s: %w", pkg.PackageID, err)
	}

	if bundle.PackID == "" {
		bundle.PackID = pkg.PackageID
	}
	if bundle.PackageID == "" {
		bundle.PackageID = bundle.PackID
	}
	resolveBundleAssets(&bundle, manifest)

	remoteContentMu.Lock()
	cachedRemoteBundles[pkg.PackageID] = remoteBundleCacheEntry{bundle: bundle, fetchedAt: time.Now()}
	remoteContentMu.Unlock()

	if db.GlobalRedis != nil {
		_ = db.GlobalRedis.SetJSON(context.Background(), db.GlobalRedis.BuildNamespaceKey("lessons", "remote_bundle:"+pkg.PackageID), &bundle, int(ttl.Seconds()))
	}

	return &bundle, nil
}

// SyncRemoteGitHubPacksIfConfigured hydrates studyPacksStore and studyPackBundles from the remote GitHub/jsDelivr CDN
// without touching Postgres for national curriculum content. Gracefully no-ops if env vars are unset or unreachable.
func SyncRemoteGitHubPacksIfConfigured() {
	syncRemoteGitHubPacks(false)
}

func syncRemoteGitHubPacks(force bool) {
	if getRemoteContentBaseURL() == "" && getRemoteContentFallbackURL() == "" {
		return
	}
	ttl := getRemoteContentCacheTTL()

	if !force {
		remoteContentMu.RLock()
		fresh := !remotePacksSyncedAt.IsZero() && time.Since(remotePacksSyncedAt) < ttl
		remoteContentMu.RUnlock()
		if fresh {
			return
		}
	}

	manifest, err := loadRemoteNERDCManifest()
	if err != nil || manifest == nil {
		return
	}

	now := time.Now().UTC()
	for _, pkg := range manifest.Packages {
		bundle, err := loadRemoteCompiledBundle(pkg, manifest)
		if err != nil || bundle == nil {
			continue
		}

		pricingType := strings.ToUpper(strings.TrimSpace(bundle.PricingType))
		if pricingType == "" {
			pricingType = strings.ToUpper(strings.TrimSpace(pkg.PricingType))
		}
		if pricingType != "PAID" {
			pricingType = "FREE"
		}
		priceKobo := bundle.PriceKobo
		if priceKobo == 0 {
			priceKobo = pkg.PriceKobo
		}
		if pricingType == "FREE" {
			priceKobo = 0
		}

		title := strings.TrimSpace(bundle.Title)
		if title == "" {
			title = strings.TrimSpace(pkg.Title)
		}
		if title == "" {
			title = strings.TrimSpace(pkg.ClassLabel + " " + pkg.SubjectName + " — " + pkg.TermLabel)
		}

		slug := strings.TrimSpace(bundle.Slug)
		if slug == "" {
			slug = strings.ToLower(pkg.PackageID)
		}

		creatorID := strings.TrimSpace(bundle.CreatorID)
		if creatorID == "" {
			creatorID = "nerdc-content-agent"
		}
		creatorRole := strings.TrimSpace(bundle.CreatorRole)
		if creatorRole == "" {
			creatorRole = "PLATFORM_ADMIN"
		}
		creatorName := strings.TrimSpace(bundle.CreatorName)
		if creatorName == "" {
			creatorName = "ClassroomPRO NERDC Library"
		}
		currency := strings.TrimSpace(bundle.Currency)
		if currency == "" {
			currency = "NGN"
		}

		schemeBytes, _ := json.Marshal(bundle.SchemeOfWork)
		endWeek := len(bundle.SchemeOfWork)
		if endWeek == 0 {
			endWeek = len(bundle.Lessons)
		}

		packModel := models.StudyPack{
			PackID:             bundle.PackID,
			Slug:               slug,
			TenantID:           bundle.TenantID,
			CreatorID:          creatorID,
			CreatorRole:        creatorRole,
			CreatorName:        creatorName,
			Title:              title,
			Subtitle:           bundle.Subtitle,
			Description:        bundle.Description,
			PackScope:          "FULL_TERM_SCHEME",
			Curriculum:         bundle.Curriculum,
			EducationLevel:     bundle.EducationLevel,
			ClassCode:          bundle.ClassCode,
			ClassLabel:         bundle.ClassLabel,
			SubjectID:          bundle.SubjectID,
			SubjectName:        bundle.SubjectName,
			Term:               bundle.Term,
			TermLabel:          bundle.TermLabel,
			SchemeStartWeek:    1,
			SchemeEndWeek:      endWeek,
			SchemeOverviewJSON: string(schemeBytes),
			PricingType:        pricingType,
			PriceKobo:          priceKobo,
			Currency:           currency,
			Visibility:         "PUBLIC",
			ModerationStatus:   "PUBLISHED",
			ActiveVersion:      bundle.PackVersion,
			PreviewWeek:        1,
			TotalXPReward:      bundle.TotalXPReward,
			CreatedAt:          now,
			UpdatedAt:          now,
		}

		packsMu.Lock()
		studyPacksStore[bundle.PackID] = packModel
		studyPackBundles[bundle.PackID] = *bundle
		packsMu.Unlock()
	}

	remoteContentMu.Lock()
	remotePacksSyncedAt = time.Now()
	remoteContentMu.Unlock()
}

// EnsureCatalogHydrated seeds default study packs and syncs any configured remote GitHub CDN packs.
func EnsureCatalogHydrated() {
	EnsureSampleStudyPacksSeeded()
	SyncRemoteGitHubPacksIfConfigured()
}

func isAuthorizedContentRefresh(c *gin.Context) (bool, int, string) {
	expectedSecret := strings.TrimSpace(os.Getenv("CLASSROOM_CONTENT_WEBHOOK_SECRET"))
	providedSecret := strings.TrimSpace(c.GetHeader("X-Internal-Content-Secret"))
	if expectedSecret != "" && providedSecret != "" {
		if subtle.ConstantTimeCompare([]byte(expectedSecret), []byte(providedSecret)) == 1 {
			return true, http.StatusOK, ""
		}
		return false, http.StatusUnauthorized, "Invalid X-Internal-Content-Secret"
	}

	uid, exists := c.Get("user_id")
	if !exists || strings.TrimSpace(fmt.Sprintf("%v", uid)) == "" {
		return false, http.StatusUnauthorized, "Authentication or X-Internal-Content-Secret required"
	}

	roleVal := ""
	if r, ok := c.Get("role"); ok && r != nil {
		roleVal = strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", r)))
	} else if r, ok := c.Get("user_role"); ok && r != nil {
		roleVal = strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", r)))
	}

	switch roleVal {
	case "admin", "super-admin", "super_admin", "platform-admin", "platform_admin", "teacher", "principal":
		return true, http.StatusOK, ""
	default:
		return false, http.StatusForbidden, "Admin or teacher role required to refresh content"
	}
}

// RefreshGitHubContent clears in-memory + Redis curriculum caches and reloads the GitHub/jsDelivr CDN library.
// Route: POST /api/admin/content/refresh
func (h *Handler) RefreshGitHubContent(c *gin.Context) {
	ok, status, errMsg := isAuthorizedContentRefresh(c)
	if !ok {
		c.JSON(status, gin.H{"error": errMsg})
		return
	}

	ResetRemoteContentCache()
	if db.GlobalRedis != nil {
		ctx := c.Request.Context()
		_ = db.GlobalRedis.Delete(ctx, db.GlobalRedis.BuildNamespaceKey("curriculum", "remote_manifest"))
		_ = db.GlobalRedis.Delete(ctx, db.GlobalRedis.BuildNamespaceKey("curriculum", "manifests:::"))
	}

	EnsureSampleStudyPacksSeeded()
	source := "local"
	var manifest *NERDCManifestFile
	var err error
	if getRemoteContentBaseURL() != "" || getRemoteContentFallbackURL() != "" {
		source = "github_cdn"
		syncRemoteGitHubPacks(true)
		manifest, err = loadRemoteNERDCManifest()
	} else {
		manifest, err = loadNERDCManifest()
	}

	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Failed to reload content manifest: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"refreshed":        true,
		"source":           source,
		"manifest_version": manifest.ManifestVersion,
		"packages_count":   len(manifest.Packages),
		"assets_count":     len(manifest.AssetRegistry),
	})
}

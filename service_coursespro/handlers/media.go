package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"service_coursespro/db"
	"service_coursespro/models"
	"service_coursespro/storage"
)

const (
	bytesPerMB = int64(1024 * 1024)
	bytesPerGB = int64(1024 * 1024 * 1024)
)

// GetCoursesProPlanLimits maps a tenant's subscription tier to its storage quota and max single-file upload size.
func GetCoursesProPlanLimits(planName string) (normalizedPlan string, quotaBytes int64, maxFileBytes int64) {
	norm := strings.ToLower(strings.TrimSpace(planName))
	switch norm {
	case "enterprise", "premium", "institutional", "multi-campus", "multicampus":
		return "ENTERPRISE", 100 * bytesPerGB, 2048 * bytesPerMB
	case "academy_plus", "academy plus":
		return "ACADEMY_PLUS", 0, 0
	case "academy_pro", "academy pro", "academy":
		return "ACADEMY_PRO", 25 * bytesPerGB, 500 * bytesPerMB
	case "pro", "scale", "growth", "school_pro", "school pro":
		return "PRO", 25 * bytesPerGB, 500 * bytesPerMB
	default:
		return "STARTER", 5 * bytesPerGB, 250 * bytesPerMB
	}
}

func isStaffRole(c *gin.Context) bool {
	roleVal, _ := c.Get("tenant_role")
	role := strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", roleVal)))
	if roleVal == nil || role == "" {
		return true
	}
	return role != "student"
}

func isAllowedMediaMime(mime string) bool {
	m := strings.ToLower(strings.TrimSpace(strings.Split(mime, ";")[0]))
	if strings.HasPrefix(m, "video/") || strings.HasPrefix(m, "audio/") || strings.HasPrefix(m, "image/") {
		return true
	}
	switch m {
	case "application/pdf",
		"application/zip",
		"application/x-zip-compressed",
		"text/html",
		"application/vnd.ms-powerpoint",
		"application/vnd.openxmlformats-officedocument.presentationml.presentation",
		"application/msword",
		"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
		"application/vnd.ms-excel",
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
		return true
	default:
		return false
	}
}

type cachedPlanLimits struct {
	Plan         string `json:"plan"`
	QuotaBytes   int64  `json:"quota_bytes"`
	MaxFileBytes int64  `json:"max_file_bytes"`
}

func resolveTenantPlanLimits(ctx context.Context, tenantID string) (string, int64, int64) {
	planName := "STARTER"

	cacheKey := db.BuildKey("courses", tenantID, "media", "plan")
	var cached cachedPlanLimits
	if db.GlobalRedis != nil && db.GlobalRedis.GetJSON(ctx, cacheKey, &cached) && cached.Plan != "" {
		planName = cached.Plan
	} else {
		usersURL := strings.TrimRight(os.Getenv("USERS_SERVICE_URL"), "/")
		if usersURL != "" && tenantID != "" {
			client := &http.Client{Timeout: 3 * time.Second}
			req, err := http.NewRequestWithContext(ctx, http.MethodGet, usersURL+"/api/public/tenant/resolve?domain="+url.QueryEscape(tenantID), nil)
			if err == nil {
				resp, err := client.Do(req)
				if err == nil {
					defer resp.Body.Close()
					if resp.StatusCode == http.StatusOK {
						var payload struct {
							Tenant struct {
								SubscriptionTier string `json:"subscription_tier"`
							} `json:"tenant"`
						}
						if json.NewDecoder(resp.Body).Decode(&payload) == nil && payload.Tenant.SubscriptionTier != "" {
							planName = payload.Tenant.SubscriptionTier
						}
					}
				}
			}
		}

		normPlan, qBytes, maxBytes := GetCoursesProPlanLimits(planName)
		if db.GlobalRedis != nil {
			_ = db.GlobalRedis.SetJSON(ctx, cacheKey, cachedPlanLimits{
				Plan:         normPlan,
				QuotaBytes:   qBytes,
				MaxFileBytes: maxBytes,
			}, 300)
		}
		planName = normPlan
	}

	normPlan, quotaBytes, maxFileBytes := GetCoursesProPlanLimits(planName)

	var settings models.TenantSettings
	if err := db.DB.Where("tenant_id = ?", tenantID).First(&settings).Error; err == nil {
		if settings.StorageQuotaGBOverride > 0 {
			quotaBytes = int64(settings.StorageQuotaGBOverride) * bytesPerGB
		}
		if settings.MaxFileSizeMBOverride > 0 {
			maxFileBytes = int64(settings.MaxFileSizeMBOverride) * bytesPerMB
		}
	}

	return normPlan, quotaBytes, maxFileBytes
}

func sanitizeStorageExt(filename string) string {
	ext := strings.ToLower(filepath.Ext(strings.TrimSpace(filename)))
	if ext == "" || len(ext) > 12 {
		return ""
	}
	for i := 1; i < len(ext); i++ {
		c := ext[i]
		if !((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')) {
			return ""
		}
	}
	return ext
}

func scopeSubdirectory(scopeType, scopeID string) string {
	cleanID := strings.Map(func(r rune) rune {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '-' || r == '_' {
			return r
		}
		return '-'
	}, strings.TrimSpace(scopeID))
	if cleanID == "" {
		cleanID = "general"
	}

	switch strings.ToUpper(strings.TrimSpace(scopeType)) {
	case "COHORT_RESOURCE":
		return "cohorts/" + cleanID + "/resources"
	case "STORE_PRODUCT":
		return "store/" + cleanID
	case "SUBMISSION":
		return "submissions/" + cleanID
	default:
		return "modules/" + cleanID
	}
}

// AdminPresignMediaUpload reserves tenant/provider quota and returns a direct-to-S3 SigV4 PUT URL.
func (h *Handler) AdminPresignMediaUpload(c *gin.Context) {
	if !isStaffRole(c) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Only academy staff can upload course media"})
		return
	}
	tenantVal, exists := c.Get("tenant_id")
	if !exists || tenantVal == nil || tenantVal.(string) == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Tenant context required"})
		return
	}
	tenantID := tenantVal.(string)
	userVal, _ := c.Get("user_id")
	userID := fmt.Sprintf("%v", userVal)

	var req struct {
		Filename  string `json:"filename" binding:"required"`
		MimeType  string `json:"mime_type" binding:"required"`
		SizeBytes int64  `json:"size_bytes" binding:"required"`
		ScopeType string `json:"scope_type"`
		ScopeID   string `json:"scope_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.SizeBytes <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "size_bytes must be greater than zero"})
		return
	}
	if !isAllowedMediaMime(req.MimeType) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Unsupported media file type"})
		return
	}

	plan, quotaBytes, maxFileBytes := resolveTenantPlanLimits(c.Request.Context(), tenantID)
	if quotaBytes <= 0 || maxFileBytes <= 0 {
		c.JSON(http.StatusPaymentRequired, gin.H{
			"error":               fmt.Sprintf("Direct media uploads are not included in the %s plan (0 GB media quota). Embed external videos or upgrade to ACADEMY PRO for 25 GB protected S3 storage.", plan),
			"code":                "MEDIA_UPLOAD_NOT_ALLOWED",
			"plan":                plan,
			"quota_bytes":         0,
			"max_file_size_bytes": 0,
		})
		return
	}
	if req.SizeBytes > maxFileBytes {
		c.JSON(http.StatusRequestEntityTooLarge, gin.H{
			"error":               fmt.Sprintf("File exceeds the %d MB single-file limit for the %s plan. Upgrade your plan or compress the file first.", maxFileBytes/bytesPerMB, plan),
			"code":                "FILE_TOO_LARGE",
			"plan":                plan,
			"max_file_size_bytes": maxFileBytes,
		})
		return
	}

	var tenantUsed int64
	if err := db.WithTenant(c).
		Model(&models.MediaAsset{}).
		Where("status != ?", "DELETED").
		Select("COALESCE(SUM(size_bytes), 0)").
		Scan(&tenantUsed).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to check tenant storage usage"})
		return
	}

	if tenantUsed+req.SizeBytes > quotaBytes {
		c.JSON(http.StatusRequestEntityTooLarge, gin.H{
			"error":       fmt.Sprintf("Storage quota exceeded for the %s plan (%d GB). Upgrade your plan or delete unused media.", plan, quotaBytes/bytesPerGB),
			"code":        "STORAGE_QUOTA_EXCEEDED",
			"plan":        plan,
			"used_bytes":  tenantUsed,
			"quota_bytes": quotaBytes,
		})
		return
	}

	if !storage.GlobalS3.IsConfigured() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Amazon S3 media storage is not configured on the server"})
		return
	}

	scopeType := strings.ToUpper(strings.TrimSpace(req.ScopeType))
	if scopeType == "" {
		scopeType = "MODULE_CONTENT"
	}

	assetID := uuid.New().String()
	ext := sanitizeStorageExt(req.Filename)
	storageKey := fmt.Sprintf("tenants/%s/%s/%s%s", tenantID, scopeSubdirectory(scopeType, req.ScopeID), assetID, ext)

	asset := models.MediaAsset{
		ID:           assetID,
		TenantID:     tenantID,
		UploadedBy:   userID,
		ScopeType:    scopeType,
		ScopeID:      req.ScopeID,
		Provider:     "s3",
		Bucket:       storage.GlobalS3.Bucket(),
		StorageKey:   storageKey,
		OriginalName: req.Filename,
		MimeType:     req.MimeType,
		SizeBytes:    req.SizeBytes,
		Status:       "PENDING",
	}

	if err := db.DB.Create(&asset).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to reserve media upload"})
		return
	}

	uploadURL, requiredHeaders, err := storage.GlobalS3.PresignPut(storageKey, req.MimeType, req.SizeBytes, 15*time.Minute)
	if err != nil {
		_ = db.DB.Model(&asset).Update("status", "DELETED").Error
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to sign upload URL"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"asset_id":         asset.ID,
		"provider":         asset.Provider,
		"storage_key":      asset.StorageKey,
		"upload_url":       uploadURL,
		"required_headers": requiredHeaders,
		"expires_in":       900,
	})
}

// AdminConfirmMediaUpload verifies the uploaded object via S3 HeadObject and marks it READY.
func (h *Handler) AdminConfirmMediaUpload(c *gin.Context) {
	if !isStaffRole(c) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Only academy staff can confirm media uploads"})
		return
	}

	id := c.Param("id")
	var asset models.MediaAsset
	if err := db.WithTenant(c).Where("id = ? AND status != ?", id, "DELETED").First(&asset).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Media asset not found"})
		return
	}

	exists, actualSize, err := storage.GlobalS3.HeadObject(c.Request.Context(), asset.StorageKey)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Failed to verify uploaded object with Amazon S3"})
		return
	}
	if !exists {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Uploaded file was not found in Amazon S3 yet"})
		return
	}

	plan, quotaBytes, maxFileBytes := resolveTenantPlanLimits(c.Request.Context(), asset.TenantID)
	if quotaBytes <= 0 || maxFileBytes <= 0 {
		_ = storage.GlobalS3.DeleteObject(c.Request.Context(), asset.StorageKey)
		_ = db.WithTenant(c).Model(&asset).Update("status", "DELETED").Error
		c.JSON(http.StatusPaymentRequired, gin.H{
			"error": fmt.Sprintf("Direct media uploads are not included in the %s plan (0 GB media quota).", plan),
			"code":  "MEDIA_UPLOAD_NOT_ALLOWED",
		})
		return
	}
	if actualSize > maxFileBytes {
		_ = storage.GlobalS3.DeleteObject(c.Request.Context(), asset.StorageKey)
		_ = db.WithTenant(c).Model(&asset).Update("status", "DELETED").Error
		c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "Uploaded object exceeded maximum allowed file size"})
		return
	}

	if actualSize > 0 {
		asset.SizeBytes = actualSize
	}
	asset.Status = "READY"

	if err := db.WithTenant(c).Save(&asset).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to finalize media asset"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"asset": asset})
}

// GetMediaPlaybackURL mints a short-lived presigned GET URL after verifying tenant isolation and enrollment.
func (h *Handler) GetMediaPlaybackURL(c *gin.Context) {
	assetID := c.Param("assetId")
	var asset models.MediaAsset
	if err := db.WithTenant(c).Where("id = ? AND status = ?", assetID, "READY").First(&asset).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Media asset not found"})
		return
	}

	if !isStaffRole(c) {
		userVal, _ := c.Get("user_id")
		userID := fmt.Sprintf("%v", userVal)
		var activeEnrollments int64
		if err := db.WithTenant(c).
			Model(&models.Enrollment{}).
			Where("user_id = ? AND status = ?", userID, "ACTIVE").
			Count(&activeEnrollments).Error; err != nil || activeEnrollments == 0 {
			c.JSON(http.StatusForbidden, gin.H{"error": "Active cohort enrollment required to access this media"})
			return
		}
	}

	playbackURL, err := storage.GlobalS3.PresignPlayback(asset.StorageKey, 30*time.Minute)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate playback URL"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"asset_id":      asset.ID,
		"url":           playbackURL,
		"expires_in":    1800,
		"mime_type":     asset.MimeType,
		"original_name": asset.OriginalName,
		"size_bytes":    asset.SizeBytes,
		"cdn":           storage.GlobalS3.HasCloudFront(),
	})
}

// AdminDeleteMediaAsset deletes the object from S3 and marks the ledger row DELETED.
func (h *Handler) AdminDeleteMediaAsset(c *gin.Context) {
	if !isStaffRole(c) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Only academy staff can delete media assets"})
		return
	}

	id := c.Param("id")
	var asset models.MediaAsset
	if err := db.WithTenant(c).Where("id = ? AND status != ?", id, "DELETED").First(&asset).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Media asset not found"})
		return
	}

	if err := storage.GlobalS3.DeleteObject(c.Request.Context(), asset.StorageKey); err != nil {
		log.Printf("[Media] Warning: failed to delete object %s from S3: %v", asset.StorageKey, err)
	}

	if err := db.WithTenant(c).Model(&asset).Update("status", "DELETED").Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete media record"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Media asset deleted"})
}

// AdminGetMediaUsage returns the tenant's storage usage, plan quota, and max file size limit.
func (h *Handler) AdminGetMediaUsage(c *gin.Context) {
	if !isStaffRole(c) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Only academy staff can view storage usage"})
		return
	}

	tenantVal, _ := c.Get("tenant_id")
	tenantID := fmt.Sprintf("%v", tenantVal)
	plan, quotaBytes, maxFileBytes := resolveTenantPlanLimits(c.Request.Context(), tenantID)

	var stats struct {
		UsedBytes  int64
		AssetCount int64
	}
	_ = db.WithTenant(c).
		Model(&models.MediaAsset{}).
		Where("status != ?", "DELETED").
		Select("COALESCE(SUM(size_bytes), 0) as used_bytes, COUNT(*) as asset_count").
		Scan(&stats).Error

	c.JSON(http.StatusOK, gin.H{
		"plan":                  plan,
		"used_bytes":            stats.UsedBytes,
		"quota_bytes":           quotaBytes,
		"max_file_size_bytes":   maxFileBytes,
		"media_uploads_allowed": quotaBytes > 0 && maxFileBytes > 0,
		"asset_count":           stats.AssetCount,
		"s3_configured":         storage.GlobalS3.IsConfigured(),
		"cloudfront_configured": storage.GlobalS3.HasCloudFront(),
		"region":                storage.GlobalS3.Region(),
	})
}

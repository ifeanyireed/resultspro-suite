package handlers

import (
	"io"
	"net/http"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/golang-jwt/jwt/v5"
	"service_users.resultspro.ng/utils"
)

const (
	campusFeedMaxImageBytes = 5 << 20  // 5 MB
	campusFeedMaxPDFBytes   = 10 << 20 // 10 MB
)

var validFolderPattern = regexp.MustCompile(`^[a-zA-Z0-9/_-]+$`)

func sanitizeUploadFolder(raw string) (string, bool) {
	trimmed := strings.Trim(strings.TrimSpace(raw), "/")
	if trimmed == "" {
		return "uploads/misc", true
	}
	if strings.Contains(trimmed, "..") || strings.Contains(trimmed, "\\") {
		return "", false
	}
	if !validFolderPattern.MatchString(trimmed) {
		return "", false
	}
	return trimmed, true
}

func sanitizeTenantSegment(raw string) string {
	s := strings.ToLower(strings.TrimSpace(raw))
	var b strings.Builder
	for _, r := range s {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') || r == '-' || r == '_' {
			b.WriteRune(r)
		}
	}
	return b.String()
}

func claimsHavePlatformAdmin(claims jwt.MapClaims) bool {
	if roles, ok := claims["roles"].([]interface{}); ok {
		for _, r := range roles {
			if s, ok := r.(string); ok {
				if s == "super-admin" || s == "platform-admin" {
					return true
				}
			}
		}
	}
	return false
}

func claimsBelongToTenant(claims jwt.MapClaims, requestedTenant string) (string, bool) {
	req := strings.ToLower(strings.TrimSpace(requestedTenant))
	if claimsHavePlatformAdmin(claims) && req != "" {
		return sanitizeTenantSegment(req), true
	}
	if tid, ok := claims["tenant_id"].(string); ok && strings.TrimSpace(tid) != "" {
		if req == "" || strings.EqualFold(strings.TrimSpace(tid), req) {
			return sanitizeTenantSegment(tid), true
		}
	}
	if tenantsMap, ok := claims["tenants"].(map[string]interface{}); ok {
		for k, v := range tenantsMap {
			if req == "" || strings.EqualFold(k, req) {
				if entry, ok := v.(map[string]interface{}); ok {
					if idStr, ok := entry["id"].(string); ok && strings.TrimSpace(idStr) != "" {
						return sanitizeTenantSegment(idStr), true
					}
				}
				return sanitizeTenantSegment(k), true
			}
			if entry, ok := v.(map[string]interface{}); ok {
				if idStr, ok := entry["id"].(string); ok && strings.EqualFold(strings.TrimSpace(idStr), req) {
					return sanitizeTenantSegment(idStr), true
				}
				if slugStr, ok := entry["slug"].(string); ok && strings.EqualFold(strings.TrimSpace(slugStr), req) {
					if idStr, ok := entry["id"].(string); ok && strings.TrimSpace(idStr) != "" {
						return sanitizeTenantSegment(idStr), true
					}
					return sanitizeTenantSegment(slugStr), true
				}
			}
		}
	}
	return "", false
}

func validateUploadFileContent(sniff []byte, filename string, size int64, strictCampusFeed bool) (string, int, string) {
	detected := http.DetectContentType(sniff)
	ext := strings.ToLower(filepath.Ext(filename))

	// Always block HTML/SVG/executable uploads
	if strings.Contains(detected, "text/html") || ext == ".html" || ext == ".htm" || ext == ".svg" || ext == ".js" || ext == ".exe" || ext == ".sh" {
		return "", http.StatusBadRequest, "Disallowed file type"
	}

	if !strictCampusFeed {
		return detected, 0, ""
	}

	switch detected {
	case "image/jpeg", "image/png", "image/webp":
		if size > campusFeedMaxImageBytes {
			return "", http.StatusBadRequest, "Images must be 5 MB or smaller"
		}
		return detected, 0, ""
	case "application/pdf":
		if ext != ".pdf" {
			return "", http.StatusBadRequest, "PDF files must have a .pdf extension"
		}
		if size > campusFeedMaxPDFBytes {
			return "", http.StatusBadRequest, "PDF attachments must be 10 MB or smaller"
		}
		return detected, 0, ""
	default:
		return "", http.StatusBadRequest, "Campus feed uploads only allow JPEG, PNG, WebP images or PDF documents"
	}
}

// HandleUploadFile handles generic file uploads to Cloudinary and returns the URL
func HandleUploadFile(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	tokenString := utils.ExtractAccessToken(r)
	if tokenString == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	token, err := utils.VerifyToken(tokenString)
	if err != nil || !token.Valid {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	sub, err := claims.GetSubject()
	if err != nil || strings.TrimSpace(sub) == "" {
		utils.JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	if err := r.ParseMultipartForm(10 << 20); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "File too large (max 10 MB)")
		return
	}

	folder, okFolder := sanitizeUploadFolder(r.FormValue("folder"))
	if !okFolder {
		utils.JSONError(w, http.StatusBadRequest, "Invalid upload folder path")
		return
	}

	scope := strings.TrimSpace(r.FormValue("scope"))
	isCampusFeed := scope == "campus_feed" ||
		strings.HasPrefix(folder, "uploads/campus-feed") ||
		strings.HasPrefix(folder, "campus-feed")
	isCampusChat := scope == "campus_chat" ||
		strings.HasPrefix(folder, "uploads/campus-chat") ||
		strings.HasPrefix(folder, "campus-chat")

	if isCampusFeed || isCampusChat {
		requestedTenant := strings.TrimSpace(r.Header.Get("X-Tenant-ID"))
		if requestedTenant == "" {
			requestedTenant = strings.TrimSpace(r.Header.Get("X-Tenant-Slug"))
		}
		verifiedTenant, allowed := claimsBelongToTenant(claims, requestedTenant)
		if !allowed || verifiedTenant == "" {
			utils.JSONError(w, http.StatusForbidden, "Forbidden: verified tenant membership required for campus uploads")
			return
		}
		if isCampusChat {
			folder = "uploads/campus-chat/" + verifiedTenant
		} else {
			folder = "uploads/campus-feed/" + verifiedTenant
		}
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		utils.JSONError(w, http.StatusBadRequest, "No file provided")
		return
	}
	defer file.Close()

	sniff := make([]byte, 512)
	n, _ := file.Read(sniff)
	if seeker, ok := file.(io.Seeker); ok {
		_, _ = seeker.Seek(0, io.SeekStart)
	}

	contentType, statusErr, errMsg := validateUploadFileContent(sniff[:n], header.Filename, header.Size, isCampusFeed || isCampusChat)
	if statusErr != 0 {
		utils.JSONError(w, statusErr, errMsg)
		return
	}

	url, err := utils.UploadFile(file, header, folder)
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to upload file")
		return
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":      true,
		"url":          url,
		"content_type": contentType,
		"size_bytes":   header.Size,
		"filename":     filepath.Base(header.Filename),
	})
}

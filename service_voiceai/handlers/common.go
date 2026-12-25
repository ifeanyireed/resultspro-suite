package handlers

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

func JSONResponse(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

func JSONError(w http.ResponseWriter, status int, msg string) {
	JSONResponse(w, status, map[string]interface{}{
		"success": false,
		"error":   msg,
	})
}

func HashPhone(phone string) string {
	normalized := strings.TrimSpace(phone)
	normalized = strings.ReplaceAll(normalized, " ", "")
	normalized = strings.ReplaceAll(normalized, "-", "")
	sum := sha256.Sum256([]byte(normalized))
	return hex.EncodeToString(sum[:])
}

// IsWithinWATQuietHours checks whether the given UTC time falls inside allowed Nigerian calling hours (08:00-19:00 WAT).
func IsWithinWATQuietHours(nowUTC time.Time, startHour, endHour int) bool {
	if startHour <= 0 {
		startHour = 8
	}
	if endHour <= 0 || endHour > 23 {
		endHour = 19
	}
	wat := time.FixedZone("WAT", 3600)
	local := nowUTC.In(wat)
	h := local.Hour()
	return h >= startHour && h < endHour
}

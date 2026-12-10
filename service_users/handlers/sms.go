package handlers

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"service_users.resultspro.ng/services"
	"service_users.resultspro.ng/utils"
)

const (
	phoneOTPTTLSeconds      = 600 // 10 minutes
	phoneOTPCooldownSeconds = 45
	phoneOTPMaxAttempts     = 5
	phoneVerifiedTTLSeconds = 3600 // 1 hour
)

// TermiiClientFactory can be overridden in tests to inject a mock Termii client.
var TermiiClientFactory = func() *services.TermiiClient {
	return services.NewTermiiClientFromConfig()
}

type phoneOTPRecord struct {
	CodeHash  string `json:"code_hash"`
	Attempts  int    `json:"attempts"`
	Purpose   string `json:"purpose,omitempty"`
	ExpiresAt int64  `json:"expires_at"`
}

func ensureSMSRedis() *utils.RedisClient {
	if utils.GlobalRedis == nil {
		utils.InitRedis()
	}
	return utils.GlobalRedis
}

func hashPhoneOTP(normalizedPhone, code string) string {
	sum := sha256.Sum256([]byte(normalizedPhone + ":" + strings.TrimSpace(code)))
	return hex.EncodeToString(sum[:])
}

// HandleSendPhoneOTP dispatches a 6-digit phone verification OTP via Termii SMS.
func HandleSendPhoneOTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		Phone   string `json:"phone"`
		Purpose string `json:"purpose"`
		Role    string `json:"role"`
		Email   string `json:"email"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	normalizedPhone, err := utils.NormalizePhoneNumber(input.Phone)
	if err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Please enter a valid phone number (e.g. 08031234567 or +2348031234567)")
		return
	}

	redisClient := ensureSMSRedis()
	ctx := r.Context()

	cooldownKey := redisClient.BuildKey("users", "global", "phone_otp_cooldown", normalizedPhone)
	if _, active := redisClient.Get(ctx, cooldownKey); active {
		utils.JSONError(w, http.StatusTooManyRequests, "Please wait 45 seconds before requesting another SMS code.")
		return
	}

	phoneRateKey := redisClient.BuildKey("users", "global", "ratelimit:phone_otp", normalizedPhone)
	allowedPhone, _, _ := redisClient.RateLimit(ctx, phoneRateKey, 5, 900)
	if !allowedPhone {
		utils.JSONError(w, http.StatusTooManyRequests, "Too many verification codes requested for this number. Please try again in 15 minutes.")
		return
	}

	clientIP := utils.GetClientIP(r)
	ipRateKey := redisClient.BuildKey("users", "global", "ratelimit:phone_otp_ip", clientIP)
	allowedIP, _, _ := redisClient.RateLimit(ctx, ipRateKey, 20, 900)
	if !allowedIP {
		utils.JSONError(w, http.StatusTooManyRequests, "Too many SMS verification requests from this network. Please try again later.")
		return
	}

	otp := utils.GenerateOTP()
	purpose := strings.TrimSpace(input.Purpose)
	if purpose == "" {
		purpose = "onboarding"
	}

	record := phoneOTPRecord{
		CodeHash:  hashPhoneOTP(normalizedPhone, otp),
		Attempts:  0,
		Purpose:   purpose,
		ExpiresAt: time.Now().Add(time.Duration(phoneOTPTTLSeconds) * time.Second).Unix(),
	}
	recordBytes, err := json.Marshal(record)
	if err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to prepare verification code")
		return
	}

	otpKey := redisClient.BuildKey("users", "global", "phone_otp", normalizedPhone)
	if err := redisClient.Set(ctx, otpKey, string(recordBytes), phoneOTPTTLSeconds); err != nil {
		utils.JSONError(w, http.StatusInternalServerError, "Failed to store verification code")
		return
	}

	termiiClient := TermiiClientFactory()
	resp, err := termiiClient.SendPhoneOTP(ctx, normalizedPhone, otp)
	if err != nil {
		_ = redisClient.Delete(ctx, otpKey)
		if errors.Is(err, services.ErrTermiiNotConfigured) {
			log.Printf("[SMS] Termii not configured for phone %s: %v", normalizedPhone, err)
			utils.JSONError(w, http.StatusServiceUnavailable, "SMS verification service is not configured. Please contact support.")
			return
		}
		log.Printf("[SMS] Termii send error for phone %s: %v", normalizedPhone, err)
		utils.JSONError(w, http.StatusBadGateway, "Unable to deliver SMS verification code right now. Please check the phone number and try again.")
		return
	}

	_ = redisClient.Set(ctx, cooldownKey, "1", phoneOTPCooldownSeconds)

	senderID := termiiClient.SenderID
	if senderID == "" {
		senderID = services.DefaultTermiiSenderID
	}

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":    true,
		"message":    "Verification code sent via SMS",
		"phone":      normalizedPhone,
		"sender_id":  senderID,
		"expires_in": phoneOTPTTLSeconds,
		"message_id": resp.MessageID,
	})
}

// HandleVerifyPhoneOTP validates a 6-digit phone verification code sent via Termii.
func HandleVerifyPhoneOTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var input struct {
		Phone string `json:"phone"`
		Code  string `json:"code"`
		OTP   string `json:"otp"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	normalizedPhone, err := utils.NormalizePhoneNumber(input.Phone)
	if err != nil {
		utils.JSONError(w, http.StatusBadRequest, "Invalid phone number")
		return
	}

	code := strings.TrimSpace(input.Code)
	if code == "" {
		code = strings.TrimSpace(input.OTP)
	}
	if len(code) < 4 || len(code) > 8 {
		utils.JSONError(w, http.StatusBadRequest, "Please enter the 6-digit verification code")
		return
	}

	redisClient := ensureSMSRedis()
	ctx := r.Context()

	otpKey := redisClient.BuildKey("users", "global", "phone_otp", normalizedPhone)
	rawRecord, ok := redisClient.Get(ctx, otpKey)
	if !ok || rawRecord == "" {
		utils.JSONError(w, http.StatusBadRequest, "Verification code expired or not found. Please request a new code.")
		return
	}

	var record phoneOTPRecord
	if err := json.Unmarshal([]byte(rawRecord), &record); err != nil {
		_ = redisClient.Delete(ctx, otpKey)
		utils.JSONError(w, http.StatusBadRequest, "Verification code is invalid. Please request a new code.")
		return
	}

	if record.ExpiresAt > 0 && time.Now().Unix() > record.ExpiresAt {
		_ = redisClient.Delete(ctx, otpKey)
		utils.JSONError(w, http.StatusBadRequest, "Verification code has expired. Please request a new code.")
		return
	}

	if record.Attempts >= phoneOTPMaxAttempts {
		_ = redisClient.Delete(ctx, otpKey)
		utils.JSONError(w, http.StatusTooManyRequests, "Too many invalid attempts. Please request a new verification code.")
		return
	}

	expectedHash := record.CodeHash
	actualHash := hashPhoneOTP(normalizedPhone, code)
	if subtle.ConstantTimeCompare([]byte(expectedHash), []byte(actualHash)) != 1 {
		record.Attempts++
		if record.Attempts >= phoneOTPMaxAttempts {
			_ = redisClient.Delete(ctx, otpKey)
			utils.JSONError(w, http.StatusTooManyRequests, "Too many invalid attempts. Please request a new verification code.")
			return
		}
		remainingTTL := int(record.ExpiresAt - time.Now().Unix())
		if remainingTTL < 60 {
			remainingTTL = 60
		}
		if updated, err := json.Marshal(record); err == nil {
			_ = redisClient.Set(ctx, otpKey, string(updated), remainingTTL)
		}
		utils.JSONError(w, http.StatusBadRequest, "Invalid verification code. Please check the SMS and try again.")
		return
	}

	// OTP matched — clean up OTP & cooldown keys and issue verification token
	_ = redisClient.Delete(ctx, otpKey)
	cooldownKey := redisClient.BuildKey("users", "global", "phone_otp_cooldown", normalizedPhone)
	_ = redisClient.Delete(ctx, cooldownKey)

	verificationToken, err := utils.GenerateRandomString(24)
	if err != nil {
		verificationToken = normalizedPhone
	}
	verifiedKey := redisClient.BuildKey("users", "global", "phone_verified", normalizedPhone)
	_ = redisClient.Set(ctx, verifiedKey, verificationToken, phoneVerifiedTTLSeconds)
	tokenKey := redisClient.BuildKey("users", "global", "phone_verif_token", verificationToken)
	_ = redisClient.Set(ctx, tokenKey, normalizedPhone, phoneVerifiedTTLSeconds)

	utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"success":            true,
		"verified":           true,
		"phone":              normalizedPhone,
		"verification_token": verificationToken,
		"message":            "Phone number verified successfully",
	})
}

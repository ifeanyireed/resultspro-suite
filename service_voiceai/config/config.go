package config

import (
	"os"
	"strconv"
)

var (
	Port                   string
	DatabaseURL            string
	JWTSecret              string
	ServiceUsersURL        string
	ServiceCampusProURL    string
	ServiceClassroomProURL string
	OpenAIAPIKey           string
	GeminiAPIKey           string
	GeminiModel            string
	VoicebipAPIURL         string
	VoicebipAPIKey         string
	VoicebipAPISecret      string
	VoicebipWorkspaceID    string
	VoicebipAgentID        string
	VoicebipFromNumber     string
	VoicebipSIPEndpoint    string
	AppID                  string
	AppSecret              string
	VoiceDefaultQuietStart int
	VoiceDefaultQuietEnd   int
)

func InitConfig() {
	Port = getEnv("PORT", "8085")
	DatabaseURL = getEnv("DATABASE_URL", "")
	JWTSecret = getEnv("JWT_SECRET", getEnv("AUTH_JWT_SECRET", "resultspro_dev_secret_key_change_in_prod"))
	ServiceUsersURL = getEnv("SERVICE_USERS_URL", "http://localhost:7000")
	ServiceCampusProURL = getEnv("SERVICE_CAMPUSPRO_URL", "http://localhost:8081")
	ServiceClassroomProURL = getEnv("SERVICE_CLASSROOMPRO_URL", "http://localhost:8080")
	OpenAIAPIKey = getEnv("OPENAI_API_KEY", "")
	GeminiAPIKey = getEnv("GEMINI_API_KEY", "")
	GeminiModel = getEnv("GEMINI_MODEL", "gemini-2.5-flash")
	VoicebipAPIURL = getEnv("VOICEBIP_API_URL", "https://api.voicebip.com/v1/calls")
	VoicebipAPIKey = getEnv("VOICEBIP_API_KEY", "")
	VoicebipAPISecret = getEnv("VOICEBIP_API_SECRET", "")
	VoicebipWorkspaceID = getEnv("VOICEBIP_WORKSPACE_ID", "")
	VoicebipAgentID = getEnv("VOICEBIP_AGENT_ID", "")
	VoicebipFromNumber = getEnv("VOICEBIP_FROM_NUMBER", "")
	VoicebipSIPEndpoint = getEnv("VOICEBIP_SIP_ENDPOINT", "sip.voicebip.com:5060")
	AppID = getEnv("APP_ID", "voiceai_engine")
	AppSecret = getEnv("APP_SECRET", "voiceai_internal_secret")
	VoiceDefaultQuietStart = getEnvInt("VOICE_DEFAULT_QUIET_START", 8)
	VoiceDefaultQuietEnd = getEnvInt("VOICE_DEFAULT_QUIET_END", 19)
}

func getEnv(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	if val := os.Getenv(key); val != "" {
		if n, err := strconv.Atoi(val); err == nil {
			return n
		}
	}
	return fallback
}

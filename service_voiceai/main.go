package main

import (
	"log"
	"net/http"

	"github.com/joho/godotenv"
	"service_voiceai.resultspro.ng/config"
	"service_voiceai.resultspro.ng/db"
	"service_voiceai.resultspro.ng/handlers"
	"service_voiceai.resultspro.ng/middleware"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("Note: .env file not found, loading environment from system")
	}

	config.InitConfig()
	db.InitDB(config.DatabaseURL)

	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		handlers.JSONResponse(w, http.StatusOK, map[string]interface{}{
			"status":  "healthy",
			"service": "service_voiceai (Ofia Voice & Scholars Voice Engine)",
			"port":    config.Port,
		})
	})

	routes := map[string]http.HandlerFunc{
		"/api/v1/voice/agents":               handlers.HandleVoiceAgents,
		"/api/v1/voice/agents/":              handlers.HandleVoiceAgentByID,
		"/api/v1/voice/agents/seed-templates": handlers.HandleSeedVoiceTemplates,
		"/api/v1/voice/knowledge":            handlers.HandleVoiceKnowledge,
		"/api/v1/voice/knowledge/":           handlers.HandleVoiceKnowledgeByID,
		"/api/v1/voice/knowledge/sync":       handlers.HandleSyncVoiceKnowledge,
		"/api/v1/voice/campaigns":            handlers.HandleVoiceCampaigns,
		"/api/v1/voice/campaigns/dispatch":   handlers.HandleDispatchVoiceCampaign,
		"/api/v1/voice/sessions":             handlers.HandleListVoiceSessions,
		"/api/v1/voice/sessions/start":       handlers.HandleStartVoiceSession,
		"/api/v1/voice/sessions/turn":        handlers.HandleVoiceSessionTurn,
		"/api/v1/voice/sessions/end":         handlers.HandleEndVoiceSession,
		"/api/v1/voice/analytics":            handlers.HandleVoiceAnalytics,
		"/api/v1/voice/telephony/inbound":    handlers.HandleTelephonyInbound,
		"/api/v1/voice/voicebip/config":      handlers.HandleVoicebipConfig,
		"/api/v1/voice/voicebip/outbound":    handlers.HandleVoicebipOutbound,
		"/api/v1/voice/webhooks/voicebip":    handlers.HandleVoicebipWebhook,
		"/api/v1/voice/tools/":               handlers.HandleVoiceToolCall,
		"/api/v1/voice/phone-numbers":        handlers.HandleVoicePhoneNumbers,
		"/api/v1/voice/opt-outs":             handlers.HandleVoiceOptOuts,
		"/api/v1/voice/guardrails":           handlers.HandleVoiceGuardrails,
	}

	for path, h := range routes {
		mux.HandleFunc(path, middleware.RequireTenantAndOptionalAuth(h))
	}

	log.Printf("⚡ Voice AI Engine started on port :%s", config.Port)
	if err := http.ListenAndServe(":"+config.Port, middleware.EnableCORS(mux)); err != nil {
		log.Fatalf("Server failed to start: %v", err)
	}
}

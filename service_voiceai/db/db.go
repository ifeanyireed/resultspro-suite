package db

import (
	"database/sql"
	"log"
	"sync"
	"time"

	_ "github.com/lib/pq"
)

var (
	SQLDB *sql.DB
	Mem   = NewMemoryStore()
)

type VoiceAgent struct {
	ID                 string    `json:"id"`
	TenantID           string    `json:"tenant_id"`
	CampusID           string    `json:"campus_id"`
	ProductLine        string    `json:"product_line"` // SCHOLARS, OFIA
	TemplateType       string    `json:"template_type"`
	Name               string    `json:"name"`
	VoiceID            string    `json:"voice_id"`
	Language           string    `json:"language"`
	Greeting           string    `json:"greeting"`
	OperatingHoursJSON string    `json:"operating_hours_json"`
	EscalationNumber   string    `json:"escalation_number"`
	AllowedToolsJSON   string    `json:"allowed_tools_json"`
	IsActive           bool      `json:"is_active"`
	CreatedAt          time.Time `json:"created_at"`
	UpdatedAt          time.Time `json:"updated_at"`
}

type VoicePhoneNumber struct {
	ID             string    `json:"id"`
	TenantID       string    `json:"tenant_id"`
	CampusID       string    `json:"campus_id"`
	E164Number     string    `json:"e164_number"`
	Provider       string    `json:"provider"`
	InboundAgentID string    `json:"inbound_agent_id"`
	Status         string    `json:"status"`
	CreatedAt      time.Time `json:"created_at"`
}

type VoiceKnowledgeDoc struct {
	ID              string    `json:"id"`
	TenantID        string    `json:"tenant_id"`
	CampusID        string    `json:"campus_id"`
	AgentID         string    `json:"agent_id"`
	SourceType      string    `json:"source_type"` // UPLOAD, CAMPUSPRO_SYNC, NERDC_SYNC
	Title           string    `json:"title"`
	ContentBody     string    `json:"content_body"`
	ContentChecksum string    `json:"content_checksum"`
	EmbeddingStatus string    `json:"embedding_status"`
	CreatedAt       time.Time `json:"created_at"`
}

type VoiceCampaign struct {
	ID               string    `json:"id"`
	TenantID         string    `json:"tenant_id"`
	CampusID         string    `json:"campus_id"`
	AgentID          string    `json:"agent_id"`
	CampaignType     string    `json:"campaign_type"` // ADMISSIONS_FOLLOWUP, FEE_REMINDER, PARENT_EVENT
	TargetFilterJSON string    `json:"target_filter_json"`
	ScheduleAt       string    `json:"schedule_at"`
	QuietHoursJSON   string    `json:"quiet_hours_json"`
	Status           string    `json:"status"`
	MaxBudgetMinutes int       `json:"max_budget_minutes"`
	DispatchedCount  int       `json:"dispatched_count"`
	SkippedCount     int       `json:"skipped_count"`
	CreatedAt        time.Time `json:"created_at"`
}

type VoiceCallSession struct {
	ID                 string     `json:"id"`
	TenantID           string     `json:"tenant_id"`
	CampusID           string     `json:"campus_id"`
	AgentID            string     `json:"agent_id"`
	Channel            string     `json:"channel"` // PSTN_INBOUND, PSTN_OUTBOUND, WEBRTC_LEARNING, WEBRTC_ADMISSIONS
	CallerUserID       string     `json:"caller_user_id"`
	CallerRole         string     `json:"caller_role"`
	CallerPhoneHash    string     `json:"caller_phone_hash"`
	ExternalRefID      string     `json:"external_ref_id"`
	SubjectID          string     `json:"subject_id,omitempty"`
	TopicID            string     `json:"topic_id,omitempty"`
	ContentID          string     `json:"content_id,omitempty"`
	Mode               string     `json:"mode,omitempty"`
	DurationSec        int        `json:"duration_sec"`
	Outcome            string     `json:"outcome"`
	SummaryJSON        string     `json:"summary_json"`
	TranscriptJSON     string     `json:"transcript_json"`
	TranscriptStoreKey string     `json:"transcript_storage_key"`
	CostKobo           int64      `json:"cost_kobo"`
	EscalatedTo        string     `json:"escalated_to"`
	ParentVerified     bool       `json:"parent_verified"`
	CreatedAt          time.Time  `json:"created_at"`
	EndedAt            *time.Time `json:"ended_at,omitempty"`
}

type VoiceOptOut struct {
	ID         string    `json:"id"`
	TenantID   string    `json:"tenant_id"`
	PhoneHash  string    `json:"phone_hash"`
	Channel    string    `json:"channel"`
	OptedOutAt time.Time `json:"opted_out_at"`
	Reason     string    `json:"reason"`
}

type VoiceStudentGuardrail struct {
	ID                   string    `json:"id"`
	TenantID             string    `json:"tenant_id"`
	StudentID            string    `json:"student_id"`
	ParentConsentGranted bool      `json:"parent_consent_granted"`
	DailyMinuteCap       int       `json:"daily_minute_cap"`
	MinutesUsedToday     int       `json:"minutes_used_today"`
	LastResetDate        string    `json:"last_reset_date"`
	UpdatedAt            time.Time `json:"updated_at"`
}

type VoicebipConfig struct {
	TenantID            string    `json:"tenant_id"`
	CampusID            string    `json:"campus_id"`
	VoicebipAPIKey      string    `json:"voicebip_api_key,omitempty"`
	VoicebipAPISecret   string    `json:"voicebip_api_secret,omitempty"`
	VoicebipWorkspaceID string    `json:"voicebip_workspace_id"`
	VoicebipAgentID     string    `json:"voicebip_agent_id"`
	FromPhoneNumber     string    `json:"from_phone_number"`
	VoicebipSIPEndpoint string    `json:"voicebip_sip_endpoint"`
	UpdatedAt           time.Time `json:"updated_at"`
}

type MemoryStore struct {
	Mu              sync.RWMutex
	Agents          map[string]VoiceAgent
	Numbers         map[string]VoicePhoneNumber
	Docs            map[string]VoiceKnowledgeDoc
	Campaigns       map[string]VoiceCampaign
	Sessions        map[string]VoiceCallSession
	OptOuts         map[string]VoiceOptOut
	Guardrails      map[string]VoiceStudentGuardrail
	ProviderConfigs map[string]VoicebipConfig
	WebhookDedup    map[string]time.Time
}

func NewMemoryStore() *MemoryStore {
	return &MemoryStore{
		Agents:          make(map[string]VoiceAgent),
		Numbers:         make(map[string]VoicePhoneNumber),
		Docs:            make(map[string]VoiceKnowledgeDoc),
		Campaigns:       make(map[string]VoiceCampaign),
		Sessions:        make(map[string]VoiceCallSession),
		OptOuts:         make(map[string]VoiceOptOut),
		Guardrails:      make(map[string]VoiceStudentGuardrail),
		ProviderConfigs: make(map[string]VoicebipConfig),
		WebhookDedup:    make(map[string]time.Time),
	}
}

func InitDB(dsn string) {
	if dsn == "" {
		log.Println("ℹ️ [service_voiceai] DATABASE_URL not set; running with in-memory store")
		return
	}

	db, err := sql.Open("postgres", dsn)
	if err != nil {
		log.Printf("⚠️ [service_voiceai] Postgres open error: %v", err)
		return
	}
	db.SetMaxOpenConns(5)
	db.SetMaxIdleConns(5)
	db.SetConnMaxLifetime(time.Hour)

	if err := db.Ping(); err != nil {
		log.Printf("⚠️ [service_voiceai] Postgres ping warning: %v", err)
	} else {
		log.Println("⚡ [service_voiceai] Connected to Neon Postgres")
	}

	SQLDB = db
	initSchema()
}

func initSchema() {
	if SQLDB == nil {
		return
	}
	stmts := []string{
		`CREATE TABLE IF NOT EXISTS voice_agents (
			id VARCHAR(191) PRIMARY KEY,
			tenant_id VARCHAR(191) NOT NULL,
			campus_id VARCHAR(191) DEFAULT '',
			product_line VARCHAR(32) DEFAULT 'SCHOLARS',
			template_type VARCHAR(64) NOT NULL,
			name VARCHAR(255) NOT NULL,
			voice_id VARCHAR(128) DEFAULT 'nigerian-female-warm',
			language VARCHAR(64) DEFAULT 'en-NG',
			greeting TEXT NOT NULL,
			operating_hours_json TEXT DEFAULT '{}',
			escalation_number VARCHAR(64) DEFAULT '',
			allowed_tools_json TEXT DEFAULT '[]',
			is_active BOOLEAN DEFAULT TRUE,
			created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
		);`,
		`CREATE INDEX IF NOT EXISTS idx_voice_agents_tenant ON voice_agents(tenant_id, campus_id);`,
		`CREATE TABLE IF NOT EXISTS voice_phone_numbers (
			id VARCHAR(191) PRIMARY KEY,
			tenant_id VARCHAR(191) NOT NULL,
			campus_id VARCHAR(191) DEFAULT '',
			e164_number VARCHAR(64) NOT NULL,
			provider VARCHAR(64) DEFAULT 'SIP_NG',
			inbound_agent_id VARCHAR(191) DEFAULT '',
			status VARCHAR(32) DEFAULT 'ACTIVE',
			created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
		);`,
		`CREATE INDEX IF NOT EXISTS idx_voice_numbers_tenant ON voice_phone_numbers(tenant_id, e164_number);`,
		`CREATE TABLE IF NOT EXISTS voice_knowledge_docs (
			id VARCHAR(191) PRIMARY KEY,
			tenant_id VARCHAR(191) NOT NULL,
			campus_id VARCHAR(191) DEFAULT '',
			agent_id VARCHAR(191) DEFAULT '',
			source_type VARCHAR(64) DEFAULT 'UPLOAD',
			title VARCHAR(255) NOT NULL,
			content_body TEXT NOT NULL,
			content_checksum VARCHAR(128) DEFAULT '',
			embedding_status VARCHAR(32) DEFAULT 'READY',
			created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
		);`,
		`CREATE INDEX IF NOT EXISTS idx_voice_docs_tenant ON voice_knowledge_docs(tenant_id, agent_id);`,
		`CREATE TABLE IF NOT EXISTS voice_campaigns (
			id VARCHAR(191) PRIMARY KEY,
			tenant_id VARCHAR(191) NOT NULL,
			campus_id VARCHAR(191) DEFAULT '',
			agent_id VARCHAR(191) NOT NULL,
			campaign_type VARCHAR(64) NOT NULL,
			target_filter_json TEXT DEFAULT '{}',
			schedule_at VARCHAR(64) DEFAULT '',
			quiet_hours_json TEXT DEFAULT '{"start":8,"end":19,"tz":"Africa/Lagos"}',
			status VARCHAR(32) DEFAULT 'DRAFT',
			max_budget_minutes INTEGER DEFAULT 100,
			dispatched_count INTEGER DEFAULT 0,
			skipped_count INTEGER DEFAULT 0,
			created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
		);`,
		`CREATE INDEX IF NOT EXISTS idx_voice_campaigns_tenant ON voice_campaigns(tenant_id, status);`,
		`CREATE TABLE IF NOT EXISTS voice_call_sessions (
			id VARCHAR(191) PRIMARY KEY,
			tenant_id VARCHAR(191) NOT NULL,
			campus_id VARCHAR(191) DEFAULT '',
			agent_id VARCHAR(191) NOT NULL,
			channel VARCHAR(64) NOT NULL,
			caller_user_id VARCHAR(191) DEFAULT '',
			caller_role VARCHAR(64) DEFAULT '',
			caller_phone_hash VARCHAR(128) DEFAULT '',
			external_ref_id VARCHAR(191) DEFAULT '',
			subject_id VARCHAR(191) DEFAULT '',
			topic_id VARCHAR(191) DEFAULT '',
			content_id VARCHAR(191) DEFAULT '',
			mode VARCHAR(64) DEFAULT '',
			duration_sec INTEGER DEFAULT 0,
			outcome VARCHAR(64) DEFAULT 'IN_PROGRESS',
			summary_json TEXT DEFAULT '{}',
			transcript_json TEXT DEFAULT '[]',
			transcript_storage_key VARCHAR(255) DEFAULT '',
			cost_kobo BIGINT DEFAULT 0,
			escalated_to VARCHAR(64) DEFAULT '',
			parent_verified BOOLEAN DEFAULT FALSE,
			created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
			ended_at TIMESTAMP NULL
		);`,
		`CREATE INDEX IF NOT EXISTS idx_voice_sessions_tenant ON voice_call_sessions(tenant_id, created_at DESC);`,
		`CREATE TABLE IF NOT EXISTS voice_opt_outs (
			id VARCHAR(191) PRIMARY KEY,
			tenant_id VARCHAR(191) NOT NULL,
			phone_hash VARCHAR(128) NOT NULL,
			channel VARCHAR(64) DEFAULT 'ALL',
			opted_out_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
			reason VARCHAR(255) DEFAULT ''
		);`,
		`CREATE UNIQUE INDEX IF NOT EXISTS idx_voice_optout_unique ON voice_opt_outs(tenant_id, phone_hash);`,
		`CREATE TABLE IF NOT EXISTS voice_student_guardrails (
			id VARCHAR(191) PRIMARY KEY,
			tenant_id VARCHAR(191) NOT NULL,
			student_id VARCHAR(191) NOT NULL,
			parent_consent_granted BOOLEAN DEFAULT TRUE,
			daily_minute_cap INTEGER DEFAULT 20,
			minutes_used_today INTEGER DEFAULT 0,
			last_reset_date VARCHAR(32) DEFAULT '',
			updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
		);`,
		`CREATE UNIQUE INDEX IF NOT EXISTS idx_voice_guardrails_unique ON voice_student_guardrails(tenant_id, student_id);`,
		`CREATE TABLE IF NOT EXISTS voice_provider_configs (
			tenant_id VARCHAR(191) PRIMARY KEY,
			campus_id VARCHAR(191) DEFAULT '',
			voicebip_api_key TEXT DEFAULT '',
			voicebip_api_secret TEXT DEFAULT '',
			voicebip_workspace_id VARCHAR(191) DEFAULT '',
			voicebip_agent_id VARCHAR(191) DEFAULT '',
			from_phone_number VARCHAR(64) DEFAULT '',
			voicebip_sip_endpoint VARCHAR(191) DEFAULT 'sip.voicebip.com:5060',
			updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
		);`,
	}

	for _, s := range stmts {
		if _, err := SQLDB.Exec(s); err != nil {
			log.Printf("⚠️ [service_voiceai] schema init warning: %v", err)
		}
	}
}

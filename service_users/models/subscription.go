package models

import "time"

type UserSubscription struct {
	ID        string     `json:"id"`
	UserID    string     `json:"user_id"`
	Type      string     `json:"type"` // FAMILY, AGENT
	Tier      string     `json:"tier"` // BASIC, PRO, PREMIUM
	Status    string     `json:"status"` // ACTIVE, EXPIRED, CANCELLED
	ExpiresAt *time.Time `json:"expires_at"`
	CreatedAt time.Time  `json:"created_at"`
	UpdatedAt time.Time  `json:"updated_at"`
}

type TenantSubscriptionInfo struct {
	TenantID         string     `json:"tenant_id"`
	PlanName         string     `json:"plan_name"`
	Status           string     `json:"status"` // ACTIVE, EXPIRED, TRIAL
	ExpiresAt        *time.Time `json:"expires_at,omitempty"`
	MaxStudents      int        `json:"max_students"`
	MaxTeachers      int        `json:"max_teachers"`
	MaxResults       int        `json:"max_results_per_term"`
	MaxCampuses      int        `json:"max_campuses"`
	MonthlyAICredits int        `json:"monthly_ai_credits"`
	Features         []string   `json:"features"`
}

type PlanLimits struct {
	MaxStudents       int      `json:"max_students"`
	MaxTeachers       int      `json:"max_teachers"`
	MaxResultsPerTerm int      `json:"max_results_per_term"`
	MaxCampuses       int      `json:"max_campuses"`
	MonthlyAICredits  int      `json:"monthly_ai_credits"`
	StorageGB         int      `json:"storage_gb"`
	MaxFileSizeMB     int      `json:"max_file_size_mb"`
	Features          []string `json:"features"`
}

type ResourceUsage struct {
	Used      int  `json:"used"`
	Limit     int  `json:"limit"`
	IsAtLimit bool `json:"is_at_limit"`
}

type SubscriptionUsageReport struct {
	Plan             string        `json:"plan"`
	FreeAllowance    int           `json:"free_allowance"`
	BillableStudents int           `json:"billable_students"`
	Students         ResourceUsage `json:"students"`
	Teachers         ResourceUsage `json:"teachers"`
	Campuses         ResourceUsage `json:"campuses"`
	Results          ResourceUsage `json:"results"`
	AICredits        ResourceUsage `json:"ai_credits"`
}

type SubscriptionCheckResponse struct {
	Success bool                     `json:"success"`
	Message string                   `json:"message,omitempty"`
	Usage   *SubscriptionUsageReport `json:"usage,omitempty"`
}

type Plan struct {
	ID                string    `json:"id"`
	Name              string    `json:"name"` // Free, Pro, Enterprise
	AppModule         string    `json:"app_module"` // scholars_ng, Family, Agent, ExamsPRO
	Category          string    `json:"category"` // For landing page grouping (School, Family, Agent)
	MonthlyPrice      float64   `json:"monthly_price"`
	AnnualPrice       float64   `json:"annual_price"`
	Period            string    `json:"period"` // 'per month', 'forever'
	Currency          string    `json:"currency"` // NGN, USD
	MaxStudents       int       `json:"max_students"`
	MaxTeachers       int       `json:"max_teachers"`
	MaxResultsPerTerm int       `json:"max_results_per_term"`
	MaxCampuses       int       `json:"max_campuses"`
	MonthlyAICredits  int       `json:"monthly_ai_credits"`
	StorageGB         int       `json:"storage_gb"`
	Features          string    `json:"features"` // JSON array of features
	CtaText           string    `json:"ctaText"`
	RedirectURL       string    `json:"redirect_url"`
	Highlight         bool      `json:"highlight"`
	AccessLevel       string    `json:"accessLevel"` // e.g. PREMIUM, ICAN_FULL
	IsActive          bool      `json:"is_active"`
	CreatedAt         time.Time `json:"created_at"`
}

type Invoice struct {
	ID            string     `json:"id"`
	TenantID      string     `json:"tenant_id"`
	PlanID        string     `json:"plan_id"`
	PlanName      string     `json:"plan_name"`
	InvoiceNumber string     `json:"invoice_number"`
	Amount        float64    `json:"amount"`
	Currency      string     `json:"currency"`
	Status        string     `json:"status"` // PENDING, PAID, FAILED, CANCELLED
	BillingCycle  string     `json:"billing_cycle"` // MONTHLY, ANNUAL, TERMLY
	DueDate       time.Time  `json:"due_date"`
	PaidAt        *time.Time `json:"paid_at,omitempty"`
	CreatedAt     time.Time  `json:"created_at"`
}

type PaymentTransaction struct {
	ID            string     `json:"id"`
	InvoiceID     string     `json:"invoice_id"`
	TenantID      string     `json:"tenant_id"`
	Amount        float64    `json:"amount"`
	Currency      string     `json:"currency"`
	PaymentMethod string     `json:"payment_method"` // PAYSTACK, STRIPE, FLUTTERWAVE, BANK_TRANSFER
	Reference     string     `json:"reference"`
	Status        string     `json:"status"` // PENDING, SUCCESSFUL, FAILED
	PaidAt        *time.Time `json:"paid_at,omitempty"`
	CreatedAt     time.Time  `json:"created_at"`
}

type DiscountLink struct {
	ID                 string    `json:"id" gorm:"primaryKey"`
	Code               string    `json:"code" gorm:"uniqueIndex"`
	PlanID             string    `json:"plan_id"`
	DiscountPercentage float64   `json:"discount_percentage"`
	MaxUses            int       `json:"max_uses"`
	Uses               int       `json:"uses"`
	ExpiresAt          *time.Time `json:"expires_at"`
	PreAssignedEmails  string    `json:"pre_assigned_emails" gorm:"type:text"`
	ValidityDays       int       `json:"validity_days"`
	IsActive           bool      `json:"is_active"`
	CreatedAt          time.Time `json:"created_at"`
	UpdatedAt          time.Time `json:"updated_at"`
}

// TenantAICredit tracks monthly AI credit allowances & top-ups per tenant for ResultsPRO AI features.
type TenantAICredit struct {
	TenantID         string    `json:"tenant_id" gorm:"primaryKey;size:191"`
	MonthlyAllowance int       `json:"monthly_allowance"`
	CreditsUsed      int       `json:"credits_used"`
	BonusCredits     int       `json:"bonus_credits"`
	CycleStart       time.Time `json:"cycle_start"`
	CycleEnd         time.Time `json:"cycle_end"`
	UpdatedAt        time.Time `json:"updated_at"`
}

func (TenantAICredit) TableName() string { return "tenant_ai_credits" }

// SuitePackEntitlement unifies ClassroomPRO Study Pack and PuzzlePRO World Pack licenses
// across single-student purchases and time-boxed school/family group purchases.
type SuitePackEntitlement struct {
	ID            string     `json:"id" gorm:"primaryKey;size:191"`
	AppModule     string     `json:"app_module" gorm:"size:64;index"` // ClassroomPRO, PuzzlePRO
	PackID        string     `json:"pack_id" gorm:"size:191;index"`   // Study Pack ID or PuzzlePRO World ID
	Scope         string     `json:"scope" gorm:"size:32;index"`      // SINGLE, GROUP
	StudentID     string     `json:"student_id,omitempty" gorm:"size:191;index"`
	TenantID      string     `json:"tenant_id,omitempty" gorm:"size:191;index"`
	FamilyID      string     `json:"family_id,omitempty" gorm:"size:191;index"`
	BuyerUserID   string     `json:"buyer_user_id" gorm:"size:191"`
	GrantSource   string     `json:"grant_source" gorm:"size:32"` // INDIVIDUAL_PURCHASE, PARENT_PURCHASE, SCHOOL_BULK, FAMILY_GROUP
	Status        string     `json:"status" gorm:"size:32"`       // ACTIVE, EXPIRED, REVOKED
	ValidFrom     time.Time  `json:"valid_from"`
	ValidUntil    *time.Time `json:"valid_until,omitempty"` // nil = perpetual (single), set = allotted window (group)
	PaymentRef    string     `json:"payment_ref,omitempty" gorm:"size:191"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}

func (SuitePackEntitlement) TableName() string { return "suite_pack_entitlements" }

// TenantVoiceWallet tracks per-tenant Voice AI minute allowances, top-ups, and module flags.
type TenantVoiceWallet struct {
	TenantID              string    `json:"tenant_id" gorm:"primaryKey;size:191"`
	PlanTier              string    `json:"plan_tier" gorm:"size:64"` // VOICE_STARTER, VOICE_BUSINESS, VOICE_PROFESSIONAL, VOICE_ENTERPRISE, VOICE_EDUCATION, VOICE_LEARNING, VOICE_BUNDLE
	VoiceEducationEnabled bool      `json:"voice_education_enabled"`
	VoiceLearningEnabled  bool      `json:"voice_learning_enabled"`
	SetupFeePaid          bool      `json:"setup_fee_paid"`
	MonthlyIncludedMins   int       `json:"monthly_included_minutes" gorm:"column:monthly_included_minutes"`
	MinutesUsed           int       `json:"minutes_used"`
	TopupMinutes          int       `json:"topup_minutes"`
	HardCapEnabled        bool      `json:"hard_cap_enabled"`
	CycleStart            time.Time `json:"cycle_start"`
	CycleEnd              time.Time `json:"cycle_end"`
	UpdatedAt             time.Time `json:"updated_at"`
}

func (TenantVoiceWallet) TableName() string { return "tenant_voice_wallets" }

// VoiceUsageLedger provides an idempotent audit trail of Voice AI minutes consumed per call session.
type VoiceUsageLedger struct {
	ID              string    `json:"id" gorm:"primaryKey;size:191"`
	TenantID        string    `json:"tenant_id" gorm:"size:191;index"`
	CampusID        string    `json:"campus_id,omitempty" gorm:"size:191"`
	CallSessionID   string    `json:"call_session_id" gorm:"size:191;index"`
	Channel         string    `json:"channel" gorm:"size:64"` // PSTN_INBOUND, PSTN_OUTBOUND, WEBRTC_LEARNING, WEBRTC_ADMISSIONS
	DurationSeconds int       `json:"duration_seconds"`
	BillableMinutes int       `json:"billable_minutes"`
	ProviderCostKobo int64    `json:"provider_cost_kobo"`
	IdempotencyKey  string    `json:"idempotency_key" gorm:"size:191;uniqueIndex"`
	CreatedAt       time.Time `json:"created_at"`
}

func (VoiceUsageLedger) TableName() string { return "voice_usage_ledger" }

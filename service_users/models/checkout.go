package models

import "time"

// PaymentIntent is the single authoritative record for every central checkout session in service_users.
type PaymentIntent struct {
	ID                 string     `gorm:"primaryKey;size:64" json:"id"`
	Reference          string     `gorm:"uniqueIndex;size:128;not null" json:"reference"`
	IdempotencyKey     string     `gorm:"index;size:128" json:"idempotency_key,omitempty"`
	AppModule          string     `gorm:"index;size:64;not null" json:"app_module"`
	PaymentType        string     `gorm:"size:64;not null" json:"payment_type"`
	TenantID           string     `gorm:"index;size:191" json:"tenant_id,omitempty"`
	UserID             string     `gorm:"index;size:191" json:"user_id,omitempty"`
	PayerEmail         string     `gorm:"size:255" json:"payer_email"`
	ResourceID         string     `gorm:"size:191" json:"resource_id"`
	BillingCycle       string     `gorm:"size:32;default:'monthly'" json:"billing_cycle"`
	DiscountCode       string     `gorm:"size:64" json:"discount_code,omitempty"`
	SettlementMode     string     `gorm:"size:32;default:'platform'" json:"settlement_mode"`
	SubaccountCode     string     `gorm:"size:128" json:"subaccount_code,omitempty"`
	BaseAmountKobo     int64      `json:"base_amount_kobo"`
	DiscountKobo       int64      `json:"discount_kobo"`
	VatKobo            int64      `json:"vat_kobo"`
	GatewayFeeKobo     int64      `json:"gateway_fee_kobo"`
	PlatformFeeKobo    int64      `json:"platform_fee_kobo"`
	TotalAmountKobo    int64      `json:"total_amount_kobo"`
	Currency           string     `gorm:"size:10;default:'NGN'" json:"currency"`
	Provider           string     `gorm:"size:32;default:'paystack'" json:"provider"`
	ProviderAccessCode string     `gorm:"size:128" json:"provider_access_code,omitempty"`
	CheckoutURL        string     `gorm:"size:512" json:"checkout_url,omitempty"`
	CallbackURL        string     `gorm:"size:512" json:"callback_url,omitempty"`
	AuthorizationCode  string     `gorm:"size:128" json:"authorization_code,omitempty"`
	Status             string     `gorm:"index;size:32;default:'pending'" json:"status"`
	FulfillmentStatus  string     `gorm:"index;size:32;default:'pending'" json:"fulfillment_status"`
	MetadataJSON       string     `gorm:"type:text" json:"metadata_json,omitempty"`
	PaidAt             *time.Time `json:"paid_at,omitempty"`
	CreatedAt          time.Time  `json:"created_at"`
	UpdatedAt          time.Time  `json:"updated_at"`
}

func (PaymentIntent) TableName() string { return "payment_intents" }

// PaymentOutboxEvent guarantees at-least-once delivery of settlement callbacks to specialist microservices.
type PaymentOutboxEvent struct {
	ID              string     `gorm:"primaryKey;size:64" json:"id"`
	PaymentIntentID string     `gorm:"index;size:64;not null" json:"payment_intent_id"`
	Reference       string     `gorm:"index;size:128;not null" json:"reference"`
	EventType       string     `gorm:"size:64;not null" json:"event_type"`
	TargetService   string     `gorm:"size:64;not null" json:"target_service"`
	TargetURL       string     `gorm:"size:512;not null" json:"target_url"`
	PayloadJSON     string     `gorm:"type:text;not null" json:"payload_json"`
	Status          string     `gorm:"index;size:32;default:'pending'" json:"status"`
	Attempts        int        `gorm:"default:0" json:"attempts"`
	MaxAttempts     int        `gorm:"default:5" json:"max_attempts"`
	LastError       string     `gorm:"type:text" json:"last_error,omitempty"`
	NextRetryAt     time.Time  `gorm:"index" json:"next_retry_at"`
	DeliveredAt     *time.Time `json:"delivered_at,omitempty"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}

func (PaymentOutboxEvent) TableName() string { return "payment_outbox_events" }

// PaymentLedgerEntry is an immutable financial audit entry for platform reconciliation and refunds.
type PaymentLedgerEntry struct {
	ID                   string    `gorm:"primaryKey;size:64" json:"id"`
	PaymentIntentID      string    `gorm:"index;size:64;not null" json:"payment_intent_id"`
	Reference            string    `gorm:"index;size:128;not null" json:"reference"`
	TenantID             string    `gorm:"index;size:191" json:"tenant_id,omitempty"`
	AppModule            string    `gorm:"size:64;not null" json:"app_module"`
	EntryType            string    `gorm:"size:32;not null" json:"entry_type"`
	GrossKobo            int64     `json:"gross_kobo"`
	VatKobo              int64     `json:"vat_kobo"`
	GatewayFeeKobo       int64     `json:"gateway_fee_kobo"`
	PlatformRevenueKobo  int64     `json:"platform_revenue_kobo"`
	TenantSettlementKobo int64     `json:"tenant_settlement_kobo"`
	Currency             string    `gorm:"size:10;default:'NGN'" json:"currency"`
	CreatedAt            time.Time `json:"created_at"`
}

func (PaymentLedgerEntry) TableName() string { return "payment_ledger_entries" }

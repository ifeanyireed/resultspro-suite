package models

import (
	"time"

	"gorm.io/gorm"
)

// Notification represents an in-app notification for a user across ResultsPRO services.
type Notification struct {
	TenantID  *string        `gorm:"size:64;index" json:"tenant_id"`
	ID        string         `gorm:"primaryKey;type:varchar(191)" json:"id"`
	UserID    string         `gorm:"index" json:"userId"`
	Title     string         `json:"title"`
	Message   string         `json:"message"`
	Type      string         `gorm:"default:'info'" json:"type"`
	IsRead    bool           `gorm:"default:false" json:"isRead"`
	Metadata  *string        `json:"metadata"`
	CreatedAt time.Time      `json:"createdAt"`
	UpdatedAt time.Time      `json:"updatedAt"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`
}

// NotificationLog records delivered or attempted notifications for auditing.
type NotificationLog struct {
	TenantID    *string    `gorm:"size:64;index" json:"tenant_id"`
	ID          string     `gorm:"primaryKey;type:varchar(191)" json:"id"`
	UserID      *string    `gorm:"index" json:"userId"`
	Title       string     `json:"title"`
	Message     string     `json:"message"`
	Type        string     `json:"type"`
	Route       string     `json:"route"`
	Status      string     `json:"status"`
	Error       *string    `json:"error,omitempty"`
	ScheduledAt *time.Time `json:"scheduledAt"`
	CreatedAt   time.Time  `json:"createdAt"`
}

// NotificationCampaign represents an admin broadcast or targeted notification campaign.
type NotificationCampaign struct {
	TenantID     *string    `gorm:"size:64;index" json:"tenant_id"`
	ID           string     `gorm:"primaryKey;type:varchar(191)" json:"id"`
	Title        string     `json:"title"`
	Message      string     `json:"message"`
	Type         string     `json:"type"`
	Route        string     `json:"route"`
	Target       string     `json:"target"` // all, pro, free, individual, exam
	TargetValue  *string    `json:"targetValue"`
	TargetExamID *int       `json:"targetExamId"`
	IsPopup      bool       `gorm:"default:false" json:"isPopup"`
	DisplayPages *string    `json:"displayPages"`
	Status       string     `gorm:"default:'pending'" json:"status"`
	ScheduledAt  *time.Time `json:"scheduledAt"`
	CreatedAt    time.Time  `json:"createdAt"`
	UpdatedAt    time.Time  `json:"updatedAt"`
}

// PopupNotification represents an active banner/modal announcement.
type PopupNotification struct {
	TenantID     *string        `gorm:"size:64;index" json:"tenant_id"`
	ID           string         `gorm:"primaryKey;type:varchar(191)" json:"id"`
	Title        string         `json:"title"`
	Message      string         `json:"message"`
	Type         string         `json:"type"`
	DisplayPages string         `json:"displayPages"`
	TargetExamID *int           `json:"targetExamId"`
	IsActive     bool           `gorm:"default:true" json:"isActive"`
	StartTime    *time.Time     `json:"startTime"`
	EndTime      *time.Time     `json:"endTime"`
	CreatedAt    time.Time      `json:"createdAt"`
	UpdatedAt    time.Time      `json:"updatedAt"`
	DeletedAt    gorm.DeletedAt `gorm:"index" json:"-"`
}

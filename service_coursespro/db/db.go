package db

import (
	"github.com/gin-gonic/gin"

	"log"
	"os"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	"service_coursespro/models"
)

var DB *gorm.DB

func InitDB() {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		log.Println("⚠️ [service_coursespro] DATABASE_URL is not set")
		return
	}

	var err error
	DB, err = gorm.Open(postgres.New(postgres.Config{
		DSN:                  dsn,
		PreferSimpleProtocol: true,
	}), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Warn),
	})
	if err != nil {
		log.Printf("GORM open warning: %v", err)
		return
	}

	sqlDB, err := DB.DB()
	if err == nil {
		sqlDB.SetMaxOpenConns(5)
		sqlDB.SetMaxIdleConns(5)
		sqlDB.SetConnMaxLifetime(time.Hour)
	}

	// Auto-migrate CoursesPRO tables
	_ = DB.AutoMigrate(
		&models.TenantSettings{},
		&models.Program{},
		&models.Cohort{},
		&models.CohortMentor{},
		&models.Enrollment{},
		&models.CohortResource{},
		&models.CohortEvent{},
		&models.EventRSVP{},
		&models.PaymentMethod{},
		&models.JourneyStage{},
		&models.JourneyModule{},
		&models.ModuleProgress{},
		&models.ProjectSubmission{},
		&models.BlockSubmission{},
		&models.PeerPairing{},
		&models.PresenceSession{},
		&models.PublicPortfolio{},
		&models.Quiz{},
		&models.QuizQuestion{},
		&models.AIJob{},
		&models.MentorProfile{},
		&models.StoreProduct{},
		&models.WorkspaceTask{},
		&models.WorkspaceComment{},
		&models.WorkspaceAttachment{},
		&models.Conversation{},
		&models.ConversationParticipant{},
		&models.Message{},
		&models.Achievement{},
		&models.UserAchievement{},
		&models.MentorApplication{},
		&models.MentorPayoutRequest{},
		&models.MediaAsset{},
	)

	log.Println("CoursesPRO connected to MySQL with GORM successfully")
}

// WithTenant safely scopes the GORM DB instance to the current request's Tenant ID
func WithTenant(c *gin.Context) *gorm.DB {
	tenantID, exists := c.Get("tenant_id")
	if exists && tenantID != nil && tenantID.(string) != "" {
		return DB.Where("tenant_id = ?", tenantID.(string))
	}
	// Fallback to prevent data leakage if tenant_id is missing
	return DB.Where("1 = 0")
}

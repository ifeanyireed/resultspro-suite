package db

import (
	"github.com/gin-gonic/gin"

	"log"
	"os"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	"service_classroompro/models"
)

var DB *gorm.DB

func InitDB() {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		log.Println("⚠️ [service_classroompro] DATABASE_URL is not set")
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

	// Only run GORM AutoMigrate when explicitly enabled to avoid blocking serverless cold starts
	if os.Getenv("RUN_AUTO_MIGRATE") == "true" {
		go func(gdb *gorm.DB) {
			if err := gdb.AutoMigrate(
				&models.Note{},
				&models.VideoLesson{},
				&models.Quiz{},
				&models.QuizAttempt{},
				&models.Flashcard{},
				&models.FlashcardProgress{},
				&models.Bookmark{},
				&models.GamificationProfile{},
				&models.StudySession{},
				&models.CurriculumTopic{},
				&models.LessonVersion{},
				&models.PackageManifest{},
				&models.OfflineSyncOperation{},
				&models.StudentLessonProgress{},
				&models.StudyPack{},
				&models.PackExam{},
				&models.PackBadge{},
				&models.StudentPackBadge{},
				&models.StudyPackItem{},
				&models.StudyPackVersion{},
				&models.PackOrder{},
				&models.PackEntitlement{},
				&models.PackDownload{},
				&models.VoiceLearningSession{},
				&models.VoiceLearningGuardrail{},
			); err != nil {
				log.Printf("ClassroomPRO AutoMigrate warning: %v", err)
			}
		}(DB)
	}

	log.Println("ClassroomPRO connected to PostgreSQL with GORM successfully")
}

// WithTenant safely scopes the GORM DB instance to the current request's Tenant ID
func WithTenant(c *gin.Context) *gorm.DB {
	if DB == nil {
		return nil
	}
	tenantID, exists := c.Get("tenant_id")
	if exists && tenantID != "" {
		return DB.Where("tenant_id = ?", tenantID)
	}
	return DB
}

package main

import (
	"log"
	"net/http"
	"os"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"service_tutorspro/db"
	"service_tutorspro/handlers"
	"service_tutorspro/middleware"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Printf("Note: .env file not found, using system environment variables")
	}

	db.InitDB()
	db.InitRedis()

	h := handlers.NewHandler()
	r := gin.Default()

	r.Use(cors.New(cors.Config{
		AllowOriginFunc: func(origin string) bool {
			return true // allow any origin
		},
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization", "X-App-ID", "X-App-Secret", "X-Tenant-ID", "x-tenant-id", "X-Tenant-Slug", "x-tenant-slug", "X-Tenant-Domain", "x-tenant-domain"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
	}))

	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok", "service": "service_tutorspro"})
	})

	// Public Routes
	r.GET("/api/public/tutors", h.GetPublicTutors)

	// Protected Routes
	protected := r.Group("/api")
	protected.Use(middleware.AuthMiddleware())
	{
		// Tutor Onboarding & Profile
		protected.POST("/tutor/onboarding", h.TutorOnboarding)
		protected.POST("/v1/tutor/onboarding", h.TutorOnboarding)

		// Tutor Sessions, Earnings & Availability
		protected.GET("/tutor/sessions", h.GetBookings)
		protected.GET("/tutor/earnings", h.GetTutorEarnings)
		protected.GET("/tutor/availability", h.GetTutorAvailability)
		protected.POST("/tutor/availability", h.UpdateTutorAvailability)

		// Bookings
		protected.POST("/bookings", h.CreateBooking)
		protected.GET("/bookings", h.GetBookings)

		// Entitlements (service_users)
		protected.GET("/entitlements/check", h.CheckEntitlement)

		// Lesson Quality & Student Progress Assessment
		protected.POST("/lessons/assessment", h.SubmitLessonAssessment)
		protected.GET("/lessons/assessments", h.GetLessonAssessments)
		protected.POST("/lessons/experience", h.SubmitStudentExperience)

		// Reviews
		protected.POST("/reviews", h.CreateReview)

		// Payouts
		protected.POST("/tutor/payouts", h.RequestPayout)

		// Admin
		protected.GET("/admin/tutors", h.AdminGetTutors)
		protected.GET("/admin/bookings", h.AdminGetBookings)
		protected.GET("/admin/payouts", h.AdminGetPayouts)
		protected.GET("/admin/lqa-report", h.GetAdminLQAReport)
	}

	r.POST("/api/internal/payments/settled", h.HandleInternalPaymentSettled)
	r.POST("/api/internal/reminders/dispatch", h.HandleInternalTutorRemindersDispatch)

	handlers.StartTutorRemindersWorker()

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("TutorsPRO service starting on port %s...", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatalf("Server failed to start: %v", err)
	}
}

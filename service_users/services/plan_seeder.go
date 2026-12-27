package services

import (
	"encoding/json"
	"log"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"service_users.resultspro.ng/models"
)

type CanonicalSeedPlan struct {
	Name             string
	AppModule        string
	Category         string
	Price            float64
	AnnualPrice      float64
	Period           string
	Currency         string
	MaxStudents      int
	MaxTeachers      int
	MaxCampuses      int
	MonthlyAICredits int
	StorageGB        int
	Features         []string
	CtaText          string
	RedirectURL      string
	Highlight        bool
	AccessLevel      string
}

// CanonicalPlans returns the 6-plan catalog (+ free commission-based Agents & pay-as-you-go add-ons).
func CanonicalPlans() []CanonicalSeedPlan {
	return []CanonicalSeedPlan{
		{
			Name:             "FREE",
			AppModule:        "suite",
			Category:         "School",
			Price:            0,
			AnnualPrice:      0,
			Period:           "forever",
			Currency:         "NGN",
			MaxStudents:      500,
			MaxTeachers:      50,
			MaxCampuses:      1,
			MonthlyAICredits: 100,
			StorageGB:        5,
			Features: []string{
				"Up to 500 Active Students (1 Campus) or 1 Family Ward",
				"CampusPRO Core + ResultsPRO Core (CA1/CA2, Broadsheets & Report Cards)",
				"ScholarsNG Mobile App + PuzzlePRO World 1 Preview",
				"100 Monthly AI Credits per Tenant",
				"Scratch Cards, Coin Packs & Tutor Sessions Purchased Pay-As-You-Go",
			},
			CtaText:     "Start Free",
			RedirectURL: "/onboard/school",
			Highlight:   false,
			AccessLevel: "FREE",
		},
		{
			Name:             "FAMILY PLUS",
			AppModule:        "suite",
			Category:         "Family",
			Price:            5000,
			AnnualPrice:      50000,
			Period:           "per month",
			Currency:         "NGN",
			MaxStudents:      5,
			MaxTeachers:      0,
			MaxCampuses:      1,
			MonthlyAICredits: 100,
			StorageGB:        5,
			Features: []string{
				"Up to 5 Children / Wards under One Family Account",
				"PuzzlePRO Full Access (All 6 Worlds / 636 Quests, Ad-Free Studio)",
				"ClassroomPRO Study Packs, Offline Sync & AI Voice Tutor",
				"ExamsPRO Premium + ICAN Prep Access",
				"Parent AI Result Interpreter & Unified Progress Reports",
			},
			CtaText:     "Choose Family Plus",
			RedirectURL: "/onboard/parent",
			Highlight:   true,
			AccessLevel: "FAMILY_PLUS",
		},
		{
			Name:             "SCHOOL PRO",
			AppModule:        "suite",
			Category:         "School",
			Price:            65000,
			AnnualPrice:      156000,
			Period:           "per term",
			Currency:         "NGN",
			MaxStudents:      2000,
			MaxTeachers:      300,
			MaxCampuses:      1,
			MonthlyAICredits: 1000,
			StorageGB:        25,
			Features: []string{
				"501–2,000 Active Students & 300 Teachers (1 Campus)",
				"Full 21-Module CampusPRO ERP (Bursary, HR/Payroll, Timetable, Library & Fleet)",
				"ResultsPRO AI OCR, Audit & Comments (1,000 Monthly AI Credits)",
				"PuzzlePRO Ad-Free White-Label iFrame Embed & ClassroomPRO School Studio",
				"Custom Institutional Domain (portal.school.edu.ng) & 25 GB Storage",
			},
			CtaText:     "Deploy School Pro",
			RedirectURL: "/onboard/school",
			Highlight:   true,
			AccessLevel: "SCHOOL_PRO",
		},
		{
			Name:             "ENTERPRISE",
			AppModule:        "suite",
			Category:         "School",
			Price:            180000,
			AnnualPrice:      432000,
			Period:           "per term",
			Currency:         "NGN",
			MaxStudents:      999999,
			MaxTeachers:      999999,
			MaxCampuses:      999999,
			MonthlyAICredits: 5000,
			StorageGB:        100,
			Features: []string{
				"Unlimited Students, Teachers & Multi-Campus Branches",
				"Cross-Branch CampusPRO Analytics & Consolidated Bursary Telemetry",
				"Voice AI Command Center + Voicebip PSTN Integration",
				"5,000 Monthly AI Credits & 100 GB Storage (2 GB Max/File)",
				"Dedicated Account Manager & Priority SLA",
			},
			CtaText:     "Go Enterprise",
			RedirectURL: "/onboard/school",
			Highlight:   false,
			AccessLevel: "ENTERPRISE",
		},
		{
			Name:             "ACADEMY PLUS",
			AppModule:        "CoursesPRO",
			Category:         "Academy",
			Price:            15000,
			AnnualPrice:      150000,
			Period:           "per month",
			Currency:         "NGN",
			MaxStudents:      500,
			MaxTeachers:      25,
			MaxCampuses:      1,
			MonthlyAICredits: 200,
			StorageGB:        0,
			Features: []string{
				"Standalone CoursesPRO BuilderOS Cohort LMS (Up to 500 Learners & 10 Courses)",
				"No Hosted Media Quota (0 GB) — Embed External Videos (YouTube, Vimeo, Loom)",
				"200 Monthly AI Credits + Custom Academy Domain & Certificates",
				"BYO Paystack or Managed DVA Split Settlement",
				"Isolated from CampusPRO (Upgrade to Academy Pro for Protected S3 Media)",
			},
			CtaText:     "Start Academy Plus",
			RedirectURL: "/coursespro",
			Highlight:   false,
			AccessLevel: "ACADEMY_PLUS",
		},
		{
			Name:             "ACADEMY PRO",
			AppModule:        "CoursesPRO",
			Category:         "Academy",
			Price:            35000,
			AnnualPrice:      350000,
			Period:           "per month",
			Currency:         "NGN",
			MaxStudents:      1000,
			MaxTeachers:      50,
			MaxCampuses:      1,
			MonthlyAICredits: 500,
			StorageGB:        25,
			Features: []string{
				"Standalone CoursesPRO BuilderOS Cohort LMS (Up to 1,000 Learners & 25 Courses)",
				"25 GB Protected S3 Video & Media Storage (500 MB Max/File) + CloudFront Playback",
				"500 Monthly AI Credits + Custom Academy Domain & Verifiable Certificates",
				"BYO Paystack or Managed DVA Split Settlement",
				"Isolated from CampusPRO (Upgrade to Enterprise for Unlimited & 100 GB)",
			},
			CtaText:     "Launch Academy Pro",
			RedirectURL: "/coursespro",
			Highlight:   true,
			AccessLevel: "ACADEMY_PRO",
		},
	}
}

// SeedCanonicalPlans inserts missing canonical plans (or truncates and re-seeds when overwrite=true).
func SeedCanonicalPlans(gormDB *gorm.DB, overwrite bool) (int, error) {
	if gormDB == nil {
		return 0, nil
	}
	if err := gormDB.AutoMigrate(&models.Plan{}); err != nil {
		return 0, err
	}
	if overwrite {
		if err := gormDB.Exec("TRUNCATE TABLE plans").Error; err != nil {
			_ = gormDB.Exec("DELETE FROM plans").Error
		}
	}

	inserted := 0
	for _, p := range CanonicalPlans() {
		if !overwrite {
			var existing int64
			gormDB.Model(&models.Plan{}).
				Where("LOWER(app_module) = LOWER(?) AND LOWER(name) = LOWER(?)", p.AppModule, p.Name).
				Count(&existing)
			if existing > 0 {
				continue
			}
		}

		currency := p.Currency
		if currency == "" {
			currency = "NGN"
		}
		featJSON, _ := json.Marshal(p.Features)
		plan := models.Plan{
			ID:               uuid.New().String(),
			Name:             p.Name,
			AppModule:        p.AppModule,
			Category:         p.Category,
			MonthlyPrice:     p.Price,
			AnnualPrice:      p.AnnualPrice,
			Period:           p.Period,
			Currency:         currency,
			MaxStudents:      p.MaxStudents,
			MaxTeachers:      p.MaxTeachers,
			MaxCampuses:      p.MaxCampuses,
			MonthlyAICredits: p.MonthlyAICredits,
			StorageGB:        p.StorageGB,
			Features:         string(featJSON),
			CtaText:          p.CtaText,
			RedirectURL:      p.RedirectURL,
			Highlight:        p.Highlight,
			AccessLevel:      p.AccessLevel,
			IsActive:         true,
		}
		if err := gormDB.Create(&plan).Error; err != nil {
			return inserted, err
		}
		inserted++
	}
	return inserted, nil
}

// EnsureDefaultPlansSeeded populates the plans table on startup if empty.
func EnsureDefaultPlansSeeded(gormDB *gorm.DB) {
	if gormDB == nil {
		return
	}
	var count int64
	if err := gormDB.Model(&models.Plan{}).Count(&count).Error; err != nil {
		return
	}
	if count == 0 {
		inserted, err := SeedCanonicalPlans(gormDB, false)
		if err != nil {
			log.Printf("⚠️ [service_users] Failed to auto-seed plans: %v", err)
			return
		}
		log.Printf("✅ [service_users] Auto-seeded %d canonical billing plans", inserted)
	}
}

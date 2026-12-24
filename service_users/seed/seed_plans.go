package main

import (
	"encoding/json"
	"fmt"
	"log"
	"os"

	"github.com/google/uuid"
	"github.com/joho/godotenv"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	
	"service_users.resultspro.ng/models"
)

type SeedPlan struct {
	Name             string
	AppModule        string
	Category         string
	Price            float64
	Period           string
	MaxStudents      int
	MaxCampuses      int
	MonthlyAICredits int
	StorageGB        int
	Features         []string
	CtaText          string
	Highlight        bool
	AccessLevel      string
}

func main() {
	godotenv.Load("../.env")
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = "root:root@tcp(127.0.0.1:8889)/resultspro_users?charset=utf8mb4&parseTime=True&loc=Local"
	}

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal(err)
	}

	// This will safely create all missing columns
	err = db.AutoMigrate(&models.Plan{})
	if err != nil {
		log.Fatalf("AutoMigrate failed: %v", err)
	}

	// Clear existing plans
	db.Exec("TRUNCATE TABLE plans")

	plans := []SeedPlan{
		// -------------------------
		// ScholarsNG Suite (ResultsPRO + CampusPRO Core)
		// -------------------------
		{"FREE 500", "scholars_ng", "School", 0, "forever", 500, 1, 100, 5, []string{"First 500 Active Students Free (1 Campus)", "ResultsPRO Core (CA1/CA2, Broadsheets & Report Cards)", "CampusPRO Core (Admissions, Attendance, Directory & Website CMS)", "100 Monthly AI Credits per Tenant", "Scratch Cards Purchased Separately (0 Free PINs)"}, "Start Free (Up to 500 Students)", false, "FREE"},
		{"SCALE CAMPUS", "scholars_ng", "School", 65000, "per term", 2000, 1, 1000, 25, []string{"501–2,000 Active Students (1 Campus)", "Full CampusPRO ERP (Bursary, HR/Payroll, Timetable & Library)", "1,000 Monthly AI Credits per Tenant", "Custom Institutional Domain (portal.school.edu.ng)", "Scratch Cards Purchased Separately (Configurable Markup)"}, "Deploy Scale Campus", true, "PREMIUM"},
		{"MULTI-CAMPUS INSTITUTIONAL", "scholars_ng", "School", 180000, "per term", 999999, 999999, 5000, 100, []string{"Unlimited Students & Multi-Campus Groups", "Multi-Campus CampusPRO Command & Cross-Branch Analytics", "5,000 Monthly AI Credits per Tenant", "Consolidated Multi-Branch Revenue & Expense Telemetry", "Dedicated Account Manager & Priority SLA"}, "Book Institutional Briefing", false, "PREMIUM"},

		// Family
		{"FREE", "FamilyHub", "Family", 0, "forever", 1, 1, 0, 0, []string{"1 Student Profile", "ResultsPRO Parent Portal", "ScholarsNG Mobile App (Free)", "Paid Scratch Card & Pack Access"}, "Join Free", false, "FREE"},
		{"BASIC", "FamilyHub", "Family", 5000, "per month", 1, 1, 0, 0, []string{"1 Student Tracking", "Detailed Progress Reports", "Standard Support"}, "Choose Basic", false, "PREMIUM"},
		{"PRO", "FamilyHub", "Family", 12000, "per month", 3, 1, 0, 0, []string{"Up to 3 Students", "Detailed AI Insights", "Priority Support"}, "Go Pro", true, "PREMIUM"},
		{"PREMIUM", "FamilyHub", "Family", 20000, "per month", 5, 1, 0, 0, []string{"Up to 5 Students", "Weekly Expert Consult", "Priority Support"}, "Get Premium", false, "PREMIUM"},

		// Agent
		{"BASIC", "AgentNetwork", "Agent", 10000, "per month", 500, 1, 0, 0, []string{"Manage up to 5 Schools", "Basic Commission Tracking", "Marketing Materials", "Email Support"}, "Become an Agent", false, "PREMIUM"},
		{"PRO", "AgentNetwork", "Agent", 30000, "per month", 2000, 1, 0, 0, []string{"Manage up to 20 Schools", "Advanced Analytics", "Training Workshops", "Priority Support"}, "Growth Plan", true, "PREMIUM"},
		{"PREMIUM", "AgentNetwork", "Agent", 100000, "per month", 999999, 999999, 0, 0, []string{"Unlimited Schools", "Master Agent Status", "Team Management", "Direct Executive Support"}, "Master Plan", false, "PREMIUM"},

		// -------------------------
		// ResultsPRO (Free for first 500 students, 1 campus; Scratch Cards always paid; Monthly AI Credits)
		// -------------------------
		{"FREE 500", "ResultsPRO", "ResultsPRO", 0, "forever", 500, 1, 100, 5, []string{"Up to 500 Active Students (1 Campus)", "Automated CA1/CA2 & Terminal Broadsheets", "Standard PDF Report Card Templates", "100 Monthly AI Credits per Tenant", "Scratch Card PINs Paid Separately (0 Free PINs)"}, "Start ResultsPRO Free", false, "FREE"},
		{"ADDITIONAL STUDENTS", "ResultsPRO", "ResultsPRO", 35000, "per term", 2000, 1, 1000, 25, []string{"501–2,000 Active Students (1 Campus)", "1,000 Monthly AI Credits (OCR, Remarks & Auditor)", "Custom School Crest & Principal Signature", "Scratch Card PINs Paid Separately (Custom Markup)", "Priority WhatsApp & Phone Support"}, "Upgrade Student Capacity", true, "PREMIUM"},
		{"MULTI-CAMPUS", "ResultsPRO", "ResultsPRO", 165000, "per term", 999999, 999999, 5000, 100, []string{"Unlimited Students & Multi-Campus Rollups", "Cross-Branch Performance Intelligence", "5,000 Monthly AI Credits per Tenant", "Scratch Card PINs Paid Separately", "Dedicated Onboarding & Exam Officer Training"}, "Contact Sales", false, "PREMIUM"},

		// -------------------------
		// CampusPRO (Free for first 500 students, 1 campus; >500 & Multi-Campus Premium)
		// -------------------------
		{"FREE 500", "CampusPRO", "CampusPRO", 0, "forever", 500, 1, 100, 5, []string{"Up to 500 Active Students (1 Campus)", "Digital Admissions Funnel & Enrollment CRM", "Public School Website CMS & Student Directory", "Student & Staff Attendance Tracking", "Parent Circular & Portal Access"}, "Start CampusPRO Free", false, "FREE"},
		{"FULL CAMPUS ERP", "CampusPRO", "CampusPRO", 75000, "per term", 2000, 1, 1000, 25, []string{"501–2,000 Active Students (1 Campus)", "Bursary Invoicing, Paystack Reconciliation & Debtors", "Staff HR Records, Allowances & Automated Payroll", "Clash-Free Master Timetable & Room Allocation", "Library Catalog, Store Inventory & Transport Fleet"}, "Deploy Full CampusPRO", true, "PREMIUM"},
		{"MULTI-CAMPUS GROUP", "CampusPRO", "CampusPRO", 180000, "per term", 999999, 999999, 5000, 100, []string{"Unlimited Students & Multi-Branch Campuses", "Consolidated Multi-Branch Revenue & Expense Telemetry", "Biometric Staff & Student Clock-In Integration", "Custom Approval Workflows & Audit Trails", "Dedicated Technical Account Manager"}, "Contact Institutional Sales", false, "PREMIUM"},

		// -------------------------
		// ExamsPRO (Coin Economy + Exam Packs)
		// -------------------------
		{"STARTER COIN PACK", "ExamsPRO", "CoinPack", 1000, "one-time", 1, 1, 0, 0, []string{"1,000 ExamsPRO Coins", "Unlock Single Subject Exam Packs", "1v1 Battle Stakes & AI Tutor Queries"}, "Buy Starter Coins", false, "COIN_PACK"},
		{"SCHOLAR COIN PACK", "ExamsPRO", "CoinPack", 3000, "one-time", 1, 1, 0, 0, []string{"3,500 ExamsPRO Coins (+500 Bonus)", "Unlock Full JAMB / WAEC / NECO Exam Packs", "Tournament Entry & AI Explanations"}, "Buy Scholar Coins", true, "COIN_PACK"},
		{"ICAN EXAM PACK", "ExamsPRO", "ICAN", 7000, "per pack", 1, 1, 0, 0, []string{"Complete ICAN Level / Diet Exam Pack", "Past Questions & AI Tutor Guidance", "Priority Support"}, "Unlock Exam Pack", false, "ICAN_GROUP"},

		// -------------------------
		// ClassroomPRO (Paid Study Packs: Single & Group)
		// -------------------------
		{"SINGLE STUDY PACK", "ClassroomPRO", "ClassroomPRO", 2000, "per pack", 1, 1, 0, 0, []string{"1 Student Access", "Full Term / Subject NERDC Study Pack", "Offline PWA & Mobile Sync", "Quizzes, Flashcards & Mastery Badges"}, "Buy Single Pack", false, "PACK_SINGLE"},
		{"GROUP STUDY PACK", "ClassroomPRO", "ClassroomPRO", 15000, "per pack / term", 500, 1, 0, 0, []string{"School Tenant or Family Group Access", "Every Student Under Tenant/Family Unlocked", "Active for Allotted Term / Duration", "Teacher & Parent Progress Analytics"}, "Buy Group Pack", true, "PACK_GROUP"},

		// -------------------------
		// PuzzlePRO (Paid World Packs: Single & Group)
		// -------------------------
		{"SINGLE WORLD PACK", "PuzzlePRO", "PuzzlePRO", 1000, "per world", 1, 1, 0, 0, []string{"1 Student Access", "1 Complete PuzzlePRO Coding World", "XP, Stars & Mastery Badges"}, "Buy Single World", false, "WORLD_SINGLE"},
		{"GROUP WORLD PACK", "PuzzlePRO", "PuzzlePRO", 10000, "per world / term", 500, 1, 0, 0, []string{"School Tenant or Family Group Access", "Every Student Under Tenant/Family Unlocked", "Active for Allotted Term / Duration", "School-wide Leaderboards & Analytics"}, "Buy Group World", true, "WORLD_GROUP"},

		// -------------------------
		// CoursesPRO (Fully Paid — 3 Tiers, No Free Tier)
		// -------------------------
		{"STARTER", "CoursesPRO", "CoursesPRO", 15000, "per month", 100, 1, 0, 5, []string{"Up to 100 Students", "Up to 5 Courses", "5 GB Video & Media Storage (250 MB max/file)", "Course Creator Tool", "Basic Certificates", "Email Support"}, "Start with Starter", false, "PREMIUM"},
		{"PRO", "CoursesPRO", "CoursesPRO", 35000, "per month", 1000, 1, 0, 25, []string{"Up to 1,000 Students", "Up to 25 Courses", "25 GB Video & Media Storage (500 MB max/file)", "Advanced Course Builder", "Certificate Generation", "Custom Domain", "Priority Support"}, "Upgrade to Pro", true, "PREMIUM"},
		{"ENTERPRISE", "CoursesPRO", "CoursesPRO", 80000, "per month", 999999, 999999, 0, 100, []string{"Unlimited Students", "Unlimited Courses", "100 GB Video & Media Storage (2 GB max/file)", "White-label Certificates", "Dedicated Account Manager", "24/7 Support"}, "Contact Sales", false, "PREMIUM"},

		// -------------------------
		// TutorsPRO (Pay-per-Session)
		// -------------------------
		{"SOLO", "TutorsPRO", "TutorsPRO", 15, "per session", 1, 1, 0, 0, []string{"Billed per session / 5-hour block", "1 Subject Focus", "Flexible Scheduling", "Basic Progress Tracking"}, "Book Session", false, "SESSION"},
		{"FAMILY", "TutorsPRO", "TutorsPRO", 12, "per session", 3, 1, 0, 0, []string{"Billed in blocks of 20 sessions", "Up to 3 Subjects", "Multi-student Support", "Detailed Parent Analytics"}, "Book Family Block", true, "SESSION"},
		{"SCHOOL STARTER", "TutorsPRO", "TutorsPRO", 10, "per session", 500, 1, 0, 0, []string{"Billed in blocks of 100 sessions", "Unlimited Subjects", "Small Group Classes", "Basic School Analytics"}, "Book School Block", false, "SESSION"},
	}

	for _, p := range plans {
		featJSON, _ := json.Marshal(p.Features)

		plan := models.Plan{
			ID:                uuid.New().String(),
			Name:              p.Name,
			AppModule:         p.AppModule,
			Category:          p.Category,
			MonthlyPrice:      p.Price,
			Period:            p.Period,
			MaxStudents:       p.MaxStudents,
			MaxCampuses:       p.MaxCampuses,
			MonthlyAICredits:  p.MonthlyAICredits,
			StorageGB:         p.StorageGB,
			Features:          string(featJSON),
			CtaText:           p.CtaText,
			Highlight:         p.Highlight,
			AccessLevel:       p.AccessLevel,
			IsActive:          true,
		}
		
		if err := db.Create(&plan).Error; err != nil {
			log.Printf("Failed to insert %s: %v", p.Name, err)
		}
	}
	fmt.Println("Plans seeded successfully!")
}

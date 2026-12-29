package main

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"time"

	_ "github.com/lib/pq"
	"github.com/joho/godotenv"
	"golang.org/x/crypto/bcrypt"
)

func main() {
	godotenv.Load(".env", "../.env")
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL is required to seed database")
	}

	db, err := sql.Open("postgres", dbURL)
	if err != nil {
		log.Fatalf("Database connection error: %v", err)
	}
	defer db.Close()

	fmt.Println("Seeding unified service_users database...")

	// 1. Demo Users (Password: Password123! hashed with bcrypt)
	hashedPassBytes, err := bcrypt.GenerateFromPassword([]byte("Password123!"), bcrypt.DefaultCost)
	if err != nil {
		log.Fatalf("Failed to hash seed password: %v", err)
	}
	demoPassHash := string(hashedPassBytes)
	now := time.Now().UTC()

	users := []struct {
		ID           string
		Email        string
		Pass         string
		Provider     string
		Name         string
		Phone        string
		Sex          string
		Role         string
		Status       string
		ReferralCode string
	}{
		{"bfb51c68-ccb0-401f-b58f-27fd41c6a856", "superadmin@resultspro.ng", demoPassHash, "local", "Super Admin", "+2348011111111", "male", "superadmin", "active", "REF-SUPER1"},
		{"8d3a7776-5d21-4f1e-9a6d-e4c1d63e9f01", "platform-admin@resultspro.ng", demoPassHash, "local", "Platform Admin", "+2348022222222", "female", "platform-admin", "active", "REF-PLAT01"},
		{"8d3a7776-5d21-4f1e-9a6d-e4c1d63e9f02", "tenant-admin@example.edu", demoPassHash, "local", "Tenant Admin", "+2348033333333", "male", "tenant-admin", "active", "REF-TADM01"},
		{"8d3a7776-5d21-4f1e-9a6d-e4c1d63e9f03", "support-staff@resultspro.ng", demoPassHash, "local", "Support Staff", "+2348044444444", "female", "support", "active", "REF-SUPP01"},
		{"2db093ed-bdc9-47c4-b71c-66869f0f1ea7", "teacher@example.edu", "$2a$14$Jg0JSBXO09zmMOssPyzEj.VyO/iuXai.QCZQFicC4CTR.plVD9dMS", "local", "Mr. Adeniyi", "+2348055555555", "male", "teacher", "active", "REF-TEACH1"},
		{"111efa7d-e12d-4ed1-9902-d341c6826b50", "student@example.com", "$2a$14$OiOxIN4UiEuFHKIhwdmFHuNbtI2FoVpU95KVD8Dc3FxLhHM2.EMve", "local", "Jane Doe", "+2348066666666", "female", "student", "active", "REF-STUD01"},
		{"dac38ffd-866f-47ab-8ac4-ecf6ea520ba8", "parent@example.com", "$2a$14$4nofWUGNaOyx9/2zF23ySuu5ehgcPa1kApyvp5dLAHszuA.NoLOWS", "local", "Mrs. Doe", "+2348077777777", "female", "parent", "active", "REF-PAR001"},
		{"999efa7d-e12d-4ed1-9902-d341c6826b99", "agent@resultspro.ng", demoPassHash, "local", "Agent Chinedu", "+2348088888888", "male", "agent", "active", "REF-AGRP01"},
		{"999efa7d-e12d-4ed1-9902-d341c6826b98", "agent@scholars.ng", demoPassHash, "local", "Chinedu Okafor", "+2348088888889", "male", "agent", "active", "REF-AGENT1"},
	}

	for _, u := range users {
		seed(db, `INSERT INTO users (id, email, password_hash, auth_provider, name, full_name, phone, sex, role, account_status, referral_code, coin_balance, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $5, $6, $7, $8, $9, $10, 50, $11, $11) ON CONFLICT (email) DO NOTHING`,
			u.ID, u.Email, u.Pass, u.Provider, u.Name, u.Phone, u.Sex, u.Role, u.Status, u.ReferralCode, now)
	}

	// 2. Apps Registry (Sub-apps)
	apps := []struct {
		ID     string
		Name   string
		Secret string
	}{
		{"classroompro-app-id", "ClassroomPRO", "your-app-secret-key-123"},
		{"resultspro-app-id", "ResultPRO", "resultspro_secret_456"},
		{"examspro-app-id", "examsPRO", "examspro_secret_789"},
		{"tutorspro-app-id", "TutorsPRO", "tutorspro_secret_101"},
		{"coursespro-app-id", "CoursesPRO", "coursespro_secret_112"},
		{"tenanthub-app-id", "TenantHub", "tenanthub_secret_202"},
		{"acad_service_001", "AcadService", "your_secret_here"},
	}

	for _, a := range apps {
		seed(db, "INSERT INTO apps (id, name, secret_key) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", a.ID, a.Name, a.Secret)
	}

	// 3. Curriculums
	seed(db, "INSERT INTO curriculums (id, name, country) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", "cur-1", "Nigerian National Curriculum (NERDC)", "Nigeria")
	seed(db, "INSERT INTO curriculums (id, name, country) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", "cur-2", "British National Curriculum (Cambridge)", "United Kingdom")

	// 4. Sample Tenant: Greenwood High Academy (tenant-greenwoodhigh & tenant-1)
	seed(db, `INSERT INTO tenants (id, name, slug, default_subdomain, tenant_code, short_name, motto, logo_url, primary_color, secondary_color, accent_color, contact_email, full_address, status, verification_status, referred_by_agent_id, subscription_tier, settings) 
	          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'ACTIVE', 'VERIFIED', $14, 'enterprise', $15) ON CONFLICT DO NOTHING`,
		"tenant-greenwoodhigh", "Greenwood High Academy", "greenwoodhigh", "greenwoodhigh.scholars.ng", "GWH001", "GWH", "Nurturing Tomorrow's Leaders Through Excellence, Character & Innovation",
		"/logo.svg", "#146ef5", "#0f172a", "#10b981",
		"admissions@greenwoodhigh.edu.ng", "Plot 14, Admiralty Way, Lekki Phase 1, Lagos, Nigeria",
		"999efa7d-e12d-4ed1-9902-d341c6826b99",
		`{"theme": "modern", "hero_title": "Where Academic Rigor Meets Future-Ready Innovation.", "hero_subtitle": "Greenwood High Academy combines British-Nigerian curriculum excellence and world-class STEM facilities."}`)

	seed(db, `INSERT INTO tenants (id, name, slug, default_subdomain, tenant_code, short_name, motto, logo_url, primary_color, secondary_color, accent_color, contact_email, full_address, status, verification_status, referred_by_agent_id, subscription_tier, settings) 
	          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'ACTIVE', 'VERIFIED', $14, 'PRO', $15) ON CONFLICT DO NOTHING`,
		"tenant-1", "Greenwood High", "greenwood-high", "greenwood", "GHS001", "GHS", "Excellence and Integrity",
		"/logo.svg", "#2563eb", "#1e293b", "#f59e0b",
		"info@greenwoodhigh.edu.ng", "123 Academic Way, Owerri, Imo State",
		"999efa7d-e12d-4ed1-9902-d341c6826b99",
		`{"theme": "modern", "hero_title": "Welcome to Greenwood High", "hero_subtitle": "Fostering academic excellence and character building."}`)

	// 5. User Tenant Roles
	seed(db, "INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "role-gwh-1", "bfb51c68-ccb0-401f-b58f-27fd41c6a856", "tenant-greenwoodhigh", "super-admin", "active")
	seed(db, "INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "role-gwh-2", "8d3a7776-5d21-4f1e-9a6d-e4c1d63e9f02", "tenant-greenwoodhigh", "tenant-admin", "active")
	seed(db, "INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "role-gwh-3", "2db093ed-bdc9-47c4-b71c-66869f0f1ea7", "tenant-greenwoodhigh", "teacher", "active")
	seed(db, "INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "role-gwh-4", "111efa7d-e12d-4ed1-9902-d341c6826b50", "tenant-greenwoodhigh", "student", "active")
	seed(db, "INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "role-gwh-5", "dac38ffd-866f-47ab-8ac4-ecf6ea520ba8", "tenant-greenwoodhigh", "parent", "active")

	seed(db, "INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "role-1", "bfb51c68-ccb0-401f-b58f-27fd41c6a856", "tenant-1", "super-admin", "active")
	seed(db, "INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "role-2", "8d3a7776-5d21-4f1e-9a6d-e4c1d63e9f02", "tenant-1", "tenant-admin", "active")
	seed(db, "INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "role-3", "2db093ed-bdc9-47c4-b71c-66869f0f1ea7", "tenant-1", "teacher", "active")
	seed(db, "INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "role-4", "111efa7d-e12d-4ed1-9902-d341c6826b50", "tenant-1", "student", "active")
	seed(db, "INSERT INTO user_tenant_roles (id, user_id, tenant_id, role, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "role-5", "dac38ffd-866f-47ab-8ac4-ecf6ea520ba8", "tenant-1", "parent", "active")

	// 6. Academic Sessions & Terms
	seed(db, "INSERT INTO academic_sessions (id, tenant_id, name, is_current) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "session-1", "tenant-1", "2025/2026", 1)
	seed(db, "INSERT INTO terms (id, session_id, name, is_current) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "term-1", "session-1", "First Term", 1)
	seed(db, "INSERT INTO terms (id, session_id, name, is_current) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "term-2", "session-1", "Second Term", 0)
	seed(db, "INSERT INTO terms (id, session_id, name, is_current) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "term-3", "session-1", "Third Term", 0)

	// 7. Classes & Sections
	seed(db, "INSERT INTO classes (id, tenant_id, curriculum_id, name, level) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "class-1", "tenant-1", "cur-1", "Grade 10 (SS1)", 10)
	seed(db, "INSERT INTO classes (id, tenant_id, curriculum_id, name, level) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "class-2", "tenant-1", "cur-1", "Grade 11 (SS2)", 11)
	seed(db, "INSERT INTO sections (id, class_id, name, room_number) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "section-1", "class-1", "10A (Science)", "Room 101")
	seed(db, "INSERT INTO sections (id, class_id, name, room_number) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "section-2", "class-1", "10B (Arts)", "Room 102")

	// 8. Subjects
	seed(db, "INSERT INTO usr_subjects (id, tenant_id, name, code) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "subject-1", "tenant-1", "Mathematics", "MTH101")
	seed(db, "INSERT INTO usr_subjects (id, tenant_id, name, code) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "subject-2", "tenant-1", "English Language", "ENG101")
	seed(db, "INSERT INTO usr_subjects (id, tenant_id, name, code) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "subject-3", "tenant-1", "Physics", "PHY101")
	seed(db, "INSERT INTO usr_subjects (id, tenant_id, name, code) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "subject-4", "tenant-1", "Chemistry", "CHM101")

	// 9. Syllabus Weeks & Topics
	seed(db, "INSERT INTO syllabus_weeks (id, subject_id, week_number, term) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "week-1", "subject-1", 1, 1)
	seed(db, "INSERT INTO syllabus_weeks (id, subject_id, week_number, term) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", "week-2", "subject-1", 2, 1)
	seed(db, "INSERT INTO usr_topics (id, syllabus_week_id, name, description, \"order\") VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "topic-1", "week-1", "Quadratic Equations", "Solving quadratics by factorisation and formula", 1)
	seed(db, "INSERT INTO usr_topics (id, syllabus_week_id, name, description, \"order\") VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", "topic-2", "week-2", "Simultaneous Equations", "Linear and non-linear simultaneous equations", 1)

	// 10. Enrollments & Assignments
	seed(db, "INSERT INTO enrollments (id, student_id, section_id, session_id, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING",
		"enroll-1", "111efa7d-e12d-4ed1-9902-d341c6826b50", "section-1", "session-1", "active")

	seed(db, "INSERT INTO assignments (id, section_id, subject_id, teacher_id, term_id) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING",
		"assign-1", "section-1", "subject-1", "2db093ed-bdc9-47c4-b71c-66869f0f1ea7", "term-1")

	// 11. Family Relationships
	seed(db, "INSERT INTO family_relationships (id, parent_user_id, child_user_id, relationship_type, is_emergency_contact) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING",
		"rel-1", "dac38ffd-866f-47ab-8ac4-ecf6ea520ba8", "111efa7d-e12d-4ed1-9902-d341c6826b50", "mother", 1)

	// 12. Agent Commissions, Subscriptions & Earnings
	seed(db, "INSERT INTO agent_commissions (agent_id, default_rate, bank_name, account_number, account_name) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING",
		"999efa7d-e12d-4ed1-9902-d341c6826b99", 15.0, "Zenith Bank", "1029384756", "Chinedu Okafor")
	seed(db, "INSERT INTO agent_earnings (id, agent_id, tenant_id, amount, source_type, status) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING",
		"earn-1", "999efa7d-e12d-4ed1-9902-d341c6826b99", "tenant-1", 75000.0, "SUBSCRIPTION", "EARNED")

	var scholarsAgentID string
	_ = db.QueryRow("SELECT id FROM users WHERE email = 'agent@scholars.ng' LIMIT 1").Scan(&scholarsAgentID)
	if scholarsAgentID != "" {
		seed(db, `INSERT INTO user_subscriptions (id, user_id, type, tier, status, created_at, updated_at) VALUES ($1, $2, 'AGENT', 'PRO', 'ACTIVE', $3, $3) ON CONFLICT DO NOTHING`,
			"sub-ag-scholars01", scholarsAgentID, now)
		seed(db, `INSERT INTO agent_commissions (agent_id, default_rate, monthly_target, referral_slug, bank_name, account_number, account_name, created_at, updated_at) VALUES ($1, 15.0, 500000.0, 'chinedu-partner', 'Zenith Bank', '1029384756', 'Chinedu Okafor', $2, $2) ON CONFLICT DO NOTHING`,
			scholarsAgentID, now)
		var gwhExists bool
		_ = db.QueryRow("SELECT EXISTS(SELECT 1 FROM tenants WHERE id = 'tenant-greenwoodhigh')").Scan(&gwhExists)
		if gwhExists {
			seed(db, `INSERT INTO agent_earnings (id, agent_id, tenant_id, amount, source_type, status, created_at) VALUES ($1, $2, 'tenant-greenwoodhigh', 75000.0, 'SUBSCRIPTION', 'EARNED', $3) ON CONFLICT DO NOTHING`,
				"earn-scholars-ag-1", scholarsAgentID, now)
		}
	}

	// 13. Exam Bodies & National Exams
	seed(db, "INSERT INTO exam_bodies (id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING", "body-1", "West African Examinations Council (WAEC)")
	seed(db, "INSERT INTO exam_bodies (id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING", "body-2", "Joint Admissions and Matriculation Board (JAMB)")
	seed(db, "INSERT INTO national_exams (id, exam_body_id, name) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", "exam-1", "body-1", "WASSCE May/June")
	seed(db, "INSERT INTO national_exams (id, exam_body_id, name) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", "exam-2", "body-2", "UTME CBT Exam")

	fmt.Println("✅ service_users database seeding completed successfully!")
}

func seed(db *sql.DB, query string, args ...interface{}) {
	_, err := db.Exec(query, args...)
	if err != nil {
		log.Printf("Seeding warning for query [%s]: %v", query, err)
	}
}

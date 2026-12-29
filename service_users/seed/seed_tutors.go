package main

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"time"

	_ "github.com/lib/pq"
	"github.com/google/uuid"
	"github.com/joho/godotenv"
	"golang.org/x/crypto/bcrypt"
)

func main() {
	godotenv.Load(".env", "../.env", "../../.env")
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL is required to seed database")
	}

	db, err := sql.Open("postgres", dbURL)
	if err != nil {
		log.Fatalf("Database connection error: %v", err)
	}
	defer db.Close()

	fmt.Println("Seeding tutors...")

	hashedPassBytes, err := bcrypt.GenerateFromPassword([]byte("Password123!"), bcrypt.DefaultCost)
	if err != nil {
		log.Fatalf("Failed to hash tutor seed password: %v", err)
	}
	demoPassHash := string(hashedPassBytes)
	now := time.Now().UTC()

	users := []struct {
		ID           string
		Email        string
		Pass         string
		Name         string
		Phone        string
		Sex          string
		Avatar       string
		ReferralCode string
	}{
		{uuid.New().String(), "tutor1@example.com", "$2a$14$1zhGRoc.lxuxyO/9X27HpuUTq06m5p2pb69PgYa0UWksEJWT7kS8i", "Dr. Sarah Johnson", "+2348091111111", "female", "https://i.pravatar.cc/150?u=sarah", "REF-TUTOR01"},
		{uuid.New().String(), "tutor2@example.com", "$2a$14$1zhGRoc.lxuxyO/9X27HpuUTq06m5p2pb69PgYa0UWksEJWT7kS8i", "Prof. Michael Adebayo", "+2348092222222", "male", "https://i.pravatar.cc/150?u=michael", "REF-TUTOR02"},
		{uuid.New().String(), "tutor3@example.com", "$2a$14$1zhGRoc.lxuxyO/9X27HpuUTq06m5p2pb69PgYa0UWksEJWT7kS8i", "Engr. Fatima Bello", "+2348093333333", "female", "https://i.pravatar.cc/150?u=fatima", "REF-TUTOR03"},
		{uuid.New().String(), "tutor4@example.com", "$2a$14$1zhGRoc.lxuxyO/9X27HpuUTq06m5p2pb69PgYa0UWksEJWT7kS8i", "Mr. John Smith", "+2348094444444", "male", "https://i.pravatar.cc/150?u=john", "REF-TUTOR04"},
		{"777efa7d-e12d-4ed1-9902-d341c6826b77", "tutor@scholars.ng", demoPassHash, "Dr. Adaeze Nwosu", "+2348099999999", "female", "https://i.pravatar.cc/150?u=adaeze", "REF-TUTOR1"},
	}

	for _, u := range users {
		_, err := db.Exec(`
			INSERT INTO users (id, email, password_hash, auth_provider, name, full_name, phone, sex, account_status, avatar_url, role, referral_code, coin_balance, created_at, updated_at)
			VALUES ($1, $2, $3, 'local', $4, $4, $5, $6, 'active', $7, 'TUTOR', $8, 50, $9, $9)
			ON CONFLICT (email) DO NOTHING
		`, u.ID, u.Email, u.Pass, u.Name, u.Phone, u.Sex, u.Avatar, u.ReferralCode, now)
		if err != nil {
			log.Printf("Failed to insert user %s: %v", u.Email, err)
		}
	}

	var tutor1ID, tutor2ID, tutor3ID, tutor4ID, scholarsTutorID string
	db.QueryRow("SELECT id FROM users WHERE email = 'tutor1@example.com'").Scan(&tutor1ID)
	db.QueryRow("SELECT id FROM users WHERE email = 'tutor2@example.com'").Scan(&tutor2ID)
	db.QueryRow("SELECT id FROM users WHERE email = 'tutor3@example.com'").Scan(&tutor3ID)
	db.QueryRow("SELECT id FROM users WHERE email = 'tutor4@example.com'").Scan(&tutor4ID)
	db.QueryRow("SELECT id FROM users WHERE email = 'tutor@scholars.ng'").Scan(&scholarsTutorID)

	tutors := []struct {
		ProfileID    string
		UserID       string
		Headline     string
		Bio          string
		Subjects     string
		HourlyRate   float64
		Rating       float64
		Reviews      int
		TotalLessons int
	}{
		{uuid.New().String(), tutor1ID, "PhD in Mathematics", "Passionate about making math easy and fun for everyone. 10+ years of experience.", `["Mathematics", "Further Math", "Physics"]`, 15000, 4.9, 124, 310},
		{uuid.New().String(), tutor2ID, "Senior Science Educator", "Expert in Chemistry and Biology. Helping students ace WAEC and JAMB since 2010.", `["Chemistry", "Biology"]`, 12000, 4.8, 89, 240},
		{uuid.New().String(), tutor3ID, "Software Engineer & Coding Instructor", "I teach Python, JavaScript, and Computer Science fundamentals for beginners and advanced students.", `["Computer Science", "Coding", "Physics"]`, 20000, 5.0, 210, 420},
		{uuid.New().String(), tutor4ID, "English & Literature Expert", "Improve your essay writing, reading comprehension, and grammar with personalized lessons.", `["English Language", "Literature in English"]`, 10000, 4.7, 56, 150},
		{"tut-prof-scholars01", scholarsTutorID, "Independent STEM & Exam Prep Specialist", "Independent certified tutor specializing in Mathematics, Physics, and WAEC/JAMB mastery with 9+ years of 1-on-1 coaching.", `["Mathematics", "Physics", "Further Mathematics"]`, 15000, 4.9, 48, 165},
	}

	for _, t := range tutors {
		if t.UserID == "" {
			continue
		}
		_, err := db.Exec(`
			INSERT INTO tut_profiles (id, tenant_id, user_id, headline, bio, subjects, hourly_rate, currency, rating, total_reviews, total_lessons, is_verified, is_available, created_at, updated_at)
			VALUES ($1, '', $2, $3, $4, $5, $6, 'NGN', $7, $8, $9, true, true, $10, $10)
			ON CONFLICT (user_id) DO NOTHING
		`, t.ProfileID, t.UserID, t.Headline, t.Bio, t.Subjects, t.HourlyRate, t.Rating, t.Reviews, t.TotalLessons, now)
		if err != nil {
			log.Printf("Failed to insert tutor profile for user %s: %v", t.UserID, err)
		}
	}

	if scholarsTutorID != "" {
		var profileID string
		_ = db.QueryRow("SELECT id FROM tut_profiles WHERE user_id = $1 LIMIT 1", scholarsTutorID).Scan(&profileID)
		if profileID != "" {
			var slotCount int
			_ = db.QueryRow("SELECT COUNT(*) FROM tut_availability_slots WHERE tutor_id = $1", profileID).Scan(&slotCount)
			if slotCount == 0 {
				slots := []struct {
					Day   int
					Start string
					End   string
				}{
					{1, "16:00", "19:00"},
					{3, "16:00", "19:00"},
					{5, "16:00", "19:00"},
					{6, "10:00", "14:00"},
				}
				for _, s := range slots {
					_, sErr := db.Exec(`
						INSERT INTO tut_availability_slots (id, tenant_id, tutor_id, day_of_week, start_time, end_time, is_active, created_at)
						VALUES ($1, '', $2, $3, $4, $5, true, $6)
					`, uuid.New().String(), profileID, s.Day, s.Start, s.End, now)
					if sErr != nil {
						log.Printf("Failed to insert availability slot: %v", sErr)
					}
				}
			}
		}
	}

	fmt.Println("Successfully seeded tutors!")
}

package models

import (
	"time"
)

type TutorProfile struct {
	TenantID string `gorm:"size:64;index" json:"tenant_id"`
	ID             string    `gorm:"primaryKey" json:"id"`
	UserID         string    `gorm:"uniqueIndex" json:"user_id"`
	Headline       string    `json:"headline"`
	Bio            string    `gorm:"type:text" json:"bio"`
	Subjects       string    `gorm:"type:text" json:"subjects"` // JSON array of subjects
	HourlyRate     float64   `json:"hourly_rate"`
	Currency       string    `gorm:"default:'NGN'" json:"currency"`
	Rating         float64   `gorm:"default:5.0" json:"rating"`
	TotalReviews   int       `gorm:"default:0" json:"total_reviews"`
	TotalLessons   int       `gorm:"default:0" json:"total_lessons"`
	IsVerified     bool      `gorm:"default:false" json:"is_verified"`
	IsAvailable    bool      `gorm:"default:true" json:"is_available"`
	VideoIntroURL  string    `json:"video_intro_url"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type AvailabilitySlot struct {
	TenantID string `gorm:"size:64;index" json:"tenant_id"`
	ID        string    `gorm:"primaryKey" json:"id"`
	TutorID   string    `gorm:"index" json:"tutor_id"`
	DayOfWeek int       `json:"day_of_week"` // 0=Sunday, 6=Saturday
	StartTime string    `json:"start_time"`  // "09:00"
	EndTime   string    `json:"end_time"`    // "10:00"
	IsActive  bool      `gorm:"default:true" json:"is_active"`
	CreatedAt time.Time `json:"created_at"`
}

type Booking struct {
	TenantID string `gorm:"size:64;index" json:"tenant_id"`
	ID            string    `gorm:"primaryKey" json:"id"`
	TutorID       string    `gorm:"index" json:"tutor_id"`
	StudentID     string    `gorm:"index" json:"student_id"`
	ParentID      *string   `gorm:"index" json:"parent_id,omitempty"`
	Subject       string    `json:"subject"`
	ScheduledDate time.Time `json:"scheduled_date"`
	StartTime     string    `json:"start_time"`
	EndTime       string    `json:"end_time"`
	HourlyRate    float64   `json:"hourly_rate"`
	TotalAmount   float64   `json:"total_amount"`
	Currency      string    `gorm:"default:'NGN'" json:"currency"`
	Status        string    `gorm:"default:'PENDING'" json:"status"` // PENDING, CONFIRMED, COMPLETED, CANCELLED
	MeetingURL    string    `json:"meeting_url"`
	Notes         string    `gorm:"type:text" json:"notes"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

type TutorReview struct {
	TenantID string `gorm:"size:64;index" json:"tenant_id"`
	ID        string    `gorm:"primaryKey" json:"id"`
	TutorID   string    `gorm:"index" json:"tutor_id"`
	StudentID string    `json:"student_id"`
	ParentID  *string   `json:"parent_id,omitempty"`
	Rating    int       `json:"rating"` // 1-5
	Comment   string    `gorm:"type:text" json:"comment"`
	CreatedAt time.Time `json:"created_at"`
}

type TutorPayoutRequest struct {
	TenantID string `gorm:"size:64;index" json:"tenant_id"`
	ID          string     `gorm:"primaryKey" json:"id"`
	TutorID     string     `gorm:"index" json:"tutor_id"`
	Amount      float64    `json:"amount"`
	Currency    string     `gorm:"default:'NGN'" json:"currency"`
	BankName    string     `json:"bank_name"`
	AccountNum  string     `json:"account_number"`
	AccountName string     `json:"account_name"`
	Status      string     `gorm:"default:'PENDING'" json:"status"` // PENDING, APPROVED, PAID, REJECTED
	ProcessedAt *time.Time `json:"processed_at,omitempty"`
	CreatedAt   time.Time  `json:"created_at"`
}

func (TutorProfile) TableName() string { return "tut_profiles" }
func (AvailabilitySlot) TableName() string { return "tut_availability_slots" }
func (Booking) TableName() string { return "tut_bookings" }
func (TutorReview) TableName() string { return "tut_reviews" }
func (TutorPayoutRequest) TableName() string { return "tut_payout_requests" }

// LessonAssessment captures the 5-dimension student learning rubric & LQA record per lesson.
type LessonAssessment struct {
	TenantID           string    `gorm:"size:64;index" json:"tenant_id"`
	ID                 string    `gorm:"primaryKey" json:"id"`
	BookingID          string    `gorm:"index" json:"booking_id"`
	TutorID            string    `gorm:"index" json:"tutor_id"`
	StudentID          string    `gorm:"index" json:"student_id"`
	ParentID           *string   `gorm:"index" json:"parent_id,omitempty"`
	Subject            string    `json:"subject"`
	LearningObjective  string    `json:"learning_objective"`
	Understanding      int       `json:"understanding"`       // 1-4 (30%)
	Application        int       `json:"application"`         // 1-4 (25%)
	Engagement         int       `json:"engagement"`          // 1-4 (15%)
	Independence       int       `json:"independence"`        // 1-4 (15%)
	Improvement        int       `json:"improvement"`         // 1-4 (15%)
	WeightedScore      float64   `json:"weighted_score"`      // (30U+25A+15E+15I+15P)/4
	PerformanceLevel   string    `json:"performance_level"`   // Excellent mastery | Good progress | Developing | Needs additional support
	MasteryStage       string    `gorm:"default:'Assessed'" json:"mastery_stage"` // Taught, Practised, Assessed, Developing, Proficient, Mastered
	TutorObservation   string    `gorm:"type:text" json:"tutor_observation"`
	PrivateNotes       string    `gorm:"type:text" json:"private_notes,omitempty"`
	NextLessonPlan     string    `gorm:"type:text" json:"next_lesson_plan"`
	HomeworkAssigned   string    `gorm:"type:text" json:"homework_assigned"`
	QuizScore          *float64  `json:"quiz_score,omitempty"`
	AttendanceStatus   string    `gorm:"default:'ATTENDED'" json:"attendance_status"` // ATTENDED, RESCHEDULED, MISSED
	ScheduledMinutes   int       `gorm:"default:60" json:"scheduled_minutes"`
	ActualMinutes      int       `gorm:"default:60" json:"actual_minutes"`
	LQAFlags           string    `gorm:"type:text" json:"lqa_flags"` // JSON array of non-punitive review flags
	CreatedAt          time.Time `json:"created_at"`
}

// TutorQualityRecord measures teaching process quality independently from student academic grades.
type TutorQualityRecord struct {
	TenantID             string    `gorm:"size:64;index" json:"tenant_id"`
	ID                   string    `gorm:"primaryKey" json:"id"`
	BookingID            string    `gorm:"index" json:"booking_id"`
	TutorID              string    `gorm:"index" json:"tutor_id"`
	Preparation          int       `json:"preparation"`           // 1-4 (15%)
	ContentDelivery      int       `json:"content_delivery"`      // 1-4 (20%)
	StudentInteraction   int       `json:"student_interaction"`   // 1-4 (20%)
	Adaptability         int       `json:"adaptability"`          // 1-4 (15%)
	ObjectiveAchievement int       `json:"objective_achievement"` // 1-4 (20%)
	LessonManagement     int       `json:"lesson_management"`     // 1-4 (10%)
	QualityScore         float64   `json:"quality_score"`         // 0-100%
	MaterialsUploaded    bool      `json:"materials_uploaded"`
	ReportOnTime         bool      `json:"report_on_time"`
	CreatedAt            time.Time `json:"created_at"`
}

// StudentExperienceFeedback captures the 3-question post-lesson satisfaction stream.
type StudentExperienceFeedback struct {
	TenantID                   string    `gorm:"size:64;index" json:"tenant_id"`
	ID                         string    `gorm:"primaryKey" json:"id"`
	BookingID                  string    `gorm:"index" json:"booking_id"`
	TutorID                    string    `gorm:"index" json:"tutor_id"`
	StudentID                  string    `gorm:"index" json:"student_id"`
	SubmittedByParent          bool      `json:"submitted_by_parent"`
	ExplainedClearly           int       `json:"explained_clearly"`            // 1-5
	LearnedSomethingNew        int       `json:"learned_something_new"`        // 1-5
	ComfortableAskingQuestions int       `json:"comfortable_asking_questions"` // 1-5
	OverallRating              int       `json:"overall_rating"`               // 1-5
	LowRatingReason            string    `gorm:"type:text" json:"low_rating_reason,omitempty"`
	Testimonial                string    `gorm:"type:text" json:"testimonial,omitempty"`
	CreatedAt                  time.Time `json:"created_at"`
}

func (LessonAssessment) TableName() string          { return "tut_lesson_assessments" }
func (TutorQualityRecord) TableName() string        { return "tut_tutor_quality_records" }
func (StudentExperienceFeedback) TableName() string { return "tut_student_experience" }

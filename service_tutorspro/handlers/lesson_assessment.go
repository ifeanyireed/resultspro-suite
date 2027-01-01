package handlers

import (
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"service_tutorspro/db"
	"service_tutorspro/models"
)

// ComputeStudentRubricScore computes S = (30U + 25A + 15E + 15I + 15P) / 4 and maps to a performance band.
func ComputeStudentRubricScore(u, a, e, i, p int) (float64, string) {
	score := float64(30*u+25*a+15*e+15*i+15*p) / 4.0
	rounded := math.Round(score*10) / 10
	switch {
	case rounded >= 90:
		return rounded, "Excellent mastery"
	case rounded >= 75:
		return rounded, "Good progress"
	case rounded >= 60:
		return rounded, "Developing"
	default:
		return rounded, "Needs additional support"
	}
}

// ComputeTutorQualityScore computes the decoupled 6-dimension teaching quality percentage.
func ComputeTutorQualityScore(prep, delivery, interaction, adapt, obj, mgmt int) float64 {
	score := float64(15*prep+20*delivery+20*interaction+15*adapt+20*obj+10*mgmt) / 4.0
	return math.Round(score*10) / 10
}

// DetectLQAFlags identifies non-punitive Lesson Quality Assurance patterns for academic review.
func DetectLQAFlags(u, e, scheduledMin, actualMin int, quizScore *float64, homework string) []string {
	flags := make([]string, 0)
	if u <= 2 && e >= 3 {
		flags = append(flags, "LOW_UNDERSTANDING_HIGH_PARTICIPATION")
	}
	if scheduledMin > 0 && actualMin > 0 && float64(actualMin) < float64(scheduledMin)*0.75 {
		flags = append(flags, "SHORT_SESSION_DURATION")
	}
	if quizScore == nil {
		flags = append(flags, "MISSING_EXIT_ASSESSMENT")
	}
	if strings.TrimSpace(homework) == "" {
		flags = append(flags, "NO_HOMEWORK_ASSIGNED")
	}
	return flags
}

// SubmitLessonAssessment records a post-lesson 5-dimension student assessment (and optional tutor self-quality record).
func (h *Handler) SubmitLessonAssessment(c *gin.Context) {
	var input struct {
		BookingID         string   `json:"booking_id" binding:"required"`
		StudentID         string   `json:"student_id" binding:"required"`
		ParentID          *string  `json:"parent_id"`
		Subject           string   `json:"subject" binding:"required"`
		LearningObjective string   `json:"learning_objective" binding:"required"`
		Understanding     int      `json:"understanding" binding:"required,min=1,max=4"`
		Application       int      `json:"application" binding:"required,min=1,max=4"`
		Engagement        int      `json:"engagement" binding:"required,min=1,max=4"`
		Independence      int      `json:"independence" binding:"required,min=1,max=4"`
		Improvement       int      `json:"improvement" binding:"required,min=1,max=4"`
		MasteryStage      string   `json:"mastery_stage"`
		TutorObservation  string   `json:"tutor_observation"`
		PrivateNotes      string   `json:"private_notes"`
		NextLessonPlan    string   `json:"next_lesson_plan"`
		HomeworkAssigned  string   `json:"homework_assigned"`
		QuizScore         *float64 `json:"quiz_score"`
		AttendanceStatus  string   `json:"attendance_status"`
		ScheduledMinutes  int      `json:"scheduled_minutes"`
		ActualMinutes     int      `json:"actual_minutes"`
		// Optional decoupled Tutor Quality self-check
		Preparation          int  `json:"preparation"`
		ContentDelivery      int  `json:"content_delivery"`
		StudentInteraction   int  `json:"student_interaction"`
		Adaptability         int  `json:"adaptability"`
		ObjectiveAchievement int  `json:"objective_achievement"`
		LessonManagement     int  `json:"lesson_management"`
		MaterialsUploaded    bool `json:"materials_uploaded"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID, _ := c.Get("user_id")
	tutorID, _ := userID.(string)
	tenantVal, _ := c.Get("tenant_id")
	tenantID, _ := tenantVal.(string)

	if input.ScheduledMinutes <= 0 {
		input.ScheduledMinutes = 60
	}
	if input.ActualMinutes <= 0 {
		input.ActualMinutes = input.ScheduledMinutes
	}
	if strings.TrimSpace(input.AttendanceStatus) == "" {
		input.AttendanceStatus = "ATTENDED"
	}
	if strings.TrimSpace(input.MasteryStage) == "" {
		input.MasteryStage = "Assessed"
	}

	score, level := ComputeStudentRubricScore(
		input.Understanding, input.Application, input.Engagement, input.Independence, input.Improvement,
	)
	flags := DetectLQAFlags(input.Understanding, input.Engagement, input.ScheduledMinutes, input.ActualMinutes, input.QuizScore, input.HomeworkAssigned)
	flagsJSON, _ := json.Marshal(flags)

	assessment := models.LessonAssessment{
		TenantID:          tenantID,
		ID:                uuid.New().String(),
		BookingID:         input.BookingID,
		TutorID:           tutorID,
		StudentID:         input.StudentID,
		ParentID:          input.ParentID,
		Subject:           input.Subject,
		LearningObjective: input.LearningObjective,
		Understanding:     input.Understanding,
		Application:       input.Application,
		Engagement:        input.Engagement,
		Independence:      input.Independence,
		Improvement:       input.Improvement,
		WeightedScore:     score,
		PerformanceLevel:  level,
		MasteryStage:      input.MasteryStage,
		TutorObservation:  input.TutorObservation,
		PrivateNotes:      input.PrivateNotes,
		NextLessonPlan:    input.NextLessonPlan,
		HomeworkAssigned:  input.HomeworkAssigned,
		QuizScore:         input.QuizScore,
		AttendanceStatus:  input.AttendanceStatus,
		ScheduledMinutes:  input.ScheduledMinutes,
		ActualMinutes:     input.ActualMinutes,
		LQAFlags:          string(flagsJSON),
		CreatedAt:         time.Now(),
	}

	if db.DB != nil {
		if err := db.WithTenant(c).Create(&assessment).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save lesson assessment"})
			return
		}

		if input.Preparation > 0 && input.ContentDelivery > 0 && input.StudentInteraction > 0 &&
			input.Adaptability > 0 && input.ObjectiveAchievement > 0 && input.LessonManagement > 0 {
			qScore := ComputeTutorQualityScore(
				input.Preparation, input.ContentDelivery, input.StudentInteraction,
				input.Adaptability, input.ObjectiveAchievement, input.LessonManagement,
			)
			quality := models.TutorQualityRecord{
				TenantID:             tenantID,
				ID:                   uuid.New().String(),
				BookingID:            input.BookingID,
				TutorID:              tutorID,
				Preparation:          input.Preparation,
				ContentDelivery:      input.ContentDelivery,
				StudentInteraction:   input.StudentInteraction,
				Adaptability:         input.Adaptability,
				ObjectiveAchievement: input.ObjectiveAchievement,
				LessonManagement:     input.LessonManagement,
				QualityScore:         qScore,
				MaterialsUploaded:    input.MaterialsUploaded,
				ReportOnTime:         true,
				CreatedAt:            time.Now(),
			}
			_ = db.WithTenant(c).Create(&quality).Error
		}
	}

	parentID := ""
	if assessment.ParentID != nil {
		parentID = *assessment.ParentID
	}
	dispatchTutorsPushAsync(TutorsPushRequest{
		TenantID:      tenantID,
		UserIDs:       dedupeTutorsUserIDs(assessment.StudentID, parentID),
		Title:         fmt.Sprintf("%s Lesson Report Ready", assessment.Subject),
		Body:          fmt.Sprintf("Score: %.0f%% (%s). %s", assessment.WeightedScore, assessment.PerformanceLevel, truncateTutorsPushBody(assessment.TutorObservation, 100)),
		Route:         "tutor_sessions",
		Type:          "tutor_lesson_assessed",
		ReferenceID:   assessment.ID,
		ExcludeUserID: tutorID,
	})
	if len(flags) > 0 {
		dispatchTutorsPushAsync(TutorsPushRequest{
			TenantID:      tenantID,
			Roles:         []string{"school_admin", "admin"},
			Title:         fmt.Sprintf("Tutor LQA Alert (%s)", assessment.Subject),
			Body:          fmt.Sprintf("Flags raised: %s", strings.Join(flags, ", ")),
			Route:         "tutor_sessions",
			Type:          "tutor_lqa_flag",
			ReferenceID:   assessment.ID,
			ExcludeUserID: tutorID,
		})
	}

	c.JSON(http.StatusCreated, gin.H{
		"assessment": assessment,
		"lqa_flags":  flags,
	})
}

// GetLessonAssessments lists immutable lesson assessments scoped to tutor, student, or parent.
// Private internal tutor notes are stripped when accessed by non-tutors.
func (h *Handler) GetLessonAssessments(c *gin.Context) {
	userIDVal, _ := c.Get("user_id")
	userID, _ := userIDVal.(string)
	studentID := strings.TrimSpace(c.Query("student_id"))

	var records []models.LessonAssessment
	if db.DB != nil {
		q := db.WithTenant(c).Order("created_at DESC")
		if studentID != "" {
			q = q.Where("student_id = ?", studentID)
		} else if userID != "" {
			q = q.Where("tutor_id = ? OR student_id = ? OR parent_id = ?", userID, userID, userID)
		}
		q.Find(&records)
	}

	for idx := range records {
		if records[idx].TutorID != userID {
			records[idx].PrivateNotes = ""
		}
	}

	c.JSON(http.StatusOK, gin.H{"assessments": records})
}

// SubmitStudentExperience records the 3-question student/parent post-lesson experience stream.
func (h *Handler) SubmitStudentExperience(c *gin.Context) {
	var input struct {
		BookingID                  string `json:"booking_id" binding:"required"`
		TutorID                    string `json:"tutor_id" binding:"required"`
		SubmittedByParent          bool   `json:"submitted_by_parent"`
		ExplainedClearly           int    `json:"explained_clearly" binding:"required,min=1,max=5"`
		LearnedSomethingNew        int    `json:"learned_something_new" binding:"required,min=1,max=5"`
		ComfortableAskingQuestions int    `json:"comfortable_asking_questions" binding:"required,min=1,max=5"`
		OverallRating              int    `json:"overall_rating" binding:"required,min=1,max=5"`
		LowRatingReason            string `json:"low_rating_reason"`
		Testimonial                string `json:"testimonial"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userIDVal, _ := c.Get("user_id")
	studentID, _ := userIDVal.(string)
	tenantVal, _ := c.Get("tenant_id")
	tenantID, _ := tenantVal.(string)

	feedback := models.StudentExperienceFeedback{
		TenantID:                   tenantID,
		ID:                         uuid.New().String(),
		BookingID:                  input.BookingID,
		TutorID:                    input.TutorID,
		StudentID:                  studentID,
		SubmittedByParent:          input.SubmittedByParent,
		ExplainedClearly:           input.ExplainedClearly,
		LearnedSomethingNew:        input.LearnedSomethingNew,
		ComfortableAskingQuestions: input.ComfortableAskingQuestions,
		OverallRating:              input.OverallRating,
		LowRatingReason:            input.LowRatingReason,
		Testimonial:                input.Testimonial,
		CreatedAt:                  time.Now(),
	}

	if db.DB != nil {
		if err := db.WithTenant(c).Create(&feedback).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save experience feedback"})
			return
		}
	}

	c.JSON(http.StatusCreated, gin.H{"feedback": feedback})
}

// GetAdminLQAReport returns school/platform administrator Lesson Quality Assurance & intervention insights.
func (h *Handler) GetAdminLQAReport(c *gin.Context) {
	var assessments []models.LessonAssessment
	var qualityRecords []models.TutorQualityRecord
	if db.DB != nil {
		db.WithTenant(c).Order("created_at DESC").Limit(100).Find(&assessments)
		db.WithTenant(c).Order("created_at DESC").Limit(100).Find(&qualityRecords)
	}

	flaggedCount := 0
	var totalScore float64
	for _, a := range assessments {
		totalScore += a.WeightedScore
		if a.LQAFlags != "" && a.LQAFlags != "[]" {
			flaggedCount++
		}
	}
	avgStudentScore := 0.0
	if len(assessments) > 0 {
		avgStudentScore = math.Round((totalScore/float64(len(assessments)))*10) / 10
	}

	var totalQuality float64
	for _, q := range qualityRecords {
		totalQuality += q.QualityScore
	}
	avgTutorQuality := 0.0
	if len(qualityRecords) > 0 {
		avgTutorQuality = math.Round((totalQuality/float64(len(qualityRecords)))*10) / 10
	}

	c.JSON(http.StatusOK, gin.H{
		"total_assessments":   len(assessments),
		"flagged_lessons":     flaggedCount,
		"avg_student_score":   avgStudentScore,
		"avg_tutor_quality":   avgTutorQuality,
		"recent_assessments":  assessments,
		"tutor_quality_audit": qualityRecords,
	})
}

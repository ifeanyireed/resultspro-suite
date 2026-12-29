package handlers

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"log"
	"math"
	"math/rand"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"exams-resultspro-backend/internal/database"
	"exams-resultspro-backend/internal/models"
	"exams-resultspro-backend/internal/utils"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type ExamHandler struct{}

func (h *ExamHandler) GetExams(c *gin.Context) {
	battleReadyOnly := c.Query("battleReady") == "true"



	db := database.DB.Preload("Subjects").Where("is_active = ?", true)
	if battleReadyOnly {
		db = db.Where("is_battle_ready = ?", true)
	}

	var exams []models.Exam
	if err := db.Find(&exams).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch exams"})
		return
	}

	log.Printf("GetExams found %d exams", len(exams))
	for _, e := range exams {
		log.Printf("Exam: %s (ID: %d), Subjects: %d", e.Name, e.ID, len(e.Subjects))
	}

	type ExamInfo struct {
		ID        string     `json:"id"`
		DbID      int        `json:"dbId"`
		Name      string     `json:"name"`
		Subjects  int        `json:"subjects"`
		YearRange string     `json:"yearRange"`
		ExamDate  *time.Time `json:"examDate"`
		IsPopular bool       `json:"isPopular"`
		IsCurated bool       `json:"isCurated"`
		IsActive  bool       `json:"isActive"`
		IsBattleReady bool   `json:"isBattleReady"`
	}

	type CategoryGroup struct {
		Name  string     `json:"name"`
		Exams []ExamInfo `json:"exams"`
	}

	categoriesMap := make(map[string]*CategoryGroup)

	for _, exam := range exams {
		if _, ok := categoriesMap[exam.Category]; !ok {
			categoriesMap[exam.Category] = &CategoryGroup{
				Name:  exam.Category,
				Exams: []ExamInfo{},
			}
		}

		categoriesMap[exam.Category].Exams = append(categoriesMap[exam.Category].Exams, ExamInfo{
			ID:        exam.Slug,
			DbID:      exam.ID,
			Name:      exam.Name,
			Subjects:  len(exam.Subjects),
			YearRange: exam.YearRange,
			ExamDate:  exam.ExamDate,
			IsPopular: exam.IsPopular,
			IsCurated: exam.IsCurated,
			IsActive:  exam.IsActive,
			IsBattleReady: exam.IsBattleReady,
		})
	}

	result := []*CategoryGroup{}
	for _, group := range categoriesMap {
		result = append(result, group)
	}

	c.JSON(http.StatusOK, result)
}

func (h *ExamHandler) GetSubjectsByExam(c *gin.Context) {
	examIdOrSlug := c.Param("examId")
	if examIdOrSlug == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Exam ID or slug is required"})
		return
	}

	var exam models.Exam
	db := database.DB.Preload("Subjects.Topics")
	
	var err error
	if id, errConv := strconv.Atoi(examIdOrSlug); errConv == nil {
		err = db.First(&exam, id).Error
	} else {
		err = db.Where("slug = ?", examIdOrSlug).First(&exam).Error
	}

	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Exam not found", "details": err.Error()})
		return
	}

	userID, exists := c.Get("userId")
	var user models.User
	if exists {
		database.DB.First(&user, "id = ?", userID)
	}


	type SimpleTopic struct {
		Name      string `json:"name"`
		Questions int    `json:"questions"`
	}

	type SubjectInfo struct {
		ID        int           `json:"id"`
		Slug      string        `json:"slug"`
		Name      string        `json:"name"`
		Questions int           `json:"questions"`
		McqCount  int           `json:"mcqCount"`
		TheoryCount int         `json:"theoryCount"`
		Completed int           `json:"completed"`
		IsLocked  bool          `json:"isLocked"`

		Color     string        `json:"color"`
		Reward    int           `json:"reward"`
		Topics    []SimpleTopic `json:"topics"`
	}

	var allTopicIDs []int
	for _, subject := range exam.Subjects {
		for _, topic := range subject.Topics {
			allTopicIDs = append(allTopicIDs, topic.ID)
		}
	}

	type TopicStats struct {
		TopicID int
		Type    string
		Count   int
	}
	var topicStats []TopicStats
	if len(allTopicIDs) > 0 {
		database.DB.Model(&models.Question{}).Select("topic_id, type, count(*) as count").Where("topic_id IN ?", allTopicIDs).Group("topic_id, type").Scan(&topicStats)
	}

	topicTotalMap := make(map[int]int)

	for _, ts := range topicStats {
		topicTotalMap[ts.TopicID] += ts.Count
	}

	subjects := []SubjectInfo{}
	for _, subject := range exam.Subjects {
		var subjectTopics []SimpleTopic
		totalQuestions := 0
		mcqCount := 0
		theoryCount := 0

		for _, topic := range subject.Topics {
			tq := topicTotalMap[topic.ID]
			totalQuestions += tq
			
			// Accumulate by type for the subject
			for _, ts := range topicStats {
				if ts.TopicID == topic.ID {
					if ts.Type == "theory" || ts.Type == "practical" {
						theoryCount += ts.Count
					} else {
						mcqCount += ts.Count
					}
				}
			}

			subjectTopics = append(subjectTopics, SimpleTopic{
				Name:      topic.Name,
				Questions: tq,
			})
		}

		completed := 0
		if exists && totalQuestions > 0 {
			var answeredCount int64
			database.DB.Model(&models.UserAnswer{}).
				Joins("JOIN nat_exams_questions ON nat_exams_questions.id = nat_exams_user_answers.question_id").
				Joins("JOIN nat_exams_topics ON nat_exams_topics.id = nat_exams_questions.topic_id").
				Where("nat_exams_user_answers.user_id = ? AND nat_exams_topics.subject_id = ? AND nat_exams_user_answers.is_correct = ?", userID, subject.ID, true).
				Count(&answeredCount)

			completed = int(math.Round((float64(answeredCount) / float64(totalQuestions)) * 100))
		}

		subjects = append(subjects, SubjectInfo{
			ID:        subject.ID,
			Slug:      subject.Slug,
			Name:      subject.Name,
			Questions: totalQuestions,
			McqCount:  mcqCount,
			TheoryCount: theoryCount,
			Completed: completed,
				IsLocked:  exists && utils.IsSubjectLocked(&user, exam.Name, fmt.Sprintf("%d", subject.ID)),

			Color:     subject.Color,
			Reward:    10,
			Topics:    subjectTopics,
		})
	}

	// Calculate real percentile if user is logged in
	percentile := 0.0
	if exists {
		var totalUsersInExam int64
		database.DB.Table("nat_exams_user_answers").
			Joins("JOIN nat_exams_questions ON nat_exams_questions.id = nat_exams_user_answers.question_id").
			Joins("JOIN nat_exams_topics ON nat_exams_topics.id = nat_exams_questions.topic_id").
			Joins("JOIN nat_exams_subjects ON nat_exams_subjects.id = nat_exams_topics.subject_id").
			Where("nat_exams_subjects.exam_id = ?", exam.ID).
			Distinct("nat_exams_user_answers.user_id").
			Count(&totalUsersInExam)

		if totalUsersInExam > 0 {
			var myScore int64
			database.DB.Table("nat_exams_user_answers").
				Joins("JOIN nat_exams_questions ON nat_exams_questions.id = nat_exams_user_answers.question_id").
				Joins("JOIN nat_exams_topics ON nat_exams_topics.id = nat_exams_questions.topic_id").
				Joins("JOIN nat_exams_subjects ON nat_exams_subjects.id = nat_exams_topics.subject_id").
				Where("nat_exams_subjects.exam_id = ? AND nat_exams_user_answers.user_id = ? AND nat_exams_user_answers.is_correct = ?", exam.ID, userID, true).
				Count(&myScore)

			var usersWithLowerScore int64
			database.DB.Raw(`
				SELECT COUNT(*) FROM (
					SELECT user_id, COUNT(*) as score 
					FROM nat_exams_user_answers 
					JOIN nat_exams_questions ON nat_exams_questions.id = nat_exams_user_answers.question_id 
					JOIN nat_exams_topics ON nat_exams_topics.id = nat_exams_questions.topic_id 
					JOIN nat_exams_subjects ON nat_exams_subjects.id = nat_exams_topics.subject_id 
					WHERE nat_exams_subjects.exam_id = ? AND nat_exams_user_answers.is_correct = true
					GROUP BY user_id
					HAVING score < ?
				) AS scores`, exam.ID, myScore).Scan(&usersWithLowerScore)

			percentile = (float64(usersWithLowerScore) / float64(totalUsersInExam)) * 100
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"examName":   exam.Name,
		"subjects":   subjects,
		"percentile": percentile,
	})
}

func (h *ExamHandler) GetTopicsBySubject(c *gin.Context) {
	subjectIdStr := c.Param("subjectId")
	if subjectIdStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Subject ID is required"})
		return
	}

	var subject models.Subject
	if id, err := strconv.Atoi(subjectIdStr); err == nil {
		if err := database.DB.Where("id = ?", id).First(&subject).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Subject not found"})
			return
		}
	} else {
		if err := database.DB.Where("slug = ?", subjectIdStr).First(&subject).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Subject not found"})
			return
		}
	}

	var topics []models.Topic
	if err := database.DB.Where("subject_id = ?", subject.ID).Order("id asc").Find(&topics).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch topics"})
		return
	}

	userID, exists := c.Get("userId")
	var user models.User
	if exists {
		database.DB.First(&user, "id = ?", userID)
	}


	type TopicInfo struct {
		ID         int    `json:"id"`
		Name       string `json:"name"`
		Questions  int    `json:"questions"`
		Completed  bool   `json:"completed"`
		Active     bool   `json:"active"`
		Locked     bool   `json:"locked"`
		Difficulty      string  `json:"difficulty"`
		Reward          int     `json:"reward"`
		Mastery         int     `json:"mastery"`
		SyllabusContent *string `json:"syllabusContent"`
		AiLessonNotes   *string `json:"aiLessonNotes"`
	}

	type TopicAgg struct {
		TopicID       int
		Total         int
		HardCount     int
		MediumCount   int
		TotalReward   int
	}
	var topicAggs []TopicAgg
	database.DB.Model(&models.Question{}).
		Select("topic_id, count(*) as total, sum(case when difficulty='hard' then 1 else 0 end) as hard_count, sum(case when difficulty='medium' then 1 else 0 end) as medium_count, sum(coin_reward) as total_reward").
		Where("topic_id IN (SELECT id FROM nat_exams_topics WHERE subject_id = ?) AND status = ?", subject.ID, "published").
		Group("topic_id").Scan(&topicAggs)

	topicAggMap := make(map[int]TopicAgg)
	for _, agg := range topicAggs {
		topicAggMap[agg.TopicID] = agg
	}

	formattedTopics := []TopicInfo{}
	for _, topic := range topics {
		agg := topicAggMap[topic.ID]
		totalQuestions := agg.Total
		completed := false
		mastery := 0
		active := false

		if exists && totalQuestions > 0 {
			var answers []models.UserAnswer
			database.DB.Joins("JOIN nat_exams_questions ON nat_exams_questions.id = nat_exams_user_answers.question_id").
				Where("nat_exams_user_answers.user_id = ? AND nat_exams_questions.topic_id = ?", userID, topic.ID).
				Find(&answers)

			correctCount := 0
			for _, a := range answers {
				if a.IsCorrect {
					correctCount++
				}
			}

			mastery = int(math.Round((float64(correctCount) / float64(totalQuestions)) * 100))
			completed = mastery >= 80
			active = len(answers) > 0 && mastery < 80
		}

		avgDifficulty := "Medium"
		if totalQuestions > 0 {
			if agg.HardCount > 0 {
				avgDifficulty = "Hard"
			} else if agg.MediumCount > 0 {
				avgDifficulty = "Medium"
			} else {
				avgDifficulty = "Easy"
			}
		}

		avgReward := 5
		if totalQuestions > 0 {
			avgReward = int(math.Round(float64(agg.TotalReward) / float64(totalQuestions)))
		}

		formattedTopics = append(formattedTopics, TopicInfo{
			ID:         topic.ID,
			Name:       topic.Name,
			Questions:  totalQuestions,
			Completed:  completed,
			Active:     active,
			Locked:     false,
			Difficulty:      avgDifficulty,
			Reward:          avgReward,
			Mastery:         mastery,
			SyllabusContent: topic.SyllabusContent,
			AiLessonNotes:   topic.AiLessonNotes,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"subjectName": subject.Name,
		"topics":      formattedTopics,
	})
}

func (h *ExamHandler) GetQuestionsBySubject(c *gin.Context) {
	subjectIdStr := c.Param("subjectId")
	if subjectIdStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Subject ID is required"})
		return
	}

	limitStr := c.DefaultQuery("limit", "10")
	var limit int
	if limitStr == "all" {
		limit = 1000
	} else {
		limit, _ = strconv.Atoi(limitStr)
		if limit <= 0 {
			limit = 10
		}
	}

	qType := c.Query("type")

	query := database.DB.Debug().Model(&models.Question{}).
		Preload("Options", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "question_id", "option_text", "order_index") // Hide IsCorrect
		}).
		Preload("Topic").Preload("Topic.Subject").Preload("Topic.Subject.Exam").
		Where("status = ?", "published")

	if qType != "" {
		if strings.ToLower(qType) == "mcq" {
			query = query.Where("LOWER(type) IN ('mcq', 'mcqs')")
		} else {
			query = query.Where("LOWER(type) = ?", strings.ToLower(qType))
		}
	}

	var subject models.Subject
	if id, err := strconv.Atoi(subjectIdStr); err == nil {
		query = query.Where("topic_id IN (SELECT id FROM nat_exams_topics WHERE subject_id = ?)", id)
		database.DB.Preload("Exam").First(&subject, id)
	} else {
		query = query.Where("topic_id IN (SELECT id FROM nat_exams_topics WHERE subject_id IN (SELECT id FROM nat_exams_subjects WHERE slug = ?))", subjectIdStr)
		database.DB.Preload("Exam").Where("slug = ?", subjectIdStr).First(&subject)
	}

	if subject.Exam != nil {
		userIDVal, exists := c.Get("userId")
		if exists {
			var user models.User
			if err := database.DB.Where("id = ?", userIDVal).First(&user).Error; err == nil {
				if err := utils.CheckIcanAccess(&user, subject.Exam.Name, fmt.Sprintf("%d", subject.ID)); err != nil {
					c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
					return
				}
			}
		}
	}

	yearStr := c.Query("year")
	if yearStr != "" {
		if year, err := strconv.Atoi(yearStr); err == nil {
			query = query.Where("nat_exams_questions.year = ?", year)
		}
	}

	// 1. Redis Question Pool Cache lookup (24h TTL)
	tenantScope := "global"
	if tid, exists := c.Get("tenantId"); exists && tid != nil && fmt.Sprintf("%v", tid) != "" {
		tenantScope = fmt.Sprintf("tenant_%v", tid)
	}
	cleanSubj := strings.ToLower(strings.TrimSpace(subjectIdStr))
	cleanYear := strings.ToLower(strings.TrimSpace(yearStr))
	if cleanYear == "" {
		cleanYear = "all"
	}
	cleanType := strings.ToLower(strings.TrimSpace(qType))
	if cleanType == "" {
		cleanType = "all"
	}
	poolKey := ""
	if database.GlobalRedis != nil {
		poolKey = database.GlobalRedis.BuildKey("exams", tenantScope, "pool", fmt.Sprintf("subj_%s:yr_%s:type_%s", cleanSubj, cleanYear, cleanType))
		if cachedVal, hit := database.GlobalRedis.Get(c.Request.Context(), poolKey); hit && cachedVal != "" {
			var cachedQuestions []models.Question
			if err := json.Unmarshal([]byte(cachedVal), &cachedQuestions); err == nil && len(cachedQuestions) > 0 && hasPopulatedMcqOptions(cachedQuestions) {
				shuffled := make([]models.Question, len(cachedQuestions))
				copy(shuffled, cachedQuestions)
				rand.Shuffle(len(shuffled), func(i, j int) {
					shuffled[i], shuffled[j] = shuffled[j], shuffled[i]
				})
				if limit > 0 && limit < len(shuffled) {
					shuffled = shuffled[:limit]
				}
				log.Printf("⚡ [GetQuestionsBySubject] Served %d questions from Redis pool cache (%s)", len(shuffled), poolKey)
				c.JSON(http.StatusOK, shuffled)
				return
			}
		}
	}

	// 2. Fetch up to 500 questions from Neon Postgres to seed the Redis question pool
	var poolQuestions []models.Question
	if err := query.Select("nat_exams_questions.*").Limit(500).Find(&poolQuestions).Error; err == nil && len(poolQuestions) > 0 {
		if database.GlobalRedis != nil && poolKey != "" && hasPopulatedMcqOptions(poolQuestions) {
			if poolBytes, err := json.Marshal(poolQuestions); err == nil {
				_ = database.GlobalRedis.Set(c.Request.Context(), poolKey, string(poolBytes), 86400)
				log.Printf("⚡ [GetQuestionsBySubject] Cached %d questions in Redis pool: %s", len(poolQuestions), poolKey)
			}
		}
		result := poolQuestions
		if limit > 0 && limit < len(result) {
			rand.Shuffle(len(result), func(i, j int) {
				result[i], result[j] = result[j], result[i]
			})
			result = result[:limit]
		}
		c.JSON(http.StatusOK, result)
		return
	}

	// 3. Fallback direct DB query
	var questions []models.Question
	if err := query.Select("nat_exams_questions.*").Order("RANDOM()").Limit(limit).Find(&questions).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch questions"})
		return
	}

	log.Printf("GetQuestionsBySubject: subjectId=%s, year=%s, type=%s, limit=%d, found=%d", subjectIdStr, yearStr, qType, limit, len(questions))

	c.JSON(http.StatusOK, questions)
}

func (h *ExamHandler) GetFullSyllabus(c *gin.Context) {
	examIdOrSlug := c.Param("examId")
	if examIdOrSlug == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Exam ID or slug is required"})
		return
	}

	var exam models.Exam
	query := database.DB.Preload("Subjects.Topics")

	if id, err := strconv.Atoi(examIdOrSlug); err == nil {
		if err := query.Where("id = ?", id).First(&exam).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Exam not found"})
			return
		}
	} else {
		if err := query.Where("slug = ?", examIdOrSlug).First(&exam).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Exam not found"})
			return
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"exam": exam,
	})
}

func (h *ExamHandler) GetSubjectById(c *gin.Context) {
	idStr := c.Param("subjectId")
	var subject models.Subject
	if err := database.DB.Preload("Topics").Where("id = ? OR slug = ?", idStr, idStr).First(&subject).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Subject not found"})
		return
	}

	// Normalize URL if it's relative (for old records)
	if subject.TextbookURL != nil && strings.HasPrefix(*subject.TextbookURL, "/uploads") {
		baseURL := strings.TrimRight(os.Getenv("BACKEND_URL"), "/")
		if baseURL != "" {
			normalized := baseURL + *subject.TextbookURL
			subject.TextbookURL = &normalized
		}
	}

	c.JSON(http.StatusOK, subject)
}

func (h *ExamHandler) GetYearsBySubject(c *gin.Context) {
	subjectIdStr := c.Param("subjectId")
	userID, exists := c.Get("userId")
	var user models.User
	if exists {
		database.DB.First(&user, "id = ?", userID)
	}


	var subject models.Subject
	if id, err := strconv.Atoi(subjectIdStr); err == nil {
		database.DB.Where("id = ?", id).First(&subject)
	} else {
		database.DB.Where("slug = ?", subjectIdStr).First(&subject)
	}

	if subject.ID == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Subject not found"})
		return
	}

	type YearStat struct {
		Year           int  `json:"year"`
		Questions      int  `json:"questions"`
		AnsweredCount  int  `json:"answeredCount"`
		IsCompleted    bool `json:"isCompleted"`
		Mastery        int  `json:"mastery"`
	}

	var rawStats []struct {
		Year int
		Total int
	}

	database.DB.Table("nat_exams_questions").
		Select("nat_exams_questions.year, count(*) as total").
		Joins("JOIN nat_exams_topics ON nat_exams_topics.id = nat_exams_questions.topic_id").
		Where("nat_exams_topics.subject_id = ? AND nat_exams_questions.year IS NOT NULL", subject.ID).
		Group("nat_exams_questions.year").
		Order("nat_exams_questions.year desc").
		Scan(&rawStats)

	var yearStats []YearStat
	totalMastery := 0

	for _, rs := range rawStats {
		answeredCount := int64(0)
		if exists {
			database.DB.Model(&models.UserAnswer{}).
				Joins("JOIN nat_exams_questions ON nat_exams_questions.id = nat_exams_user_answers.question_id").
				Joins("JOIN nat_exams_topics ON nat_exams_topics.id = nat_exams_questions.topic_id").
				Where("nat_exams_user_answers.user_id = ? AND nat_exams_topics.subject_id = ? AND nat_exams_questions.year = ? AND nat_exams_user_answers.is_correct = ?", userID, subject.ID, rs.Year, true).
				Count(&answeredCount)
		}

		mastery := 0
		if rs.Total > 0 {
			mastery = int(math.Round((float64(answeredCount) / float64(rs.Total)) * 100))
		}
		
		totalMastery += mastery

		yearStats = append(yearStats, YearStat{
			Year:          rs.Year,
			Questions:     rs.Total,
			AnsweredCount: int(answeredCount),
			IsCompleted:   mastery >= 80,
			Mastery:       mastery,
		})
	}

	readyPercent := 0
	if len(yearStats) > 0 {
		readyPercent = totalMastery / len(yearStats)
	}

	c.JSON(http.StatusOK, gin.H{
		"subjectName":  subject.Name,
		"years":         yearStats,
		"readyPercent": readyPercent,
	})
}

func (h *ExamHandler) DownloadSyllabusTemplate(c *gin.Context) {
	headers := "topic_id,exam,subject,topic,syllabus_content\n"
	content := "0,JAMB,Commerce,Introduction to Commerce,\"Commerce is the exchange of goods and services...\"\n"
	csv := headers + content

	c.Header("Content-Disposition", "attachment; filename=syllabus_template.csv")
	c.Data(http.StatusOK, "text/csv", []byte(csv))
}

func toSlug(s string) string {
	s = strings.ToLower(s)
	s = strings.ReplaceAll(s, " ", "-")
	return s
}

func (h *ExamHandler) ImportSyllabus(c *gin.Context) {
	// subjectID is not used in the refined auto-hierarchy import logic

	file, _, err := c.Request.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File is required"})
		return
	}
	defer file.Close()

	reader := csv.NewReader(file)
	// Skip header
	if _, err := reader.Read(); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to read CSV header"})
		return
	}

	records, err := reader.ReadAll()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to parse CSV"})
		return
	}

	var createdCount, updatedCount, skippedCount int
	var errors []string

	for i, record := range records {
		if len(record) < 5 {
			errors = append(errors, fmt.Sprintf("Row %d: insufficient columns (min 5)", i+1))
			skippedCount++
			continue
		}

		topicID, _ := strconv.Atoi(strings.TrimSpace(record[0]))
		examName := strings.TrimSpace(record[1])
		subjectName := strings.TrimSpace(record[2])
		topicName := strings.TrimSpace(record[3])
		syllabusContent := strings.TrimSpace(record[4])

		if topicName == "" {
			continue
		}

		// 1. Resolve Hierarchy by Name and create if missing
		var exam models.Exam
		if err := database.DB.Where("name LIKE ?", examName).First(&exam).Error; err != nil {
			// Create Exam if not found
			exam = models.Exam{
				Name: examName,
				Slug: toSlug(examName),
				Category: "General",
				IsActive: true,
			}
			if err := database.DB.Create(&exam).Error; err != nil {
				errors = append(errors, fmt.Sprintf("Row %d: Failed to create exam '%s'", i+1, examName))
				skippedCount++
				continue
			}
		}

		var subject models.Subject
		if err := database.DB.Where("exam_id = ? AND name LIKE ?", exam.ID, subjectName).First(&subject).Error; err != nil {
			// Create Subject if not found
			subject = models.Subject{
				ExamID: exam.ID,
				Name:   subjectName,
				Slug:   toSlug(subjectName),
				Color:  "blue",
			}
			if err := database.DB.Create(&subject).Error; err != nil {
				errors = append(errors, fmt.Sprintf("Row %d: Failed to create subject '%s' for exam '%s'", i+1, subjectName, examName))
				skippedCount++
				continue
			}
		}

		targetSubjectID := subject.ID

		// 2. Resolve Topic
		var topic models.Topic
		isNewTopic := true

		// Check if we have a valid topicID to update
		if topicID > 0 {
			if err := database.DB.Where("id = ?", topicID).First(&topic).Error; err == nil {
				isNewTopic = false
			}
		}

		// If no topicID or topic not found by ID, try finding by name within this subject
		if isNewTopic {
			if err := database.DB.Where("subject_id = ? AND name = ?", targetSubjectID, topicName).First(&topic).Error; err == nil {
				isNewTopic = false
			}
		}

		// 3. Apply changes and Save/Create
		topic.Name = topicName
		topic.SyllabusContent = &syllabusContent
		topic.SubjectID = targetSubjectID

		if isNewTopic {
			// Find last order index for new topics
			var lastTopic models.Topic
			database.DB.Where("subject_id = ?", targetSubjectID).Order("order_index desc").First(&lastTopic)
			topic.OrderIndex = lastTopic.OrderIndex + 1
			
			if err := database.DB.Create(&topic).Error; err == nil {
				createdCount++
			} else {
				errors = append(errors, fmt.Sprintf("Row %d: Failed to create topic '%s'", i+1, topicName))
				skippedCount++
			}
		} else {
			if err := database.DB.Save(&topic).Error; err == nil {
				updatedCount++
			} else {
				errors = append(errors, fmt.Sprintf("Row %d: Failed to update topic '%s'", i+1, topicName))
				skippedCount++
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message": fmt.Sprintf("Import completed: %d created, %d updated, %d skipped", createdCount, updatedCount, skippedCount),
		"created": createdCount,
		"updated": updatedCount,
		"skipped": skippedCount,
		"errors":  errors,
	})
}

// StartExamSession initializes a server-authoritative timer in Redis for a CBT exam session
func (h *ExamHandler) StartExamSession(c *gin.Context) {
	var input struct {
		SessionID       string `json:"sessionId"`
		DurationMinutes int    `json:"durationMinutes"`
		DurationSeconds int    `json:"durationSeconds"`
		ExamID          string `json:"examId"`
		SubjectID       string `json:"subjectId"`
	}

	_ = c.ShouldBindJSON(&input)

	sessionID := strings.TrimSpace(input.SessionID)
	if sessionID == "" {
		sessionID = uuid.New().String()
	}

	durationSeconds := input.DurationSeconds
	if durationSeconds <= 0 {
		if input.DurationMinutes > 0 {
			durationSeconds = input.DurationMinutes * 60
		} else {
			durationSeconds = 7200 // Default 2 hours for standard JAMB/WAEC CBT
		}
	}

	if database.GlobalRedis != nil {
		if err := database.GlobalRedis.SetExamTimer(c.Request.Context(), sessionID, durationSeconds); err != nil {
			log.Printf("⚠️ [StartExamSession] Warning: failed to set exam timer in Redis: %v", err)
		}
	}

	now := time.Now().UTC()
	expiresAt := now.Add(time.Duration(durationSeconds) * time.Second)

	c.JSON(http.StatusOK, gin.H{
		"sessionId":        sessionID,
		"durationSeconds":  durationSeconds,
		"remainingSeconds": durationSeconds,
		"startedAt":        now,
		"expiresAt":        expiresAt,
		"status":           "active",
	})
}

// GetExamSessionTimer retrieves the server-authoritative countdown for an active exam session
func (h *ExamHandler) GetExamSessionTimer(c *gin.Context) {
	sessionID := strings.TrimSpace(c.Param("sessionId"))
	if sessionID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Session ID is required"})
		return
	}

	if database.GlobalRedis != nil {
		state, found, err := database.GlobalRedis.GetExamTimerState(c.Request.Context(), sessionID)
		if err == nil && found && state != nil {
			remaining, _, _ := database.GlobalRedis.GetRemainingExamTime(c.Request.Context(), sessionID)
			status := "active"
			if remaining <= 0 {
				status = "expired"
			}
			c.JSON(http.StatusOK, gin.H{
				"sessionId":        sessionID,
				"remainingSeconds": remaining,
				"isExpired":        remaining <= 0,
				"status":           status,
				"startTime":        state.StartTime,
				"durationSeconds":  state.DurationSeconds,
				"expiresAt":        state.ExpiresAt,
			})
			return
		}
	}

	// Fail-open response if timer not in cache
	c.JSON(http.StatusOK, gin.H{
		"sessionId":        sessionID,
		"remainingSeconds": 0,
		"isExpired":        false,
		"status":           "untracked",
		"message":          "No active authoritative timer found in cache",
	})
}

// SubmitExamSession finalizes an exam session and clears the authoritative timer
func (h *ExamHandler) SubmitExamSession(c *gin.Context) {
	sessionID := strings.TrimSpace(c.Param("sessionId"))
	if sessionID == "" {
		var input struct {
			SessionID string `json:"sessionId"`
		}
		if err := c.ShouldBindJSON(&input); err == nil {
			sessionID = strings.TrimSpace(input.SessionID)
		}
	}

	if sessionID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Session ID is required"})
		return
	}

	remaining := 0
	if database.GlobalRedis != nil {
		rem, _, _ := database.GlobalRedis.GetRemainingExamTime(c.Request.Context(), sessionID)
		remaining = rem
		_ = database.GlobalRedis.ClearExamTimer(c.Request.Context(), sessionID)
	}

	c.JSON(http.StatusOK, gin.H{
		"sessionId":        sessionID,
		"submitted":        true,
		"status":           "completed",
		"timeRemainingSec": remaining,
		"submittedAt":      time.Now().UTC(),
	})
}



package handlers

import (
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"net/http"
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

type QuizHandler struct{}

func hasPopulatedMcqOptions(questions []models.Question) bool {
	sawMcq := false
	for _, q := range questions {
		t := strings.ToLower(strings.TrimSpace(q.Type))
		if t == "mcq" || t == "mcqs" || t == "" {
			sawMcq = true
			if len(q.Options) > 0 {
				return true
			}
		}
	}
	return !sawMcq
}

func (h *QuizHandler) GetQuestionsByTopic(c *gin.Context) {
	topicIdStr := c.Param("topicId")
	if topicIdStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Topic ID is required"})
		return
	}

	limitStr := c.DefaultQuery("limit", "10")
	var limit int
	if limitStr == "all" {
		limit = 1000 // effectively all for most topics
	} else {
		limit, _ = strconv.Atoi(limitStr)
		if limit <= 0 {
			limit = 10
		}
	}

	topicId, err := strconv.Atoi(topicIdStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Topic ID"})
		return
	}

	qType := c.Query("type") // mcq or theory

	var questions []models.Question
	query := database.DB.Debug().Preload("Options", func(db *gorm.DB) *gorm.DB {
		return db.Select("id", "question_id", "option_text", "order_index") // Hide IsCorrect
	}).Preload("Topic").Preload("Topic.Subject").Preload("Topic.Subject.Exam").Where("topic_id = ? AND status = ?", topicId, "published")

	var topic models.Topic
	database.DB.Preload("Subject.Exam").First(&topic, topicId)

	if topic.Subject != nil && topic.Subject.Exam != nil {
		userIDVal, exists := c.Get("userId")
		if exists {
			var user models.User
			if err := database.DB.Where("id = ?", userIDVal).First(&user).Error; err == nil {
				if err := utils.CheckIcanAccess(&user, topic.Subject.Exam.Name, fmt.Sprintf("%d", topic.Subject.ID)); err != nil {
					c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
					return
				}
			}
		}
	}

	cleanType := strings.ToLower(strings.TrimSpace(qType))
	if cleanType != "" {
		if cleanType == "mcq" {
			query = query.Where("LOWER(type) IN ('mcq', 'mcqs')")
		} else {
			query = query.Where("LOWER(type) = ?", cleanType)
		}
	} else {
		cleanType = "all"
	}

	// 1. Redis Question Pool Cache lookup (24h TTL)
	tenantScope := "global"
	if tid, exists := c.Get("tenantId"); exists && tid != nil && fmt.Sprintf("%v", tid) != "" {
		tenantScope = fmt.Sprintf("tenant_%v", tid)
	}
	poolKey := ""
	if database.GlobalRedis != nil {
		poolKey = database.GlobalRedis.BuildKey("exams", tenantScope, "pool", fmt.Sprintf("topic_%d:type_%s", topicId, cleanType))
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
				log.Printf("⚡ [GetQuestionsByTopic] Served %d questions from Redis pool cache (%s)", len(shuffled), poolKey)
				c.JSON(http.StatusOK, shuffled)
				return
			}
		}
	}

	// 2. Fetch up to 500 questions from Neon Postgres to seed the Redis question pool
	var poolQuestions []models.Question
	if err := query.Limit(500).Find(&poolQuestions).Error; err == nil && len(poolQuestions) > 0 {
		if database.GlobalRedis != nil && poolKey != "" && hasPopulatedMcqOptions(poolQuestions) {
			if poolBytes, err := json.Marshal(poolQuestions); err == nil {
				_ = database.GlobalRedis.Set(c.Request.Context(), poolKey, string(poolBytes), 86400)
				log.Printf("⚡ [GetQuestionsByTopic] Cached %d questions in Redis pool: %s", len(poolQuestions), poolKey)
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

	if err := query.Order("RANDOM()").Limit(limit).Find(&questions).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch questions"})
		return
	}

	log.Printf("GetQuestionsByTopic: topicId=%d, type=%s, limit=%d, found=%d", topicId, qType, limit, len(questions))

	c.JSON(http.StatusOK, questions)
}

func (h *QuizHandler) GetAvailableQuestionTypes(c *gin.Context) {
	topicId := c.Query("topicId")
	subjectId := c.Query("subjectId")
	year := c.Query("year")

	var counts []struct {
		Type  string
		Count int
	}

	query := database.DB.Model(&models.Question{}).Select("type, count(*) as count").Where("status = ?", "published")

	if topicId != "" {
		query = query.Where("topic_id = ?", topicId)
	} else if subjectId != "" {
		query = query.Where("topic_id IN (SELECT id FROM nat_exams_topics WHERE subject_id = ?)", subjectId)
		if year != "" {
			query = query.Where("year = ?", year)
		}
	} else {
		c.JSON(http.StatusBadRequest, gin.H{"error": "topicId or subjectId is required"})
		return
	}

	query.Group("type").Scan(&counts)

	result := gin.H{
		"mcq":    false,
		"theory": false,
	}

	for _, c := range counts {
		if c.Count > 0 {
			normalizedType := strings.ToLower(c.Type)
			if normalizedType == "mcqs" {
				normalizedType = "mcq"
			}
			result[normalizedType] = true
		}
	}

	c.JSON(http.StatusOK, result)
}

func (h *QuizHandler) SubmitAnswer(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var input struct {
		QuestionID       string `json:"questionId" binding:"required"`
		SelectedOptionID string `json:"selectedOptionId"` // for MCQ
		TextAnswer       string `json:"textAnswer"`       // for Theory
		TimeTakenMs      int    `json:"timeTakenMs"`
		SessionID        string `json:"sessionId" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// 1. Anti-Cheat Rate Limiting: Maximum 2 submissions per second per student
	if database.GlobalRedis != nil {
		rateKey := database.GlobalRedis.BuildKey("exams", "global", "ratelimit", fmt.Sprintf("submit:%s", userID))
		allowed, _, err := database.GlobalRedis.RateLimit(c.Request.Context(), rateKey, 2, 1)
		if err == nil && !allowed {
			c.JSON(http.StatusTooManyRequests, gin.H{
				"error": "Rate limit exceeded: Maximum 2 answer submissions per second allowed",
			})
			return
		}
	}

	// 2. Server-Authoritative CBT Session Timer Tracking
	var remainingSec int = -1
	if database.GlobalRedis != nil && strings.TrimSpace(input.SessionID) != "" {
		remaining, exists, err := database.GlobalRedis.GetRemainingExamTime(c.Request.Context(), input.SessionID)
		if err == nil && exists {
			remainingSec = remaining
			if remaining <= 0 {
				c.JSON(http.StatusForbidden, gin.H{
					"error":       "Exam time has expired. Submissions are no longer accepted for this session.",
					"timeExpired": true,
					"remainingMs": 0,
				})
				return
			}
		}
	}

	var question models.Question
	if err := database.DB.Preload("Options").Preload("Topic.Subject.Exam").Where("id = ?", input.QuestionID).First(&question).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Question not found"})
		return
	}

	examName := ""
	if question.Topic != nil && question.Topic.Subject != nil && question.Topic.Subject.Exam != nil {
		examName = question.Topic.Subject.Exam.Name
	}

	var isCorrect bool
	var feedback string
	var correctOptionId *string

	if question.Type == "theory" || question.Type == "Theory" {
		var err error
		isCorrect, feedback, err = utils.ValidateTheoryAnswer(c.Request.Context(), question.BodyText, question.ExplanationStandard, input.TextAnswer, examName)
		if err != nil {
			log.Printf("AI Validation Error: %v", err)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "AI Validation failed: " + err.Error()})
			return
		}
	} else {
		var correctOption *models.QuestionOption
		for i, opt := range question.Options {
			if opt.IsCorrect {
				correctOption = &question.Options[i]
				break
			}
		}
		isCorrect = correctOption != nil && correctOption.ID == input.SelectedOptionID
		if correctOption != nil {
			correctOptionId = &correctOption.ID
		}
		if question.ExplanationStandard != nil {
			feedback = *question.ExplanationStandard
		}
	}

	coinsEarned := 0
	streakBonus := 0
	isNewStreakDay := false

	err := database.DB.Transaction(func(tx *gorm.DB) error {
		var user models.User
		if err := tx.Where("id = ?", userID).First(&user).Error; err != nil {
			return err
		}

		now := time.Now()
		today := now.Truncate(24 * time.Hour)

		// 1. Calculate Streak
		if user.LastActiveAt == nil {
			user.StreakCurrent = 1
			isNewStreakDay = true
		} else {
			lastActive := user.LastActiveAt.Truncate(24 * time.Hour)
			if lastActive.Equal(today.AddDate(0, 0, -1)) {
				user.StreakCurrent++
				isNewStreakDay = true
			} else if lastActive.Before(today.AddDate(0, 0, -1)) {
				user.StreakCurrent = 1
				isNewStreakDay = true
			}
			// If already active today, streak doesn't change
		}

		// 2. Grant Streak Bonus (15 coins every 7 days)
		if isNewStreakDay && user.StreakCurrent > 0 && user.StreakCurrent%7 == 0 {
			streakBonus = 15
			utils.SendNotification(user.ID, "7-Day Streak!", fmt.Sprintf("You earned 15 bonus coins for maintaining a %d-day study streak. Keep it up!", user.StreakCurrent), models.NotificationTypeReward, models.NotificationRouteBoth)
		}

		// 3. Calculate Reward for this Answer
		if isCorrect {
			if question.Type == "theory" {
				coinsEarned = 3
			} else {
				// Default MCQ reward
				coinsEarned = question.CoinReward
				if coinsEarned == 0 {
					var mcqRewardSetting models.SystemSetting
					if tx.Where("id = ?", "base_mcq_reward").First(&mcqRewardSetting).Error == nil {
						fmt.Sscanf(mcqRewardSetting.Value, "%d", &coinsEarned)
					}
					if coinsEarned == 0 {
						coinsEarned = 1
					} // final fallback
				}
			}
		}

		totalToCredit := coinsEarned + streakBonus

		// Update User
		updateData := map[string]interface{}{
			"last_active_at": &now,
			"streak_current": user.StreakCurrent,
		}
		if totalToCredit > 0 {
			updateData["coin_balance"] = gorm.Expr("coin_balance + ?", totalToCredit)
		}
		if err := tx.Model(&user).Updates(updateData).Error; err != nil {
			return err
		}

		// 4. Record Transaction Logs
		if coinsEarned > 0 {
			tx.Create(&models.CoinTransaction{
				ID:          uuid.New().String(),
				UserID:      userID,
				Amount:      coinsEarned,
				Type:        "STUDY_REWARD",
				Description: utils.StringPtr(fmt.Sprintf("Reward for correct %s answer", question.Type)),
				ReferenceID: &question.ID,
			})
		}
		if streakBonus > 0 {
			tx.Create(&models.CoinTransaction{
				ID:          uuid.New().String(),
				UserID:      userID,
				Amount:      streakBonus,
				Type:        "STREAK_BONUS",
				Description: utils.StringPtr(fmt.Sprintf("%d-day study streak reached!", user.StreakCurrent)),
			})
		}

		// Save UserAnswer log
		var selOpt *string
		if input.SelectedOptionID != "" {
			selOpt = &input.SelectedOptionID
		}
		var txtAns *string
		if input.TextAnswer != "" {
			txtAns = &input.TextAnswer
		}

		userAnswer := models.UserAnswer{
			ID:               uuid.New().String(),
			UserID:           userID,
			QuestionID:       input.QuestionID,
			SelectedOptionID: selOpt,
			TextAnswer:       txtAns,
			IsCorrect:        isCorrect,
			CoinsEarned:      coinsEarned,
			TimeTakenMs:      input.TimeTakenMs,
			SessionID:        input.SessionID,
			AnsweredAt:       now,
		}
		if err := tx.Create(&userAnswer).Error; err != nil {
			return err
		}

		// Handle Referral Activation (Coins only, after 15+ questions)
		var referral models.Referral
		if err := tx.Where("referee_id = ? AND coins_awarded = 0", userID).First(&referral).Error; err == nil {
			var answerCount int64
			tx.Model(&models.UserAnswer{}).Where("user_id = ?", userID).Count(&answerCount)
			if answerCount >= 15 {
				// Fetch Settings
				var coinRewardSetting models.SystemSetting
				rewardCoins := 50
				if tx.Where("id = ?", "referral_bonus").First(&coinRewardSetting).Error == nil {
					fmt.Sscanf(coinRewardSetting.Value, "%d", &rewardCoins)
				}

				newStatus := referral.Status
				if newStatus == "pending" {
					newStatus = "active"
				}

				if err := tx.Model(&referral).Updates(map[string]interface{}{
					"status":        newStatus,
					"coins_awarded": rewardCoins,
				}).Error; err == nil {
					if rewardCoins > 0 {
						if err := tx.Model(&models.User{}).Where("id = ?", referral.ReferrerID).
							Update("coin_balance", gorm.Expr("coin_balance + ?", rewardCoins)).Error; err == nil {
							desc := "Referral Active Bonus"
							refTx := models.CoinTransaction{
								ID:          uuid.New().String(),
								UserID:      referral.ReferrerID,
								Amount:      rewardCoins,
								Type:        "REFERRAL_BONUS",
								Description: &desc,
								ReferenceID: &referral.ID,
							}
							tx.Create(&refTx)
						}
					}
				}
			}
		}

		return nil
	})

	if err != nil {
		log.Printf("SubmitAnswer Error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal Error"})
		return
	}

	resp := gin.H{
		"isCorrect":       isCorrect,
		"correctOptionId": correctOptionId,
		"explanation":     feedback,
		"coinsEarned":     coinsEarned,
		"streakBonus":     streakBonus,
		"totalStreak":     streakBonus > 0, // Signal to UI for confetti/alert
	}
	if remainingSec >= 0 {
		resp["remainingSeconds"] = remainingSec
	}
	c.JSON(http.StatusOK, resp)
}

func (h *QuizHandler) GetHint(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var input struct {
		QuestionID  string   `json:"questionId" binding:"required"`
		ExcludedIDs []string `json:"excludedIds"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var user models.User
	if err := database.DB.Where("id = ?", userID).First(&user).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	hintCost := 3
	if user.CoinBalance < hintCost {
		c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient coins. AI Deep Dive costs 3 coins."})
		return
	}

	var question models.Question
	if err := database.DB.Preload("Options").Where("id = ?", input.QuestionID).First(&question).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Question not found"})
		return
	}

	// Find a wrong option that isn't already hidden
	var wrongOptionID string
	excludedMap := make(map[string]bool)
	for _, id := range input.ExcludedIDs {
		excludedMap[id] = true
	}

	for _, opt := range question.Options {
		if !opt.IsCorrect && !excludedMap[opt.ID] {
			wrongOptionID = opt.ID
			break // Just pick the first one matching
		}
	}

	if wrongOptionID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "No more wrong options to hide"})
		return
	}

	// Process transaction
	err := database.DB.Transaction(func(tx *gorm.DB) error {
		// Deduct coins
		if err := tx.Model(&models.User{}).Where("id = ?", userID).
			Update("coin_balance", gorm.Expr("coin_balance - ?", hintCost)).Error; err != nil {
			return err
		}

		// Record transaction
		transaction := models.CoinTransaction{
			ID:          uuid.New().String(),
			UserID:      userID,
			Amount:      -hintCost,
			Type:        "spent",
			Description: stringPtr("Used hint for question " + question.ID),
			ReferenceID: &question.ID,
		}
		if err := tx.Create(&transaction).Error; err != nil {
			return err
		}

		return nil
	})

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to process hint deduction"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"wrongOptionId": wrongOptionID,
		"newBalance":    user.CoinBalance - hintCost,
	})
}

func stringPtr(s string) *string {
	return &s
}

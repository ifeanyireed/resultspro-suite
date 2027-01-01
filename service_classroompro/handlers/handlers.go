package handlers

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"service_classroompro/db"
	"service_classroompro/models"
)

type Handler struct{}

func NewHandler() *Handler {
	return &Handler{}
}

// ProxyAuth forwards any auth requests to service_users
func (h *Handler) ProxyAuth(c *gin.Context) {
	usersURL := strings.TrimRight(os.Getenv("USERS_SERVICE_URL"), "/")
	if usersURL == "" {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "USERS_SERVICE_URL is not configured"})
		return
	}

	targetURL := usersURL + c.Request.URL.Path
	if c.Request.URL.RawQuery != "" {
		targetURL += "?" + c.Request.URL.RawQuery
	}

	req, err := http.NewRequest(c.Request.Method, targetURL, c.Request.Body)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create proxy request"})
		return
	}

	for key, values := range c.Request.Header {
		for _, value := range values {
			req.Header.Add(key, value)
		}
	}

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Users service unreachable"})
		return
	}
	defer resp.Body.Close()

	for key, values := range resp.Header {
		for _, value := range values {
			c.Writer.Header().Add(key, value)
		}
	}
	c.Writer.WriteHeader(resp.StatusCode)
	_, _ = io.Copy(c.Writer, resp.Body)
}

// Notes
func (h *Handler) CreateNote(c *gin.Context) {
	var input struct {
		SubjectID string  `json:"subject_id" binding:"required"`
		TopicID   *string `json:"topic_id"`
		Title     string  `json:"title" binding:"required"`
		Content   string  `json:"content" binding:"required"`
		IsPublic  bool    `json:"is_public"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID, _ := c.Get("user_id")
	note := models.Note{
		ID:        uuid.New().String(),
		SubjectID: input.SubjectID,
		TopicID:   input.TopicID,
		TeacherID: userID.(string),
		Title:     input.Title,
		Content:   input.Content,
		IsPublic:  input.IsPublic,
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}

	if err := db.WithTenant(c).Create(&note).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create note"})
		return
	}

	// Invalidate notes cache
	if db.GlobalRedis != nil {
		tenantScope := "global"
		if tid, exists := c.Get("tenant_id"); exists && tid != nil && fmt.Sprintf("%v", tid) != "" {
			tenantScope = fmt.Sprintf("tenant_%v", tid)
		}
		_ = db.GlobalRedis.Delete(c.Request.Context(), db.GlobalRedis.BuildKey(tenantScope, "notes", "all"))
		_ = db.GlobalRedis.Delete(c.Request.Context(), db.GlobalRedis.BuildKey(tenantScope, "notes", "subj_"+input.SubjectID))
	}

	dispatchClassroomPushAsync(ClassroomPushRequest{
		TenantID:      resolveClassroomTenantForPush(c),
		Roles:         []string{"student"},
		Title:         "New Study Note Published",
		Body:          truncateClassroomPushBody(note.Title, 140),
		Route:         "classroom_learning",
		Type:          "classroom_note_published",
		ReferenceID:   note.ID,
		ExcludeUserID: resolveClassroomUserID(c),
	})

	c.JSON(http.StatusCreated, gin.H{"note": note})
}

func resolveLessonMarkdownForNote(l LessonEntry, reg map[string]AssetMetaEntry) string {
	md := l.ResolvedMarkdown
	if md == "" {
		md = l.MarkdownContent
	}
	if md == "" {
		return ""
	}
	for k, v := range l.ResolvedAssets {
		if k != "" && v != "" {
			md = strings.ReplaceAll(md, k, v)
		}
	}
	for k, meta := range reg {
		if k != "" && meta.DeliveryURL != "" {
			md = strings.ReplaceAll(md, k, meta.DeliveryURL)
		}
	}
	return md
}

func (h *Handler) GetNotes(c *gin.Context) {
	subjectID := c.Query("subject_id")
	tenantScope := "global"
	if tid, exists := c.Get("tenant_id"); exists && tid != nil && fmt.Sprintf("%v", tid) != "" {
		tenantScope = fmt.Sprintf("tenant_%v", tid)
	}
	cacheID := "all"
	if subjectID != "" {
		cacheID = "subj_" + subjectID
	}

	if db.GlobalRedis != nil {
		key := db.GlobalRedis.BuildKey(tenantScope, "notes", cacheID)
		var cachedNotes []models.Note
		if db.GlobalRedis.GetJSON(c.Request.Context(), key, &cachedNotes) {
			c.JSON(http.StatusOK, gin.H{"notes": cachedNotes, "source": "cache"})
			return
		}
	}

	var notes []models.Note
	if db.DB != nil {
		query := db.DB
		if subjectID != "" {
			query = query.Where("subject_id = ?", subjectID)
		}

		query.Order("created_at DESC").Find(&notes)
	}

	if len(notes) == 0 {
		EnsureCatalogHydrated()
		packsMu.RLock()
		for _, bundle := range studyPackBundles {
			if subjectID != "" && !strings.EqualFold(bundle.SubjectID, subjectID) && !strings.EqualFold("sub-"+bundle.SubjectID[:3], subjectID) {
				continue
			}
			for _, l := range bundle.Lessons {
				topID := l.ContentID
				notes = append(notes, models.Note{
					ID:        l.ContentID,
					TenantID:  bundle.TenantID,
					SubjectID: bundle.SubjectID,
					TopicID:   &topID,
					TeacherID: bundle.CreatorID,
					Title:     fmt.Sprintf("Week %d: %s — %s", l.Week, l.Topic, l.Subtopic),
					Content:   resolveLessonMarkdownForNote(l, bundle.AssetRegistry),
					IsPublic:  bundle.PricingType == "FREE",
					CreatedAt: time.Now().Add(-24 * time.Hour),
					UpdatedAt: time.Now(),
				})
			}
		}
		packsMu.RUnlock()
	}

	if db.GlobalRedis != nil && len(notes) > 0 {
		key := db.GlobalRedis.BuildKey(tenantScope, "notes", cacheID)
		_ = db.GlobalRedis.SetJSON(c.Request.Context(), key, notes, 1800) // 30m TTL
	}

	c.JSON(http.StatusOK, gin.H{"notes": notes})
}

func (h *Handler) GetNoteByID(c *gin.Context) {
	id := c.Param("id")
	tenantScope := "global"
	if tid, exists := c.Get("tenant_id"); exists && tid != nil && fmt.Sprintf("%v", tid) != "" {
		tenantScope = fmt.Sprintf("tenant_%v", tid)
	}

	if db.GlobalRedis != nil {
		key := db.GlobalRedis.BuildKey(tenantScope, "note", id)
		var cachedNote models.Note
		if db.GlobalRedis.GetJSON(c.Request.Context(), key, &cachedNote) {
			c.JSON(http.StatusOK, gin.H{"note": cachedNote, "source": "cache"})
			return
		}
	}

	var note models.Note
	if db.DB == nil || db.WithTenant(c).First(&note, "id = ?", id).Error != nil {
		EnsureCatalogHydrated()
		packsMu.RLock()
		found := false
		for _, bundle := range studyPackBundles {
			for _, l := range bundle.Lessons {
				if l.ContentID == id || (id == "note-math-1" && l.ContentID == "nerdc-jss2-math-t2-w01") {
					topID := l.ContentID
					note = models.Note{
						ID:        l.ContentID,
						TenantID:  bundle.TenantID,
						SubjectID: bundle.SubjectID,
						TopicID:   &topID,
						TeacherID: bundle.CreatorID,
						Title:     fmt.Sprintf("Week %d: %s — %s", l.Week, l.Topic, l.Subtopic),
						Content:   resolveLessonMarkdownForNote(l, bundle.AssetRegistry),
						IsPublic:  true,
						CreatedAt: time.Now().Add(-24 * time.Hour),
						UpdatedAt: time.Now(),
					}
					found = true
					break
				}
			}
			if found {
				break
			}
		}
		packsMu.RUnlock()
		if !found {
			c.JSON(http.StatusNotFound, gin.H{"error": "Note not found"})
			return
		}
	}

	if db.GlobalRedis != nil {
		key := db.GlobalRedis.BuildKey(tenantScope, "note", id)
		_ = db.GlobalRedis.SetJSON(c.Request.Context(), key, note, 3600) // 1 hour TTL
	}

	c.JSON(http.StatusOK, gin.H{"note": note})
}

// Quizzes
func (h *Handler) CreateQuiz(c *gin.Context) {
	var input struct {
		SubjectID   string  `json:"subject_id" binding:"required"`
		TopicID     *string `json:"topic_id"`
		Title       string  `json:"title" binding:"required"`
		Description string  `json:"description"`
		Questions   string  `json:"questions" binding:"required"`
		DurationMin int     `json:"duration_min"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID, _ := c.Get("user_id")
	quiz := models.Quiz{
		ID:          uuid.New().String(),
		SubjectID:   input.SubjectID,
		TopicID:     input.TopicID,
		TeacherID:   userID.(string),
		Title:       input.Title,
		Description: input.Description,
		Questions:   input.Questions,
		DurationMin: input.DurationMin,
		CreatedAt:   time.Now(),
	}

	if err := db.WithTenant(c).Create(&quiz).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create quiz"})
		return
	}

	// Invalidate quizzes cache
	if db.GlobalRedis != nil {
		tenantScope := "global"
		if tid, exists := c.Get("tenant_id"); exists && tid != nil && fmt.Sprintf("%v", tid) != "" {
			tenantScope = fmt.Sprintf("tenant_%v", tid)
		}
		_ = db.GlobalRedis.Delete(c.Request.Context(), db.GlobalRedis.BuildKey(tenantScope, "quizzes", "all"))
		_ = db.GlobalRedis.Delete(c.Request.Context(), db.GlobalRedis.BuildKey(tenantScope, "quizzes", "subj_"+input.SubjectID))
	}

	dispatchClassroomPushAsync(ClassroomPushRequest{
		TenantID:      resolveClassroomTenantForPush(c),
		Roles:         []string{"student"},
		Title:         "New Classroom Quiz",
		Body:          fmt.Sprintf("%s (%d min)", truncateClassroomPushBody(quiz.Title, 100), quiz.DurationMin),
		Route:         "classroom_quizzes",
		Type:          "classroom_quiz_published",
		ReferenceID:   quiz.ID,
		ExcludeUserID: resolveClassroomUserID(c),
	})

	c.JSON(http.StatusCreated, gin.H{"quiz": quiz})
}

func (h *Handler) GetQuizzes(c *gin.Context) {
	subjectID := c.Query("subject_id")
	tenantScope := "global"
	if tid, exists := c.Get("tenant_id"); exists && tid != nil && fmt.Sprintf("%v", tid) != "" {
		tenantScope = fmt.Sprintf("tenant_%v", tid)
	}
	cacheID := "all"
	if subjectID != "" {
		cacheID = "subj_" + subjectID
	}

	if db.GlobalRedis != nil {
		key := db.GlobalRedis.BuildKey(tenantScope, "quizzes", cacheID)
		var cachedQuizzes []models.Quiz
		if db.GlobalRedis.GetJSON(c.Request.Context(), key, &cachedQuizzes) {
			c.JSON(http.StatusOK, gin.H{"quizzes": cachedQuizzes, "source": "cache"})
			return
		}
	}

	var quizzes []models.Quiz
	if db.DB != nil {
		query := db.DB
		if subjectID != "" {
			query = query.Where("subject_id = ?", subjectID)
		}

		query.Order("created_at DESC").Find(&quizzes)
	}

	if len(quizzes) == 0 {
		EnsureCatalogHydrated()
		packsMu.RLock()
		for _, bundle := range studyPackBundles {
			if subjectID != "" && !strings.EqualFold(bundle.SubjectID, subjectID) {
				continue
			}
			for _, q := range bundle.Quizzes {
				qBytes, _ := json.Marshal(q.Questions)
				topID := q.TopicID
				quizzes = append(quizzes, models.Quiz{
					ID:          q.ID,
					TenantID:    bundle.TenantID,
					SubjectID:   bundle.SubjectID,
					TopicID:     &topID,
					TeacherID:   bundle.CreatorID,
					Title:       q.Title,
					Description: fmt.Sprintf("%s · %s (%s)", bundle.ClassLabel, bundle.SubjectName, bundle.TermLabel),
					Questions:   string(qBytes),
					DurationMin: q.DurationMin,
					CreatedAt:   time.Now().Add(-24 * time.Hour),
				})
			}
		}
		packsMu.RUnlock()
	}

	if db.GlobalRedis != nil && len(quizzes) > 0 {
		key := db.GlobalRedis.BuildKey(tenantScope, "quizzes", cacheID)
		_ = db.GlobalRedis.SetJSON(c.Request.Context(), key, quizzes, 1800) // 30m TTL
	}

	c.JSON(http.StatusOK, gin.H{"quizzes": quizzes})
}

func (h *Handler) GetQuizByID(c *gin.Context) {
	id := c.Param("id")
	tenantScope := "global"
	if tid, exists := c.Get("tenant_id"); exists && tid != nil && fmt.Sprintf("%v", tid) != "" {
		tenantScope = fmt.Sprintf("tenant_%v", tid)
	}

	if db.GlobalRedis != nil {
		key := db.GlobalRedis.BuildKey(tenantScope, "quiz", id)
		var cachedQuiz models.Quiz
		if db.GlobalRedis.GetJSON(c.Request.Context(), key, &cachedQuiz) {
			c.JSON(http.StatusOK, gin.H{"quiz": cachedQuiz, "source": "cache"})
			return
		}
	}

	var quiz models.Quiz
	if db.DB == nil || db.WithTenant(c).First(&quiz, "id = ?", id).Error != nil {
		EnsureCatalogHydrated()
		packsMu.RLock()
		found := false
		for _, bundle := range studyPackBundles {
			for _, q := range bundle.Quizzes {
				if q.ID == id || (id == "quiz-math-1" && q.ID == "quiz-nerdc-jss2-math-t2-w01") {
					qBytes, _ := json.Marshal(q.Questions)
					topID := q.TopicID
					quiz = models.Quiz{
						ID:          q.ID,
						TenantID:    bundle.TenantID,
						SubjectID:   bundle.SubjectID,
						TopicID:     &topID,
						TeacherID:   bundle.CreatorID,
						Title:       q.Title,
						Description: fmt.Sprintf("%s · %s (%s)", bundle.ClassLabel, bundle.SubjectName, bundle.TermLabel),
						Questions:   string(qBytes),
						DurationMin: q.DurationMin,
						CreatedAt:   time.Now().Add(-24 * time.Hour),
					}
					found = true
					break
				}
			}
			if found {
				break
			}
		}
		packsMu.RUnlock()
		if !found {
			c.JSON(http.StatusNotFound, gin.H{"error": "Quiz not found"})
			return
		}
	}

	if db.GlobalRedis != nil {
		key := db.GlobalRedis.BuildKey(tenantScope, "quiz", id)
		_ = db.GlobalRedis.SetJSON(c.Request.Context(), key, quiz, 3600) // 1 hour TTL
	}

	c.JSON(http.StatusOK, gin.H{"quiz": quiz})
}

// Flashcards & SRS
func (h *Handler) CreateFlashcard(c *gin.Context) {
	var input struct {
		SubjectID string  `json:"subject_id" binding:"required"`
		TopicID   *string `json:"topic_id"`
		Front     string  `json:"front" binding:"required"`
		Back      string  `json:"back" binding:"required"`
		Hint      string  `json:"hint"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	card := models.Flashcard{
		ID:        uuid.New().String(),
		SubjectID: input.SubjectID,
		TopicID:   input.TopicID,
		Front:     input.Front,
		Back:      input.Back,
		Hint:      input.Hint,
		CreatedAt: time.Now(),
	}

	if err := db.WithTenant(c).Create(&card).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create flashcard"})
		return
	}

	tenantID := resolveClassroomTenantForPush(c)
	if claimClassroomPushDebounce(c.Request.Context(), tenantID, "flashcard:"+input.SubjectID, 3600) {
		dispatchClassroomPushAsync(ClassroomPushRequest{
			TenantID:      tenantID,
			Roles:         []string{"student"},
			Title:         "New Flashcards Added",
			Body:          truncateClassroomPushBody("New revision flashcards are ready: "+card.Front, 140),
			Route:         "classroom_flashcards",
			Type:          "classroom_flashcard_added",
			ReferenceID:   card.ID,
			ExcludeUserID: resolveClassroomUserID(c),
		})
	}

	c.JSON(http.StatusCreated, gin.H{"flashcard": card})
}

func (h *Handler) GetFlashcards(c *gin.Context) {
	subjectID := c.Query("subject_id")
	var cards []models.Flashcard
	if db.DB != nil {
		query := db.DB
		if subjectID != "" {
			query = query.Where("subject_id = ?", subjectID)
		}

		query.Order("created_at DESC").Find(&cards)
	}
	if len(cards) == 0 {
		EnsureCatalogHydrated()
		packsMu.RLock()
		for _, bundle := range studyPackBundles {
			if subjectID != "" && !strings.EqualFold(bundle.SubjectID, subjectID) {
				continue
			}
			for _, fc := range bundle.Flashcards {
				topID := fc.TopicID
				cards = append(cards, models.Flashcard{
					ID:        fc.ID,
					TenantID:  bundle.TenantID,
					SubjectID: bundle.SubjectID,
					TopicID:   &topID,
					Front:     fc.Front,
					Back:      fc.Back,
					Hint:      fc.Hint,
					CreatedAt: time.Now().Add(-24 * time.Hour),
				})
			}
		}
		packsMu.RUnlock()
	}
	c.JSON(http.StatusOK, gin.H{"flashcards": cards})
}

func (h *Handler) ReviewFlashcard(c *gin.Context) {
	var input struct {
		CardID  string `json:"card_id" binding:"required"`
		Quality int    `json:"quality" binding:"required"` // 0-5
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID, _ := c.Get("user_id")
	var progress models.FlashcardProgress

	err := db.WithTenant(c).Where("student_id = ? AND card_id = ?", userID.(string), input.CardID).First(&progress).Error
	if err != nil {
		progress = models.FlashcardProgress{
			ID:          uuid.New().String(),
			StudentID:   userID.(string),
			CardID:      input.CardID,
			Box:         1,
			EaseFactor:  2.5,
			Repetitions: 0,
			Interval:    1,
		}
	}

	// SuperMemo-2 SRS algorithm
	if input.Quality >= 3 {
		if progress.Repetitions == 0 {
			progress.Interval = 1
		} else if progress.Repetitions == 1 {
			progress.Interval = 6
		} else {
			progress.Interval = int(float64(progress.Interval) * progress.EaseFactor)
		}
		progress.Repetitions++
		if progress.Box < 5 {
			progress.Box++
		}
	} else {
		progress.Repetitions = 0
		progress.Interval = 1
		progress.Box = 1
	}

	progress.EaseFactor += 0.1 - float64(5-input.Quality)*(0.08+float64(5-input.Quality)*0.02)
	if progress.EaseFactor < 1.3 {
		progress.EaseFactor = 1.3
	}

	progress.NextReview = time.Now().AddDate(0, 0, progress.Interval)
	progress.UpdatedAt = time.Now()

	db.WithTenant(c).Save(&progress)
	c.JSON(http.StatusOK, gin.H{"progress": progress})
}

// Gamification
func (h *Handler) LogStudySession(c *gin.Context) {
	var input struct {
		SubjectID string `json:"subject_id"`
		Duration  int    `json:"duration_seconds" binding:"required"`
		Activity  string `json:"activity" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID, _ := c.Get("user_id")
	session := models.StudySession{
		ID:        uuid.New().String(),
		UserID:    userID.(string),
		SubjectID: input.SubjectID,
		Duration:  input.Duration,
		Activity:  input.Activity,
		CreatedAt: time.Now(),
	}

	db.WithTenant(c).Create(&session)

	// Update points
	var profile models.GamificationProfile
	if err := db.WithTenant(c).First(&profile, "user_id = ?", userID.(string)).Error; err != nil {
		profile = models.GamificationProfile{
			UserID:       userID.(string),
			Points:       0,
			Level:        1,
			StreakDays:   1,
			LastActiveAt: time.Now(),
			Badges:       `["FIRST_STUDY"]`,
		}
	}

	pointsEarned := input.Duration / 60 * 2
	profile.Points += pointsEarned
	profile.Level = profile.Points/100 + 1
	profile.LastActiveAt = time.Now()
	db.WithTenant(c).Save(&profile)

	c.JSON(http.StatusOK, gin.H{
		"session":       session,
		"points_earned": pointsEarned,
		"total_points":  profile.Points,
		"level":         profile.Level,
	})
}

func (h *Handler) GetGamificationProfile(c *gin.Context) {
	userID, _ := c.Get("user_id")
	var profile models.GamificationProfile
	if err := db.WithTenant(c).First(&profile, "user_id = ?", userID.(string)).Error; err != nil {
		profile = models.GamificationProfile{
			UserID:       userID.(string),
			Points:       0,
			Level:        1,
			StreakDays:   0,
			LastActiveAt: time.Now(),
			Badges:       "[]",
		}
	}
	c.JSON(http.StatusOK, gin.H{"profile": profile})
}

// Bookmarks
func (h *Handler) ToggleBookmark(c *gin.Context) {
	var input struct {
		ItemType string `json:"item_type" binding:"required"`
		ItemID   string `json:"item_id" binding:"required"`
		Title    string `json:"title" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID, _ := c.Get("user_id")
	var existing models.Bookmark
	err := db.WithTenant(c).Where("user_id = ? AND item_id = ?", userID.(string), input.ItemID).First(&existing).Error
	if err == nil {
		db.WithTenant(c).Delete(&existing)
		c.JSON(http.StatusOK, gin.H{"bookmarked": false})
		return
	}

	bm := models.Bookmark{
		ID:        uuid.New().String(),
		UserID:    userID.(string),
		ItemType:  input.ItemType,
		ItemID:    input.ItemID,
		Title:     input.Title,
		CreatedAt: time.Now(),
	}
	db.WithTenant(c).Create(&bm)
	c.JSON(http.StatusOK, gin.H{"bookmarked": true, "bookmark": bm})
}

func (h *Handler) GetBookmarks(c *gin.Context) {
	userID, _ := c.Get("user_id")
	var bookmarks []models.Bookmark
	db.WithTenant(c).Where("user_id = ?", userID.(string)).Order("created_at DESC").Find(&bookmarks)
	c.JSON(http.StatusOK, gin.H{"bookmarks": bookmarks})
}

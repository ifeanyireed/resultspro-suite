package handlers

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/lib/pq"
	"service_campuspro.resultspro.ng/db"
	"service_campuspro.resultspro.ng/middleware"
)

const (
	autoHideReportThreshold = 3
	feedRateLimitPosts      = 5
	feedRateLimitComments   = 25
	feedRateLimitWindowSec  = 3600
	publicFeedCacheTTLSec   = 300
)

type FeedMediaItem struct {
	Type      string `json:"type"`
	URL       string `json:"url"`
	Name      string `json:"name,omitempty"`
	SizeBytes int64  `json:"size_bytes,omitempty"`
	Width     int    `json:"width,omitempty"`
	Height    int    `json:"height,omitempty"`
}

type FeedPollOptionDTO struct {
	ID         string `json:"id"`
	Label      string `json:"label"`
	Position   int    `json:"position"`
	VotesCount int    `json:"votes_count"`
}

type FeedPostDTO struct {
	ID                 string              `json:"id"`
	TenantID           string              `json:"tenant_id"`
	AuthorUserID       string              `json:"author_user_id,omitempty"`
	AuthorName         string              `json:"author_name"`
	AuthorRole         string              `json:"author_role"`
	AuthorAvatarURL    string              `json:"author_avatar_url,omitempty"`
	PostType           string              `json:"post_type"`
	Audience           string              `json:"audience"`
	IsOfficial         bool                `json:"is_official"`
	IsPinned           bool                `json:"is_pinned"`
	IsPublicWebsite    bool                `json:"is_public_website"`
	Title              string              `json:"title"`
	Body               string              `json:"body"`
	Media              []FeedMediaItem     `json:"media"`
	EventDate          string              `json:"event_date,omitempty"`
	EventTime          string              `json:"event_time,omitempty"`
	Location           string              `json:"location,omitempty"`
	RsvpEnabled        bool                `json:"rsvp_enabled"`
	PollQuestion       string              `json:"poll_question,omitempty"`
	PollClosesAt       string              `json:"poll_closes_at,omitempty"`
	PollOptions        []FeedPollOptionDTO `json:"poll_options,omitempty"`
	CommentsEnabled    bool                `json:"comments_enabled"`
	Status             string              `json:"status"`
	ReportCount        int                 `json:"report_count"`
	ReactionsCount     int                 `json:"reactions_count"`
	ReactionBreakdown  map[string]int      `json:"reaction_breakdown"`
	CommentsCount      int                 `json:"comments_count"`
	RsvpGoingCount     int                 `json:"rsvp_going_count"`
	ViewerReaction     string              `json:"viewer_reaction,omitempty"`
	ViewerBookmarked   bool                `json:"viewer_bookmarked"`
	ViewerRsvp         string              `json:"viewer_rsvp,omitempty"`
	ViewerVoteOptionID string              `json:"viewer_vote_option_id,omitempty"`
	CreatedAt          string              `json:"created_at"`
	UpdatedAt          string              `json:"updated_at"`
}

func validateFeedMedia(items []FeedMediaItem) error {
	var imgCount, pdfCount int
	for _, item := range items {
		t := strings.ToLower(strings.TrimSpace(item.Type))
		u := strings.TrimSpace(item.URL)
		if u == "" || (!strings.HasPrefix(u, "https://") && !strings.HasPrefix(u, "/")) {
			return errors.New("media url must be https or a relative asset path")
		}
		switch t {
		case "image":
			imgCount++
			if imgCount > 4 {
				return errors.New("maximum of 4 images allowed per post")
			}
		case "pdf":
			pdfCount++
			if pdfCount > 2 {
				return errors.New("maximum of 2 PDF attachments allowed per post")
			}
		default:
			return errors.New("media type must be 'image' or 'pdf'")
		}
	}
	return nil
}

func normalizeFeedPostType(raw string) (string, bool) {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "", "NEWS":
		return "NEWS", true
	case "EVENT", "EVENTS":
		return "EVENT", true
	case "ACHIEVEMENT", "ACHIEVEMENTS":
		return "ACHIEVEMENT", true
	case "GALLERY":
		return "GALLERY", true
	case "POLL", "POLLS":
		return "POLL", true
	case "NOTICE", "NOTICES":
		return "NOTICE", true
	default:
		return "", false
	}
}

func normalizeFeedAudience(raw string, isStaff bool) string {
	if !isStaff {
		return "ALL"
	}
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "PARENTS":
		return "PARENTS"
	case "STUDENTS":
		return "STUDENTS"
	case "STAFF":
		return "STAFF"
	default:
		return "ALL"
	}
}

func allowedAudiencesForRoles(roles []string) []string {
	if middleware.IsCampusStaffOrAdminRole(roles) {
		return []string{"ALL", "PARENTS", "STUDENTS", "STAFF"}
	}
	for _, r := range roles {
		switch strings.ToLower(strings.TrimSpace(r)) {
		case "parent", "guardian":
			return []string{"ALL", "PARENTS"}
		}
	}
	return []string{"ALL", "STUDENTS"}
}

func isAudienceAllowed(audience string, allowed []string) bool {
	aud := strings.ToUpper(strings.TrimSpace(audience))
	if aud == "" {
		aud = "ALL"
	}
	for _, a := range allowed {
		if a == aud {
			return true
		}
	}
	return false
}

func normalizeReactionType(raw string) (string, bool) {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "":
		return "", true
	case "LIKE", "CELEBRATE", "HELPFUL":
		return strings.ToUpper(strings.TrimSpace(raw)), true
	default:
		return "", false
	}
}

func normalizeRsvpStatus(raw string) (string, bool) {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "GOING", "INTERESTED", "NOT_GOING":
		return strings.ToUpper(strings.TrimSpace(raw)), true
	default:
		return "", false
	}
}

func normalizeReportReason(raw string) (string, bool) {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "BULLYING", "SPAM", "INAPPROPRIATE", "MISINFORMATION", "OTHER":
		return strings.ToUpper(strings.TrimSpace(raw)), true
	default:
		return "", false
	}
}

func normalizeModerationAction(raw string) (string, bool) {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "HIDE", "RESTORE", "REMOVE", "DISMISS_REPORTS":
		return strings.ToUpper(strings.TrimSpace(raw)), true
	default:
		return "", false
	}
}

// checkFeedRateLimit enforces per-tenant, per-user rate limits using Redis (fail-open if Redis is unavailable).
func checkFeedRateLimit(ctx context.Context, tenantID, userID, bucket string, limit, windowSec int, isStaff bool) bool {
	if isStaff || db.GlobalRedis == nil || tenantID == "" || userID == "" {
		return true
	}
	key := db.GlobalRedis.BuildKey(tenantID, "feed_rl_"+bucket, userID)
	count := 0
	if raw, ok := db.GlobalRedis.Get(ctx, key); ok {
		if parsed, err := strconv.Atoi(raw); err == nil {
			count = parsed
		}
	}
	if count >= limit {
		return false
	}
	_ = db.GlobalRedis.Set(ctx, key, strconv.Itoa(count+1), windowSec)
	return true
}

func invalidatePublicFeedCache(ctx context.Context, tenantID string) {
	if db.GlobalRedis == nil || tenantID == "" {
		return
	}
	_ = db.GlobalRedis.Delete(ctx, db.GlobalRedis.BuildKey(tenantID, "feed", "public"))
}

func resolveAuthorIdentity(r *http.Request, tenantID, userID string, roles []string) (name, role, avatar string) {
	role = middleware.CanonicalFeedRole(roles)
	name = strings.TrimSpace(middleware.GetUserName(r))
	avatar = strings.TrimSpace(middleware.GetUserAvatar(r))

	if name == "" && db.DB != nil && userID != "" {
		var dbName, dbAvatar sql.NullString
		_ = db.DB.QueryRow(`SELECT COALESCE(full_name, ''), COALESCE(avatar_url, '') FROM users WHERE id = ? LIMIT 1`, userID).Scan(&dbName, &dbAvatar)
		if strings.TrimSpace(dbName.String) != "" {
			name = strings.TrimSpace(dbName.String)
		}
		if avatar == "" && strings.TrimSpace(dbAvatar.String) != "" {
			avatar = strings.TrimSpace(dbAvatar.String)
		}
	}
	if name == "" {
		if role == "admin" {
			name = "School Administration"
		} else {
			name = "Campus Member"
		}
	}
	_ = tenantID
	return name, role, avatar
}

func parseMediaJSON(raw string) []FeedMediaItem {
	if strings.TrimSpace(raw) == "" {
		return []FeedMediaItem{}
	}
	var items []FeedMediaItem
	if err := json.Unmarshal([]byte(raw), &items); err != nil || items == nil {
		return []FeedMediaItem{}
	}
	return items
}

func hydrateFeedPosts(tenantID, viewerUserID string, posts []FeedPostDTO) error {
	if len(posts) == 0 || db.DB == nil {
		return nil
	}
	postIDs := make([]string, len(posts))
	byIdx := make(map[string]int, len(posts))
	for i, p := range posts {
		postIDs[i] = p.ID
		byIdx[p.ID] = i
		if posts[i].ReactionBreakdown == nil {
			posts[i].ReactionBreakdown = map[string]int{}
		}
	}

	// 1. Reaction breakdown + viewer reaction
	rRows, err := db.DB.Query(`
		SELECT post_id, reaction_type, COUNT(*), BOOL_OR(user_id = ?)
		FROM campus_feed_reactions
		WHERE tenant_id = ? AND post_id = ANY(?)
		GROUP BY post_id, reaction_type
	`, viewerUserID, tenantID, pq.Array(postIDs))
	if err == nil {
		defer rRows.Close()
		for rRows.Next() {
			var pID, rType string
			var cnt int
			var isViewer bool
			if err := rRows.Scan(&pID, &rType, &cnt, &isViewer); err == nil {
				if idx, ok := byIdx[pID]; ok {
					posts[idx].ReactionBreakdown[rType] = cnt
					if isViewer {
						posts[idx].ViewerReaction = rType
					}
				}
			}
		}
	}

	// 2. Bookmarks
	bRows, err := db.DB.Query(`
		SELECT post_id FROM campus_feed_bookmarks
		WHERE tenant_id = ? AND user_id = ? AND post_id = ANY(?)
	`, tenantID, viewerUserID, pq.Array(postIDs))
	if err == nil {
		defer bRows.Close()
		for bRows.Next() {
			var pID string
			if err := bRows.Scan(&pID); err == nil {
				if idx, ok := byIdx[pID]; ok {
					posts[idx].ViewerBookmarked = true
				}
			}
		}
	}

	// 3. Viewer RSVPs
	eRows, err := db.DB.Query(`
		SELECT post_id, status FROM campus_feed_event_rsvps
		WHERE tenant_id = ? AND user_id = ? AND post_id = ANY(?)
	`, tenantID, viewerUserID, pq.Array(postIDs))
	if err == nil {
		defer eRows.Close()
		for eRows.Next() {
			var pID, st string
			if err := eRows.Scan(&pID, &st); err == nil {
				if idx, ok := byIdx[pID]; ok {
					posts[idx].ViewerRsvp = st
				}
			}
		}
	}

	// 4. Poll options
	oRows, err := db.DB.Query(`
		SELECT id, post_id, label, position, votes_count
		FROM campus_feed_poll_options
		WHERE tenant_id = ? AND post_id = ANY(?)
		ORDER BY position ASC
	`, tenantID, pq.Array(postIDs))
	if err == nil {
		defer oRows.Close()
		for oRows.Next() {
			var opt FeedPollOptionDTO
			var pID string
			if err := oRows.Scan(&opt.ID, &pID, &opt.Label, &opt.Position, &opt.VotesCount); err == nil {
				if idx, ok := byIdx[pID]; ok {
					posts[idx].PollOptions = append(posts[idx].PollOptions, opt)
				}
			}
		}
	}

	// 5. Viewer poll votes
	vRows, err := db.DB.Query(`
		SELECT post_id, option_id FROM campus_feed_poll_votes
		WHERE tenant_id = ? AND user_id = ? AND post_id = ANY(?)
	`, tenantID, viewerUserID, pq.Array(postIDs))
	if err == nil {
		defer vRows.Close()
		for vRows.Next() {
			var pID, optID string
			if err := vRows.Scan(&pID, &optID); err == nil {
				if idx, ok := byIdx[pID]; ok {
					posts[idx].ViewerVoteOptionID = optID
				}
			}
		}
	}

	return nil
}

// HandleCampusFeedPosts handles GET (cursor-paginated feed) and POST (create post) on /api/v1/campus/feed/posts.
func HandleCampusFeedPosts(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	userID := middleware.GetUserID(r)
	roles := middleware.GetUserRoles(r)
	isStaff := middleware.IsCampusStaffOrAdminRole(roles)

	switch r.Method {
	case http.MethodGet:
		handleListFeedPosts(w, r, tenantID, userID, roles, isStaff)
	case http.MethodPost:
		handleCreateFeedPost(w, r, tenantID, userID, roles, isStaff)
	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func handleListFeedPosts(w http.ResponseWriter, r *http.Request, tenantID, userID string, roles []string, isStaff bool) {
	q := r.URL.Query()
	limit := 20
	if rawLim := strings.TrimSpace(q.Get("limit")); rawLim != "" {
		if parsed, err := strconv.Atoi(rawLim); err == nil && parsed > 0 && parsed <= 50 {
			limit = parsed
		}
	}

	postTypeFilter := ""
	if rawType := strings.TrimSpace(q.Get("type")); rawType != "" && !strings.EqualFold(rawType, "ALL") {
		if norm, ok := normalizeFeedPostType(rawType); ok {
			postTypeFilter = norm
		}
	}
	officialOnly := strings.EqualFold(q.Get("official"), "true")
	savedOnly := strings.EqualFold(q.Get("saved"), "true")
	includeHidden := isStaff && strings.EqualFold(q.Get("include_hidden"), "true")
	searchQ := strings.TrimSpace(q.Get("q"))
	allowedAudiences := allowedAudiencesForRoles(roles)

	var cursorTime time.Time
	var cursorID string
	var hasCursor bool
	if rawCur := strings.TrimSpace(q.Get("cursor")); rawCur != "" {
		parts := strings.SplitN(rawCur, "|", 2)
		if len(parts) == 2 {
			if t, err := time.Parse(time.RFC3339Nano, parts[0]); err == nil && parts[1] != "" {
				cursorTime = t
				cursorID = parts[1]
				hasCursor = true
			}
		}
	}

	var conds []string
	var args []interface{}
	conds = append(conds, "p.tenant_id = ?")
	args = append(args, tenantID)

	if includeHidden {
		conds = append(conds, "p.status IN ('PUBLISHED', 'HIDDEN')")
	} else {
		conds = append(conds, "p.status = 'PUBLISHED'")
	}

	conds = append(conds, "p.audience = ANY(?)")
	args = append(args, pq.Array(allowedAudiences))

	if postTypeFilter != "" {
		conds = append(conds, "p.post_type = ?")
		args = append(args, postTypeFilter)
	}
	if officialOnly {
		conds = append(conds, "p.is_official = TRUE")
	}
	if savedOnly {
		conds = append(conds, "EXISTS (SELECT 1 FROM campus_feed_bookmarks b WHERE b.tenant_id = p.tenant_id AND b.post_id = p.id AND b.user_id = ?)")
		args = append(args, userID)
	}
	if searchQ != "" {
		conds = append(conds, "(p.title ILIKE ? OR p.body ILIKE ? OR p.author_name ILIKE ?)")
		like := "%" + searchQ + "%"
		args = append(args, like, like, like)
	}
	if hasCursor {
		conds = append(conds, "(p.created_at < ? OR (p.created_at = ? AND p.id < ?))")
		args = append(args, cursorTime, cursorTime, cursorID)
	}

	args = append(args, limit+1)
	query := fmt.Sprintf(`
		SELECT
			p.id, p.tenant_id, COALESCE(p.author_user_id, ''), p.author_name, p.author_role, COALESCE(p.author_avatar_url, ''),
			p.post_type, p.audience, p.is_official, p.is_pinned, p.is_public_website,
			p.title, p.body, COALESCE(p.media_json, '[]'),
			COALESCE(p.event_date, ''), COALESCE(p.event_time, ''), COALESCE(p.location, ''), p.rsvp_enabled,
			COALESCE(p.poll_question, ''), p.poll_closes_at,
			p.comments_enabled, p.status, p.report_count,
			p.reactions_count, p.comments_count, p.rsvp_going_count,
			p.created_at, p.updated_at
		FROM campus_feed_posts p
		WHERE %s
		ORDER BY p.is_pinned DESC, p.created_at DESC, p.id DESC
		LIMIT ?
	`, strings.Join(conds, " AND "))

	rows, err := db.DB.Query(query, args...)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to load campus feed")
		return
	}
	defer rows.Close()

	posts := make([]FeedPostDTO, 0, limit)
	var lastCreated time.Time
	var lastID string
	for rows.Next() {
		var p FeedPostDTO
		var mediaRaw string
		var pollCloses sql.NullTime
		var createdAt, updatedAt time.Time
		if err := rows.Scan(
			&p.ID, &p.TenantID, &p.AuthorUserID, &p.AuthorName, &p.AuthorRole, &p.AuthorAvatarURL,
			&p.PostType, &p.Audience, &p.IsOfficial, &p.IsPinned, &p.IsPublicWebsite,
			&p.Title, &p.Body, &mediaRaw,
			&p.EventDate, &p.EventTime, &p.Location, &p.RsvpEnabled,
			&p.PollQuestion, &pollCloses,
			&p.CommentsEnabled, &p.Status, &p.ReportCount,
			&p.ReactionsCount, &p.CommentsCount, &p.RsvpGoingCount,
			&createdAt, &updatedAt,
		); err != nil {
			continue
		}
		p.Media = parseMediaJSON(mediaRaw)
		if pollCloses.Valid {
			p.PollClosesAt = pollCloses.Time.UTC().Format(time.RFC3339)
		}
		p.CreatedAt = createdAt.UTC().Format(time.RFC3339)
		p.UpdatedAt = updatedAt.UTC().Format(time.RFC3339)
		p.ReactionBreakdown = map[string]int{}
		posts = append(posts, p)
		lastCreated = createdAt
		lastID = p.ID
	}

	hasMore := false
	if len(posts) > limit {
		hasMore = true
		posts = posts[:limit]
		lastID = posts[limit-1].ID
		if t, err := time.Parse(time.RFC3339, posts[limit-1].CreatedAt); err == nil {
			lastCreated = t
		}
	}

	_ = hydrateFeedPosts(tenantID, userID, posts)

	nextCursor := ""
	if hasMore && lastID != "" {
		nextCursor = lastCreated.UTC().Format(time.RFC3339Nano) + "|" + lastID
	}

	openReportsCount := 0
	if isStaff {
		_ = db.DB.QueryRow(`SELECT COUNT(*) FROM campus_feed_reports WHERE tenant_id = ? AND status = 'OPEN'`, tenantID).Scan(&openReportsCount)
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"posts":              posts,
		"next_cursor":        nextCursor,
		"has_more":           hasMore,
		"open_reports_count": openReportsCount,
	})
}

func handleCreateFeedPost(w http.ResponseWriter, r *http.Request, tenantID, userID string, roles []string, isStaff bool) {
	var input struct {
		PostType        string          `json:"post_type"`
		Audience        string          `json:"audience"`
		IsOfficial      bool            `json:"is_official"`
		IsPinned        bool            `json:"is_pinned"`
		IsPublicWebsite bool            `json:"is_public_website"`
		Title           string          `json:"title"`
		Body            string          `json:"body"`
		Media           []FeedMediaItem `json:"media"`
		EventDate       string          `json:"event_date"`
		EventTime       string          `json:"event_time"`
		Location        string          `json:"location"`
		RsvpEnabled     *bool           `json:"rsvp_enabled"`
		PollQuestion    string          `json:"poll_question"`
		PollOptions     []string        `json:"poll_options"`
		PollClosesAt    string          `json:"poll_closes_at"`
		CommentsEnabled *bool           `json:"comments_enabled"`
	}

	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	title := strings.TrimSpace(input.Title)
	body := strings.TrimSpace(input.Body)
	if title == "" || len(title) > 200 {
		JSONError(w, http.StatusBadRequest, "title is required and must be 200 characters or fewer")
		return
	}
	if len(body) > 5000 {
		JSONError(w, http.StatusBadRequest, "body must be 5000 characters or fewer")
		return
	}

	postType, ok := normalizeFeedPostType(input.PostType)
	if !ok {
		JSONError(w, http.StatusBadRequest, "invalid post_type")
		return
	}
	if err := validateFeedMedia(input.Media); err != nil {
		JSONError(w, http.StatusBadRequest, err.Error())
		return
	}

	var cleanPollOptions []string
	var pollClosesAt sql.NullTime
	if postType == "POLL" {
		for _, opt := range input.PollOptions {
			trimmed := strings.TrimSpace(opt)
			if trimmed != "" {
				if len(trimmed) > 160 {
					JSONError(w, http.StatusBadRequest, "poll option label must be 160 characters or fewer")
					return
				}
				cleanPollOptions = append(cleanPollOptions, trimmed)
			}
		}
		if len(cleanPollOptions) < 2 || len(cleanPollOptions) > 5 {
			JSONError(w, http.StatusBadRequest, "polls require between 2 and 5 options")
			return
		}
		if strings.TrimSpace(input.PollClosesAt) != "" {
			t, err := time.Parse(time.RFC3339, strings.TrimSpace(input.PollClosesAt))
			if err != nil {
				JSONError(w, http.StatusBadRequest, "poll_closes_at must be valid RFC3339 timestamp")
				return
			}
			pollClosesAt = sql.NullTime{Time: t, Valid: true}
		}
	}

	if !checkFeedRateLimit(r.Context(), tenantID, userID, "post", feedRateLimitPosts, feedRateLimitWindowSec, isStaff) {
		JSONError(w, http.StatusTooManyRequests, "Rate limit exceeded: please wait before publishing more posts")
		return
	}

	audience := normalizeFeedAudience(input.Audience, isStaff)
	isOfficial := isStaff && input.IsOfficial
	isPinned := isStaff && input.IsPinned
	isPublicWebsite := isStaff && input.IsPublicWebsite
	commentsEnabled := true
	if input.CommentsEnabled != nil {
		commentsEnabled = *input.CommentsEnabled
	}
	rsvpEnabled := postType == "EVENT"
	if input.RsvpEnabled != nil {
		rsvpEnabled = postType == "EVENT" && *input.RsvpEnabled
	}

	authorName, authorRole, authorAvatar := resolveAuthorIdentity(r, tenantID, userID, roles)
	mediaBytes, _ := json.Marshal(input.Media)
	if len(input.Media) == 0 {
		mediaBytes = []byte("[]")
	}

	postID := uuid.New().String()
	now := time.Now().UTC()

	tx, err := db.DB.Begin()
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to start transaction")
		return
	}
	defer func() { _ = tx.Rollback() }()

	_, err = tx.Exec(db.Rebind(`
		INSERT INTO campus_feed_posts (
			id, tenant_id, author_user_id, author_name, author_role, author_avatar_url,
			post_type, audience, is_official, is_pinned, is_public_website,
			title, body, media_json, event_date, event_time, location, rsvp_enabled,
			poll_question, poll_closes_at, comments_enabled, status, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED', ?, ?)
	`),
		postID, tenantID, userID, authorName, authorRole, authorAvatar,
		postType, audience, isOfficial, isPinned, isPublicWebsite,
		title, body, string(mediaBytes), strings.TrimSpace(input.EventDate), strings.TrimSpace(input.EventTime), strings.TrimSpace(input.Location), rsvpEnabled,
		strings.TrimSpace(input.PollQuestion), pollClosesAt, commentsEnabled, now, now,
	)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to publish post")
		return
	}

	pollOptionDTOs := make([]FeedPollOptionDTO, 0, len(cleanPollOptions))
	for i, label := range cleanPollOptions {
		optID := uuid.New().String()
		_, err = tx.Exec(db.Rebind(`
			INSERT INTO campus_feed_poll_options (id, tenant_id, post_id, label, position, votes_count)
			VALUES (?, ?, ?, ?, ?, 0)
		`), optID, tenantID, postID, label, i)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to create poll options")
			return
		}
		pollOptionDTOs = append(pollOptionDTOs, FeedPollOptionDTO{
			ID:       optID,
			Label:    label,
			Position: i,
		})
	}

	if err := tx.Commit(); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to commit post")
		return
	}

	if isPublicWebsite {
		invalidatePublicFeedCache(r.Context(), tenantID)
	}
	if isOfficial || isPinned {
		pushBody := body
		if pushBody == "" {
			pushBody = title
		}
		dispatchCampusPushAsync(tenantID, CampusPushRequest{
			Roles:         rolesForNoticeAudience(audience),
			Title:         title,
			Body:          truncatePushBody(pushBody, 160),
			Route:         "community",
			Type:          "campus_feed_official",
			ReferenceID:   postID,
			ExcludeUserID: userID,
		})
	}

	dto := FeedPostDTO{
		ID:                postID,
		TenantID:          tenantID,
		AuthorUserID:      userID,
		AuthorName:        authorName,
		AuthorRole:        authorRole,
		AuthorAvatarURL:   authorAvatar,
		PostType:          postType,
		Audience:          audience,
		IsOfficial:        isOfficial,
		IsPinned:          isPinned,
		IsPublicWebsite:   isPublicWebsite,
		Title:             title,
		Body:              body,
		Media:             input.Media,
		EventDate:         strings.TrimSpace(input.EventDate),
		EventTime:         strings.TrimSpace(input.EventTime),
		Location:          strings.TrimSpace(input.Location),
		RsvpEnabled:       rsvpEnabled,
		PollQuestion:      strings.TrimSpace(input.PollQuestion),
		PollOptions:       pollOptionDTOs,
		CommentsEnabled:   commentsEnabled,
		Status:            "PUBLISHED",
		ReactionBreakdown: map[string]int{},
		CreatedAt:         now.Format(time.RFC3339),
		UpdatedAt:         now.Format(time.RFC3339),
	}
	if dto.Media == nil {
		dto.Media = []FeedMediaItem{}
	}
	if pollClosesAt.Valid {
		dto.PollClosesAt = pollClosesAt.Time.UTC().Format(time.RFC3339)
	}

	JSONResponse(w, http.StatusCreated, map[string]interface{}{"post": dto})
}

// HandleCampusFeedPostByID routes /api/v1/campus/feed/posts/{id}[/action].
func HandleCampusFeedPostByID(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	userID := middleware.GetUserID(r)
	roles := middleware.GetUserRoles(r)
	isStaff := middleware.IsCampusStaffOrAdminRole(roles)

	trimmed := strings.TrimPrefix(r.URL.Path, "/api/v1/campus/feed/posts/")
	trimmed = strings.Trim(trimmed, "/")
	if trimmed == "" {
		JSONError(w, http.StatusNotFound, "Post ID required")
		return
	}
	parts := strings.Split(trimmed, "/")
	postID := parts[0]
	action := ""
	if len(parts) > 1 {
		action = parts[1]
	}
	if len(parts) > 2 {
		JSONError(w, http.StatusNotFound, "Route not found")
		return
	}

	switch action {
	case "":
		switch r.Method {
		case http.MethodGet:
			handleGetFeedPost(w, tenantID, userID, postID, roles, isStaff)
		case http.MethodPatch:
			handlePatchFeedPost(w, r, tenantID, userID, postID, isStaff)
		case http.MethodDelete:
			handleDeleteFeedPost(w, r, tenantID, userID, postID, isStaff)
		default:
			JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	case "reaction":
		if r.Method != http.MethodPut {
			JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
			return
		}
		handleSetReaction(w, r, tenantID, userID, postID, roles)
	case "bookmark":
		if r.Method != http.MethodPost && r.Method != http.MethodDelete {
			JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
			return
		}
		handleToggleBookmark(w, r, tenantID, userID, postID, roles)
	case "comments":
		switch r.Method {
		case http.MethodGet:
			handleListComments(w, r, tenantID, postID, roles, isStaff)
		case http.MethodPost:
			handleCreateComment(w, r, tenantID, userID, postID, roles, isStaff)
		default:
			JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	case "rsvp":
		if r.Method != http.MethodPut {
			JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
			return
		}
		handleSetEventRsvp(w, r, tenantID, userID, postID, roles)
	case "vote":
		if r.Method != http.MethodPost {
			JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
			return
		}
		handleCastPollVote(w, r, tenantID, userID, postID, roles)
	default:
		JSONError(w, http.StatusNotFound, "Unknown feed action")
	}
}

func loadPostMeta(tenantID, postID string) (authorUserID, audience, postType, status string, commentsEnabled, rsvpEnabled bool, pollClosesAt sql.NullTime, err error) {
	err = db.DB.QueryRow(`
		SELECT COALESCE(author_user_id, ''), audience, post_type, status, comments_enabled, rsvp_enabled, poll_closes_at
		FROM campus_feed_posts
		WHERE id = ? AND tenant_id = ?
	`, postID, tenantID).Scan(&authorUserID, &audience, &postType, &status, &commentsEnabled, &rsvpEnabled, &pollClosesAt)
	return
}

func handleGetFeedPost(w http.ResponseWriter, tenantID, userID, postID string, roles []string, isStaff bool) {
	var p FeedPostDTO
	var mediaRaw string
	var pollCloses sql.NullTime
	var createdAt, updatedAt time.Time

	err := db.DB.QueryRow(`
		SELECT
			id, tenant_id, COALESCE(author_user_id, ''), author_name, author_role, COALESCE(author_avatar_url, ''),
			post_type, audience, is_official, is_pinned, is_public_website,
			title, body, COALESCE(media_json, '[]'),
			COALESCE(event_date, ''), COALESCE(event_time, ''), COALESCE(location, ''), rsvp_enabled,
			COALESCE(poll_question, ''), poll_closes_at,
			comments_enabled, status, report_count,
			reactions_count, comments_count, rsvp_going_count,
			created_at, updated_at
		FROM campus_feed_posts
		WHERE id = ? AND tenant_id = ?
	`, postID, tenantID).Scan(
		&p.ID, &p.TenantID, &p.AuthorUserID, &p.AuthorName, &p.AuthorRole, &p.AuthorAvatarURL,
		&p.PostType, &p.Audience, &p.IsOfficial, &p.IsPinned, &p.IsPublicWebsite,
		&p.Title, &p.Body, &mediaRaw,
		&p.EventDate, &p.EventTime, &p.Location, &p.RsvpEnabled,
		&p.PollQuestion, &pollCloses,
		&p.CommentsEnabled, &p.Status, &p.ReportCount,
		&p.ReactionsCount, &p.CommentsCount, &p.RsvpGoingCount,
		&createdAt, &updatedAt,
	)
	if err != nil {
		JSONError(w, http.StatusNotFound, "Post not found")
		return
	}
	if p.Status == "REMOVED" || (p.Status == "HIDDEN" && !isStaff) {
		JSONError(w, http.StatusNotFound, "Post not found")
		return
	}
	if !isAudienceAllowed(p.Audience, allowedAudiencesForRoles(roles)) {
		JSONError(w, http.StatusForbidden, "Forbidden for your role audience")
		return
	}

	p.Media = parseMediaJSON(mediaRaw)
	if pollCloses.Valid {
		p.PollClosesAt = pollCloses.Time.UTC().Format(time.RFC3339)
	}
	p.CreatedAt = createdAt.UTC().Format(time.RFC3339)
	p.UpdatedAt = updatedAt.UTC().Format(time.RFC3339)
	p.ReactionBreakdown = map[string]int{}

	list := []FeedPostDTO{p}
	_ = hydrateFeedPosts(tenantID, userID, list)
	JSONResponse(w, http.StatusOK, map[string]interface{}{"post": list[0]})
}

func handlePatchFeedPost(w http.ResponseWriter, r *http.Request, tenantID, userID, postID string, isStaff bool) {
	var input struct {
		Title           *string          `json:"title"`
		Body            *string          `json:"body"`
		Media           *[]FeedMediaItem `json:"media"`
		EventDate       *string          `json:"event_date"`
		EventTime       *string          `json:"event_time"`
		Location        *string          `json:"location"`
		CommentsEnabled *bool            `json:"comments_enabled"`
		IsPinned        *bool            `json:"is_pinned"`
		IsOfficial      *bool            `json:"is_official"`
		IsPublicWebsite *bool            `json:"is_public_website"`
		Audience        *string          `json:"audience"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	authorUserID, _, _, status, _, _, _, err := loadPostMeta(tenantID, postID)
	if err != nil || status == "REMOVED" {
		JSONError(w, http.StatusNotFound, "Post not found")
		return
	}
	isAuthor := authorUserID != "" && authorUserID == userID
	if !isAuthor && !isStaff {
		JSONError(w, http.StatusForbidden, "Forbidden")
		return
	}

	var sets []string
	var args []interface{}

	if isAuthor || isStaff {
		if input.Title != nil {
			t := strings.TrimSpace(*input.Title)
			if t == "" || len(t) > 200 {
				JSONError(w, http.StatusBadRequest, "title must be 1..200 chars")
				return
			}
			sets = append(sets, "title = ?")
			args = append(args, t)
		}
		if input.Body != nil {
			b := strings.TrimSpace(*input.Body)
			if len(b) > 5000 {
				JSONError(w, http.StatusBadRequest, "body must be <= 5000 chars")
				return
			}
			sets = append(sets, "body = ?")
			args = append(args, b)
		}
		if input.Media != nil {
			if err := validateFeedMedia(*input.Media); err != nil {
				JSONError(w, http.StatusBadRequest, err.Error())
				return
			}
			mb, _ := json.Marshal(*input.Media)
			sets = append(sets, "media_json = ?")
			args = append(args, string(mb))
		}
		if input.EventDate != nil {
			sets = append(sets, "event_date = ?")
			args = append(args, strings.TrimSpace(*input.EventDate))
		}
		if input.EventTime != nil {
			sets = append(sets, "event_time = ?")
			args = append(args, strings.TrimSpace(*input.EventTime))
		}
		if input.Location != nil {
			sets = append(sets, "location = ?")
			args = append(args, strings.TrimSpace(*input.Location))
		}
		if input.CommentsEnabled != nil {
			sets = append(sets, "comments_enabled = ?")
			args = append(args, *input.CommentsEnabled)
		}
	}

	if isStaff {
		if input.IsPinned != nil {
			sets = append(sets, "is_pinned = ?")
			args = append(args, *input.IsPinned)
		}
		if input.IsOfficial != nil {
			sets = append(sets, "is_official = ?")
			args = append(args, *input.IsOfficial)
		}
		if input.IsPublicWebsite != nil {
			sets = append(sets, "is_public_website = ?")
			args = append(args, *input.IsPublicWebsite)
		}
		if input.Audience != nil {
			sets = append(sets, "audience = ?")
			args = append(args, normalizeFeedAudience(*input.Audience, true))
		}
	}

	if len(sets) == 0 {
		JSONError(w, http.StatusBadRequest, "No permitted fields supplied")
		return
	}
	sets = append(sets, "updated_at = CURRENT_TIMESTAMP")
	args = append(args, postID, tenantID)

	query := fmt.Sprintf("UPDATE campus_feed_posts SET %s WHERE id = ? AND tenant_id = ?", strings.Join(sets, ", "))
	if _, err := db.DB.Exec(query, args...); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to update post")
		return
	}

	invalidatePublicFeedCache(r.Context(), tenantID)
	JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "id": postID})
}

func handleDeleteFeedPost(w http.ResponseWriter, r *http.Request, tenantID, userID, postID string, isStaff bool) {
	authorUserID, _, _, status, _, _, _, err := loadPostMeta(tenantID, postID)
	if err != nil || status == "REMOVED" {
		JSONError(w, http.StatusNotFound, "Post not found")
		return
	}
	if !isStaff && (authorUserID == "" || authorUserID != userID) {
		JSONError(w, http.StatusForbidden, "Forbidden")
		return
	}

	if _, err := db.DB.Exec(`
		UPDATE campus_feed_posts
		SET status = 'REMOVED', moderated_by = ?, moderated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
		WHERE id = ? AND tenant_id = ?
	`, userID, postID, tenantID); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to remove post")
		return
	}
	invalidatePublicFeedCache(r.Context(), tenantID)
	JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "id": postID})
}

func handleSetReaction(w http.ResponseWriter, r *http.Request, tenantID, userID, postID string, roles []string) {
	var input struct {
		Type string `json:"type"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	rType, ok := normalizeReactionType(input.Type)
	if !ok {
		JSONError(w, http.StatusBadRequest, "reaction type must be LIKE, CELEBRATE, HELPFUL, or empty")
		return
	}

	_, audience, _, status, _, _, _, err := loadPostMeta(tenantID, postID)
	if err != nil || status != "PUBLISHED" || !isAudienceAllowed(audience, allowedAudiencesForRoles(roles)) {
		JSONError(w, http.StatusNotFound, "Post not found")
		return
	}

	tx, err := db.DB.Begin()
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Transaction failed")
		return
	}
	defer func() { _ = tx.Rollback() }()

	if rType == "" {
		_, err = tx.Exec(db.Rebind(`DELETE FROM campus_feed_reactions WHERE tenant_id = ? AND post_id = ? AND user_id = ?`), tenantID, postID, userID)
	} else {
		_, err = tx.Exec(db.Rebind(`
			INSERT INTO campus_feed_reactions (id, tenant_id, post_id, user_id, reaction_type)
			VALUES (?, ?, ?, ?, ?)
			ON CONFLICT (tenant_id, post_id, user_id)
			DO UPDATE SET reaction_type = EXCLUDED.reaction_type, created_at = CURRENT_TIMESTAMP
		`), uuid.New().String(), tenantID, postID, userID, rType)
	}
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to update reaction")
		return
	}

	var total int
	_ = tx.QueryRow(db.Rebind(`SELECT COUNT(*) FROM campus_feed_reactions WHERE tenant_id = ? AND post_id = ?`), tenantID, postID).Scan(&total)
	_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_posts SET reactions_count = ? WHERE id = ? AND tenant_id = ?`), total, postID, tenantID)

	if err := tx.Commit(); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to commit reaction")
		return
	}

	breakdown := map[string]int{}
	rows, err := db.DB.Query(`SELECT reaction_type, COUNT(*) FROM campus_feed_reactions WHERE tenant_id = ? AND post_id = ? GROUP BY reaction_type`, tenantID, postID)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var t string
			var c int
			if err := rows.Scan(&t, &c); err == nil {
				breakdown[t] = c
			}
		}
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"viewer_reaction":    rType,
		"reactions_count":    total,
		"reaction_breakdown": breakdown,
	})
}

func handleToggleBookmark(w http.ResponseWriter, r *http.Request, tenantID, userID, postID string, roles []string) {
	_, audience, _, status, _, _, _, err := loadPostMeta(tenantID, postID)
	if err != nil || status != "PUBLISHED" || !isAudienceAllowed(audience, allowedAudiencesForRoles(roles)) {
		JSONError(w, http.StatusNotFound, "Post not found")
		return
	}

	bookmarked := r.Method == http.MethodPost
	if bookmarked {
		_, err = db.DB.Exec(`
			INSERT INTO campus_feed_bookmarks (tenant_id, post_id, user_id)
			VALUES (?, ?, ?)
			ON CONFLICT (tenant_id, post_id, user_id) DO NOTHING
		`, tenantID, postID, userID)
	} else {
		_, err = db.DB.Exec(`DELETE FROM campus_feed_bookmarks WHERE tenant_id = ? AND post_id = ? AND user_id = ?`, tenantID, postID, userID)
	}
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to update bookmark")
		return
	}
	JSONResponse(w, http.StatusOK, map[string]interface{}{"bookmarked": bookmarked})
}

func handleListComments(w http.ResponseWriter, r *http.Request, tenantID, postID string, roles []string, isStaff bool) {
	_, audience, _, status, _, _, _, err := loadPostMeta(tenantID, postID)
	if err != nil || status == "REMOVED" || (status == "HIDDEN" && !isStaff) || !isAudienceAllowed(audience, allowedAudiencesForRoles(roles)) {
		JSONError(w, http.StatusNotFound, "Post not found")
		return
	}

	rows, err := db.DB.Query(`
		SELECT id, post_id, COALESCE(parent_comment_id, ''), author_user_id, author_name, author_role, COALESCE(author_avatar_url, ''), body, status, created_at
		FROM campus_feed_comments
		WHERE tenant_id = ? AND post_id = ? AND status = 'PUBLISHED'
		ORDER BY created_at ASC
		LIMIT 200
	`, tenantID, postID)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to load comments")
		return
	}
	defer rows.Close()

	comments := []map[string]interface{}{}
	for rows.Next() {
		var id, pID, parentID, aID, aName, aRole, aAvatar, body, cStatus string
		var createdAt time.Time
		if err := rows.Scan(&id, &pID, &parentID, &aID, &aName, &aRole, &aAvatar, &body, &cStatus, &createdAt); err == nil {
			comments = append(comments, map[string]interface{}{
				"id":                id,
				"post_id":           pID,
				"parent_comment_id": parentID,
				"author_user_id":    aID,
				"author_name":       aName,
				"author_role":       aRole,
				"author_avatar_url": aAvatar,
				"body":              body,
				"status":            cStatus,
				"created_at":        createdAt.UTC().Format(time.RFC3339),
			})
		}
	}
	JSONResponse(w, http.StatusOK, map[string]interface{}{"comments": comments})
}

func handleCreateComment(w http.ResponseWriter, r *http.Request, tenantID, userID, postID string, roles []string, isStaff bool) {
	var input struct {
		Body            string `json:"body"`
		ParentCommentID string `json:"parent_comment_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	body := strings.TrimSpace(input.Body)
	if body == "" || len(body) > 1500 {
		JSONError(w, http.StatusBadRequest, "comment body is required and must be 1500 characters or fewer")
		return
	}

	_, audience, _, status, commentsEnabled, _, _, err := loadPostMeta(tenantID, postID)
	if err != nil || status != "PUBLISHED" || !isAudienceAllowed(audience, allowedAudiencesForRoles(roles)) {
		JSONError(w, http.StatusNotFound, "Post not found")
		return
	}
	if !commentsEnabled {
		JSONError(w, http.StatusForbidden, "Comments are disabled on this post")
		return
	}

	if !checkFeedRateLimit(r.Context(), tenantID, userID, "comment", feedRateLimitComments, feedRateLimitWindowSec, isStaff) {
		JSONError(w, http.StatusTooManyRequests, "Rate limit exceeded: please wait before posting more comments")
		return
	}

	var postAuthorID, postTitle string
	_ = db.DB.QueryRow(`SELECT COALESCE(author_user_id, ''), title FROM campus_feed_posts WHERE id = ? AND tenant_id = ?`, postID, tenantID).Scan(&postAuthorID, &postTitle)

	parentID := strings.TrimSpace(input.ParentCommentID)
	var parentAuthorID string
	if parentID != "" {
		var grandParentID string
		err := db.DB.QueryRow(`
			SELECT COALESCE(parent_comment_id, ''), COALESCE(author_user_id, '') FROM campus_feed_comments
			WHERE id = ? AND tenant_id = ? AND post_id = ? AND status = 'PUBLISHED'
		`, parentID, tenantID, postID).Scan(&grandParentID, &parentAuthorID)
		if err != nil {
			JSONError(w, http.StatusBadRequest, "Parent comment not found")
			return
		}
		if grandParentID != "" {
			JSONError(w, http.StatusBadRequest, "Replies are limited to 1 nesting level")
			return
		}
	}

	authorName, authorRole, authorAvatar := resolveAuthorIdentity(r, tenantID, userID, roles)
	commentID := uuid.New().String()
	now := time.Now().UTC()

	tx, err := db.DB.Begin()
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Transaction failed")
		return
	}
	defer func() { _ = tx.Rollback() }()

	_, err = tx.Exec(db.Rebind(`
		INSERT INTO campus_feed_comments (
			id, tenant_id, post_id, parent_comment_id, author_user_id, author_name, author_role, author_avatar_url, body, status, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED', ?)
	`), commentID, tenantID, postID, parentID, userID, authorName, authorRole, authorAvatar, body, now)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to save comment")
		return
	}

	_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_posts SET comments_count = comments_count + 1 WHERE id = ? AND tenant_id = ?`), postID, tenantID)
	if err := tx.Commit(); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to commit comment")
		return
	}

	if parentAuthorID != "" && parentAuthorID != userID {
		dispatchCampusPushAsync(tenantID, CampusPushRequest{
			UserIDs:       []string{parentAuthorID},
			Title:         authorName + " replied to your comment",
			Body:          truncatePushBody(body, 160),
			Route:         "community",
			Type:          "campus_feed_reply",
			ReferenceID:   postID,
			ExcludeUserID: userID,
		})
	}
	if postAuthorID != "" && postAuthorID != userID && postAuthorID != parentAuthorID {
		dispatchCampusPushAsync(tenantID, CampusPushRequest{
			UserIDs:       []string{postAuthorID},
			Title:         authorName + " commented on " + truncatePushBody(postTitle, 60),
			Body:          truncatePushBody(body, 160),
			Route:         "community",
			Type:          "campus_feed_comment",
			ReferenceID:   postID,
			ExcludeUserID: userID,
		})
	}

	JSONResponse(w, http.StatusCreated, map[string]interface{}{
		"comment": map[string]interface{}{
			"id":                commentID,
			"post_id":           postID,
			"parent_comment_id": parentID,
			"author_user_id":    userID,
			"author_name":       authorName,
			"author_role":       authorRole,
			"author_avatar_url": authorAvatar,
			"body":              body,
			"status":            "PUBLISHED",
			"created_at":        now.Format(time.RFC3339),
		},
	})
}

func handleSetEventRsvp(w http.ResponseWriter, r *http.Request, tenantID, userID, postID string, roles []string) {
	var input struct {
		Status string `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	rsvpStatus, ok := normalizeRsvpStatus(input.Status)
	if !ok {
		JSONError(w, http.StatusBadRequest, "status must be GOING, INTERESTED, or NOT_GOING")
		return
	}

	_, audience, postType, status, _, rsvpEnabled, _, err := loadPostMeta(tenantID, postID)
	if err != nil || status != "PUBLISHED" || !isAudienceAllowed(audience, allowedAudiencesForRoles(roles)) {
		JSONError(w, http.StatusNotFound, "Post not found")
		return
	}
	if postType != "EVENT" || !rsvpEnabled {
		JSONError(w, http.StatusBadRequest, "RSVP is not enabled for this post")
		return
	}

	userName, userRole, _ := resolveAuthorIdentity(r, tenantID, userID, roles)

	tx, err := db.DB.Begin()
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Transaction failed")
		return
	}
	defer func() { _ = tx.Rollback() }()

	_, err = tx.Exec(db.Rebind(`
		INSERT INTO campus_feed_event_rsvps (tenant_id, post_id, user_id, user_name, user_role, status, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
		ON CONFLICT (tenant_id, post_id, user_id)
		DO UPDATE SET status = EXCLUDED.status, user_name = EXCLUDED.user_name, updated_at = CURRENT_TIMESTAMP
	`), tenantID, postID, userID, userName, userRole, rsvpStatus)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to update RSVP")
		return
	}

	var goingCount int
	_ = tx.QueryRow(db.Rebind(`SELECT COUNT(*) FROM campus_feed_event_rsvps WHERE tenant_id = ? AND post_id = ? AND status = 'GOING'`), tenantID, postID).Scan(&goingCount)
	_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_posts SET rsvp_going_count = ? WHERE id = ? AND tenant_id = ?`), goingCount, postID, tenantID)

	if err := tx.Commit(); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to commit RSVP")
		return
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"viewer_rsvp":      rsvpStatus,
		"rsvp_going_count": goingCount,
	})
}

func handleCastPollVote(w http.ResponseWriter, r *http.Request, tenantID, userID, postID string, roles []string) {
	var input struct {
		OptionID string `json:"option_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil || strings.TrimSpace(input.OptionID) == "" {
		JSONError(w, http.StatusBadRequest, "option_id is required")
		return
	}
	optionID := strings.TrimSpace(input.OptionID)

	_, audience, postType, status, _, _, pollClosesAt, err := loadPostMeta(tenantID, postID)
	if err != nil || status != "PUBLISHED" || !isAudienceAllowed(audience, allowedAudiencesForRoles(roles)) {
		JSONError(w, http.StatusNotFound, "Post not found")
		return
	}
	if postType != "POLL" {
		JSONError(w, http.StatusBadRequest, "Post is not a poll")
		return
	}
	if pollClosesAt.Valid && time.Now().UTC().After(pollClosesAt.Time) {
		JSONError(w, http.StatusBadRequest, "This poll has closed")
		return
	}

	var optExists int
	_ = db.DB.QueryRow(`SELECT COUNT(*) FROM campus_feed_poll_options WHERE id = ? AND tenant_id = ? AND post_id = ?`, optionID, tenantID, postID).Scan(&optExists)
	if optExists == 0 {
		JSONError(w, http.StatusBadRequest, "Poll option not found")
		return
	}

	tx, err := db.DB.Begin()
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Transaction failed")
		return
	}
	defer func() { _ = tx.Rollback() }()

	res, err := tx.Exec(db.Rebind(`
		INSERT INTO campus_feed_poll_votes (tenant_id, post_id, option_id, user_id)
		VALUES (?, ?, ?, ?)
		ON CONFLICT (tenant_id, post_id, user_id) DO NOTHING
	`), tenantID, postID, optionID, userID)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to record vote")
		return
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		JSONError(w, http.StatusConflict, "You have already voted in this poll")
		return
	}

	_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_poll_options SET votes_count = votes_count + 1 WHERE id = ? AND tenant_id = ? AND post_id = ?`), optionID, tenantID, postID)
	if err := tx.Commit(); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to commit vote")
		return
	}

	rows, err := db.DB.Query(`SELECT id, label, position, votes_count FROM campus_feed_poll_options WHERE tenant_id = ? AND post_id = ? ORDER BY position ASC`, tenantID, postID)
	opts := []FeedPollOptionDTO{}
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var o FeedPollOptionDTO
			if err := rows.Scan(&o.ID, &o.Label, &o.Position, &o.VotesCount); err == nil {
				opts = append(opts, o)
			}
		}
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"viewer_vote_option_id": optionID,
		"poll_options":          opts,
	})
}

// HandleCampusFeedCommentByID handles DELETE /api/v1/campus/feed/comments/{commentId}.
func HandleCampusFeedCommentByID(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	userID := middleware.GetUserID(r)
	isStaff := middleware.IsCampusStaffOrAdminRole(middleware.GetUserRoles(r))

	commentID := strings.Trim(strings.TrimPrefix(r.URL.Path, "/api/v1/campus/feed/comments/"), "/")
	if commentID == "" || strings.Contains(commentID, "/") {
		JSONError(w, http.StatusBadRequest, "Valid comment ID required")
		return
	}

	var postID, authorUserID, status string
	err := db.DB.QueryRow(`SELECT post_id, author_user_id, status FROM campus_feed_comments WHERE id = ? AND tenant_id = ?`, commentID, tenantID).Scan(&postID, &authorUserID, &status)
	if err != nil || status == "REMOVED" {
		JSONError(w, http.StatusNotFound, "Comment not found")
		return
	}
	if !isStaff && authorUserID != userID {
		JSONError(w, http.StatusForbidden, "Forbidden")
		return
	}

	tx, err := db.DB.Begin()
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Transaction failed")
		return
	}
	defer func() { _ = tx.Rollback() }()

	_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_comments SET status = 'REMOVED', moderated_by = ?, moderated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?`), userID, commentID, tenantID)
	if status == "PUBLISHED" {
		_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_posts SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = ? AND tenant_id = ?`), postID, tenantID)
	}
	if err := tx.Commit(); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to delete comment")
		return
	}
	JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "id": commentID})
}

// HandleCampusFeedReports handles POST /api/v1/campus/feed/reports.
func HandleCampusFeedReports(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	userID := middleware.GetUserID(r)
	roles := middleware.GetUserRoles(r)
	isStaff := middleware.IsCampusStaffOrAdminRole(roles)

	var input struct {
		TargetType string `json:"target_type"`
		TargetID   string `json:"target_id"`
		Reason     string `json:"reason"`
		Details    string `json:"details"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	targetType := strings.ToUpper(strings.TrimSpace(input.TargetType))
	targetID := strings.TrimSpace(input.TargetID)
	if (targetType != "POST" && targetType != "COMMENT") || targetID == "" {
		JSONError(w, http.StatusBadRequest, "target_type (POST or COMMENT) and target_id are required")
		return
	}
	reason, ok := normalizeReportReason(input.Reason)
	if !ok {
		JSONError(w, http.StatusBadRequest, "invalid report reason")
		return
	}

	var existingStatus string
	if targetType == "POST" {
		err := db.DB.QueryRow(`SELECT status FROM campus_feed_posts WHERE id = ? AND tenant_id = ?`, targetID, tenantID).Scan(&existingStatus)
		if err != nil || existingStatus == "REMOVED" {
			JSONError(w, http.StatusNotFound, "Post not found")
			return
		}
	} else {
		err := db.DB.QueryRow(`SELECT status FROM campus_feed_comments WHERE id = ? AND tenant_id = ?`, targetID, tenantID).Scan(&existingStatus)
		if err != nil || existingStatus == "REMOVED" {
			JSONError(w, http.StatusNotFound, "Comment not found")
			return
		}
	}

	tx, err := db.DB.Begin()
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Transaction failed")
		return
	}
	defer func() { _ = tx.Rollback() }()

	res, err := tx.Exec(db.Rebind(`
		INSERT INTO campus_feed_reports (id, tenant_id, target_type, target_id, reporter_user_id, reporter_role, reason, details, status)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN')
		ON CONFLICT (tenant_id, target_type, target_id, reporter_user_id) DO NOTHING
	`), uuid.New().String(), tenantID, targetType, targetID, userID, middleware.CanonicalFeedRole(roles), reason, strings.TrimSpace(input.Details))
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to submit report")
		return
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		JSONError(w, http.StatusConflict, "You have already reported this item")
		return
	}

	autoHidden := false
	var newCount int
	if targetType == "POST" {
		_ = tx.QueryRow(db.Rebind(`UPDATE campus_feed_posts SET report_count = report_count + 1 WHERE id = ? AND tenant_id = ? RETURNING report_count`), targetID, tenantID).Scan(&newCount)
		if isStaff || newCount >= autoHideReportThreshold {
			autoHidden = true
			_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_posts SET status = 'HIDDEN', moderation_reason = 'Auto-hidden pending review' WHERE id = ? AND tenant_id = ? AND status = 'PUBLISHED'`), targetID, tenantID)
		}
	} else {
		var postID string
		_ = tx.QueryRow(db.Rebind(`UPDATE campus_feed_comments SET report_count = report_count + 1 WHERE id = ? AND tenant_id = ? RETURNING report_count, post_id`), targetID, tenantID).Scan(&newCount, &postID)
		if isStaff || newCount >= autoHideReportThreshold {
			autoHidden = true
			_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_comments SET status = 'HIDDEN', moderation_reason = 'Auto-hidden pending review' WHERE id = ? AND tenant_id = ? AND status = 'PUBLISHED'`), targetID, tenantID)
			if existingStatus == "PUBLISHED" {
				_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_posts SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = ? AND tenant_id = ?`), postID, tenantID)
			}
		}
	}

	if err := tx.Commit(); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to commit report")
		return
	}
	if autoHidden && targetType == "POST" {
		invalidatePublicFeedCache(r.Context(), tenantID)
	}

	modBody := fmt.Sprintf("A %s was reported for %s.", strings.ToLower(targetType), reason)
	if autoHidden {
		modBody += " Auto-hidden pending staff review."
	}
	dispatchCampusPushAsync(tenantID, CampusPushRequest{
		Roles:         []string{"school_admin", "admin", "principal", "teacher"},
		Title:         "Moderation Alert: Content Reported",
		Body:          modBody,
		Route:         "moderation",
		Type:          "campus_feed_report",
		ReferenceID:   targetID,
		ExcludeUserID: userID,
	})

	JSONResponse(w, http.StatusCreated, map[string]interface{}{
		"success":     true,
		"auto_hidden": autoHidden,
	})
}

// HandleCampusFeedModerationReports handles GET /api/v1/campus/feed/moderation/reports (staff/admin only).
func HandleCampusFeedModerationReports(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	if !middleware.IsCampusStaffOrAdminRole(middleware.GetUserRoles(r)) {
		JSONError(w, http.StatusForbidden, "Forbidden: staff or admin role required")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	rows, err := db.DB.Query(`
		SELECT
			r.id, r.target_type, r.target_id, r.reporter_user_id, r.reporter_role, r.reason, COALESCE(r.details, ''), r.status, r.created_at,
			COALESCE(p.title, ''), COALESCE(p.body, ''), COALESCE(p.author_name, ''), COALESCE(p.status, ''), COALESCE(p.report_count, 0),
			COALESCE(c.body, ''), COALESCE(c.author_name, ''), COALESCE(c.status, ''), COALESCE(c.report_count, 0)
		FROM campus_feed_reports r
		LEFT JOIN campus_feed_posts p ON r.target_type = 'POST' AND r.target_id = p.id AND r.tenant_id = p.tenant_id
		LEFT JOIN campus_feed_comments c ON r.target_type = 'COMMENT' AND r.target_id = c.id AND r.tenant_id = c.tenant_id
		WHERE r.tenant_id = ? AND r.status = 'OPEN'
		ORDER BY r.created_at DESC
		LIMIT 100
	`, tenantID)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to load moderation queue")
		return
	}
	defer rows.Close()

	items := []map[string]interface{}{}
	for rows.Next() {
		var rID, tType, tID, repUser, repRole, reason, details, rStatus string
		var createdAt time.Time
		var pTitle, pBody, pAuthor, pStatus, cBody, cAuthor, cStatus string
		var pCount, cCount int
		if err := rows.Scan(
			&rID, &tType, &tID, &repUser, &repRole, &reason, &details, &rStatus, &createdAt,
			&pTitle, &pBody, &pAuthor, &pStatus, &pCount,
			&cBody, &cAuthor, &cStatus, &cCount,
		); err != nil {
			continue
		}
		targetTitle := pTitle
		targetSnippet := pBody
		targetAuthor := pAuthor
		targetStatus := pStatus
		reportCount := pCount
		if tType == "COMMENT" {
			targetTitle = "Comment"
			targetSnippet = cBody
			targetAuthor = cAuthor
			targetStatus = cStatus
			reportCount = cCount
		}
		items = append(items, map[string]interface{}{
			"id":               rID,
			"target_type":      tType,
			"target_id":        tID,
			"reporter_user_id": repUser,
			"reporter_role":    repRole,
			"reason":           reason,
			"details":          details,
			"status":           rStatus,
			"target_title":     targetTitle,
			"target_snippet":   targetSnippet,
			"target_author":    targetAuthor,
			"target_status":    targetStatus,
			"report_count":     reportCount,
			"created_at":       createdAt.UTC().Format(time.RFC3339),
		})
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{"reports": items})
}

// HandleCampusFeedModerationAction handles POST /api/v1/campus/feed/moderation/action (staff/admin only).
func HandleCampusFeedModerationAction(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	if !middleware.IsCampusStaffOrAdminRole(middleware.GetUserRoles(r)) {
		JSONError(w, http.StatusForbidden, "Forbidden: staff or admin role required")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	userID := middleware.GetUserID(r)

	var input struct {
		TargetType string `json:"target_type"`
		TargetID   string `json:"target_id"`
		Action     string `json:"action"`
		Reason     string `json:"reason"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	targetType := strings.ToUpper(strings.TrimSpace(input.TargetType))
	targetID := strings.TrimSpace(input.TargetID)
	action, ok := normalizeModerationAction(input.Action)
	if (targetType != "POST" && targetType != "COMMENT") || targetID == "" || !ok {
		JSONError(w, http.StatusBadRequest, "valid target_type, target_id, and action are required")
		return
	}

	tx, err := db.DB.Begin()
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Transaction failed")
		return
	}
	defer func() { _ = tx.Rollback() }()

	reportResolution := "RESOLVED_HIDDEN"
	switch action {
	case "HIDE", "REMOVE":
		newStatus := "HIDDEN"
		if action == "REMOVE" {
			newStatus = "REMOVED"
		}
		if targetType == "POST" {
			_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_posts SET status = ?, moderated_by = ?, moderation_reason = ?, moderated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?`), newStatus, userID, strings.TrimSpace(input.Reason), targetID, tenantID)
		} else {
			var prevStatus, postID string
			if err := tx.QueryRow(db.Rebind(`SELECT status, post_id FROM campus_feed_comments WHERE id = ? AND tenant_id = ?`), targetID, tenantID).Scan(&prevStatus, &postID); err == nil {
				_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_comments SET status = ?, moderated_by = ?, moderation_reason = ?, moderated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?`), newStatus, userID, strings.TrimSpace(input.Reason), targetID, tenantID)
				if prevStatus == "PUBLISHED" {
					_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_posts SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = ? AND tenant_id = ?`), postID, tenantID)
				}
			}
		}
	case "RESTORE":
		reportResolution = "DISMISSED"
		if targetType == "POST" {
			_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_posts SET status = 'PUBLISHED', moderated_by = ?, moderation_reason = ?, moderated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?`), userID, strings.TrimSpace(input.Reason), targetID, tenantID)
		} else {
			var prevStatus, postID string
			if err := tx.QueryRow(db.Rebind(`SELECT status, post_id FROM campus_feed_comments WHERE id = ? AND tenant_id = ?`), targetID, tenantID).Scan(&prevStatus, &postID); err == nil {
				_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_comments SET status = 'PUBLISHED', moderated_by = ?, moderation_reason = ?, moderated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?`), userID, strings.TrimSpace(input.Reason), targetID, tenantID)
				if prevStatus != "PUBLISHED" {
					_, _ = tx.Exec(db.Rebind(`UPDATE campus_feed_posts SET comments_count = comments_count + 1 WHERE id = ? AND tenant_id = ?`), postID, tenantID)
				}
			}
		}
	case "DISMISS_REPORTS":
		reportResolution = "DISMISSED"
	}

	_, _ = tx.Exec(db.Rebind(`
		UPDATE campus_feed_reports
		SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
		WHERE tenant_id = ? AND target_type = ? AND target_id = ? AND status = 'OPEN'
	`), reportResolution, userID, tenantID, targetType, targetID)

	if err := tx.Commit(); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to commit moderation action")
		return
	}
	if targetType == "POST" {
		invalidatePublicFeedCache(r.Context(), tenantID)
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{"success": true, "action": action})
}

// HandlePublicCampusFeed handles GET /api/public/campus/feed (no auth, tenant-scoped).
func HandlePublicCampusFeed(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	cacheKey := ""
	if db.GlobalRedis != nil {
		cacheKey = db.GlobalRedis.BuildKey(tenantID, "feed", "public")
		var cached map[string]interface{}
		if db.GlobalRedis.GetJSON(r.Context(), cacheKey, &cached) {
			JSONResponse(w, http.StatusOK, cached)
			return
		}
	}

	rows, err := db.DB.Query(`
		SELECT id, author_name, post_type, is_pinned, title, body, COALESCE(media_json, '[]'),
		       COALESCE(event_date, ''), COALESCE(event_time, ''), COALESCE(location, ''), created_at
		FROM campus_feed_posts
		WHERE tenant_id = ? AND is_public_website = TRUE AND status = 'PUBLISHED'
		ORDER BY is_pinned DESC, created_at DESC
		LIMIT 20
	`, tenantID)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to load public campus feed")
		return
	}
	defer rows.Close()

	items := []map[string]interface{}{}
	for rows.Next() {
		var id, authorName, postType, title, body, mediaRaw, eDate, eTime, loc string
		var pinned bool
		var createdAt time.Time
		if err := rows.Scan(&id, &authorName, &postType, &pinned, &title, &body, &mediaRaw, &eDate, &eTime, &loc, &createdAt); err == nil {
			items = append(items, map[string]interface{}{
				"id":          id,
				"author_name": authorName,
				"post_type":   postType,
				"is_pinned":   pinned,
				"title":       title,
				"body":        body,
				"media":       parseMediaJSON(mediaRaw),
				"event_date":  eDate,
				"event_time":  eTime,
				"location":    loc,
				"created_at":  createdAt.UTC().Format(time.RFC3339),
			})
		}
	}

	resp := map[string]interface{}{"posts": items}
	if db.GlobalRedis != nil && cacheKey != "" {
		_ = db.GlobalRedis.SetJSON(r.Context(), cacheKey, resp, publicFeedCacheTTLSec)
	}
	JSONResponse(w, http.StatusOK, resp)
}

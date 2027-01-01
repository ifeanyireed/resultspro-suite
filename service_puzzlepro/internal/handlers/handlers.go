package handlers

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"service_puzzlepro/internal/database"
	"service_puzzlepro/internal/utils"
)

type GameEngineHandler struct {
	DB    *database.DB
	Cache *database.Cache
}

func New(db *database.DB, cache *database.Cache) *GameEngineHandler {
	return &GameEngineHandler{DB: db, Cache: cache}
}

type LevelResponse struct {
	ID              int                      `json:"id"`
	AdventureID     int                      `json:"adventure_id"`
	LevelNumber     int                      `json:"level_number"`
	Title           string                   `json:"title"`
	Objective       string                   `json:"objective"`
	Mechanic        string                   `json:"mechanic"`
	MaxBlocks       int                      `json:"max_blocks"`
	AvailableBlocks []string                 `json:"available_blocks"`
	Waypoints       []database.LevelWaypoint `json:"waypoints,omitempty"`
}

type UpdateWaypointsRequest struct {
	WorldID     int                      `json:"world_id,omitempty"`
	AdventureID int                      `json:"adventure_id"`
	LevelNumber int                      `json:"level_number"`
	MaxBlocks   int                      `json:"max_blocks,omitempty"`
	Waypoints   []database.LevelWaypoint `json:"waypoints"`
}

// resolveTenantScope extracts tenant isolation context from headers or query parameters
func resolveTenantScope(r *http.Request, explicitSchoolID, explicitTenantID string) string {
	scope := strings.TrimSpace(explicitSchoolID)
	if scope == "" {
		scope = strings.TrimSpace(explicitTenantID)
	}
	if scope == "" && r != nil {
		scope = strings.TrimSpace(r.Header.Get("X-Tenant-ID"))
		if scope == "" {
			scope = strings.TrimSpace(r.Header.Get("X-School-ID"))
		}
		if scope == "" {
			scope = strings.TrimSpace(r.URL.Query().Get("school_id"))
		}
		if scope == "" {
			scope = strings.TrimSpace(r.URL.Query().Get("tenant_id"))
		}
	}
	if scope == "" {
		return "global"
	}
	if !strings.HasPrefix(scope, "school_") && !strings.HasPrefix(scope, "tenant_") {
		return "school_" + scope
	}
	return scope
}

// GetWorldsHandler returns worlds from game_engine tables (cached in Redis)
func (g *GameEngineHandler) GetWorldsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	cacheKey := g.Cache.BuildKey("puzzle", "global", "worlds", "all")
	if cachedJSON, ok := g.Cache.Get(r.Context(), cacheKey); ok && cachedJSON != "" {
		w.Header().Set("X-Cache", "HIT")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(cachedJSON))
		return
	}

	if g.DB == nil {
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Database unavailable"})
		return
	}

	rows, err := g.DB.QueryContext(r.Context(), "SELECT id, slug, name, description FROM worlds ORDER BY id ASC")
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": err.Error()})
		return
	}
	defer rows.Close()

	var worlds []database.World
	for rows.Next() {
		var world database.World
		if err := rows.Scan(&world.ID, &world.Slug, &world.Name, &world.Description); err == nil {
			worlds = append(worlds, world)
		}
	}

	respObj := map[string]interface{}{
		"success": true,
		"worlds":  worlds,
	}
	respBytes, _ := json.Marshal(respObj)

	if g.Cache != nil {
		g.Cache.Set(r.Context(), cacheKey, string(respBytes), 24*time.Hour)
	}

	w.Header().Set("X-Cache", "MISS")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(respBytes)
}

// checkWorldEntitlement verifies via service_users whether a caller can access Worlds 2-6
// when ENFORCE_WORLD_ENTITLEMENTS=true is set.
func (g *GameEngineHandler) checkWorldEntitlement(ctx context.Context, r *http.Request, worldID int) (bool, string) {
	if worldID <= 1 || os.Getenv("ENFORCE_WORLD_ENTITLEMENTS") != "true" {
		return true, ""
	}
	usersAPI := strings.TrimRight(os.Getenv("USERS_API_URL"), "/")
	if usersAPI == "" {
		usersAPI = "https://resultspro-service-users.vercel.app"
	}
	userID := strings.TrimSpace(r.URL.Query().Get("user_id"))
	tenantID := strings.TrimSpace(r.Header.Get("X-Tenant-ID"))
	if tenantID == "" {
		tenantID = strings.TrimSpace(r.URL.Query().Get("tenant_id"))
	}
	packID := fmt.Sprintf("world_%d", worldID)
	cacheKey := ""
	if g.Cache != nil {
		cacheKey = g.Cache.BuildKey("puzzle", tenantID, "entitlement", fmt.Sprintf("%s_%s", userID, packID))
		if cached, ok := g.Cache.Get(ctx, cacheKey); ok {
			if cached == "allow" {
				return true, ""
			}
			if cached == "deny" {
				return false, fmt.Sprintf("World %d requires an active PuzzlePRO plan", worldID)
			}
		}
	}

	checkURL := fmt.Sprintf(
		"%s/api/v1/subscriptions/entitlements/check?app_module=PuzzlePRO&pack_id=%s&user_id=%s&tenant_id=%s",
		usersAPI,
		url.QueryEscape(packID),
		url.QueryEscape(userID),
		url.QueryEscape(tenantID),
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, checkURL, nil)
	if err != nil {
		return true, ""
	}
	if auth := r.Header.Get("Authorization"); auth != "" {
		req.Header.Set("Authorization", auth)
	}
	client := &http.Client{Timeout: 4 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return true, ""
	}
	defer resp.Body.Close()

	var result struct {
		Entitled bool   `json:"entitled"`
		Allowed  bool   `json:"allowed"`
		Error    string `json:"error"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return true, ""
	}
	allowed := result.Entitled || result.Allowed
	if g.Cache != nil && cacheKey != "" {
		val := "deny"
		if allowed {
			val = "allow"
		}
		g.Cache.Set(ctx, cacheKey, val, 5*time.Minute)
	}
	if !allowed {
		if result.Error != "" {
			return false, result.Error
		}
		return false, fmt.Sprintf("World %d requires an active PuzzlePRO plan", worldID)
	}
	return true, ""
}

// GetAdventuresHandler returns adventures from game_engine tables (cached in Redis)
func (g *GameEngineHandler) GetAdventuresHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	worldIDStr := r.URL.Query().Get("world_id")
	if worldIDStr != "" {
		if worldID, err := strconv.Atoi(worldIDStr); err == nil && worldID > 1 {
			if ok, msg := g.checkWorldEntitlement(r.Context(), r, worldID); !ok {
				w.WriteHeader(http.StatusForbidden)
				_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "upgrade_required": true, "error": msg})
				return
			}
		}
	}
	identifier := "all"
	if worldIDStr != "" {
		identifier = "world_" + worldIDStr
	}
	cacheKey := g.Cache.BuildKey("puzzle", "global", "adventures", identifier)

	if cachedJSON, ok := g.Cache.Get(r.Context(), cacheKey); ok && cachedJSON != "" {
		w.Header().Set("X-Cache", "HIT")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(cachedJSON))
		return
	}

	if g.DB == nil {
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Database unavailable"})
		return
	}

	var rows *sql.Rows
	var err error

	if worldIDStr != "" {
		worldID, _ := strconv.Atoi(worldIDStr)
		rows, err = g.DB.QueryContext(r.Context(), "SELECT id, world_id, slug, title, concept, icon, story, learning_objective, total_levels FROM adventures WHERE world_id = ? ORDER BY id ASC", worldID)
	} else {
		rows, err = g.DB.QueryContext(r.Context(), "SELECT id, world_id, slug, title, concept, icon, story, learning_objective, total_levels FROM adventures ORDER BY id ASC")
	}

	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": err.Error()})
		return
	}
	defer rows.Close()

	var adventures []database.Adventure
	for rows.Next() {
		var adv database.Adventure
		if err := rows.Scan(&adv.ID, &adv.WorldID, &adv.Slug, &adv.Title, &adv.Concept, &adv.Icon, &adv.Story, &adv.LearningObjective, &adv.TotalLevels); err == nil {
			adventures = append(adventures, adv)
		}
	}

	respObj := map[string]interface{}{
		"success":    true,
		"adventures": adventures,
	}
	respBytes, _ := json.Marshal(respObj)

	if g.Cache != nil {
		g.Cache.Set(r.Context(), cacheKey, string(respBytes), 1*time.Hour)
	}

	w.Header().Set("X-Cache", "MISS")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(respBytes)
}

// GetLevelsHandler returns levels & waypoints from game_engine tables (cached in Redis)
func (g *GameEngineHandler) GetLevelsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	worldIDStr := r.URL.Query().Get("world_id")
	adventureIDStr := r.URL.Query().Get("adventure_id")

	worldID, _ := strconv.Atoi(worldIDStr)
	if worldID <= 0 {
		worldID = 1
	}

	if ok, msg := g.checkWorldEntitlement(r.Context(), r, worldID); !ok {
		w.WriteHeader(http.StatusForbidden)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "upgrade_required": true, "error": msg})
		return
	}

	advID, _ := strconv.Atoi(adventureIDStr)
	if advID <= 0 {
		advID = 1
	}

	dbAdvID := advID
	if worldID > 1 && advID <= 5 {
		dbAdvID = (worldID-1)*5 + advID
	}

	identifier := fmt.Sprintf("w_%d_adv_%d", worldID, advID)
	if adventureIDStr == "" {
		identifier = fmt.Sprintf("w_%d_all", worldID)
	}
	cacheKey := g.Cache.BuildKey("puzzle", "global", "levels", identifier)

	if cachedJSON, ok := g.Cache.Get(r.Context(), cacheKey); ok && cachedJSON != "" {
		w.Header().Set("X-Cache", "HIT")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(cachedJSON))
		return
	}

	if g.DB != nil {
		var rows *sql.Rows
		var err error

		if adventureIDStr != "" {
			rows, err = g.DB.QueryContext(r.Context(), "SELECT id, adventure_id, level_number, title, objective, mechanic, max_blocks, available_blocks, waypoints FROM levels WHERE adventure_id = ? ORDER BY level_number ASC", dbAdvID)
		} else {
			rows, err = g.DB.QueryContext(r.Context(), "SELECT id, adventure_id, level_number, title, objective, mechanic, max_blocks, available_blocks, waypoints FROM levels ORDER BY level_number ASC")
		}

		if err == nil {
			defer rows.Close()
			var levels []LevelResponse
			for rows.Next() {
				var lvl LevelResponse
				var blocksRaw []byte
				var waypointsRaw []byte
				if err := rows.Scan(&lvl.ID, &lvl.AdventureID, &lvl.LevelNumber, &lvl.Title, &lvl.Objective, &lvl.Mechanic, &lvl.MaxBlocks, &blocksRaw, &waypointsRaw); err == nil {
					if len(blocksRaw) > 0 {
						_ = json.Unmarshal(blocksRaw, &lvl.AvailableBlocks)
					}
					if len(waypointsRaw) > 0 {
						_ = json.Unmarshal(waypointsRaw, &lvl.Waypoints)
					}
					levels = append(levels, lvl)
				}
			}
			if len(levels) > 0 {
				respObj := map[string]interface{}{
					"success": true,
					"source":  "database",
					"levels":  levels,
				}
				respBytes, _ := json.Marshal(respObj)

				if g.Cache != nil {
					g.Cache.Set(r.Context(), cacheKey, string(respBytes), 1*time.Hour)
				}

				w.Header().Set("X-Cache", "MISS")
				w.WriteHeader(http.StatusOK)
				_, _ = w.Write(respBytes)
				return
			}
		}
	}

	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
		"source":  "static",
		"levels":  []LevelResponse{},
	})
}

// SaveWaypointsHandler updates waypoints JSON in game_engine levels table and invalidates Redis cache
func (g *GameEngineHandler) SaveWaypointsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	var req UpdateWaypointsRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Invalid request body"})
		return
	}

	if req.LevelNumber <= 0 {
		levelStr := r.PathValue("id")
		if levelStr != "" {
			if lvlNum, err := strconv.Atoi(levelStr); err == nil {
				req.LevelNumber = lvlNum
			}
		}
	}

	if req.LevelNumber <= 0 {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "level_number is required"})
		return
	}

	if g.DB == nil {
		w.WriteHeader(http.StatusServiceUnavailable)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Database unavailable"})
		return
	}

	worldID := req.WorldID
	if worldID <= 0 {
		if worldStr := r.URL.Query().Get("world_id"); worldStr != "" {
			worldID, _ = strconv.Atoi(worldStr)
		}
	}
	if worldID <= 0 {
		worldID = 1
	}

	if req.AdventureID <= 0 {
		req.AdventureID = 1
	}

	dbAdvID := req.AdventureID
	if worldID > 1 && req.AdventureID <= 5 {
		dbAdvID = (worldID-1)*5 + req.AdventureID
	}

	err := g.DB.SaveLevelWaypoints(r.Context(), dbAdvID, req.LevelNumber, req.MaxBlocks, req.Waypoints)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": err.Error()})
		return
	}

	// Invalidate Redis caches for levels
	if g.Cache != nil {
		g.Cache.Del(r.Context(),
			g.Cache.BuildKey("puzzle", "global", "levels", "all"),
			g.Cache.BuildKey("puzzle", "global", "levels", fmt.Sprintf("w_%d_adv_%d", worldID, req.AdventureID)),
			g.Cache.BuildKey("puzzle", "global", "levels", fmt.Sprintf("w_%d_all", worldID)),
			g.Cache.BuildKey("puzzle", "global", "levels", fmt.Sprintf("w_%d_adv_%d", worldID, dbAdvID)),
			"game:levels:all",
			fmt.Sprintf("game:levels:w:%d:adv:%d", worldID, req.AdventureID),
			"game:levels:adv:"+strconv.Itoa(req.AdventureID),
			"game:levels:adv:"+strconv.Itoa(dbAdvID),
		)
	}

	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
		"message": "Track waypoints saved to database successfully",
		"level":   req.LevelNumber,
		"count":   len(req.Waypoints),
	})
}

// EventRequest describes a player level completion or stage event
type EventRequest struct {
	UserID      int    `json:"user_id"`
	LevelNumber int    `json:"level_number"`
	WorldID     int    `json:"world_id"`
	AdventureID int    `json:"adventure_id"`
	Stars       int    `json:"stars"`
	Score       int    `json:"score"`
	TimeTaken   int    `json:"time_taken"`
	BlocksUsed  int    `json:"blocks_used"`
	Username    string `json:"username,omitempty"`
	Avatar      string `json:"avatar,omitempty"`
	GroupID     int    `json:"group_id,omitempty"`
	TenantID    string `json:"tenant_id,omitempty"`
	SchoolID    string `json:"school_id,omitempty"`
	ClassID     string `json:"class_id,omitempty"`
}

// LevelProgressResponse holds level completion progress for a player
type LevelProgressResponse struct {
	LevelNumber int  `json:"level_number"`
	AdventureID int  `json:"adventure_id"`
	WorldID     int  `json:"world_id"`
	Stars       int  `json:"stars"`
	Score       int  `json:"score"`
	Completed   bool `json:"completed"`
}

// LeaderboardEntry holds entry data for group and global leaderboards
type LeaderboardEntry struct {
	ID         int    `json:"id"`
	Username   string `json:"username"`
	Avatar     string `json:"avatar"`
	TotalXP    int    `json:"total_xp"`
	TotalStars int    `json:"total_stars"`
}

// EventHandler records player level completion, score, stars in user_progress, and updates Redis streaks & leaderboards
func (g *GameEngineHandler) EventHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Method not allowed"})
		return
	}

	var req EventRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Invalid request body"})
		return
	}

	if req.UserID <= 0 || req.Score < 0 || req.Stars < 0 || req.Stars > 3 {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Invalid user_id, score, or stars range"})
		return
	}
	if req.LevelNumber <= 0 {
		req.LevelNumber = 1
	}
	if req.WorldID <= 0 {
		req.WorldID = 1
	}
	if req.AdventureID <= 0 {
		req.AdventureID = 1
	}
	if req.Stars == 0 {
		req.Stars = 3
	}

	ctx := r.Context()
	tenantScope := resolveTenantScope(r, req.SchoolID, req.TenantID)

	// Update daily coding streak in Redis
	streak := 1
	if g.Cache != nil {
		if s, err := g.Cache.IncrStreak(ctx, tenantScope, strconv.Itoa(req.UserID)); err == nil && s > 0 {
			streak = s
		}
	}

	if g.DB == nil {
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"success":  true,
			"source":   "fallback",
			"total_xp": req.Score,
			"stars":    req.Stars,
			"streak":   streak,
			"progress": []LevelProgressResponse{
				{
					LevelNumber: req.LevelNumber,
					AdventureID: req.AdventureID,
					WorldID:     req.WorldID,
					Stars:       req.Stars,
					Score:       req.Score,
					Completed:   true,
				},
			},
		})
		return
	}

	var err error
	if g.DB.DriverName == "postgres" {
		_, err = g.DB.ExecContext(ctx, `
			INSERT INTO user_progress (user_id, world_id, adventure_id, level_number, stars, score, completed)
			VALUES (?, ?, ?, ?, ?, ?, TRUE)
			ON CONFLICT (user_id, world_id, adventure_id, level_number) DO UPDATE SET
				stars = GREATEST(user_progress.stars, EXCLUDED.stars),
				score = GREATEST(user_progress.score, EXCLUDED.score),
				completed = TRUE
		`, req.UserID, req.WorldID, req.AdventureID, req.LevelNumber, req.Stars, req.Score)
	} else {
		_, err = g.DB.ExecContext(ctx, `
			INSERT INTO user_progress (user_id, world_id, adventure_id, level_number, stars, score, completed)
			VALUES (?, ?, ?, ?, ?, ?, TRUE)
			ON DUPLICATE KEY UPDATE
				stars = GREATEST(stars, VALUES(stars)),
				score = GREATEST(score, VALUES(score)),
				completed = TRUE
		`, req.UserID, req.WorldID, req.AdventureID, req.LevelNumber, req.Stars, req.Score)
	}

	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": err.Error()})
		return
	}

	var newXP, newStars int
	err = g.DB.QueryRowContext(ctx, `
		SELECT COALESCE(SUM(score), 0), COALESCE(SUM(stars), 0)
		FROM user_progress WHERE user_id = ? AND completed = TRUE
	`, req.UserID).Scan(&newXP, &newStars)

	if err == nil {
		if g.DB.DriverName == "postgres" {
			_, _ = g.DB.ExecContext(ctx, `
				INSERT INTO puzzle_users (id, username, avatar, group_id, total_xp, total_stars)
				VALUES (?, COALESCE(NULLIF(?, ''), 'Player'), COALESCE(NULLIF(?, ''), 'default.png'), ?, ?, ?)
				ON CONFLICT (id) DO UPDATE SET
					total_xp = EXCLUDED.total_xp,
					total_stars = EXCLUDED.total_stars
			`, req.UserID, req.Username, req.Avatar, req.GroupID, newXP, newStars)
		} else {
			_, _ = g.DB.ExecContext(ctx, `
				INSERT INTO puzzle_users (id, username, avatar, group_id, total_xp, total_stars)
				VALUES (?, COALESCE(NULLIF(?, ''), 'Player'), COALESCE(NULLIF(?, ''), 'default.png'), ?, ?, ?)
				ON DUPLICATE KEY UPDATE
					total_xp = VALUES(total_xp),
					total_stars = VALUES(total_stars)
			`, req.UserID, req.Username, req.Avatar, req.GroupID, newXP, newStars)
		}
	}

	// Update Redis XP Leaderboard Sorted Sets (ZADD)
	if g.Cache != nil && newXP > 0 {
		userMember := strconv.Itoa(req.UserID)

		// School-scoped leaderboard: resultspro:{env}:puzzle:school_{tenant_id}:leaderboard:xp
		schoolKey := g.Cache.BuildKey("puzzle", tenantScope, "leaderboard", "xp")
		_ = g.Cache.ZAdd(ctx, schoolKey, float64(newXP), userMember)

		// Global leaderboard: resultspro:{env}:puzzle:global:leaderboard:xp
		globalKey := g.Cache.BuildKey("puzzle", "global", "leaderboard", "xp")
		_ = g.Cache.ZAdd(ctx, globalKey, float64(newXP), userMember)

		// Class / Group leaderboard
		if req.GroupID > 0 {
			groupKey := g.Cache.BuildKey("puzzle", tenantScope, fmt.Sprintf("group_%d", req.GroupID), "leaderboard_xp")
			_ = g.Cache.ZAdd(ctx, groupKey, float64(newXP), userMember)
		}
		if req.ClassID != "" {
			classKey := g.Cache.BuildKey("puzzle", tenantScope, fmt.Sprintf("class_%s", req.ClassID), "leaderboard_xp")
			_ = g.Cache.ZAdd(ctx, classKey, float64(newXP), userMember)
		}

		// Invalidate cached JSON leaderboards
		g.Cache.Del(ctx,
			g.Cache.BuildKey("puzzle", tenantScope, "leaderboard_json", "all"),
			g.Cache.BuildKey("puzzle", "global", "leaderboard_json", "all"),
			g.Cache.BuildKey("puzzle", tenantScope, "leaderboard_json", fmt.Sprintf("group_%d", req.GroupID)),
		)
	}

	progressList := g.getUserProgressList(ctx, req.UserID)

	utils.DispatchPuzzlePushAsync(utils.PuzzlePushRequest{
		TenantID:    tenantScope,
		UserIDs:     []string{strconv.Itoa(req.UserID)},
		Title:       fmt.Sprintf("Level %d Cleared!", req.LevelNumber),
		Body:        fmt.Sprintf("+%d XP earned (%d★) • %d-day coding streak!", req.Score, req.Stars, streak),
		Route:       "puzzle",
		Type:        "puzzle_milestone",
		ReferenceID: fmt.Sprintf("world_%d_adv_%d_lvl_%d", req.WorldID, req.AdventureID, req.LevelNumber),
	})

	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"success":  true,
		"total_xp": newXP,
		"stars":    newStars,
		"streak":   streak,
		"progress": progressList,
	})
}

// GetProgressHandler returns player progress list for the given user_id along with streak & rank
func (g *GameEngineHandler) GetProgressHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	userIDStr := r.URL.Query().Get("user_id")
	userID, _ := strconv.Atoi(userIDStr)
	if userID <= 0 {
		userID = 1
	}

	ctx := r.Context()
	tenantScope := resolveTenantScope(r, "", "")

	// Retrieve daily coding streak & ranking from Redis
	streak := 0
	var rank int64 = 0
	if g.Cache != nil {
		streak = g.Cache.GetStreak(ctx, tenantScope, strconv.Itoa(userID))
		zsetKey := g.Cache.BuildKey("puzzle", tenantScope, "leaderboard", "xp")
		if rk, found, _ := g.Cache.ZRevRank(ctx, zsetKey, strconv.Itoa(userID)); found {
			rank = rk + 1
		}
	}

	if g.DB == nil {
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"success":  true,
			"source":   "fallback",
			"total_xp": 0,
			"streak":   streak,
			"rank":     rank,
			"progress": []LevelProgressResponse{},
		})
		return
	}

	var totalXP int
	_ = g.DB.QueryRowContext(ctx, "SELECT total_xp FROM puzzle_users WHERE id = ?", userID).Scan(&totalXP)
	if totalXP == 0 {
		_ = g.DB.QueryRowContext(ctx, "SELECT COALESCE(SUM(score), 0) FROM user_progress WHERE user_id = ? AND completed = TRUE", userID).Scan(&totalXP)
	}

	progressList := g.getUserProgressList(ctx, userID)

	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"success":  true,
		"total_xp": totalXP,
		"streak":   streak,
		"rank":     rank,
		"progress": progressList,
	})
}

// GetLeaderboardHandler returns group & global player leaderboards with Redis acceleration
func (g *GameEngineHandler) GetLeaderboardHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	ctx := r.Context()
	groupIDStr := r.URL.Query().Get("group_id")
	groupID, _ := strconv.Atoi(groupIDStr)
	orgID := strings.TrimSpace(r.URL.Query().Get("organisation_id"))
	if orgID == "" {
		orgID = strings.TrimSpace(r.Header.Get("X-Tenant-ID"))
	}
	tenantScope := resolveTenantScope(r, orgID, "")

	identifier := "all"
	switch {
	case orgID != "" && groupID > 0:
		identifier = fmt.Sprintf("org_%s_group_%d", orgID, groupID)
	case orgID != "":
		identifier = fmt.Sprintf("org_%s", orgID)
	case groupID > 0:
		identifier = fmt.Sprintf("group_%d", groupID)
	}
	jsonCacheKey := g.Cache.BuildKey("puzzle", tenantScope, "leaderboard_json", identifier)

	// 1. Check cached JSON response
	if cachedJSON, ok := g.Cache.Get(ctx, jsonCacheKey); ok && cachedJSON != "" {
		w.Header().Set("X-Cache", "HIT")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(cachedJSON))
		return
	}

	if g.DB == nil {
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": true, "leaderboard": []interface{}{}})
		return
	}

	var query string
	var args []interface{}

	if orgID != "" && groupID > 0 {
		query = "SELECT id, username, avatar, total_xp, total_stars FROM puzzle_users WHERE organisation_id = ? AND group_id = ? ORDER BY total_xp DESC LIMIT 20"
		args = append(args, orgID, groupID)
	} else if orgID != "" {
		query = "SELECT id, username, avatar, total_xp, total_stars FROM puzzle_users WHERE organisation_id = ? ORDER BY total_xp DESC LIMIT 20"
		args = append(args, orgID)
	} else if groupID > 0 {
		query = "SELECT id, username, avatar, total_xp, total_stars FROM puzzle_users WHERE group_id = ? ORDER BY total_xp DESC LIMIT 20"
		args = append(args, groupID)
	} else {
		query = "SELECT id, username, avatar, total_xp, total_stars FROM puzzle_users ORDER BY total_xp DESC LIMIT 20"
	}

	rows, err := g.DB.QueryContext(ctx, query, args...)
	if err != nil {
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": true, "leaderboard": []interface{}{}})
		return
	}
	defer rows.Close()

	leaderboard := make([]LeaderboardEntry, 0)
	for rows.Next() {
		var entry LeaderboardEntry
		if err := rows.Scan(&entry.ID, &entry.Username, &entry.Avatar, &entry.TotalXP, &entry.TotalStars); err == nil {
			leaderboard = append(leaderboard, entry)
		}
	}

	respObj := map[string]interface{}{
		"success":     true,
		"leaderboard": leaderboard,
	}
	respBytes, _ := json.Marshal(respObj)

	if g.Cache != nil {
		// Cache leaderboard JSON payload for 5 minutes
		g.Cache.Set(ctx, jsonCacheKey, string(respBytes), 5*time.Minute)

		// Warm up Redis Sorted Set with entries
		zsetKey := g.Cache.BuildKey("puzzle", tenantScope, "leaderboard", "xp")
		if orgID != "" && groupID > 0 {
			zsetKey = g.Cache.BuildKey("puzzle", tenantScope, fmt.Sprintf("org_%s_group_%d", orgID, groupID), "leaderboard_xp")
		} else if orgID != "" {
			zsetKey = g.Cache.BuildKey("puzzle", tenantScope, fmt.Sprintf("org_%s", orgID), "leaderboard_xp")
		} else if groupID > 0 {
			zsetKey = g.Cache.BuildKey("puzzle", tenantScope, fmt.Sprintf("group_%d", groupID), "leaderboard_xp")
		}
		for _, entry := range leaderboard {
			_ = g.Cache.ZAdd(ctx, zsetKey, float64(entry.TotalXP), strconv.Itoa(entry.ID))
		}
	}

	w.Header().Set("X-Cache", "MISS")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(respBytes)
}

// GetStudentStreakHandler returns the active coding streak for a given user_id
func (g *GameEngineHandler) GetStudentStreakHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	userIDStr := r.URL.Query().Get("user_id")
	userID, _ := strconv.Atoi(userIDStr)
	if userID <= 0 {
		userID = 1
	}

	tenantScope := resolveTenantScope(r, "", "")
	streak := 0
	if g.Cache != nil {
		streak = g.Cache.GetStreak(r.Context(), tenantScope, strconv.Itoa(userID))
	}

	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
		"user_id": userID,
		"streak":  streak,
	})
}

// GetStudentRankHandler returns the current XP ranking position for a given user_id
func (g *GameEngineHandler) GetStudentRankHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	userIDStr := r.URL.Query().Get("user_id")
	userID, _ := strconv.Atoi(userIDStr)
	if userID <= 0 {
		userID = 1
	}

	tenantScope := resolveTenantScope(r, "", "")
	var rank int64 = 0
	var found bool
	if g.Cache != nil {
		zsetKey := g.Cache.BuildKey("puzzle", tenantScope, "leaderboard", "xp")
		if rk, f, _ := g.Cache.ZRevRank(r.Context(), zsetKey, strconv.Itoa(userID)); f {
			rank = rk + 1
			found = true
		}
	}

	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
		"user_id": userID,
		"rank":    rank,
		"found":   found,
	})
}

func (g *GameEngineHandler) getUserProgressList(ctx context.Context, userID int) []LevelProgressResponse {
	list := make([]LevelProgressResponse, 0)
	if g.DB == nil || userID <= 0 {
		return list
	}

	rows, err := g.DB.QueryContext(ctx, "SELECT level_number, adventure_id, world_id, stars, score, completed FROM user_progress WHERE user_id = ? ORDER BY level_number ASC", userID)
	if err != nil {
		return list
	}
	defer rows.Close()

	for rows.Next() {
		var resp LevelProgressResponse
		if err := rows.Scan(&resp.LevelNumber, &resp.AdventureID, &resp.WorldID, &resp.Stars, &resp.Score, &resp.Completed); err == nil {
			list = append(list, resp)
		}
	}
	return list
}

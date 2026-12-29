package main

import (
	"bytes"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"exams-resultspro-backend/internal/models"
	"github.com/joho/godotenv"
	"gorm.io/driver/mysql"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"gorm.io/gorm/logger"
)

type mysqlQuestionOption struct {
	TenantID   *string        `gorm:"column:tenant_id"`
	ID         string         `gorm:"column:id"`
	QuestionID string         `gorm:"column:question_id"`
	OptionText string         `gorm:"column:option_text"`
	IsCorrect  bool           `gorm:"column:is_correct"`
	OrderIndex int            `gorm:"column:order_index"`
	CreatedAt  time.Time      `gorm:"column:created_at"`
	UpdatedAt  time.Time      `gorm:"column:updated_at"`
	DeletedAt  gorm.DeletedAt `gorm:"column:deleted_at"`
}

func main() {
	_ = godotenv.Load(".env")

	pgDSN := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if pgDSN == "" {
		log.Fatal("DATABASE_URL is required")
	}
	mysqlDSN := strings.TrimSpace(os.Getenv("MYSQL_SOURCE_DSN"))
	if mysqlDSN == "" {
		mysqlDSN = "u721451974_resultspro:*Reedb4b4@tcp(srv2113.hstgr.io:3306)/u721451974_resultspro_db?charset=utf8mb4&parseTime=True&loc=Local&timeout=15s&readTimeout=60s"
	}

	pgDB, err := gorm.Open(postgres.New(postgres.Config{
		DSN:                  pgDSN,
		PreferSimpleProtocol: true,
	}), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Error),
	})
	if err != nil {
		log.Fatalf("Failed to connect to Neon Postgres: %v", err)
	}

	mysqlDB, err := gorm.Open(mysql.Open(mysqlDSN), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Error),
	})
	if err != nil {
		log.Fatalf("Failed to connect to legacy MySQL: %v", err)
	}

	// Inspect MySQL columns to check whether tenant_id exists
	type colRow struct {
		Field string `gorm:"column:Field"`
	}
	var cols []colRow
	if err := mysqlDB.Raw("SHOW COLUMNS FROM nat_exams_question_options").Scan(&cols).Error; err != nil {
		log.Fatalf("Failed to inspect MySQL columns: %v", err)
	}
	hasTenantID := false
	for _, c := range cols {
		if strings.EqualFold(c.Field, "tenant_id") {
			hasTenantID = true
			break
		}
	}
	log.Printf("MySQL nat_exams_question_options columns inspected (has tenant_id=%v)", hasTenantID)

	var mysqlCount int64
	if err := mysqlDB.Raw("SELECT COUNT(*) FROM nat_exams_question_options").Scan(&mysqlCount).Error; err != nil {
		log.Fatalf("Failed to count MySQL rows: %v", err)
	}
	var pgBefore int64
	if err := pgDB.Raw("SELECT COUNT(*) FROM public.nat_exams_question_options").Scan(&pgBefore).Error; err != nil {
		log.Fatalf("Failed to count Postgres rows: %v", err)
	}
	log.Printf("Counts before backfill: MySQL=%d, Postgres=%d", mysqlCount, pgBefore)

	selectCols := "id, question_id, option_text, is_correct, order_index, created_at, updated_at, deleted_at"
	if hasTenantID {
		selectCols = "tenant_id, " + selectCols
	}

	const pageSize = 2000
	const insertBatchSize = 500
	lastID := ""
	totalRead := int64(0)
	totalAttempted := int64(0)

	for {
		var rows []mysqlQuestionOption
		err := mysqlDB.Table("nat_exams_question_options").
			Select(selectCols).
			Where("id > ?", lastID).
			Order("id ASC").
			Limit(pageSize).
			Find(&rows).Error
		if err != nil {
			log.Fatalf("MySQL read error after id=%q: %v", lastID, err)
		}
		if len(rows) == 0 {
			break
		}

		lastID = rows[len(rows)-1].ID
		totalRead += int64(len(rows))

		pgBatch := make([]models.QuestionOption, len(rows))
		for i, r := range rows {
			pgBatch[i] = models.QuestionOption{
				TenantID:   r.TenantID,
				ID:         r.ID,
				QuestionID: r.QuestionID,
				OptionText: r.OptionText,
				IsCorrect:  r.IsCorrect,
				OrderIndex: r.OrderIndex,
				CreatedAt:  r.CreatedAt,
				UpdatedAt:  r.UpdatedAt,
				DeletedAt:  r.DeletedAt,
			}
		}

		res := pgDB.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "id"}},
			DoNothing: true,
		}).CreateInBatches(&pgBatch, insertBatchSize)
		if res.Error != nil {
			log.Fatalf("Postgres insert error around id=%q: %v", lastID, res.Error)
		}
		totalAttempted += int64(len(pgBatch))

		if totalRead%20000 == 0 || totalRead == mysqlCount {
			log.Printf("Progress: read %d / %d rows (attempted=%d)", totalRead, mysqlCount, totalAttempted)
		}
	}

	var pgAfter int64
	if err := pgDB.Raw("SELECT COUNT(*) FROM public.nat_exams_question_options").Scan(&pgAfter).Error; err != nil {
		log.Fatalf("Failed to count Postgres rows after backfill: %v", err)
	}
	log.Printf("Backfill complete! MySQL=%d, Postgres before=%d, Postgres after=%d (delta=%d)",
		mysqlCount, pgBefore, pgAfter, pgAfter-pgBefore)

	// Read-only sample join verification
	type sampleJoin struct {
		ID       string
		BodyText string
		OptCount int64
	}
	var samples []sampleJoin
	pgDB.Raw(`SELECT q.id, LEFT(q.body_text, 60) AS body_text, COUNT(o.id) AS opt_count
		FROM public.nat_exams_questions q
		JOIN public.nat_exams_question_options o ON o.question_id = q.id
		WHERE q.deleted_at IS NULL AND o.deleted_at IS NULL
		GROUP BY q.id, q.body_text
		LIMIT 3`).Scan(&samples)
	for _, s := range samples {
		log.Printf("Sample verified: question_id=%s opts=%d text=%q", s.ID, s.OptCount, s.BodyText)
	}

	flushStaleRedisPools()
}

func flushStaleRedisPools() {
	restURL := strings.TrimSpace(os.Getenv("UPSTASH_REDIS_REST_URL"))
	if restURL == "" {
		restURL = strings.TrimSpace(os.Getenv("KV_REST_API_URL"))
	}
	restToken := strings.TrimSpace(os.Getenv("UPSTASH_REDIS_REST_TOKEN"))
	if restToken == "" {
		restToken = strings.TrimSpace(os.Getenv("KV_REST_API_TOKEN"))
	}
	if restURL == "" || restToken == "" {
		log.Println("Upstash Redis credentials not present in .env; skipping Redis pool flush.")
		return
	}

	client := &http.Client{Timeout: 10 * time.Second}
	cursor := "0"
	deleted := 0
	for {
		payload, _ := json.Marshal([]interface{}{"SCAN", cursor, "MATCH", "*exams*pool*", "COUNT", 200})
		req, _ := http.NewRequest(http.MethodPost, strings.TrimRight(restURL, "/"), bytes.NewReader(payload))
		req.Header.Set("Authorization", "Bearer "+restToken)
		req.Header.Set("Content-Type", "application/json")
		resp, err := client.Do(req)
		if err != nil {
			log.Printf("Redis SCAN warning: %v", err)
			return
		}
		body, _ := io.ReadAll(resp.Body)
		resp.Body.Close()

		var parsed struct {
			Result []json.RawMessage `json:"result"`
		}
		if err := json.Unmarshal(body, &parsed); err != nil || len(parsed.Result) < 2 {
			log.Printf("Redis SCAN parse warning: %s", string(body))
			return
		}
		var nextCursor string
		var keys []string
		_ = json.Unmarshal(parsed.Result[0], &nextCursor)
		_ = json.Unmarshal(parsed.Result[1], &keys)

		if len(keys) > 0 {
			delCmd := make([]interface{}, 0, len(keys)+1)
			delCmd = append(delCmd, "DEL")
			for _, k := range keys {
				delCmd = append(delCmd, k)
			}
			delPayload, _ := json.Marshal(delCmd)
			dReq, _ := http.NewRequest(http.MethodPost, strings.TrimRight(restURL, "/"), bytes.NewReader(delPayload))
			dReq.Header.Set("Authorization", "Bearer "+restToken)
			dReq.Header.Set("Content-Type", "application/json")
			if dResp, err := client.Do(dReq); err == nil {
				dResp.Body.Close()
				deleted += len(keys)
			}
		}

		if nextCursor == "" || nextCursor == "0" {
			break
		}
		cursor = nextCursor
	}
	log.Printf("Flushed %d stale ExamsPRO Redis pool cache keys.", deleted)
}

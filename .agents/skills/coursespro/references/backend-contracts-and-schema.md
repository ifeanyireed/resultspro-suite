# CoursesPRO Backend Contracts & Schema (`service_coursespro`)

## Database Connection & Tenant Isolation (`service_coursespro/db/db.go`)

- **Engine**: PostgreSQL via `gorm.io/driver/postgres` with `PreferSimpleProtocol: true` (required for Neon/PgBouncer transaction pooling), max 5 open/idle connections, 1h lifetime.
- **Schema Source of Truth**: `service_coursespro/models/models.go` + `db.AutoMigrate(...)` in `db/db.go`. Do **not** rely on `service_coursespro/schema.sql` for current columns—`models.go` includes newer fields and tables added after `schema.sql`.
- **Mandatory Tenant Scoping**:
  - Always query tenant-owned tables via `db.WithTenant(c)`:
    ```go
    func WithTenant(c *gin.Context) *gorm.DB {
        tenantID, exists := c.Get("tenant_id")
        if exists && tenantID != nil && tenantID.(string) != "" {
            return DB.Where("tenant_id = ?", tenantID.(string))
        }
        return DB.Where("1 = 0")
    }
    ```
  - Never query tenant tables directly with `db.DB` on authenticated endpoints without an explicit `tenant_id` filter.

---

## HTTP & WebSocket Route Surface (`service_coursespro/main.go`)

### Health & Internal
| Method | Path | Auth | Handler |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Inline healthcheck (`{"status":"ok","service":"service_coursespro"}`) |
| `POST` | `/api/internal/enrollments/payment-callback` | `X-Internal-Secret` | `h.InternalPaymentCallback` |

### Public Routes (`/api/public`)
| Method | Path | Handler |
| :--- | :--- | :--- |
| `GET` | `/api/public/cohorts` | `h.GetPublicCohorts` |
| `GET` | `/api/public/cohorts/:id` | `h.GetCohortDetail` |
| `GET` | `/api/public/portfolio/:username` | `h.GetPublicPortfolio` |
| `GET` | `/api/public/showcase` | `h.GetPublicShowcase` |
| `POST` | `/api/public/mentor/apply` | `h.ApplyForMentor` |
| `GET` | `/api/public/store` | `h.PublicGetStoreProducts` |
| `GET` | `/api/public/store/:id` | `h.PublicGetStoreProduct` |

### Protected Student, Learning, Workspace & Social Routes (`/api`, `AuthMiddleware`)
- **Journeys, Modules & Payments**:
  - `GET /api/cohorts/:id/journey`
  - `POST /api/modules/:id/progress`
  - `POST /api/payments/intent`
- **Kanban Workspace**:
  - `GET /api/workspace/tasks`, `POST /api/workspace/tasks`
  - `PUT /api/workspace/tasks/:id`, `PUT /api/workspace/tasks/:id/status`, `DELETE /api/workspace/tasks/:id`
- **Projects & Block Submissions**:
  - `POST /api/projects/submit`, `GET /api/projects/my-submissions`
  - `POST /api/submissions/blocks`, `GET /api/submissions/blocks`
- **Classroom, Presence & Peers**:
  - `GET /api/classroom/presence`, `POST /api/classroom/heartbeat`
  - `GET /api/classroom/ws` (`ws.HandleWS`)
  - `GET /api/peers/roster`, `GET /api/leaderboard`
- **Student Dashboard & Billing**:
  - `GET /api/student/dashboard/summary`, `POST /api/student/enroll/confirm`
  - `GET /api/student/billing/subscriptions`, `PUT /api/student/billing/subscriptions/:id/cancel`
  - `GET /api/student/billing/history`, `GET /api/student/billing/methods`, `DELETE /api/student/billing/methods/:id`
  - `GET /api/student/mentors`, `GET /api/student/projects`, `GET /api/student/classroom/session`
  - `GET /api/student/resources`, `GET /api/student/events`, `POST /api/student/events/:id/rsvp`
  - `GET /api/student/certificates`, `GET /api/student/store`
- **Portfolio, Messaging, Achievements & AI**:
  - `GET /api/portfolio`, `POST /api/portfolio`
  - `GET /api/messages/conversations`, `GET /api/messages/conversations/:id`, `POST /api/messages/conversations/:id`, `POST /api/messages/direct/:targetUserId`
  - `GET /api/achievements`
  - `POST /api/ai/modules/:moduleId/generate-quiz`

### Protected Mentor Console (`/api/mentor`, `AuthMiddleware`)
- `GET /api/mentor/profile`, `PUT /api/mentor/profile`
- `GET /api/mentor/cohorts`, `GET /api/mentor/sessions`
- `GET /api/mentor/submissions`, `POST /api/mentor/submissions/:id/review`
- `GET /api/mentor/submissions/blocks`, `POST /api/mentor/submissions/blocks/:id/review`
- `GET /api/mentor/earnings`, `POST /api/mentor/payouts/request`

### Protected Admin Console (`/api/admin`, `AuthMiddleware`)
- **Programs, Stages, Modules & Quizzes**:
  - `GET /api/admin/programs`, `GET /api/admin/programs/:id/stages`, `POST /api/admin/programs`, `PUT /api/admin/programs/:id`, `DELETE /api/admin/programs/:id`
  - `GET /api/admin/quizzes`, `GET /api/admin/quizzes/:id`, `POST /api/admin/quizzes`
  - `POST /api/admin/stages`, `PUT /api/admin/stages/:id`, `DELETE /api/admin/stages/:id`
  - `POST /api/admin/modules`, `PUT /api/admin/modules/:id`, `DELETE /api/admin/modules/:id`
  - `POST /api/admin/ai/generate-quiz-preview`
- **Cohorts, Resources & Events**:
  - `GET /api/admin/cohorts/stats`, `GET /api/admin/cohorts`, `POST /api/admin/cohorts`, `PUT /api/admin/cohorts/:id`, `DELETE /api/admin/cohorts/:id`
  - `POST /api/admin/cohorts/:id/resources`, `PUT /api/admin/cohort_resources/:id`, `DELETE /api/admin/cohort_resources/:id`
  - `POST /api/admin/cohorts/:id/events`, `PUT /api/admin/cohort_events/:id`, `DELETE /api/admin/cohort_events/:id`
- **Enrollments & Students**:
  - `GET /api/admin/enrollments`, `POST /api/admin/enrollments`, `DELETE /api/admin/enrollments/:id`, `POST /api/admin/enrollments/:id/reset`
  - `POST /api/admin/students`
- **Mentors & Applications**:
  - `GET /api/admin/mentors/stats`, `GET /api/admin/mentors`, `GET /api/admin/mentors/activity-report`
  - `POST /api/admin/mentors/sync`, `POST /api/admin/mentors/invite`, `PUT /api/admin/mentors/:id`, `DELETE /api/admin/mentors/:id`
  - `GET /api/admin/mentor-applications`, `POST /api/admin/mentor-applications/:id/approve`, `POST /api/admin/mentor-applications/:id/reject`
- **Achievements, Settings & Store**:
  - `GET /api/admin/achievements`, `POST /api/admin/achievements`, `PUT /api/admin/achievements/:id`, `DELETE /api/admin/achievements/:id`
  - `GET /api/admin/settings`, `PUT /api/admin/settings`
  - `GET /api/admin/store`, `POST /api/admin/store`, `PUT /api/admin/store/:id`, `DELETE /api/admin/store/:id`

---

## GORM Models & PostgreSQL Tables (`service_coursespro/models/models.go`)

### Explicitly Named `crs_*` Tables
- `crs_programs` (`Program`)
- `crs_cohorts` (`Cohort`) & `crs_cohort_mentors` (`CohortMentor`)
- `crs_enrollments` (`Enrollment`) & `crs_transactions` (`Transaction`)
- `crs_journey_stages` (`JourneyStage`), `crs_journey_modules` (`JourneyModule`), `crs_module_progress` (`ModuleProgress`)
- `crs_project_submissions` (`ProjectSubmission`) & `crs_block_submissions` (`BlockSubmission`)
- `crs_peer_pairings` (`PeerPairing`) & `crs_presence_sessions` (`PresenceSession`)
- `crs_public_portfolios` (`PublicPortfolio`)
- `crs_quizzes` (`Quiz`), `crs_quiz_questions` (`QuizQuestion`), `crs_ai_jobs` (`AIJob`)
- `crs_mentor_profiles` (`MentorProfile`), `crs_mentor_payout_requests` (`MentorPayoutRequest`), `crs_mentor_applications` (`MentorApplication`)
- `crs_store_products` (`StoreProduct`) & `crs_payment_methods` (`PaymentMethod`)
- `crs_conversations` (`Conversation`), `crs_conversation_participants` (`ConversationParticipant`), `crs_messages` (`Message`)
- `crs_achievements` (`Achievement`) & `crs_user_achievements` (`UserAchievement`)

### GORM Default-Named Tables (no `TableName()` override in `models.go`)
- `tenant_settings` (`TenantSettings` — mentor payouts, `PayoutModel`, `MentorTerminology`, upfront discount & installment flags)
- `workspace_tasks` (`WorkspaceTask`), `workspace_comments` (`WorkspaceComment`), `workspace_attachments` (`WorkspaceAttachment`)
- `cohort_resources` (`CohortResource`), `cohort_events` (`CohortEvent`), `event_rsvps` (`EventRSVP`)

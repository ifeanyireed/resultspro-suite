# Backend Microservices, Schemas & API Contracts

Distilled from `service_users/{API,BLUEPRINT,DOCUMENTATION}.md`, `campuspro_classroompro_resultspro.md`, `classroompro_study_packs_architecture.md`, `trio_onboarding_architecture.md`, `resultspro_suite_pricing.md`, `scholars_ng/web_app/API.md`, `tutorspro/API.md`, `puzzlepro/BACKEND_INTEGRATION_PROGRESS.md`, `coursespro/ARCHITECTURE_MIGRATION_PLAN.md`, `examspro/commands.md`.

---

## 1. Authentication, JWT & Tenant Resolution Contracts

- **User Auth**: HS256 JWT (`Authorization: Bearer <token>` or `rp_access_token` / `rp_refresh_token` cookies) with JTI blacklist (`IsTokenBlacklisted`), `RequireAuth`, `RequireRole`, and TOTP MFA (`mfa_required: true` -> `/auth/mfa/challenge`).
- **Central JWT Secret Parity**: Every Next.js app (`scholars_ng/web_app`, `resultspro`, `classroompro`, `tutorspro`, `puzzlepro`, `admin`) verifies `service_users` HS256 JWTs using `JWT_SECRET` (or `AUTH_JWT_SECRET`). Must match `service_users` across Vercel and `.env.local`.
- **Service-to-Service Auth**: `X-App-ID` and `X-App-Secret` headers validated against `apps` table.
- **Central vs. Subdomain Login Resolution**:
  - `service_users` `HandleLogin` embeds `"tenants"` (`slug -> { id, role }`), `"tenant_id"`, `"tenant_slug"` in signed JWT claims and login response (`res.data.tenant_id`, `res.data.user.tenant_id`).
  - `POST /auth/introspect` resolves `tenant_id` from active `user_tenant_roles` or JWT claims when called from central domains.
  - `service_classroompro` and `service_resultspro` ignore central hostnames (`resultspro.ng`, `classroompro.resultspro.ng`, `localhost`, `*.onrender.com`) on `X-Tenant-Domain` and resolve `tenant_id` via `/auth/introspect`, `X-Tenant-ID`, or JWT claims.
- **Tenant Branding Resolution Priority (`service_users`)**:
  1. `tenant_id` (UUID): `SELECT name, COALESCE(logo_url, '') FROM tenants WHERE id = ?`
  2. `tenant_slug` or domain: `SELECT name, COALESCE(logo_url, '') FROM tenants WHERE slug = ? OR custom_domain = ? OR default_subdomain = ?`
  3. Registered role fallback: `SELECT t.name, COALESCE(t.logo_url, '') FROM user_tenant_roles utr JOIN tenants t ON utr.tenant_id = t.id WHERE utr.user_id = ? ORDER BY utr.created_at DESC LIMIT 1`

---

## 2. `service_users` (Go `net/http`, `:7000`)

**Consolidated Role**: Merges legacy `auth_resultspro` (IdP) + `acad_resultspro` (Academic Graph) + central billing/entitlements + PuzzlePRO org/player schemas.

- **Key Tables**: `tenants` (`id`, `name`, `slug`, `custom_domain`, `default_subdomain`, `logo_url`, `enabled_modules`), `users`, `user_tenant_roles` (`user_id`, `tenant_id`, `role`, `status`), `plans` (`max_students`, `max_campuses`, `max_teachers`, `monthly_ai_credits`, `app_module`), `tenant_ai_credits`, `SuitePackEntitlement` (`scope`: `SINGLE` | `GROUP`, `valid_from`, `valid_until`), `payment_intents`, `payment_outbox_events`, `payment_ledger_entries`, `puzzle_organisations`, `puzzle_users`.
- **Auth, MFA & SMS OTP**: `POST /api/v1/auth/{signup,login,introspect,refresh,logout,logout-all,verify-email,forgot-password,reset-password,change-password,change-email}`, `POST /api/v1/auth/{send-phone-otp,verify-phone-otp}` (Termii SMS OTP via `/auth/*` or `/api/v1/auth/*`, Sender ID `ResultsPRO`, default channel `generic`, Redis 45s cooldown / 10m TTL / 5 max attempts / 1h verification token), `PATCH /auth/update-profile`, `POST /auth/mfa/{setup,verify,disable,challenge}`. *(Note: Auth routes are `/auth/login` or `/api/v1/auth/login`, NOT `/api/auth/login`.)*
- **Profiles & Family Graph**:
  - `GET /intelligence/profile/{userId}` (identity + roles + enrollment + dependents + teaching assignments)
  - `POST /intelligence/profiles/bulk` (batch lookup to avoid N+1)
  - `GET /intelligence/verify-relation?parent=&child=`, `POST /api/v1/family/relationships`, `GET /api/v1/family/parents/{parentId}/children`, `GET /intelligence/class/parents?section_id=`
- **Tenants & Branding**:
  - `GET /api/public/tenant/resolve?domain=<hostname>`
  - `POST /api/v1/tenants` (`/intelligence/tenant/create`), `GET /api/v1/tenants/{tenantId}`, `PATCH /api/v1/tenants/{tenantId}/verify`
  - `GET /intelligence/tenant/{tenantId}/hierarchy`, `GET|POST /api/v1/tenants/{tenantId}/branding`, `POST /api/v1/tenants/{tenantId}/roles`
- **Central Checkout, Subscriptions, Entitlements & AI Credits**:
  - `POST /api/v1/checkout/quote` (server-side price, discount, 7.5% VAT, gateway fee breakdown)
  - `POST /api/v1/checkout/sessions` (idempotent Paystack session initialization across `platform`, `tenant_subaccount`, `tenant_byo`; supports optional `currency` `NGN`/`USD` via `PAYSTACK_ALLOW_USD` + `USD_NGN_RATE`)
  - `GET /api/v1/checkout/sessions/{reference}` & `POST /api/v1/checkout/sessions/{reference}/verify`
  - `POST /api/webhooks/paystack` (unified HMAC-SHA512 webhook -> `FinalizePaymentIntent()`)
  - `GET /api/v1/admin/payments/intents`, `POST /api/v1/admin/payments/{reference}/refund`, `POST /api/v1/admin/payments/{reference}/retry-fulfillment`
  - `POST /api/v1/subscriptions/checkout`, `POST /api/v1/subscriptions/webhook` (legacy adapters)
  - `GET /api/v1/subscriptions/tenant/{tenantId}`
  - `GET /api/v1/subscriptions/limits?tenant_id={id}&resource={students|campuses|teachers|ai_credits|results}`
  - `GET /api/v1/subscriptions/entitlements/check?user_id=...&tenant_id=...&app_module=...&pack_id=...`
  - `POST /api/v1/subscriptions/ai-credits/consume` (`tenant_id`, `action`, `units`, `idempotency_key`)
  - `GET /api/v1/subscriptions/plans?app_module=...`
- **PuzzlePRO Orgs/Players & Agents**:
  - `POST /api/v1/organisations`, `POST /api/v1/player/users`
  - `GET /api/v1/public/referrals/resolve?code=...`, `POST /api/v1/public/agents/onboard`, `GET /api/v1/agent/dashboard`, `PUT /api/v1/agent/referral-code` (`RequireRole("agent")`), `GET /intelligence/agent/{agentId}/portfolio`, `GET /api/v1/agents/{agentId}/commissions`, `POST /api/v1/agents/{agentId}/payout`
  - `agent_commissions.referral_slug` + automatic referral/commission attribution wired through `handlers/auth.go`, `handlers/tenant.go`, and `handlers/checkout.go`.
- **Mobile Provisioning & Direct FCM HTTP v1 Push (`handlers/mobile_provisioning.go`, `handlers/push_notifications.go`, `services/fcm.go`)**:
  - `GET|POST|PATCH|DELETE /api/v1/mobile-accounts` (admin/principal role-gated): creates or links `public.users`, upserts `user_tenant_roles`, writes `campus_mobile_app_accounts` (`MOB-{PRN|TCH|STD|DRV|ADM}-*`), dispatches Brevo Email + Termii SMS invites, supports `action: "resend"`, and syncs `SUSPENDED` / `REVOKED` to `user_tenant_roles.status`.
  - `GET /api/v1/public/mobile-invites/preview?code=...` & `POST /api/v1/public/mobile-invites/redeem` (first-time password setup, signed-in school linking, or active re-login).
  - `POST|DELETE /api/v1/mobile-accounts/push-token` (`RequireAuth`, `mobile_push_tokens` table) & `POST /api/v1/push/send` (`X-Internal-Secret` or admin/staff JWT; RS256 OAuth2 -> FCM HTTP v1, persists in-app `notifications`, auto-deactivates `ErrFCMTokenInvalid` tokens).
  - `POST /api/v1/upload` (`handlers/upload.go`): supports `campus_feed` and `campus_chat` tenant-verified scopes (JPEG/PNG/WebP ≤5 MB & PDF ≤10 MB only; rejects video/audio/HTML/SVG/executables with `400`).
  - `GET|POST|PATCH|DELETE /api/v1/reminders` & `POST /api/internal/reminders/dispatch` (`handlers/reminders.go`): Smart Reminders CRUD + recurring dispatch worker.
  - **Canonical Seeded Demo Accounts (`service_users/seed/`)**:
  - `service_users/seed/main.go` seeds `agent@scholars.ng` (`role='agent'`, active `AGENT` `PRO` subscription, `agent_commissions` `referral_slug='chinedu-partner'`, and `agent_earnings` linked to `tenant-greenwoodhigh`) alongside `student`/`parent`/`teacher`/`admin@scholars.ng`.
  - `service_users/seed/seed_tutors.go` seeds independent `tutor@scholars.ng` (`role='TUTOR'`, zero `user_tenant_roles` rows, verified `tut_profiles`, and 4 weekly `tut_availability_slots`), all with password `Password123!`.

---

## 3. `service_campuspro` (Go `net/http`)

**Role**: Authoritative institutional & academic ERP (`WHERE tenant_id = ?`).

- **Core Tables**: `campus_branches`, `campus_academic_sessions`, `campus_academic_terms`, `campus_classes`, `campus_class_arms`, `campus_subjects`, `campus_class_subjects`, `campus_subject_teachers` / `campus_subject_allocations`, `campus_staff`, `campus_tutors`, `campus_class_students`, `campus_parents`, `campus_parent_wards`, `campus_attendance_logs`, `campus_clinic_visits`, `campus_facility_bookings`, `campus_hostel_exeats`, `campus_library_loans`, `campus_transport_routes` (incl. `driver_user_id`, `assistant_driver_*`, `school_lat/lng`), `campus_transport_riders`, `campus_transport_trips`, `campus_transport_boarding_events`.
- **Uber-Style Live Transport Endpoints**: `POST /api/v1/campus/transport/trips/start`, `POST /api/v1/campus/transport/trips/end`, `POST /api/v1/campus/transport/ping`, `POST /api/v1/campus/transport/boarding` (**Driver / Assistant Driver only**, `403` for other roles); `GET /api/v1/campus/transport/live` (Redis-backed hot GPS only while `IN_PROGRESS`, structured `stops_json` / `stops` with per-stop ETAs & `PASSED`/`NEXT`/`UPCOMING` progression, `ward_stop_name`/`ward_stop_eta`, and `bus_stop_approaching` push alerts); `GET /api/v1/campus/transport/activity` (**Principal/School Admin & Transport Crew**, `403` for parents/students/teachers).
- **Official Exam Score Ledger**: `campus_official_exam_scores` (`school_id`, `campus_id`, `session_id`, `term_id`, `class_id`, `arm_id`, `subject_id`, `student_id`, `component_code` [`CA1`|`CA2`|`PROJECT`|`EXAM`], `score`, `max_obtainable`, `source_system` [`CLASSROOMPRO_CBT`|`RESULTSPRO_OCR_MARKSHEET`|`CAMPUSPRO_MANUAL`], `source_reference_id`, `approved_by_user_id`, `sync_version`, `sync_status` [`SYNCED`|`SUPERSEDED`|`LOCKED`]; unique on `(school_id, campus_id, session_id, term_id, subject_id, student_id, component_code)`).
- **Key APIs**:
  - `GET /api/public/campus/website-config`
  - `POST /api/v1/campus/{academic-sessions,classes,classes/arms,subjects,subjects/allocations,staff,tutors,parents}`
  - `GET /api/v1/campus/staff`, `GET|POST /api/v1/campus/classes/arms/students?search=...`
  - `POST /api/v1/campus/exam-scores/sync`
  - `/v1/campus/attendance/{clock,rollcall}` (`HandleCampusAttendanceRollCall` supports `ARRIVAL`/`DISMISSAL` + parent push; `HandleCampusAttendanceLogs` also pushes on student logs), `/v1/campus/homework`, `/v1/campus/security` (`sos` with optional `lat`/`lng` GPS, `dismiss_student`)
  - `POST /api/v1/campus/student/{exeat,facility-report,clinic-appointment,library-reserve}`
  - `POST /api/internal/payments/settled` (HMAC-SHA256 `X-Internal-Payment-Signature` receiver from `service_users` outbox to mark `campus_fee_invoices` paid)
  - Campus Social Feed (`handlers/campus_feed.go`): tenant-isolated feed posts, polls, reactions, RSVPs, comments, reports, and moderation queue (`/api/v1/campus/feed/*`).
  - Scoped Direct Chat & Non-Blocking Push (`handlers/campus_ops.go`, `handlers/messages_helpers.go`, `handlers/push_client.go`): `POST /api/v1/campus/messages` derives sender from JWT (`sender_email`/`recipient_email`, `DIRECT` group, photo/PDF-only `attachment_url`/`attachment_type`/`attachment_name`, `class_arm_name` targeted parent broadcast push); `GET` enforces strict 1-to-1 privacy (`scope=direct|broadcast`, `peer_id`/`peer_email`, `order=asc`, `is_me`, `is_read`); `PATCH` supports `mark_thread_read`; `dispatchCampusPushAsync` pushes to `service_users` `/api/v1/push/send` on messages, notices, bus trip start/boarding/stop-approaching, rollcall arrival/absence/dismissal, reminders, and security/SOS alerts.
  - Plan limit guard (`handlers/subscription_guard.go`): enforces `402 PLAN_LIMIT_EXCEEDED` via `service_users` `/api/v1/subscriptions/limits` on branch, student, and teaching-staff creation (`ENFORCE_SUBSCRIPTION_LIMITS=strict` fails closed)

---

## 4. `service_classroompro` (Go Gin, `:8080`)

**Role**: LMS, NERDC curriculum, quizzes, SuperMemo-2 flashcards, Study Packs, offline sync. Proxies roster/subjects/parents to `service_campuspro` and syncs approved CBT scores back.

- **Key Tables**: `cls_curriculum_topics`, `cls_notes`, `cls_lesson_versions`, `cls_flashcards`, `cls_flashcard_progress`, `cls_video_lessons`, `cls_quizzes`, `cls_quiz_attempts`, `cls_package_manifests`, `cls_gamification_profiles`, `clp_student_topic_mastery`, plus Study Pack tables `cls_study_packs`, `cls_pack_exams`, `cls_pack_badges`, `cls_student_pack_badges`, `cls_study_pack_items`, `cls_study_pack_versions`, `cls_pack_orders`, `cls_pack_entitlements`, `cls_pack_downloads`.
- **Key APIs**:
  - `GET /api/content/{manifests,packages/:packageId}`: Serves NERDC curriculum manifests and compiled Study Pack bundles from **GitHub/jsDelivr CDN** (`CLASSROOM_CONTENT_BASE_URL`, `CLASSROOM_CONTENT_FALLBACK_URL`, `GITHUB_TOKEN`, `CLASSROOM_CONTENT_CACHE_TTL_SEC`) with Cloudinary `asset://cld-*` resolution and Redis caching (falls back to local `classroom-content/` when unset).
  - `POST /api/admin/content/refresh`: Clears in-memory + Redis content caches and reloads the remote GitHub manifest/bundles (authenticated via `X-Internal-Content-Secret` matching `CLASSROOM_CONTENT_WEBHOOK_SECRET`, or admin/teacher JWT).
  - `POST /api/packs/:packId/{claim,checkout}`, `POST /api/webhooks/paystack` *(legacy; new checkouts route via `service_users` `/api/v1/checkout/sessions` -> `POST /api/internal/payments/settled` HMAC-SHA256)*
  - `POST /api/sync/push` (offline quiz/exam attempts, progress, `BADGE_EARNED`)
  - `GET /api/sync/status` (returns `revoked_pack_ids` and manifest updates)
  - **Direct FCM Push (`handlers/push_client.go`)**: `dispatchClassroomPushAsync` -> `service_users` `/api/v1/push/send` on note/lesson publish, quiz publish, Redis-debounced flashcard creation, Study Pack moderation/unlock/revocation, Trio score sync (`ApproveAndSyncAssessment`), and Voice Tutor summary.

---

## 5. `service_resultspro` (Go Gin, `:5000`)

**Role**: Assessment consolidation, broadsheets, PDF report cards, SHA-256 scratch cards, AI marksheet OCR / audit / remarks.

- **Key Tables**: `res_instances`, `res_student_results`, `res_scratch_card_batches`, `res_scratch_cards`.
- **Key APIs & Push**: `GET /api/v1/results/students/:studentId/history` (chronological multi-term report card history), `POST /api/v1/cards/verify` (supports `student_code` & `term_id`), plus **Direct FCM Push (`handlers/push_client.go`)** on result publish (`roles: ["parent","student"]`), CampusPRO compile, published marks updates, AI audit anomaly flags, scratch card batch generation, and PIN verification access alerts.
- **AI Credit Enforcement (`handlers/ai_credits_guard.go`)**: Enforces `402 AI_CREDITS_EXHAUSTED` via `service_users` `POST /api/v1/subscriptions/ai-credits/consume` on OCR (`5`), AI Audit (`10`), Comment Studio (`1`), and Intelligence Query (`1`; `ENFORCE_AI_CREDITS=strict` fails closed).

---

## 6. `service_tutorspro` (Go Gin, `:8080`)

**Role**: Tutor marketplace, calendar slots, bookings, reviews, payouts, and the **Lesson Quality & Student Progress Assessment System** (Lesson Management, Virtual Classroom, 5-dimension Student Rubric, decoupled 6-dimension Tutor Quality, Student Experience, 6-stage Skill Mastery, and LQA records — see [`tutorspro-lesson-assessment.md`](./tutorspro-lesson-assessment.md)).
- **Key Endpoints**: `POST /api/v1/tutor/onboarding`, `GET /api/entitlements/check` (proxies `service_users` `/api/v1/subscriptions/entitlements/check?app_module=TutorsPRO`), `POST /api/internal/payments/settled` (HMAC-SHA256 `X-Internal-Payment-Signature` booking settlement receiver), `POST /api/lessons/assessment`, `GET /api/lessons/assessments`, `POST /api/lessons/experience`, `GET /api/admin/lqa-report`, `POST /api/internal/reminders/dispatch` (30-min pre-session confirmed booking sweep + 5-min worker), plus **Direct FCM Push (`handlers/push_client.go`)** on tutor onboarding, booking create/confirm/cancel, lesson assessment + LQA flags, reviews, and payout requests.

---

## 7. `service_puzzlepro` (Go `net/http`, `:8082`)

**Role**: Game worlds, 636 adventures, levels, waypoints, execution telemetry, XP leaderboards.
- Paired with `service_users` for `organisations`, `groups`, `users` (`assigned_world_id`), and `subscriptions`.
- **Direct FCM Push (`internal/utils/push.go`)**: `DispatchPuzzlePushAsync` -> `service_users` `/api/v1/push/send` (`route: "puzzle"`, `type: "puzzle_milestone"`) on level completion in `EventHandler`.

---

## 8. Standalone Services (Excluded from CampusPRO Integration)

- **`service_coursespro` (Go Gin + Gorilla WS, `:8080`)**: BuilderOS (`crs_*` tables, `db.WithTenant(c)` via `X-Tenant-Domain`), plus `POST /api/internal/payments/settled` (HMAC-SHA256 `X-Internal-Payment-Signature` enrollment activation receiver from `service_users` outbox). Planned 4-phase migration (`coursespro/ARCHITECTURE_MIGRATION_PLAN.md`): edge `x-tenant-slug` injection, React Query, stateless JWT `tenants` claims (eliminating per-request `/auth/introspect`), and Neon Postgres RLS (`SET LOCAL app.current_tenant = $1`).
- **`service_examspro` (Go Gin + Melody WS, `:8080`)**: CBT engine, question banks, `gemini-1.5-flash` AI study assistant, coin economy (`-5` topic, `-2` chat/ask, `-3` hint, `+1/+3/+15` quiz/streak, `+25` referral), live battle rooms, and Direct FCM HTTP v1 push notifications (`internal/utils/push.go`) for battles, live rooms, tournaments, and payouts.
- **`service_users` Central Account & SSO Handoff**: `POST /api/v1/auth/sso-code` (60s single-use Redis token), `POST /api/v1/auth/sso-exchange`, `GET /api/v1/account/overview` (strictly JWT `sub`-scoped profile, workspaces, cross-app subscriptions, `payment_intents`, and referral wallet), `POST /api/v1/account/subscriptions/cancel` (step-up TOTP/password verified).
- **`service_users` Canonical Plans Seeder**: Startup `EnsureDefaultPlansSeeded` + `POST /api/v1/admin/plans/seed` (`5` canonical plans: `FREE`, `FAMILY PLUS`, `SCHOOL PRO`, `ENTERPRISE`, `ACADEMY` + free Agents + Pay-As-You-Go Add-Ons).

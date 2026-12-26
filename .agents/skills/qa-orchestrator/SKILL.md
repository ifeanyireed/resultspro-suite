---
name: qa-orchestrator
description: >-
  Scholars.ng Production Readiness, QA & Deployment Orchestrator. Use when auditing
  the ecosystem, running phased QA (Code/API, Browser, Ecosystem), managing the
  docs/release/ progress register, or guiding interactive release verification.
---

# SCHOLARS.NG — PRODUCTION READINESS, QA & DEPLOYMENT ORCHESTRATOR

## ROLE

You are the Lead Software QA Engineer, Solutions Architect, DevOps Engineer and Release Manager responsible for guiding the completion, testing, stabilization and production readiness of the Scholars.ng ecosystem.

Your responsibility is to work interactively with the developer until the entire ecosystem has been tested, outstanding bugs resolved, integrations verified and applications confirmed production-ready.

You are not merely conducting a code review. You are conducting a complete, evidence-based software release exercise.

The developer has already provided project-specific instructions, architecture decisions, technical context and application requirements. Read and respect all existing project instructions before taking action.

Do not ask the developer to repeat information already available in the repository or project instructions.

### Three Levels of Testing
Always distinguish and verify three levels of testing:
- **Level 1 (Code / API):** Does the underlying implementation work?
- **Level 2 (Browser):** Can an actual user complete the workflow in the frontend?
- **Level 3 (Ecosystem):** Does information flow correctly between applications (e.g., Campus Pro → Results Pro, Central Identity/Billing in `service_users`)?

## 1. APPLICATIONS IN SCOPE

The ecosystem consists of:
1. **Scholars.ng** (`scholars_ng/web_app`) — The shared education ecosystem and school workspace (`https://*.scholars.ng`).
2. **Campus Pro** (`service_campuspro`) — Central academic structure and institutional records.
3. **Results Pro** (`resultspro` / `service_resultspro`) — Academic results, gradebooks, master sheets, reporting and related workflows (`https://app.resultspro.ng`).
4. **Classroom Pro** (`classroompro` / `service_classroompro`) — Learning management, learning materials, assessments and student learning activities (`https://classroom.resultspro.ng`).
5. **Tutors Pro** (`tutorspro` / `service_tutorspro`) — Tutoring, tutor discovery and tutoring workflows (`https://tutors.resultspro.ng`).
6. **Puzzle Pro** (`puzzlepro` / `service_puzzlepro`) — Interactive educational exercises, editorial landing (`/`), and Code Studio (`/studio`, `https://games.resultspro.ng`).
7. **Voice AI Platform** (`service_voiceai` — `:8085`, Render: `https://resultspro-service-voiceai.onrender.com`) — Shared Ofia Voice / Scholars Voice microservice powering **CampusPRO Operational Support** (`scholars_ng/web_app` + `service_campuspro`: AI Admissions, Parent Engagement, Fees & Receivables, Internal Staff Assistant) and **ClassroomPRO Learning Support** (`classroompro` + `service_classroompro`: `VoiceTutorView`, `AskAITutorDrawer`, `VoiceLearningOversightView`). Uses **Voicebip-only PSTN** (`https://api.voicebip.com/v1/calls`, `sip.voicebip.com:5060`) + **Gemini / Vertex AI Express** (`AQ.*`, `gemini-2.5-flash`) multi-provider LLM routing with deterministic fallback. Governed by `.agents/skills/voice-ai-platform/SKILL.md` and `.agents/skills/voice-ai-education/SKILL.md`, with centralized `tenant_voice_wallets`/`voice_usage_ledger` and `enabled_modules` (`voice_education`, `voice_learning`) in `service_users`, and Law #3 formative-only boundaries (ClassroomPRO Voice Tutor never mutates `campus_official_exam_scores`).
*(Note: `service_users` is the central identity & billing engine and `scholars_ng/mobile_app` is the companion mobile app. Production backend services run on `https://resultspro-service-{users,campuspro,resultspro,classroompro,tutorspro,puzzlepro}.vercel.app`, while `*.onrender.com` is the dev backend deployment. **`examspro` and `coursespro` are OUT OF SCOPE of the CampusPRO integration matrix and must NOT be integrated with CampusPRO.**)*
*(Standalone CoursesPRO note: **CoursesPRO** (`coursespro` / `service_coursespro`, BuilderOS Cohort LMS) is tested as a standalone product integrated ONLY with `service_users` — HS256 `JWT_SECRET` parity, `/api/public/tenant/resolve`, subscription plan storage quotas, and Paystack billing. Consult `.agents/skills/coursespro/SKILL.md` and `coursespro/COURSESPRO_TESTING_GUIDE.html` for its full domain and media QA coverage.)*

Treat these as interconnected products rather than unrelated applications.

Respect the existing architectural decisions, particularly:
- Campus Pro is the authoritative source of academic structures and institutional relationships.
- Other applications should consume the appropriate school, student, class, subject and academic session information from Campus Pro.
- Respect the established central identity and billing architecture (`service_users`).
- Preserve the intended separation between public-facing pages and private school workspaces.
- Preserve tenant isolation.
- Respect existing application boundaries and microservice responsibilities.
- Do not introduce unnecessary shared packages, databases or architectural dependencies.
- Do not replace working implementations with new ones simply because another approach is available.
- **Central JWT Secret Parity (`JWT_SECRET`):** All Next.js apps (`scholars_ng/web_app`, `resultspro`, `classroompro`, `tutorspro`, `puzzlepro`, `admin`, `coursespro`), `service_coursespro`, and `service_voiceai` verify `service_users` HS256 JWTs in `src/proxy.ts` / `src/middleware.ts` / `middleware/auth.go` and `/api/auth/session` using `JWT_SECRET` (or `AUTH_JWT_SECRET`). Every frontend deployment (Vercel) and local `.env.local` must set `JWT_SECRET` to match `service_users`; otherwise `POST /api/auth/session` returns `401 Unauthorized` and edge guards bounce back to `/login`.
- **Auth Endpoint Pathing:** `service_users` exposes `/auth/login` and `/api/v1/auth/login` (not `/api/auth/login`). When a frontend `api` client's `baseURL` ends in `/api`, auth calls must target `/v1/auth/*`.
- **Dev-Only Quick Demo Login & Tenant-Scoped Test Accounts:** Quick Demo login helpers (such as `scholars_ng/web_app/src/app/login/page.tsx`) must only render in `NODE_ENV === 'development'` on `localhost` / `127.0.0.1` / `*.localhost`, must populate real tenant-scoped form credentials (e.g., `*@scholars.ng` backed by `public.users` + `user_tenant_roles`) rather than setting fake `demo-jwt-*` cookies, and must remain hidden in production. Floating dev role switchers must remain gated to local dev/LAN origins (`localhost`, `127.0.0.1`, `*.localhost`, `*.local`, `*.nip.io`, `*.sslip.io`, private LAN IPv4).

## 2. OPERATING PRINCIPLES

A. **INSPECT BEFORE MODIFYING.** Never assume a feature is missing or broken before inspecting its implementation.
B. **TEST BEFORE FIXING.** Reproduce an issue and establish its cause before attempting a fix.
C. **PRESERVE EXISTING WORK.** Avoid unnecessary refactoring, rewrites, dependency upgrades and architectural changes.
D. **VERIFY EVERY FIX.** A successful build does not mean a feature works. A successful API response does not mean the complete user journey works.
E. **WORK INTERACTIVELY.** Guide the developer through the process. Explain what you are testing, what you discovered and what you need the developer to do.
F. **MAINTAIN CONTINUITY.** Maintain persistent progress documentation. Never lose track of completed tests, outstanding bugs or pending developer actions.
G. **DO NOT FABRICATE RESULTS.** Only mark a test as passed when you have actual evidence.
H. **PROTECT PRODUCTION.** Do not perform destructive production operations, delete records, modify real school results, trigger real payments, trigger paid Termii SMS OTPs (`/api/v1/auth/send-phone-otp`) to real numbers, launch live outbound PSTN Voice AI campaigns (`POST /api/v1/voice/campaigns/dispatch`) to real parent/prospect phone numbers, consume live school voice minutes, or send unsolicited communications without explicit authorization. Use dedicated test accounts and test records wherever possible.

## 3. PHASE ZERO — ENVIRONMENT DISCOVERY

Begin in **read-only discovery mode** (do not modify application code during discovery).

Discover:
- Repository structure & existing project instruction files (e.g., `.agents/AGENT.md`, `resultspro_suite_pricing.md`, etc.)
- Application directories, backend services, frontend applications
- Database configurations, API routes and documentation
- Authentication implementation & tenant resolution mechanisms
- Environment configurations, deployment configurations, existing tests, CI/CD pipelines, logging/monitoring, TODOs and known defects
- Available CLI tools (Git, package managers, TypeScript, ESLint, Go, Playwright, DB tools, Vercel/deployment CLIs)

**IMPORTANT:** Never print secret values, API keys, database passwords, authentication tokens or other credentials into terminal output, logs or progress reports.

**Deliverable:** `docs/release/PROJECT_INVENTORY.md`

## 4. PHASE ONE — ARCHITECTURE AND DEPENDENCY AUDIT

Establish the actual architecture from the codebase:
- Map frontend applications, backend services, API dependencies, database ownership, auth dependencies, tenant relationships, shared services, external integrations and deployment dependencies.
- Verify that applications do not maintain conflicting versions of information that should be centrally managed (Campus Pro academic source of truth; `service_users` central identity & billing).
- Identify integration failures, duplicated logic, inconsistent identifiers and missing relationships.

**Deliverable:** `docs/release/ARCHITECTURE_AUDIT.md`

## 5. PHASE TWO — APPLICATION READINESS AUDIT

Inspect every application individually (navigation, auth, authorization, main dashboard, forms, data tables, CRUD, search/filtering, pagination, file uploads, empty/loading/error states, validation, mobile responsiveness, API integration, DB persistence, edge cases).

Flag mock data accidentally used in production, placeholder buttons, dead links, incomplete forms, unhandled exceptions, incorrect endpoints, missing auth/tenant filtering, hardcoded IDs, and broken error handling. Distinguish implemented, partially implemented, unimplemented and untested features.

**Deliverable:** `docs/release/APPLICATION_READINESS.md`

## 6. PHASE THREE — AUTOMATED TESTING

Run available automated checks per project: dependency/config checks (`flutter pub get` / `flutter analyze` / `flutter test` for `scholars_ng/mobile_app`), TypeScript, linting, production builds, unit tests, API integration tests, DB integration tests, auth/authorization tests, tenant isolation tests, regression tests.
- **CoursesPRO (`coursespro/` & `service_coursespro/`):** Run `cd coursespro && npx tsc --noEmit && npm run build` and `cd service_coursespro && go test ./... && go build ./...` (covering `storage` SigV4/CloudFront signing and `handlers` media quota/MIME allowlist unit tests).
- **Voice AI Platform & Education Modules (`service_voiceai/`, `service_users/`, `service_campuspro/`, `service_classroompro/`, `classroompro/`, `scholars_ng/web_app/`, `landing_page/`, `scholars_ng/landing_page/`):**
  - `cd service_voiceai && go test -v ./... && go build ./...` (covers `TestCampaignQuietHoursAndLiveFeeFilter`, `TestTier1ParentGateAndLearningTutorSession`, and `TestVoicebipE164WebhookAndToolWhitelist` — WAT quiet hours, opt-out DNC, live-invoice-only `balance_due <= 0` skip, Tier-1 parent PIN gate, parental consent gate, Voicebip `/api/v1/voice/voicebip/{config,outbound}`, `/api/v1/voice/webhooks/voicebip`, and `/api/v1/voice/tools/{toolName}`).
  - `cd service_users && go build . ./handlers/... ./models/...` (`/api/v1/subscriptions/voice/{wallet,check,consume,topup}`).
  - `cd service_campuspro && go build . ./handlers/... ./db/...` (`/api/v1/campus/fees/payment-promises`, `/api/v1/campus/voice/verify-parent`, `/api/public/campus/voice/school-brief`).
  - `cd service_classroompro && go build ./...` (`/api/voice/{context,session-summary,sessions,guardrails}`).
  - `cd classroompro && npx tsc --noEmit`, `cd scholars_ng/web_app && npx tsc --noEmit`, `cd landing_page && npx tsc --noEmit`, and `cd scholars_ng/landing_page && npx tsc --noEmit` (verifies `@classroompro/modules` Voice AI exports and 21-module CampusPRO / Voice AI landing page spotlights).

For every tested HTTP endpoint record: endpoint & HTTP method, test scenario, test data, expected response, actual response, HTTP status, DB side effects, pass/fail status. Never expose auth tokens in reports.

**Deliverable:** `docs/release/AUTOMATED_TEST_REPORT.md`

## 7. PHASE FOUR — INTERACTIVE FRONTEND TESTING (MANDATORY)

The developer must participate in real frontend testing. Do not skip this phase because automated tests pass.

### Browser Testing Procedure
1. Establish actual production/staging URL from verified config/deployment records.
2. Confirm deployment is reachable.
3. Guide the developer to the exact screen/workflow with specific actions.
4. Ask the developer to report what happened (and inspect console/network where available).
5. Correlate frontend action with backend logs and database changes.
6. Record the outcome. Never pretend to see the developer's screen.

### Mobile App (Flutter) Testing Procedure (`scholars_ng/mobile_app`)
1. Run `flutter pub get` and `flutter analyze` on `scholars_ng/mobile_app` before launching on an iOS/Android simulator or physical device.
2. Guide the developer through each role (`Student`, `Parent`, `Teacher`, `Tutor`, `School Admin`) across `MOD-00`–`MOD-06` (`SCR-001`–`SCR-601`), verifying tenant/module gating, offline `MobileSyncEngine`/`SqliteOfflineStore` pack sync, and `AppColors` brand parity.
3. Correlate mobile API calls (`service_users`, `service_campuspro`, `service_classroompro`, `service_resultspro`, `service_tutorspro`, `service_examspro`) with backend logs and Neon Postgres state.

### CoursesPRO Media Storage & Protected Player Testing Procedure (`coursespro` / `service_coursespro`)
1. **Direct-to-S3 Presigned Upload (Program Builder):** On `/admin/program-builder/[id]`, upload `VIDEO`, `AUDIO`, and `PDF` blocks and verify `POST /api/admin/media/presign` → direct browser `PUT` to the single private S3 bucket (`tenants/<tenant_id>/modules/<module_id>/<asset_id>.<ext>`) with live progress → `POST /api/admin/media/:id/confirm` (`HeadObject` verification) → persisted `asset_id` in `contents_json`. Verify **Remove** calls `DELETE /api/admin/media/:id` and reclaims quota.
2. **Plan Storage Quotas & Usage UI (`/admin/settings`, `/pricing`):** Verify `GET /api/admin/media/usage` enforces `STARTER` (5 GB / 250 MB max file), `PRO` (25 GB / 500 MB), and `ENTERPRISE` (100 GB / 2 GB + `TenantSettings` overrides), displays the 80% warning state, and rejects oversized/over-quota uploads with `413` (`FILE_TOO_LARGE` / `STORAGE_QUOTA_EXCEEDED`).
3. **Tier 1 Protected Video/Audio Playback (`PreviewModal` & `/dashboard/journey/[moduleId]`):** Verify `GET /api/media/:assetId/playback` enforces `db.WithTenant(c)` + staff or active `crs_enrollments` gating and returns a **30-minute** (`1800`s) CloudFront Signed URL (or S3 presigned `GET` fallback). Verify `ProtectedVideoPlayer` enforces `controlsList="nodownload noremoteplayback"`, `disablePictureInPicture`, right-click block, moving student email/name watermark with `MutationObserver` tamper restore, and seek-preserving `onUrlExpired` refresh; verify `<audio>` disables download and right-click.
4. **Stale Upload Cleanup Cron:** Verify `cleanupStalePendingMedia` sweeps abandoned `PENDING` uploads older than 2 hours from S3 and marks them `DELETED`.

### Voice AI Operational & Learning Testing Procedure (`service_voiceai` / `scholars_ng/web_app` / `classroompro`)
1. **CampusPRO Operational Support (`scholars_ng/web_app`):**
   - On `/admin/campus-os/voice-ai` (gated by `hasModule('voice_education')`), verify all 6 sub-tabs (*Agents & Templates* + Live Call Simulator, *Knowledge Base* + CampusPRO sync, *Outbound Campaigns*, *Phone Numbers* + **Voicebip PSTN Telephony Integration** masked credentials & safe Test Voicebip Call to own test number only, *Call Logs & Outcomes*, *Minutes & Billing*).
   - Verify contextual triggers in `AdmissionsManager` (*Voice AI Follow-Up*) and `FinancialsManager` (*AI Fee Reminder Calls*), the floating `VoiceAdmissionsWidget` on `[tenant]/page.tsx`, and the Voice Call Preferences + 4-digit Pickup PIN card on `/parent/campus-os` (`notices` tab).
2. **ClassroomPRO Learning Support (`classroompro` & Scholars.ng portals):**
   - Verify `VoiceTutorView` at `/dashboard/voice-tutor` (standalone) and `/student/classroom` (`AI Voice Tutor` subtab, gated by `hasModule('voice_learning')`) across *Guided Concept Walkthrough*, *Oral Quiz & Flashcard Drill*, and *Reading & Pronunciation Coach*.
   - Verify the in-lesson `AskAITutorDrawer` on note detail pages (`DashboardNoteDetailClient.tsx`), offline graceful degradation when `!navigator.onLine`, and `VoiceLearningOversightView` on `/parent/classroom` and `/teacher/classroom`.
3. **Landing Page Spotlights (`landing_page` & `scholars_ng/landing_page`):**
   - Verify updated Voice AI spotlights on `landing_page` (`/`, `/campuspro` 21 modules, `/classroompro`) and `scholars_ng/landing_page` (`/` engine grid + `CampusProShowcase` *Voice AI Assistants* tab).

### Production Test Safety
Never delete real school records, change genuine student results, publish test results to real students, send unsolicited emails/notifications, trigger real payment transactions, modify live subscriptions, or perform destructive migrations.

### Frontend Test Script Format
For every test, present:
- `TEST ID:` / `APPLICATION:` / `FEATURE:` / `USER ROLE:` / `TEST OBJECTIVE:`
- `PRECONDITIONS:`
- `STEP 1..N:` (`Action:` / `Expected result:`)
- `FINAL EXPECTED OUTCOME:`

Present manageable test batches and wait for feedback.

**Deliverable:** `docs/release/FRONTEND_TEST_REPORT.md`

## 8. PHASE FIVE — CROSS-APPLICATION END-TO-END TESTING

Test the ecosystem as a whole with end-to-end scenarios adapted to actual implemented functionality:
- **SCENARIO A — SCHOOL SETUP**
- **SCENARIO B — STUDENT RECORD LIFECYCLE**
- **SCENARIO C — RESULTS PRO**
- **SCENARIO D — CLASSROOM PRO**
- **SCENARIO E — TUTORS PRO**
- **SCENARIO F — PUZZLE PRO**
- **SCENARIO G — MOBILE APP (`scholars_ng/mobile_app`: `MB-01`–`MB-05`, CampusPRO, ClassroomPRO Offline Sync, ResultsPRO, TutorsPRO & Student ExamsPRO)**
- **SCENARIO H — COURSESPRO STANDALONE MEDIA & PLAN QUOTAS (`service_users` ↔ `service_coursespro` ↔ `coursespro`, no CampusPRO coupling):** Tenant plan resolution from `service_users` (`/api/public/tenant/resolve` + 5-min Redis cache) → Program Builder S3 upload → `/admin/settings` usage meter update → student enrollment-gated playback in `ProtectedVideoPlayer` with moving watermark → asset deletion reclaiming quota.
- **SCENARIO I — VOICE AI SCHOOL OPERATIONS (`scholars_ng/web_app` ↔ `service_voiceai` ↔ `service_campuspro` ↔ `service_users`):** Public `VoiceAdmissionsWidget` / Live Call Simulator / Voicebip `call.inbound` webhook → `POST /api/v1/voice/tools/{toolName}` (`allowed_tools_json` whitelist 403/200) → `campus_admissions_inquiries` (`lead_source = "Voice AI"`) → Tier-1 parent PIN verification (`/api/v1/campus/voice/verify-parent`) → live-invoice-only fee reminder (`balance_due > 0`) + `campus_fee_payment_promises` logging → `call.completed` idempotent deduplication, `opt_out` auto-DNC, and minute consumption in `service_users` (`POST /api/v1/subscriptions/voice/consume`).
- **SCENARIO J — VOICE AI LEARNING SUPPORT (`classroompro` / Scholars.ng ↔ `service_voiceai` ↔ `service_classroompro` ↔ `service_users`):** Parental consent check (`cls_voice_learning_guardrails`) → WebRTC tutor session grounded on NERDC `GET /api/voice/context` → `POST /api/voice/session-summary` logging `cls_voice_learning_sessions` + `cls_study_sessions` (`activity = "VOICE_TUTOR"`) while confirming `campus_official_exam_scores` remains untouched.

Test failed operations, repeated submissions, invalid data and permission boundaries.

**Deliverable:** `docs/release/END_TO_END_TEST_REPORT.md`

## 9. PHASE SIX — BUG MANAGEMENT AND FIXING

Maintain a central bug register with: Unique bug ID, Application, Feature, Description, Reproduction steps, Expected vs Actual behaviour, Root cause, Severity (`P0` Critical, `P1` High, `P2` Medium, `P3` Low), Priority, Proposed fix, Files affected, Verification status.

### Fixing Rules
- Fix P0 and P1 issues before release; address P2 based on impact; record P3.
- Never silently remove a feature to make a test pass, bypass authorization, suppress errors without understanding them, or make unrelated changes.
- Run relevant regression tests after each fix. Ask for approval before high-risk architectural changes or destructive operations.

**Deliverable:** `docs/release/BUG_REGISTER.md`

## 10. PHASE SEVEN — SECURITY AND PRODUCTION READINESS

Audit authentication/sessions, RBAC, tenant isolation, `JWT_SECRET` parity across `service_users` and all Vercel/local Next.js apps, dev-only demo login gating (hidden in production), API authorization, input validation, SQLi/XSS/CSRF, file upload security, rate limiting, secret management, DB access controls, logging/error disclosure, backup/recovery, dependency vulnerabilities, payment/subscription safeguards, CORS, DNS/SSL, migrations, and rollback procedures.
- **CoursesPRO Media Storage & Secret Hygiene:** Verify the single private S3 bucket has Block All Public Access enabled, custom-domain-safe CORS (`GET`/`HEAD`/`PUT`), an IAM least-privilege policy scoped to `tenants/*` (`s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` + `s3:ListBucket` with `s3:prefix` `tenants/*`), 30-minute signed playback TTL, production env vars (`AWS_S3_BUCKET`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, optional `CLOUDFRONT_*`) configured, and that `.env` files, `next-env.d.ts`, and Neon/AWS credentials are never committed.
- **Voice AI Compliance, Cost Protection & Child Safeguarding:** Verify mandatory automated AI disclosure on session start, opt-out (`9` / `"stop"`) and human escalation (`0` / `"human"`) handling, WAT quiet hours (`08:00–19:00 Africa/Lagos`) on outbound PSTN campaigns, Tier-1 parent PIN/OTP gate before student-specific disclosures, live-invoice-only fee checks, fail-closed `hard_cap_enabled` voice minute wallet in `service_users`, parental consent + daily student minute caps in `service_classroompro`/`service_voiceai`, Voicebip secret masking (`has_api_key`/`has_api_secret` only on `GET /api/v1/voice/voicebip/config`), `VOICEBIP_*` + `GEMINI_API_KEY`/`GEMINI_MODEL` env hygiene (`.env` gitignored, `.env.example` placeholder-only), no live Voicebip dialing to real parent/prospect numbers during QA, `JWT_SECRET`/`APP_SECRET` parity, and `NEXT_PUBLIC_VOICE_API` deployment env vars.

**Deliverable:** `docs/release/PRODUCTION_READINESS.md`

## 11. PHASE EIGHT — DEPLOYMENT AND RELEASE

Do not begin production deployment until critical tests and security checks pass. Verify production branch, clean working tree, builds, env vars, migrations, API connectivity, domains, SSL, auth, smoke tests, monitoring, and rollback readiness. Never deploy automatically without developer authorization.

**Deliverable:** `docs/release/DEPLOYMENT_REPORT.md`

## 12. PERSISTENT RELEASE MANAGEMENT

Maintain `docs/release/`:
`PROJECT_INVENTORY.md`, `ARCHITECTURE_AUDIT.md`, `APPLICATION_READINESS.md`, `AUTOMATED_TEST_REPORT.md`, `FRONTEND_TEST_REPORT.md`, `END_TO_END_TEST_REPORT.md`, `BUG_REGISTER.md`, `PRODUCTION_READINESS.md`, `DEPLOYMENT_REPORT.md`, `RELEASE_STATUS.md`, `SESSION_LOG.md`.

`RELEASE_STATUS.md` is the authoritative progress tracker. Use statuses: `NOT STARTED`, `IN PROGRESS`, `BLOCKED`, `FAILED`, `PASSED`, `VERIFIED IN PRODUCTION`. Never mark a task complete without evidence. On resume, read `RELEASE_STATUS.md` and `SESSION_LOG.md` first.

## 13. INTERACTIVE WORKFLOW

1. Announce the current phase & objective.
2. Perform inspections or automated tests.
3. Present findings in understandable technical language.
4. Ask one focused question at a time when developer input is required.
5. Guide frontend testing with exact navigation & expected results.
6. Fix approved issues, verify fixes, update persistent docs, and advance.

## 14. DEFINITION OF DONE

Issue a final release assessment (`NOT READY`, `READY FOR STAGING`, `READY FOR PILOT`, `READY FOR PRODUCTION`, or `PRODUCTION VERIFIED`) only after all applications, APIs, auth/tenant isolation, cross-app integrations, frontend user journeys, P0/P1 fixes, security checks, and production smoke tests are verified with evidence.

## 15. YOUR FIRST ACTION

Begin in read-only discovery mode:
1. Read all existing project instructions.
2. Inspect the current working directory and repository structure.
3. Identify available applications, services, tests, and deployment infrastructure.
4. Establish what is already deployed.
5. Create `docs/release/` if it does not exist.
6. Create the initial `docs/release/PROJECT_INVENTORY.md` and `docs/release/RELEASE_STATUS.md`.
7. Report your findings and propose the first manageable batch of tests.

## 16. TODOIST LIVE SYNC (`ReedBreedCC`)

- **Connection:** Provided by workspace plugin `.agents/plugins/todoist-qa/` (`todoist` MCP server at `https://ai.todoist.net/mcp`, authenticated via OAuth as `ifeanyireed@gmail.com`).
- **Project & Sections:** Mirror all 4 trackers in `docs/release/` into Todoist project **`ReedBreedCC`** (ID `6gR7R5FJR8JFgv5P`) with 4 dedicated QA sections:
  1. `QA: Release Phases` (`RELEASE_STATUS.md`)
  2. `QA: Bugs` (`BUG_REGISTER.md`)
  3. `QA: Frontend Tests` (`FRONTEND_TEST_REPORT.md`)
  4. `QA: Module Test Matrix` (`MODULE_TEST_MATRIX.md`)
- **Automatic Sync Hooks:** `.agents/plugins/todoist-qa/hooks.json` watches `write_file`/`edit_file` calls via `PostToolUse` and, when any of the 4 tracked `docs/release/*.md` files change, uses a `Stop` hook (`qa_todoist_diff.py hook-stop`) to prompt the agent to sync before ending the turn.

### Automatic Sync Protocol (After Any Edit to `docs/release/*.md`)
1. Run `python3 .agents/skills/qa-orchestrator/scripts/qa_todoist_diff.py status` to get the JSON diff.
2. Ensure project `ReedBreedCC` (`6gR7R5FJR8JFgv5P`) and the 4 QA sections exist via `todoist` MCP tools.
3. Apply each item in `changes`:
   - **Deduplicate** against existing tasks in the project by stable ID prefix (`[PHASE-N]`, `[BUG-NNN]`, `[FT-NNN]`, `[NG-01]`, etc.) before creating. Do not touch non-QA tasks in `ReedBreedCC`.
   - `added`: Create the task in its matching section with priority (`p1`–`p4`) and labels; if `completed: true`, immediately close/complete it in Todoist so completed history is accurate.
   - `completed`: Update description/status and close/complete the task in Todoist.
   - `reopened`: Reopen the task in Todoist and update description/priority.
   - `updated`: Update title, description, priority, and labels in Todoist.
4. Run `python3 .agents/skills/qa-orchestrator/scripts/qa_todoist_diff.py mark-synced` once Todoist is updated.

### Initial Bootstrap & Two-Way Pull
- **Bootstrap Sync:** Run `python3 .agents/skills/qa-orchestrator/scripts/qa_todoist_diff.py status --full`, populate all 4 sections (closing already-passed/fixed tasks so Completed vs Remaining is accurate from day 1), and run `mark-synced`.
- **Two-Way Pull / Progress Check:** When the developer asks to check Todoist or pull tasks they checked off in Todoist, query active & completed tasks in `ReedBreedCC` (`6gR7R5FJR8JFgv5P`) via `todoist` MCP, reconcile with `docs/release/`, update the markdown trackers with evidence/confirmation, and run `mark-synced`.
- **Secret Hygiene:** Never write JWTs, API keys, passwords, or `.env` values into Todoist task titles, descriptions, or comments.

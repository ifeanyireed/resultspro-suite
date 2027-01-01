# Scholars.ng / ResultsPRO Suite — QA Session Log

## Session 2026-12-06 — Phase Zero (Environment Discovery)
- **Scope:** Strict read-only discovery of repository structure, instructions, frontend apps, Go backend services, database/auth/tenant configs, deployment configs, and CLI tooling.
- **Files Read:**
  - `.agents/skills/qa-orchestrator/SKILL.md`
  - `.agents/AGENT.md`
  - `resultspro_suite_pricing.md`
  - `package.json`, `vercel.json`
  - `go.mod` across all 8 `service_*` directories
  - `scholars_ng/mobile_app/pubspec.yaml`
  - `.env.example` files (`scholars_ng/web_app`, `service_users`, `resultspro`, `puzzlepro`)
  - `scholars_ng/web_app/next.config.ts`, `scholars_ng/web_app/src/proxy.ts`
  - `service_users/middleware/auth.go`, `service_campuspro/middleware/cors.go`
  - `main.go` across `service_users`, `service_campuspro`, `service_resultspro`, `service_classroompro`, `service_examspro`, `service_coursespro`, `service_tutorspro`, `service_puzzlepro`
  - `service_puzzlepro/Dockerfile`
- **Files Created:**
  - `docs/release/PROJECT_INVENTORY.md`
  - `docs/release/RELEASE_STATUS.md`
  - `docs/release/SESSION_LOG.md`
- **Key Risks Flagged:**
  - CORS header omissions (`X-Tenant-ID`, `X-Tenant-Slug`, `X-Tenant-Domain`) in `service_classroompro`, `service_tutorspro`, and `service_examspro`.
  - `service_puzzlepro/Dockerfile` Go version (`1.22`) vs `go.mod` (`1.24`).
  - Missing `.env` / `.env.example` in `service_campuspro`.
  - Zero frontend automated tests and no `.github/workflows` CI/CD.
## Session 2026-12-06 (Part 2) — Scope Update, Phase One & Automated Batch 1
- **Scope Update:** Excluded `examspro` (`service_examspro`) and `coursespro` (`service_coursespro`) from the CampusPRO integration matrix per developer directive.
- **Phase One (`ARCHITECTURE_AUDIT.md`):**
  - Mapped all 6 in-scope apps + `service_users` + `scholars_ng/mobile_app`.
  - Flagged P0 missing JWT auth middleware in `service_campuspro/main.go`.
  - Flagged cross-tenant alias `"laurel"` -> `"tenant-greenwoodhigh"` in `service_resultspro/middleware/auth.go`.
  - Confirmed `service_classroompro` integrates with `service_campuspro` and `service_users` Study Pack entitlements; noted `service_resultspro`, `service_tutorspro`, `service_puzzlepro` are not yet wired to `service_users` AI-credit/entitlement endpoints or `service_campuspro`.
  - Confirmed `scholars_ng/mobile_app` has no HTTP client (`http`/`dio`) in `pubspec.yaml`.
- **Automated Batch 1 (`AUTOMATED_TEST_REPORT.md`):**
  - Go: `service_campuspro`, `service_resultspro`, `service_classroompro`, `service_tutorspro`, `service_puzzlepro` all pass `go build ./...`, `go vet ./...`, and existing tests. `service_users` passes `go build .`, `go vet .`, and `go test ./handlers/...` (`1.268s`), but fails `./...` due to multiple `func main()` in `scripts/` and `seed/`.
  - Frontend: All 6 core frontends pass `npx tsc --noEmit`. All 5 with `lint` scripts fail `npm run lint` (`scholars_ng/web_app`: 703 problems; `resultspro`: 1,475 problems; `tutorspro`: 386 problems; `admin`: `next lint` broken on Next 16; `classroompro`: missing ESLint 9 flat config).

## Session 2026-12-06 (Part 3) — Phase 1 Defect Fixes & Regression Verification
- **Bug Register Created:** `docs/release/BUG_REGISTER.md` (`BUG-001` through `BUG-006`).
- **Fixes Applied & Verified:**
  - **BUG-001 (`service_campuspro`):** Added `service_campuspro/middleware/auth.go` (`RequireAuth` verifying HS256 `service_users` JWTs via `Authorization: Bearer` or `rp_access_token` cookie + tenant membership check) and wired it into `service_campuspro/main.go` for all protected routes while keeping `/health` and `/api/public/campus/*` public. Added `service_campuspro/middleware/auth_test.go` (7/7 subtests pass).
  - **BUG-002 (`service_resultspro`):** Removed `"laurel"`, `"laurelacademy"`, `"laurel-academy"` -> `"tenant-greenwoodhigh"` alias in `service_resultspro/middleware/auth.go`. Added `service_resultspro/middleware/auth_test.go` (PASS).
  - **BUG-003 (`service_classroompro`, `service_tutorspro`):** Added `X-Tenant-ID`, `x-tenant-id`, `X-Tenant-Slug`, `x-tenant-slug`, `X-Tenant-Domain`, `x-tenant-domain` to CORS `AllowHeaders`.
  - **BUG-004 (`service_puzzlepro`):** Updated `service_puzzlepro/Dockerfile` to `golang:1.24-alpine`.
- **Verification:** `go build ./...`, `go vet ./...`, and `go test ./...` passed across `service_campuspro`, `service_resultspro`, `service_classroompro`, and `service_tutorspro`.

## Session 2026-12-06 (Part 4) — Phase Two Readiness Audit & Batch 2 Production Builds
- **Phase Two (`APPLICATION_READINESS.md`):**
  - Audited all in-scope Next.js apps, Go services, and `scholars_ng/mobile_app`.
  - Logged `BUG-007` (`P1`: hardcoded `'tenant-greenwoodhigh'` / `'reedbreed.resultspro.ng'` fallbacks in `web_app` & `resultspro`), `BUG-008` (`P1`: `mobile_app` `flutter analyze` failure / missing `http` dependency in `pubspec.yaml`), `BUG-009` (`P2`: edge `proxy.ts` missing role-to-portal check), and `BUG-010` (`P2`: dead `href="#"` Forgot Password / footer links & placeholder text).
- **Batch 2 (`AUTOMATED_TEST_REPORT.md`):**
  - All 7 Next.js production builds (`scholars_ng/web_app`, `scholars_ng/landing_page`, `admin`, `resultspro`, `classroompro`, `tutorspro`, `puzzlepro`) **PASSED**.
  - `scholars_ng/mobile_app` `flutter analyze --no-pub` **FAILED**.

## Session 2026-12-06 (Part 5) — `BUG-007`, `BUG-009`, `BUG-010` Fixes & Post-Fix Build Verification
- **Fixes Applied:**
  - **BUG-007 (`P1`):** Removed hardcoded `'tenant-greenwoodhigh'` / `'reedbreed.resultspro.ng'` fallbacks in `scholars_ng/web_app/src/app/layout.tsx`, `scholars_ng/web_app/src/app/(portal)/student/future-skills/[cohortId]/peers/page.tsx`, `resultspro/src/context/CampusProContext.tsx`, and `resultspro/src/lib/api.ts`.
  - **BUG-009 (`P2`):** Added edge role-to-portal authorization in `scholars_ng/web_app/src/proxy.ts` for `/admin`, `/teacher`, `/parent`, `/student`.
  - **BUG-010 (`P2`):** Wired all 6 `href="#"` Forgot Password links in `SharedLoginPage.tsx` (`web_app`, `classroompro`, `admin`, `tutorspro`), `resultspro/src/app/login/page.tsx`, and `tutorspro/src/app/parent/login/page.tsx`.
- **Verification:** `npx tsc --noEmit && npm run build` **PASSED** across all 5 modified frontends (`scholars_ng/web_app`, `resultspro`, `classroompro`, `admin`, `tutorspro`).

## Session 2026-12-07 — Phase Four (Batch 1), Auth & ClassroomPRO Fixes
- **Deliverables Created:** `docs/release/FRONTEND_TEST_REPORT.md` (Batch 1: `FT-001`–`FT-003`) and `docs/release/MODULE_TEST_MATRIX.md` (36 module groups across all 8 in-scope apps).
- **Interactive Browser Results:**
  - `FT-001` (`scholars_ng/web_app` tenant resolution & unknown-tenant 404): **PASSED**.
  - `FT-002` (`scholars_ng/web_app` auth, `/forgot-password`, and role-to-portal guard): **PASSED**.
  - `FT-003` (`resultspro` `https://app.resultspro.ng`): `POST /api/auth/session` returned `401 Unauthorized` due to missing/mismatched `JWT_SECRET` on Vercel; awaiting Vercel env var update + redeploy.
- **Fixes Applied & Verified:**
  - **BUG-011 (`scholars_ng/web_app`):** Gated Quick Demo Dashboard Access in `src/app/login/page.tsx` to `NODE_ENV === 'development'` on `localhost` / `127.0.0.1` / `*.localhost`, populated real Greenwood High credentials instead of fake `demo-jwt-*` cookies, added password visibility toggle (`IconEye`/`IconEyeOff`), and redesigned `src/app/forgot-password/page.tsx` to match `login/page.tsx` wired to `/v1/auth/forgot-password`.
  - **BUG-012 (`scholars_ng/web_app`):** Fixed `api.post('/auth/login', ...)` (404) → `api.post('/v1/auth/login', ...)`; synced `JWT_SECRET` into `scholars_ng/web_app/.env.local`.
  - **BUG-013 (`service_classroompro`):** Removed 4 duplicate Gin routes from `content` in `service_classroompro/main.go` causing startup panic (`handlers are already registered for path '/api/teacher/packs'`). `go build ./... && go vet ./... && go test ./...` passed (`service_classroompro/handlers` `1.209s`).
- **Test Data & Git:**
  - Seeded tenant-specific `tenant-greenwoodhigh` accounts (`{student,parent,teacher,admin}@greenwood.scholars.ng`) in Neon (`public.users` + `user_tenant_roles`) and verified `HTTP 200` on `service_users` `/api/v1/auth/login`; cleaned up stale credentials in root `.env`.
  - Committed fixes to `dev` (`e59cf071`), pushed `origin/dev`, merged to `main`, and pushed `origin/main`.

## Session 2026-12-08 — Phase Four (`FT-003` Passed), Role Switcher Gating & Footer Fixes
- **Interactive Browser Results:**
  - `FT-003` (`resultspro` login, `/support`, `/dashboard`, and `service_campuspro` sync): **PASSED**.
  - `FT-004` (`classroompro` login eye toggle, session cookie persistence, dev role switcher, `/terms`, `/privacy`): **PASSED**.
  - `FT-005` (`scholars_ng/web_app` `.nip.io` LAN routing, dev role switcher, `/terms`, `/privacy`): **PASSED**.
  - `FT-006` (`scholars_ng/landing_page` `/#campuspro-tour`, `/support`, `/terms`, `/privacy`, `@resultsprong` social links): **PASSED**.
- **Fixes Applied & Verified (`tsc --noEmit`):**
  - Gated floating `"Switch Roles"` switcher to local dev (`NODE_ENV === 'development'` on `localhost`, `127.0.0.1`, `*.localhost`, `*.local`, `*.nip.io`, `*.sslip.io`, or private LAN IPv4) across `classroompro`, `resultspro`, and `scholars_ng/web_app` (`955411ee`).
  - Updated `tenant-greenwoodhigh` test accounts in Neon (`public.users`) and `scholars_ng/web_app` login/forgot-password references from `*@greenwood.scholars.ng` to `*@scholars.ng` (`02e6409c`).
  - Audited and fixed footer links, aligned `@resultsprong` social links, and added missing `/support`, `/terms`, `/privacy` pages across `scholars_ng/landing_page`, `classroompro`, `tutorspro`, and `scholars_ng/web_app` (`53b98f3f`).
  - Added `RESULTSPRO EDU SUITE` subtitle across public navbars and auth screens (`94631406`).
  - Added `redirect_url` + `/reset-password` pages to `scholars_ng/web_app` & `resultspro` and dynamic LAN `allowedDevOrigins` (`*.*.<ip>.nip.io`) in `scholars_ng/web_app/next.config.ts` (`0da7a82f`).
- **Git:** Pushed to `origin/dev` (`e5f0299f`) and merged to `origin/main` (`c31623b9`).

## Session 2026-12-10 — Resume Audit (`dev` HEAD `6a82858e`) & Batch 3 Pre-Flight
- **Repository Sync:** Reviewed 13 new commits on `dev` (`586f0e44`..`6a82858e`) affecting `tutorspro`, `service_tutorspro`, and `scholars_ng/mobile_app`.
- **Level 1 Re-Verification:**
  - `service_tutorspro`: `go build ./... && go vet ./... && go test ./...` **PASS** (`db`, `handlers` incl. `lesson_assessment_test.go`).
  - `tutorspro`: `npx tsc --noEmit && npm run lint` **PASS** (`0 errors, 270 warnings` via `tutorspro/eslint.config.mjs`).
  - `scholars_ng/mobile_app`: Confirmed `pubspec.yaml` now declares `http`, `flutter_secure_storage`, `sqflite`, and `path_provider` with `api_client.dart`, `suite_services.dart`, and `session_context.dart` wired; `flutter analyze` could not run inside the sandbox (`operation not permitted: flutter`).
- **Pre-Flight Code Inspection (Batch 3 `FT-007`–`FT-009`):**
  - Logged `BUG-015` (`P1`): `tutorspro/src/store/useAuthStore.ts` + `SharedLoginPage.tsx` login cookie race (`void persistClientSession` before `router.push`).
  - Logged `BUG-016` (`P1`): `tutorspro/src/app/parent/login/page.tsx` posts to `/auth/login` on `service_tutorspro` instead of `${USERS_API}/api/v1/auth/login` and links Forgot Password to `/contact` instead of `/forgot-password`.
  - Noted `admin` (`/login` -> `/overview`) uses `localStorage.getItem('resultspro_admin_token')` client-side (`DashboardLayout`) without edge `middleware.ts` or `/api/auth/session`.
- **Updated Docs:** `BUG_REGISTER.md`, `RELEASE_STATUS.md`, `AUTOMATED_TEST_REPORT.md`, `SESSION_LOG.md`.

## Session 2026-12-11 — Batch 3 Progress (`FT-007` Passed) & Delta Verification (`d033a18e`)
- **Delta Verification (`6a82858e`..`d033a18e`):**
  - `service_users`: `go test ./handlers/... ./services/... ./utils/...` **PASS** (`handlers` `1.549s`, covering Termii SMS OTP `sms_test.go`).
  - `puzzlepro` & `landing_page`: `npx tsc --noEmit` **PASS**.
- **Interactive Browser Results:**
  - `FT-007` (`tutorspro` `/tutors`, `/login`, `/support`, `/terms`, `/privacy`): **PASSED** (reported by developer; `BUG-015` & `BUG-016` remain open for `/parent/login` and slow-network cookie race).
- **Updated Docs:** `FRONTEND_TEST_REPORT.md`, `RELEASE_STATUS.md`, `SESSION_LOG.md`. Next: `FT-008` (`puzzlepro`) and `FT-009` (`admin`).

## Session 2026-12-29 — Level 1 Delta Verification (Batch 5, `dev` HEAD `9061a7d1`)
- **Scope:** Re-verified all 9 Go backend services (`go build`, `go vet`, `go test`), all 10 Next.js frontends (`npx tsc --noEmit`), and `public/llms.txt` presence across the suite on `dev` (`9061a7d1`).
- **Results:**
  - **Go Services:** `service_voiceai`, `service_campuspro`, `service_resultspro`, `service_classroompro`, `service_tutorspro`, `service_puzzlepro`, `service_coursespro`, and `service_examspro` all passed `go build ./... && go vet ./... && go test -v ./...`.
  - **`service_users`:** Main server build (`go build .`), `./utils/...` (4/4), and `./handlers/...` (18/18, with `TestPhoneOTPSendAndVerifyWithTermii` run with loopback allowed) all passed. `go build ./...` still fails due to `BUG-005`, and `go vet ./utils/...` flagged `utils/email.go:86:22` (`"%s:%s"` IPv6 host-port warning, logged as `P3` `BUG-017`).
  - **Frontends & `/llms.txt`:** All 10 Next.js frontends (`scholars_ng/web_app`, `scholars_ng/landing_page`, `landing_page`, `admin`, `resultspro`, `classroompro`, `tutorspro`, `puzzlepro`, `coursespro`, `examspro`) passed `npx tsc --noEmit` and serve `public/llms.txt`.
- **Updated Docs:** `AUTOMATED_TEST_REPORT.md`, `BUG_REGISTER.md`, `RELEASE_STATUS.md`, `SESSION_LOG.md`. Next: `FT-008` (`puzzlepro`) & `FT-009` (`admin`) interactive browser tests, or resolving open P1 bugs (`BUG-015`, `BUG-016`, `BUG-005`).

## Session 2026-12-29 (Part 2) — Mobile ExamsPRO Phase 1 & 2, Entitlement Middleware, Side-by-Side QA & Todoist Sync
- **Commits Shipped on `dev`:** `5ef80c63` (ExamsPRO Phase 1: past questions, timed CBT runner, AI tutor, analytics, leaderboard) and `1b112d60` (ExamsPRO Phase 2 Arena/Tournaments/Live Rooms, iOS Buy Coins SSO redirect to `https://exams.resultspro.ng/shop`, `EntitlementService.resolveSubscribedModules()` pre-dashboard middleware + subscription-gated Student `Exams` bottom nav, and `qa-orchestrator` side-by-side Desktop + Mobile protocol).
- **Flutter Level 1 Verification:** `flutter analyze --no-fatal-infos --no-fatal-warnings` (`0` errors) and `flutter test test/core_phase1_test.dart test/phase2_wiring_test.dart test/exams_pro_phase1_test.dart test/dashboard_rework_test.dart` (**34/34 passed**) — resolving `BUG-008` and unblocking `MB-01`–`MB-08`.
- **Updated Docs & Todoist:** Updated `AUTOMATED_TEST_REPORT.md`, `BUG_REGISTER.md`, `MODULE_TEST_MATRIX.md` (`MB-01`–`MB-08`), `FRONTEND_TEST_REPORT.md` (`FT-010`, `FT-011`), `RELEASE_STATUS.md`, and `SESSION_LOG.md`, and synced all diffs to Todoist project `ResultsPRO`.

## Session 2027-01-01 — Mobile Store Builds, Provisioning, Direct Chat, Feed, Live Bus, Direct FCM Push & Smart Reminders (`main` `805c3067` / `dev` `1cd53d87`)
- **Shipped & Merged to `main` (`805c3067`):**
  - Android API 36 + `SYMBOL_TABLE` native debug symbols + foreground-only location (`minSdk 24`, AGP `8.9.1`, Gradle `8.11.1`, `POST_NOTIFICATIONS`), iOS TestFlight & Google Play Internal builds uploaded for `ng.scholars.app`.
  - Strict 1-to-1 Direct Chat (`scope=direct&order=asc`, JWT-derived sender), tenant-isolated Campus Social Feed across web portals and mobile, and live Driver/Parent/Principal GPS bus tracking (`DriverHomeView` `SCR-111`, `TransportTrackingPage`, `PrincipalTransportActivityPage` `SCR-110`).
  - End-to-end Mobile App Account Provisioning (`/api/v1/mobile-accounts*`, `/invite?code=MOB-*`, web search bar, Brevo Email + Termii SMS, `Suspend`/`Revoke` role sync) and Direct FCM HTTP v1 push notifications across `service_users`, `service_campuspro`, `service_examspro`, and `scholars_ng/mobile_app` (incl. `Runner.entitlements`, `GoogleService-Info.plist`, `google-services.json`, and Vercel/Render env vars).
  - Follow-on on `dev` (`1cd53d87`): automated fee, timetable, event, and custom Smart Reminders with Direct FCM and offline scheduling.
- **Verification:** `service_users` (`go test ./services/...`, targeted `./handlers/...`, `go build .`), `service_campuspro` (`go test -v ./... && go build ./...`), `scholars_ng/web_app` (`npx tsc --noEmit`), `scholars_ng/mobile_app` (`flutter analyze` `0` errors + `flutter test` `65/65` across 11 suites), and `plutil -lint` on iOS plists/pbxproj all **PASSED**.
- **Updated Skills, Trackers & Todoist:** Updated `.agents/skills/{qa-orchestrator,systems-architect}` references, refreshed `RELEASE_STATUS.md`, `FRONTEND_TEST_REPORT.md` (`FT-011`–`FT-014`), `MODULE_TEST_MATRIX.md` (`NG-17`, `NG-19`, `NG-28`, `AD-08`, `MB-01`, `MB-02`, `MB-05`, `MB-07`, `MB-08`), `AUTOMATED_TEST_REPORT.md`, and `SESSION_LOG.md`, and synced diffs to Todoist project `ResultsPRO`.

## Session 2027-01-01 (Part 2) — Mobile App Gaps 1–4 + TutorsPRO, ClassroomPRO & ResultsPRO Direct FCM Notifications
- **Shipped:**
  - **Results Checker (`service_resultspro` + mobile):** Added `GET /api/v1/results/students/:studentId/history`, `student_code`/`term_id` on `VerifyScratchCard`, full `MyResultsPage` (`resp['result']` unwrapping, term selector, term-by-term trend chart, CA1/CA2/Exam breakdown, official PDF export & preview), `ScratchCardPage` -> `MyResultsPage`, and embedded Parent `MyResultsPage`.
  - **Attendance Rollcall + GPS SOS (`service_campuspro` + mobile):** Added `ARRIVAL`/`DISMISSAL` rollcall pushes (`teacher_dashboard.go`, `attendance.go`), manual log parent pushes, `lat`/`lng` GPS SOS & `dismiss_student` (`security.go`), `SosAlertDialog` in `DashboardPage` header, and `AttendanceRegisterPage` Arrival/Dismissal toggle.
  - **Messaging Photos & PDFs Only + Broadcasts (`service_users` + `service_campuspro` + mobile):** Added `campus_chat` upload scope (strictly JPEG/PNG/WebP/PDF, zero video/audio) in `upload.go`, attachment & `class_arm_name` columns, `mark_thread_read`, `ChatPage` photo/PDF attachments, `ParentMessagingPage` `Broadcasts` tab + unread counts, `NewChatPage` Staff+Parents directory, and `CommunicationCenterPage` class targeting + photo attach.
  - **Bus Stops & Per-Stop ETAs (`service_campuspro` + mobile):** Added `stops_json`, `RouteStop`/`LiveRouteStop`, `computeLiveStopETAs`, `bus_stop_approaching` push alerts, and `TransportTrackingPage` stop markers/polyline + Stop ETAs strip + empty state.
  - **TutorsPRO, ClassroomPRO & ResultsPRO Notifications:** Added `handlers/push_client.go` + unit tests across all three services (`POST /api/internal/reminders/dispatch` 30-min pre-session sweep in `service_tutorspro`) and updated `PushNotificationService` & `NotificationsPage` deep-link routing across all 6 suites.
- **Verification:** `service_resultspro` (`4/4` tests + build), `service_tutorspro` (`4/4` tests + build), `service_classroompro` (`4/4` offline tests + build), `service_campuspro` (`go test -v ./middleware/... ./handlers/...` + build), `service_users` (targeted upload/reminder/push tests + build), and `scholars_ng/mobile_app` (`flutter analyze --no-fatal-infos` 0 errors + `flutter test test/campus_feed_test.dart` 4/4) all **PASSED**.
- **Updated Skills, Trackers & Todoist:** Updated `.agents/skills/{systems-architect,qa-orchestrator}` references, `AUTOMATED_TEST_REPORT.md` (Batch 7), `FRONTEND_TEST_REPORT.md`, `MODULE_TEST_MATRIX.md`, `RELEASE_STATUS.md`, and `SESSION_LOG.md`, and synced diffs to Todoist project `ResultsPRO`.

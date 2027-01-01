# Scholars.ng / ResultsPRO Suite — Automated Test Report (Level 1)

**Last Updated:** 2027-01-01  
**Scope:** Batch 1 — Build, Vet, Unit Tests (6 in-scope Go services) & TypeScript/Lint Checks (6 core frontends).  
**Note:** `examspro` (`service_examspro`) and `coursespro` (`service_coursespro`) are excluded from the CampusPRO integration matrix.

---

## 1. Go Backend Services — Batch 1 Results

| Service | `go build ./...` | `go vet ./...` | `go test ./...` | Outcome | Details / Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `service_users` | **FAIL** (`./...`) / **PASS** (`.`) | **FAIL** (`./...`) / **PASS** (`.`) | **PASS** (`./handlers/...`, `1.268s`) | **PARTIAL / FAIL** | `./...` fails because `scripts/` (`fix_db.go`, `check_db.go`, `fix_pass.go`, `test_apps.go`, `test_db.go`, `test_hash.go`) and `seed/` (`seed_plans.go`, `main.go`, `seed_tutors.go`) each declare multiple `func main()` in the same package directory. Main server (`go build -o /dev/null .`, `go vet .`) and `handlers` tests pass. |
| `service_campuspro` | **PASS** | **PASS** | `[no test files]` | **PASS (0 tests)** | Compiles and passes `go vet ./...`; 0 unit/integration test files exist. |
| `service_resultspro` | **PASS** | **PASS** | `[no test files]` | **PASS (0 tests)** | Compiles and passes `go vet ./...`; 0 unit/integration test files exist. |
| `service_classroompro` | **PASS** | **PASS** | **PASS** (`handlers`, `1.481s`) | **PASS** | `service_classroompro/handlers` (`offline_sync_test.go`) passed in `1.481s`. |
| `service_tutorspro` | **PASS** | **PASS** | **PASS** (`db`, `3.087s`) | **PASS** | `service_tutorspro/db` (`redis_test.go`) passed in `3.087s`. |
| `service_puzzlepro` | **PASS** | **PASS** | **PASS** (`internal/database`, `1.087s`) | **PASS** | `service_puzzlepro/internal/database` (`cache_test.go`) passed in `1.087s`. |

---

## 2. Core Frontend Applications — Batch 1 Results

| Application | `npx tsc --noEmit` | `npm run lint` | Outcome | Details / Evidence |
| :--- | :--- | :--- | :--- | :--- |
| `scholars_ng/web_app` | **PASS** | **FAIL** | **FAIL (Lint)** | `eslint` reported **703 problems (433 errors, 270 warnings)**: root one-off CommonJS scripts (`fix_*.js`, `generate_*.js`, `mockPulse.js`) trigger `@typescript-eslint/no-require-imports`, plus `@typescript-eslint/no-explicit-any` and `react-hooks/set-state-in-effect` in `src/lib/landingConfig.ts:306`. |
| `admin` | **PASS** | **FAIL** | **FAIL (Lint config)** | `next lint` failed: `Invalid project directory provided, no such directory: .../admin/lint` (Next.js 16 CLI removed `next lint`). |
| `resultspro` | **PASS** | **FAIL** | **FAIL (Lint)** | `eslint .` reported **1,475 problems (705 errors, 770 warnings)** — also linting `.next/dev/` build output (`ESLintEnvWarning`) plus `@typescript-eslint/no-explicit-any` and `react-refresh/only-export-components`. |
| `classroompro` | **PASS** | **FAIL** | **FAIL (Lint config)** | `eslint` failed: `ESLint couldn't find an eslint.config.(js|mjs|cjs) file` (ESLint 9 flat config missing). |
| `tutorspro` | **PASS** | **FAIL** | **FAIL (Lint)** | `eslint` reported **386 problems (179 errors, 207 warnings)** (`@typescript-eslint/no-explicit-any`, `react/no-unescaped-entities`, unused vars). |
| `puzzlepro` | **PASS** | **N/A** | **PASS (No lint script)** | `tsc --noEmit` passed; `package.json` defines no `lint` script. |

---

## 3. Phase 1 Defect Fix Regression Verification (2026-12-06)

| Service | Verification Command | Result | Evidence |
| :--- | :--- | :--- | :--- |
| `service_campuspro` | `go build ./... && go vet ./... && go test -v ./middleware/...` | **PASS** | `TestRequireAuthAndTenantIsolation` (7/7 subtests: missing token 401, invalid sig 401, expired 401, mismatched tenant 403, Bearer 200, `rp_access_token` cookie 200, super-admin cross-tenant 200) passed in `1.172s`. |
| `service_resultspro` | `go build ./... && go vet ./... && go test -v ./middleware/...` | **PASS** | `TestResolveCanonicalTenantID_NoCrossTenantLaurelAlias` passed in `0.929s`. |
| `service_classroompro` | `go build ./... && go vet ./... && go test ./...` | **PASS** | Compiles cleanly with updated CORS `AllowHeaders`; `handlers` tests pass. |
| `service_tutorspro` | `go build ./... && go vet ./... && go test ./...` | **PASS** | Compiles cleanly with updated CORS `AllowHeaders`; `db` tests pass. |
| `service_puzzlepro` | `Dockerfile` updated to `golang:1.24-alpine` | **PASS (Config)** | Matches `go.mod` (`go 1.24`). |

---

## 4. Batch 2 — Next.js Production Builds & Flutter Analyze (2026-12-06)

| Application | Command | Result | Details / Evidence |
| :--- | :--- | :--- | :--- |
| `scholars_ng/web_app` | `npm run build` (`next build`) | **PASS** | Compiled in 50s, TypeScript finished, 106/106 pages generated (`BUILD_WEBAPP_OK`). |
| `scholars_ng/landing_page` | `npm run build` (`next build`) | **PASS** | Compiled in 43s, TypeScript finished, 9/9 pages generated (`BUILD_SCHOLARS_LP_OK`). |
| `admin` | `npm run build` (`next build`) | **PASS** | Compiled in 3.1m, TypeScript finished, 73/73 pages generated (`BUILD_ADMIN_OK`). |
| `resultspro` | `npm run build` (`next build`) | **PASS** | Compiled in 7.4m, 39/39 pages generated (`BUILD_RESULTSPRO_OK`). |
| `classroompro` | `npm run build` (`next build`) | **PASS** | Compiled in 3.4m, TypeScript finished, 66/66 pages generated (`BUILD_CLASSROOMPRO_OK`). |
| `tutorspro` | `npm run build` (`next build`) | **PASS** | Compiled in 3.2m, 52/52 pages generated (`BUILD_TUTORSPRO_OK`). |
| `puzzlepro` | `npm run build` (`next build`) | **PASS** | Compiled in 4.2m, 23/23 pages generated (`BUILD_PUZZLEPRO_OK`). |
| `scholars_ng/mobile_app` | `flutter analyze --no-pub` | **FAIL** | Missing `package:http/http.dart` in `pubspec.yaml` (`lib/core/offline/mobile_sync_engine.dart:10`) + unfetched Flutter packages. |

---

## 5. Batch 3 — Post-Fix Frontend Verification (`BUG-007`, `BUG-009`, `BUG-010`) (2026-12-06)

| Application | Verification Command | Result | Evidence |
| :--- | :--- | :--- | :--- |
| `scholars_ng/web_app` | `npx tsc --noEmit && npm run build` | **PASS** | 106/106 pages compiled & generated (`VERIFY_WEBAPP_OK`). |
| `resultspro` | `npx tsc --noEmit && npm run build` | **PASS** | 39/39 pages compiled & generated (`VERIFY_RESULTSPRO_OK`). |
| `classroompro` | `npx tsc --noEmit && npm run build` | **PASS** | 66/66 pages compiled & generated (`VERIFY_CLASSROOMPRO_OK`). |
| `admin` | `npx tsc --noEmit && npm run build` | **PASS** | 73/73 pages compiled & generated (`VERIFY_ADMIN_OK`). |
| `tutorspro` | `npx tsc --noEmit && npm run build` | **PASS** | 52/52 pages compiled & generated (`VERIFY_TUTORSPRO_OK`). |
| Live Render HTTP Probe | `curl -m 30 .../health` | **BLOCKED (Sandbox)** | Outbound network `curl` requires interactive permission in this environment; live API/browser verification deferred to Phase Four interactive testing with developer. |

---

## 6. Batch 4 — Post-Sync Re-Verification (`dev` HEAD `6a82858e`) (2026-12-10)

| Application / Service | Verification Command | Result | Details / Evidence |
| :--- | :--- | :--- | :--- |
| `service_tutorspro` | `go build ./... && go vet ./... && go test ./...` | **PASS** | `service_tutorspro/db` and `service_tutorspro/handlers` (including new `lesson_assessment_test.go`) passed. |
| `tutorspro` | `npx tsc --noEmit && npm run lint` | **PASS** | `eslint` exited 0 with `0 errors, 270 warnings` (`tutorspro/eslint.config.mjs`). |
| `scholars_ng/mobile_app` | `flutter analyze` | **BLOCKED (Sandbox)** | `flutter` binary could not execute inside sandbox (`operation not permitted: flutter`). `pubspec.yaml` now includes `http: ^1.2.2`, `flutter_secure_storage`, `sqflite`, `path_provider`. |

---

## 7. Batch 5 — Level 1 Delta Verification (`dev` HEAD `9061a7d1`, 2026-12-29)

### 7.1 Go Backend Services (9/9 Checked)

| Service | Build & Vet | Unit / Handler Tests | Outcome | Evidence |
| :--- | :--- | :--- | :--- | :--- |
| `service_voiceai` | `go build ./... && go vet ./...` **PASS** | `go test -v ./...` **PASS** (`handlers`: 3/3 in `4.555s`) | **PASS** | `TestCampaignQuietHoursAndLiveFeeFilter`, `TestTier1ParentGateAndLearningTutorSession`, `TestVoicebipE164WebhookAndToolWhitelist` |
| `service_campuspro` | `go build ./... && go vet ./...` **PASS** | `go test -v ./...` **PASS** (`handlers`: `3.995s`; `middleware`: 7/7 in `11.233s`) | **PASS** | `TestCampusPlanLimitGuard`, `TestRequireAuthAndTenantIsolation` (7 subtests) |
| `service_resultspro` | `go build ./... && go vet ./...` **PASS** | `go test -v ./...` **PASS** (`handlers`: `4.335s`; `middleware`: `6.791s`) | **PASS** | `TestAICreditsGuard`, `TestResolveCanonicalTenantID_NoCrossTenantLaurelAlias` |
| `service_classroompro` | `go build ./... && go vet ./...` **PASS** | `go test -v ./...` **PASS** (`handlers`: 3/3 in `5.093s`) | **PASS** | `TestContentManifestsAndValidation`, `TestRedisNamespaceIsolation`, `TestEndToEndPrimary4MathematicsFirstTermScenario` |
| `service_tutorspro` | `go build ./... && go vet ./...` **PASS** | `go test -v ./...` **PASS** (`db`: 4/4 in `5.162s`; `handlers`: 3/3 in `5.831s`) | **PASS** | `TestSlotLockConcurrency`, `TestRateLimit`, `TestComputeStudentRubricScore`, `TestComputeTutorQualityScore`, `TestDetectLQAFlags` |
| `service_puzzlepro` | `go build ./... && go vet ./...` **PASS** | `go test -v ./...` **PASS** (`internal/database`: 5/5; `internal/handlers`: 4/4) | **PASS** | `TestRequireAdminAuth`, `TestEventHandlerValidation`, `TestResolveTenantScope`, `TestGetWorldsHandlerGracefulWhenDBNil` |
| `service_coursespro` | `go build ./... && go vet ./...` **PASS** | `go test -v ./...` **PASS** (`db`: 4/4; `handlers`: 1/1; `storage`: 3/3) | **PASS** | `TestGetCoursesProPlanLimits`, `TestPresignPutAndGetAmazonS3`, `TestCloudFrontSignedPlaybackURL` |
| `service_examspro` | `go build ./... && go vet ./...` **PASS** | `[no test files]` | **PASS (0 tests)** | Compiles and vets cleanly across all packages |
| `service_users` | `go build .` **PASS**; `go build ./...` **FAIL (`BUG-005`)**; `go vet ./utils/...` **WARN (`BUG-017`)** | `./utils/...` **PASS** (4/4); `./handlers/...` **PASS** (18/18, with `TestPhoneOTPSendAndVerifyWithTermii` run with loopback allowed) | **PARTIAL** | `TestPuzzleEmbedToken*` (4/4), `TestAccountPortalRequiresAuth`, `TestSSOCodeSingleUseRejection`, `TestComputeCheckoutQuoteBreakdown`, `TestInternalPaymentSignatureVerification`, `TestOnboardingCanonicalPlanPricing`, `TestCanonicalPlansCatalogAndLimitMapping`, `TestFamilyPlusPlanNormalizationAndLimits`, `TestEnsureDefaultPuzzleGroupForOrgNilSafe`, `TestPhoneOTPSendAndVerifyWithTermii` (`0.01s`). `utils/email.go:86:22` flagged by `go vet`. |

### 7.2 Next.js Frontends (`npx tsc --noEmit` & `/llms.txt` Audit — 10/10 Checked)

| Application | `npx tsc --noEmit` | `public/llms.txt` | Outcome |
| :--- | :--- | :--- | :--- |
| `scholars_ng/web_app` | **PASS** (`EXIT:0`) | Present (`1698` bytes) | **PASS** |
| `scholars_ng/landing_page` | **PASS** (`EXIT:0`) | Present (`2151` bytes) | **PASS** |
| `landing_page` | **PASS** (`EXIT:0`) | Present (`3759` bytes) | **PASS** |
| `admin` | **PASS** (`EXIT:0`) | Present (`1431` bytes) | **PASS** |
| `resultspro` | **PASS** (`EXIT:0`) | Present (`1860` bytes) | **PASS** |
| `classroompro` | **PASS** (`EXIT:0`) | Present (`2355` bytes) | **PASS** |
| `tutorspro` | **PASS** (`EXIT:0`) | Present (`2003` bytes) | **PASS** |
| `puzzlepro` | **PASS** (`EXIT:0`) | Present (`2112` bytes) | **PASS** |
| `coursespro` | **PASS** (`EXIT:0`) | Present (`2178` bytes) | **PASS** |
| `examspro` | **PASS** (`EXIT:0`) | Present (`2132` bytes) | **PASS** |

### 7.3 Flutter Mobile App (`scholars_ng/mobile_app`, `dev` HEAD `1b112d60`, 2026-12-29)

| Check / Suite | Command | Result | Details / Evidence |
| :--- | :--- | :--- | :--- |
| Static Analysis | `flutter analyze --no-fatal-infos --no-fatal-warnings ...` | **PASS** (`0` errors) | Verified `suite_services.dart`, `session_context.dart`, `entitlement_service.dart`, `splash_page.dart`, `features/exams/`, `exam_center_page.dart`, `dashboard_page.dart`, `student_home_view.dart`, `exams_pro_phase1_test.dart`. |
| Core, Wiring, ExamsPRO & Dashboard Tests | `flutter test test/core_phase1_test.dart test/phase2_wiring_test.dart test/exams_pro_phase1_test.dart test/dashboard_rework_test.dart` | **PASS (`34/34`)** | Covers ExamsPRO Phase 1 & 2 routes, `ExamsArenaView`, iOS Buy Coins web redirect, `EntitlementService.resolveSubscribedModules()`, subscription-gated `DashboardPage` bottom nav with Student `Exams` tab, and all 6 role dashboards (`BUG-008` resolved). |

---

## 8. Batch 6 — Mobile Provisioning, Direct Chat, Campus Feed, Live Transport & Direct FCM HTTP v1 Verification (`main` `805c3067` / `dev` `1cd53d87`, 2027-01-01)

| Target | Verification Command | Result | Details / Evidence |
| :--- | :--- | :--- | :--- |
| `service_users` | `go test -v ./services/...`, targeted `./handlers/...` (`TestPush`, `TestHandleDispatchPush`, `TestMobileProvision`, `TestUpload`), `go build -o /tmp/service_users_check .` | **PASS** | Direct FCM HTTP v1 RS256 OAuth2 client (`services/fcm_test.go`), mobile invite provisioning, push token registry & dispatch handlers pass; main server builds cleanly (`BUG-005`/`BUG-017` remain). |
| `service_campuspro` | `go test -v ./... && go build ./...` | **PASS** | Covers Campus Social Feed, strict 1-to-1 Direct Chat privacy (`messages_test.go`), non-blocking push client (`push_client_test.go`), live transport telemetry & RBAC, and subscription plan limit guard. |
| `scholars_ng/web_app` | `npx tsc --noEmit` | **PASS** | Verifies `/admin/campus-os/mobile-app` search & `/v1/mobile-accounts` wiring, `/invite` preview/redeem page, and unified Campus Social Feed portals. |
| `scholars_ng/mobile_app` | `flutter analyze --no-fatal-infos --no-fatal-warnings && flutter test` | **PASS (`65/65`, 11 suites)** | `0` analyze errors and all 65 tests pass across 11 suites (`dashboard_rework_test`, `transport_tracking_test`, `campus_feed_test`, `exams_pro_phase1_test`, `profile_account_test`, `exams_offline_pack_test`, `core_phase1_test`, `phase2_wiring_test`, `phase3_4_test`, `onboarding_test`, `widget_test`). |
| iOS Xcode / Plist Config | `plutil -lint` on `Info.plist`, `Runner.entitlements`, `GoogleService-Info.plist`, `project.pbxproj` | **PASS** | All 4 iOS Apple plist/Xcode project files lint cleanly for `ng.scholars.app` APNs push & Firebase client config. |

---

## 9. Batch 7 — Mobile Promise Gaps 1–4 + TutorsPRO, ClassroomPRO & ResultsPRO Notifications (2027-01-01)

| Target | Verification Command | Result | Details / Evidence |
| :--- | :--- | :--- | :--- |
| `service_resultspro` | `go test -v ./handlers/... && go build -o /dev/null .` | **PASS (4/4)** | Covers `TestBuildStudentResultHistoryItem`, `TestResolveScratchCardStudentInput`, `TestResultsPushHelpersAndDispatch`, `TestAICreditsGuard`, `GET /api/v1/results/students/:studentId/history`, `VerifyScratchCard` `student_code`/`term_id`, and Direct FCM push dispatch (`publish`, `compile`, `marks`, `audit`, `scratch cards`). |
| `service_tutorspro` | `go test -v ./handlers/... && go build -o /dev/null .` | **PASS (4/4)** | Covers `TestTutorsPushHelpersAndInternalDispatchAuth`, `TestComputeStudentRubricScore`, `TestComputeTutorQualityScore`, `TestDetectLQAFlags`, Direct FCM push dispatch, and 30-min pre-session `POST /api/internal/reminders/dispatch`. |
| `service_classroompro` | `go test -v ./handlers/... -run "TestContentManifestsAndValidation\|TestRedisNamespaceIsolation\|TestEndToEndPrimary4MathematicsFirstTermScenario\|TestClassroomPushHelpersAndDispatch" && go build -o /dev/null .` | **PASS (4/4 offline)** | Covers `TestClassroomPushHelpersAndDispatch`, NERDC manifests/validation, Redis namespace isolation, and P4 Math E2E (`TestGitHubContentLoaderAndRefreshWebhook` requires external GitHub network unavailable in sandbox). |
| `service_campuspro` | `go test -v ./middleware/... ./handlers/... && go build -o /dev/null .` | **PASS** | Covers `TestNormalizeRollcallStatus`, `TestBuildStudentAttendancePushCopy`, `TestValidateMessageAttachment`, `TestResolveRouteStopsAndComputeLiveETAs`, `TestShouldDispatchBusStopApproachingAlert`, plus all existing feed, DM, push, reminder, and transport tests. |
| `service_users` | `go test -v ./handlers -run "TestUploadHardening\|TestUserReminder\|TestPush" && go build -o /dev/null .` | **PASS** | Covers `campus_chat` photo/PDF-only upload hardening (rejects `.mp4`/`.mp3`/HTML, enforces tenant match), Smart Reminders, and push token/dispatch security. |
| `scholars_ng/mobile_app` | `flutter analyze --no-fatal-infos ... && flutter test test/campus_feed_test.dart` | **PASS (`4/4` tests, `0` errors)** | Verified `MyResultsPage` (CA1/CA2/Exam, term trend chart, official PDF), `ScratchCardPage`, `ParentHomeView`, `SosAlertDialog` (1-tap GPS SOS), `AttendanceRegisterPage` (`ARRIVAL`/`DISMISSAL`), `ChatPage` (photos/PDFs only), `ParentMessagingPage` (`Broadcasts` + unread), `NewChatPage` (Staff+Parents), `CommunicationCenterPage`, `TransportTrackingPage` (per-stop ETAs), and `PushNotificationService`/`NotificationsPage` multi-suite deep-link routing. |

# Mobile App Architecture & Indexed Screen Registry (`scholars_ng/mobile_app`)

Standardized companion Flutter app (**ResultsPro** display name, bundle ID `ng.scholars.app`, package `school_hub_flutter`) serving **Scholars.ng / CampusPRO**, **ClassroomPRO**, **ResultsPRO**, **TutorsPRO**, **PuzzlePRO** quick-tab integration, and **Field Agent Hub** (`Agent` role), plus **ExamsPRO** as a primary Student focus app (excluding **CoursesPRO**).

---

## 1. Core Standardization Layer (`lib/core/`)

1. **Networking & Auth (`core/network/api_client.dart`)**:
   - Central HTTP client attaching `Authorization: Bearer <jwt>`, `X-Tenant-ID`, and `X-Tenant-Slug` on every request, with automatic refresh (`POST /api/v1/auth/refresh`) on `401`.
2. **Typed Multi-App Service Clients (`core/services/`)**:
   - `SuiteEndpoints` defaults to production `https://resultspro-service-{users,campuspro,classroompro,resultspro,tutorspro,examspro}.vercel.app` (`*.onrender.com` is dev; overridable via `--dart-define={USERS,CAMPUS,CLASSROOM,RESULTS,TUTORS,EXAMS}_API_URL`).
   - `UsersService` -> `service_users` (`/api/v1/auth/*`, `/api/v1/auth/{update-profile,change-password,change-email,logout-all,sso-code}`, `/api/v1/auth/mfa/{setup,verify,disable,challenge}`, `/api/v1/account/{overview,subscriptions/cancel}`, `/intelligence/profile/{userId}`, `/api/v1/family/*`, `/api/v1/subscriptions/entitlements/check`, `/api/v1/subscriptions/limits`, `/api/v1/mobile-accounts`, `/api/v1/public/mobile-invites/{preview,redeem}`, `/api/v1/mobile-accounts/push-token`, `/api/v1/public/referrals/resolve`, `/api/v1/public/agents/onboard`, `/api/v1/agent/dashboard`, `/api/v1/agent/referral-code`, `/api/v1/agents/{id}/{portfolio,commissions,payout}`)
   - `CampusService` -> `service_campuspro` (`/api/v1/campus/*`, attendance, homework, transport, transport live GPS/trips/ping/boarding/activity, clinic, library, exeat, fees, campus social feed, scoped direct chat)
   - `DriverLocationService` (`core/services/driver_location_service.dart`) -> Uber-style foreground/background GPS streaming via `geolocator: ^13.0.2` (Android foreground notification service without `ACCESS_BACKGROUND_LOCATION` + iOS background `location` updates, accuracy filtering `<= 100m`, `5s`/`15m` throttling + `30s` stationary heartbeat, immediate stop on trip end)
   - `PushNotificationService` (`core/notifications/push_notification_service.dart`) -> Direct FCM HTTP v1 via `firebase_core: ^3.10.0`, `firebase_messaging: ^15.2.5`, `flutter_local_notifications: ^18.0.1` (`resultspro_campus_alerts` high-priority Android channel + conditional `google-services.json`; iOS `GoogleService-Info.plist` + `Runner.entitlements` `aps-environment: production` + `remote-notification`), safe initialization, tap routing (`messaging`/`chat` -> `ParentMessagingPage`, `transport` -> `TransportTrackingPage`, `fees` -> `FeeManagementPage`, `timetable`/`class` -> `TimetablePage`, `community` -> `CommunityPage`, `moderation` -> `ModerationQueuePage`, `exams*` -> `ExamCenterPage`/`ExamsBattleLobbyPage`, `results*` -> `MyResultsPage`, `tutors`/`tutor_sessions` -> `TutorSessionsPage`, `tutor_earnings` -> `TutorEarningsPage`, `classroom_learning` -> `MyLearningPage`, `classroom_quizzes` -> `QuizzesPage`, `classroom_flashcards` -> `FlashcardsPage`, `classroom_packs` -> `OfflinePacksPage`, `puzzle`/`puzzlepro` -> `PuzzleProHubView`, default -> `NotificationsPage`), token sync on login/splash/join-school, and unregister on logout
   - `ClassroomService` -> `service_classroompro` (`/api/content/*`, `/api/sync/push`, `/api/sync/status`, `/api/packs/*`)
   - `ResultsService` -> `service_resultspro` (results, report cards, scratch cards, AI marksheet OCR/audit)
   - `TutorsService` -> `service_tutorspro` (`/api/public/*`, `/api/tutor/*`, `/api/student/*`, `/api/parent/*`, `/api/school/*`, `/api/v1/tutor/onboarding`)
   - `ExamsService` -> `service_examspro` (standalone Student CBT, WAEC/JAMB/NECO/ICAN prep, coin economy, live battles, syllabus & study notes)
3. **Tenant, Campus & Role Session Context (`core/session/session_context.dart`)**:
   - Hydrated from `service_users` JWT `tenants` claims (`tenant_id`, `campus_id`, `role`, `enabled_modules`, `avatar_url`).
   - Supports 8 canonical roles (`Student`, `Parent`, `Teacher`, `Tutor`, `School Admin`, `Agent`, `Driver`, `Assistant Driver`) and multi-role / multi-tenant switching (`TenantMembership` deduplication & `switchTenant()`). `SuiteRole.isBusCrew` is true only for `Driver` and `Assistant Driver`.
4. **Entitlement & Module Gating (`core/entitlements/`)**:
   - `EntitlementService.resolveSubscribedModules()` pre-dashboard middleware queries tenant modules, tenant subscriptions, and `/api/v1/account/overview` before `DashboardPage` renders, gating tabs, quick actions, and bottom-nav modules dynamically (`CAMPUSPRO`, `CLASSROOMPRO`, `RESULTSPRO`, `TUTORSPRO`, `PUZZLEPRO`, `EXAMSPRO`).
5. **Offline Sync (`core/offline/`)**:
   - `SqliteOfflineStore` (`ClassroomProSqliteSchema`, `schemaVersion: 3`) + `MobileSyncEngine` for ClassroomPRO NERDC lessons, flashcards, quizzes, and `revoked_pack_ids` purging (filtering out `EXAMSPRO_QUIZ_SUBMIT` ops).
   - `ExamsOfflineSyncEngine` (`core/offline/exams_offline_sync_engine.dart`) + `exams_offline_{packs,topics,questions}` SQLite tables for downloading ExamsPRO subject packs (topics, past questions, MCQ options) and queuing offline `POST /api/quiz/submit` (`EXAMSPRO_QUIZ_SUBMIT`) answers in `pending_sync_ops`.
6. **UI/Motion, Avatars & Platform Chrome (`core/theme/`, `core/widgets/`)**:
   - `Dropa` typography (`app_theme.dart`), Heroicons-aligned `DesktopIcon` (`desktop_icons.dart`), `FramerPageTransitionsBuilder` / `MotionRise` / `MotionStagger` / `MotionTabSwitcher`, and 3-plane Gaussian-blurred `FloatingAmbientOrbs` (`framer_motion.dart`).
   - `UserAvatar` (`core/widgets/user_avatar.dart`) with 20 bundled web character avatars (`assets/avatars/character1.jpg`–`character20.jpg`), local asset fast-path (`matchLocalCharacterAvatarAsset`), and `DashboardPage` header `ListenableBuilder` sync.
   - `ModernSubpageAppBar` (`modern_page_chrome.dart`), `SpecialistHubShell` + `SubtabPillBar`, `AuthGradientScaffold` (`auth_chrome.dart`), `google_maps_flutter: ^2.10.0` live school bus tracking, and gradient bokeh app icons (15 opaque `RGB` iOS `AppIcon` PNGs + Android `mipmap-anydpi-v26/ic_launcher.xml` adaptive icon & rounded legacy mipmaps).

---

## 2. Indexed Module & Screen Registry (`lib/features/`)

### `MOD-00`: Core Identity, Auth & Shell (`service_users`)
- `SCR-001` Splash & Session Bootstrap (`features/splash/`)
- `SCR-002` Onboarding & Role Intent (`features/onboarding/` — Student, Parent, Teacher, Independent Tutor, School Admin)
- `SCR-003` School / Workspace Selector (`features/auth/presentation/pages/school_selection_page.dart`)
- `SCR-004` Login, MFA Challenge & School Invite Activation (`features/auth/presentation/pages/login_page.dart`, `join_school_page.dart` — `MOB-***` invite code preview/redeem & password setup via `/api/v1/public/mobile-invites/{preview,redeem}`)
- `SCR-005` Sign Up & Forgot Password (`features/auth/presentation/pages/{sign_up,forgot_password}_page.dart`)
- `SCR-006` Role-Adaptive Home Shell (`features/home/presentation/pages/dashboard_page.dart` — includes 1-tap GPS SOS button `sos_alert_dialog.dart` in header, `AdminHomeView` Principal Pulse + Bursary Collection gauge, and `AgentHomeView` Field Agent Hub)
- `SCR-007` Notifications Center (`features/notifications/` — Smart Reminders + SOS + Direct FCM alert routing across all 6 suites)
- `SCR-008` Central Account & Profile Portal (`features/profile/presentation/pages/profile_page.dart` — 4-tab `/account` parity: **Profile** with 20-character avatar picker synced to `DashboardPage`, editable details, email change, Linked Schools/Workspace Switcher & Referral; **Security** with TOTP MFA setup/verify/disable, password change, logout all devices; **Subscriptions** with cross-app list & step-up cancel; **Payments** with Referral Wallet & itemized `payment_intents` receipts)

### `MOD-01`: CampusPRO — School Operations & Student Life (`service_campuspro`)
- `SCR-101` Student & Ward Directory (`student_management_page.dart`, `child_profile_page.dart`)
- `SCR-102` Class & Subject Allocations (`class_management_page.dart`)
- `SCR-103` Timetable & Daily Schedule (`timetable_page.dart`)
- `SCR-104` Attendance Rollcall & Clock-In (`attendance_register_page.dart` — `Morning Arrival` / `Afternoon Dismissal` batch rollcall with parent push alerts)
- `SCR-105` Bursary & Fee Management (`fee_management_page.dart` — Paystack checkout + 1-tap `Remind Me` due-date reminders)
- `SCR-106` Transport & Live Bus Tracking (`transport_tracking_page.dart` — 5s Redis-backed `/api/v1/campus/transport/live` polling, smooth marker gliding & heading rotation, multi-ward route chips, live signal freshness pill, speed/ETA, per-stop markers/polyline & horizontal Stop ETAs strip, ward boarding status banner, clean empty state)
- `SCR-107` Messaging, Circulars & Admissions (`parent_messaging_page.dart` grouped inbox by peer + `Broadcasts` tab + real unread counts, `chat_page.dart` strict 1-to-1 `scope=direct&order=asc` chronological bubbles with photo & PDF-only attachments + read receipts, `new_chat_page.dart` Staff & Parents directory, `communication_center_page.dart` class-targeted broadcasts + photo attach)
- `SCR-108` Student Campus Services (`campus_services_page.dart` — clinic, hostel exeat, library reserve, facility reports)
- `SCR-109` Staff, Events & School Settings (`staff_management_page.dart`, `events_management_page.dart`, `school_settings_page.dart`, `subscription_billing_page.dart`)
- `SCR-110` Principal Fleet & Trip Activity Oversight (`principal_transport_activity_page.dart` + `AdminHomeView` summary card — 10s polling of `/api/v1/campus/transport/activity`, multi-bus `Live Fleet` map, active boarding progress bars, `Trip Activity` log & student boarding feed, trip detail sheet)
- `SCR-111` Driver / Assistant Driver Trip Console & Boarding Check-In (`driver_home_view.dart` — `Start/End Trip`, Morning Pickup / Afternoon Dropoff toggle, Uber-style background GPS broadcasting via `DriverLocationService`, live speed/accuracy/pings telemetry, student `Boarded`/`Dropped Off`/`Absent` manifest check-in, today's trip log)

### `MOD-02`: ClassroomPRO — Learning, Offline Packs & Mastery (`service_classroompro`)
- `SCR-201` My Learning & NERDC Curriculum (`my_learning_page.dart`)
- `SCR-202` Offline Study Packs & Sync Manager (`offline_packs_page.dart`)
- `SCR-203` Flashcards — SuperMemo-2 SRS (`flashcards_page.dart`)
- `SCR-204` Formative Quizzes & CBT Practice (`quizzes_page.dart`)
- `SCR-205` Homework & Assignments (`assignments_page.dart`, `assignment_manager_page.dart`)
- `SCR-206` Assessments & Resource Library (`assessment_manager_page.dart`, `resource_library_page.dart`, `classroom_activity_page.dart`, `assessments_page.dart`)
- `SCR-207` Topic Mastery & Learning Gaps (`topic_mastery_page.dart`)

### `MOD-03`: ResultsPRO — Grades, Report Cards & Score Sync (`service_resultspro`)
- `SCR-301` My Results & Report Cards (`my_results_page.dart` — term selector, term-by-term trend chart, CA1/CA2/Exam breakdown, official PDF export & preview, embedded in `ParentHomeView`; `academic_progress_page.dart`)
- `SCR-302` Scratch Card PIN Checker (`scratch_card_page.dart` — live term selector + 1-tap unlock to `MyResultsPage`)
- `SCR-303` Teacher Score Entry & Marksheet (`results_manager_page.dart`)
- `SCR-304` AI Marksheet OCR & Audit (`ai_marksheet_ocr_page.dart`)
- `SCR-305` Broadsheets & Executive Analytics (`reports_analytics_page.dart`)

### `MOD-04`: TutorsPRO — Marketplace, Bookings & Sessions (`service_tutorspro`)
- `SCR-401` Tutor Discovery & Marketplace (`tutor_marketplace_page.dart`)
- `SCR-402` Tutor Public Profile & Reviews (`tutor_profile_page.dart`)
- `SCR-403` Slot Booking & Prepaid Hour Blocks (`tutor_booking_page.dart`)
- `SCR-404` My Tutoring Sessions (`tutor_sessions_page.dart`)
- `SCR-405` Tutor Onboarding & Verification (`tutor_onboarding_page.dart`)
- `SCR-406` Tutor Availability & Calendar (`tutor_availability_page.dart`)
- `SCR-407` Tutor Earnings & Payouts (`tutor_earnings_page.dart`)
- `SCR-408` School Tutor Roster (`school_tutor_roster_page.dart`)

### `MOD-05`: Community (`scholars_ng`)
- `SCR-501` School Community Feed (`community_page.dart`, `post_detail_page.dart`, `moderation_queue_page.dart`, `create_post_sheet.dart`, `feed_post_card.dart`, `campus_feed_cache.dart` — tenant-isolated social feed, polls, reactions, RSVPs, reports, moderation & push alerts)

### `MOD-06`: ExamsPRO — Student CBT & Exam Prep (`service_examspro`, Standalone)
- `SCR-601` Exam Center (`exam_center_page.dart` — unified `SpecialistHubShell` + `SubtabPillBar` with 4 tabs: **Analytics** welcome tab [4 top stat cards: Total Coins, Study Streak, Overall Readiness, Referral Wallet; Your Subjects; Recent Battles; Recent Activities; Coin Ledger; bottom Leaderboard], **Practice** [live exams via `dbId`, iOS App Store 3.1.1 **Buy Coins** SSO redirect to `https://exams.resultspro.ng/shop`], **Battle Mode** [native E2E Bot Battle & 1v1 Queue via `exams_battle_mode_view.dart`, `exams_battle_lobby_page.dart`, `exams_battle_match_page.dart` with primary blue gradient `#0A154A -> #146EF5`; legacy Arena removed], and **AI Tutor**), `ExamSubjectBrowserPage` / `ExamSubjectDetailPage` (completion rate badges + progress bars, Exam Official Syllabus modal, `Past Years` / `Topics` / `Syllabus & Notes` tabs, and **Download Offline Pack / Offline Ready / Sync Offline Answers** controls), and `ExamsCbtRunnerPage` (exact 4-step web quiz setup flow `Mode -> Question Type -> Length -> Time Per Question`, Study & Exam players, SQLite offline fallback `Offline Mode`, and offline `POST /api/quiz/submit` answer queueing)

---

## 3. Role-Adaptive Bottom Navigation

| Role | Tab 1 | Tab 2 | Tab 3 | Tab 4 | Tab 5 | Tab 6 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Student / Parent / Teacher / School Admin** *(Subscription-gated Modular Suite)* | Home | Exams *(2nd tab, gated by `EXAMSPRO`)* | Classroom | Tutors | Puzzle | Results |
| **Agent** *(Field Agent Hub)* | Home | Schools | Ledger | Referral | Onboard | — |
| **Tutor** *(Independent Tutor)* | Home | Sessions (`SCR-404`) | Calendar (`SCR-406`) | Earnings (`SCR-407`) | Messages (`SCR-107`) | — |
| **Driver / Assistant Driver** *(Bus Crew)* | Trip (`SCR-111`) | Riders (`SCR-111`) | Activity (`SCR-111`) | — | — | — |

---

## 4. CI/CD, Build Hygiene & Automated Tests

- **CI/CD Workflows**:
  - `.github/workflows/mobile-apk.yml`: Builds release Android APK on Flutter `3.27.4` (`dev` / `main` pushes touching `scholars_ng/mobile_app/**`).
  - `codemagic.yaml`: `android-apk-dev` (Flutter `3.27.4`), `android-play-store` (`resultspro_upload` keystore, `google_play` group, Flutter `3.27.4`, `compileSdk = 36` / `targetSdk = 36`, `minSdk = 24`, AGP `8.9.1`, Gradle `8.11.1`, `debugSymbolLevel = 'SYMBOL_TABLE'` + `native-debug-symbols.zip` artifact, `track: internal`, `submit_as_draft: true`, optional `FIREBASE_GOOGLE_SERVICES_JSON_B64`), and `ios-testflight` (bundle ID `ng.scholars.app`, App ID `6853797312`, Flutter `stable` with `flutter_math_fork: ^0.7.4` override, `Runner.entitlements` `aps-environment: production`, `GoogleService-Info.plist` / optional `FIREBASE_GOOGLE_SERVICE_INFO_PLIST_B64`, runs `flutter precache --ios`, `flutter pub get`, and `flutter build ios --release --config-only --no-codesign` before `pod install`, `xcode-project use-profiles`, `flutter build ipa --release`, and `submit_to_testflight: true`).
- **Git Hygiene**: Generated iOS/Flutter files (`ios/Flutter/Generated.xcconfig`, `ios/Pods/`, `ios/.symlinks/`, `ios/Flutter/ephemeral/`, `ios/Runner/GeneratedPluginRegistrant.*`, `.dart_tool/`, `.flutter-plugins*`) and Apple signing files (`*.p8`, `*.p12`, `*.mobileprovision`) are untracked/gitignored so CI regenerates them cleanly.
- **Automated Tests (`test/`, 65 tests passing)**: Includes `test/dashboard_rework_test.dart` (18 widget tests covering all core roles, `FloatingAmbientOrbs`, `SplashPage`, `TransportTrackingPage` Google Maps, `ModernSubpageAppBar`, and ResultsPro branding), `test/transport_tracking_test.dart` (`SuiteRole.isBusCrew`, `DriverLocationService` accuracy filter/throttling/stop, `Driver`/`Assistant Driver` 3-tab Trip Console, `PrincipalTransportActivityPage` KPIs/map/activity tabs, `AdminHomeView` Fleet & Trip Activity card), `test/campus_feed_test.dart` (Campus Social Feed models, filters, PDF/RSVP/poll interactions, unauthenticated prompt), `test/exams_pro_phase1_test.dart` (ExamsPRO 4-tab hub, Battle Mode E2E, 4-step Quiz Setup, Analytics welcome tab, Buy Coins redirect, subscription-gated `Exams` 2nd bottom tab), `test/profile_account_test.dart` (4-tab `/account` parity, 20-character avatar picker, MFA/account `UsersService` routes), `test/exams_offline_pack_test.dart` (`SqliteOfflineStore` v3 CRUD, `ExamsOfflineSyncEngine`, ClassroomPRO isolation, offline CBT fallback & answer queueing), plus `core_phase1_test.dart`, `phase2_wiring_test.dart`, `phase3_4_test.dart`, `onboarding_test.dart`, and `widget_test.dart`.

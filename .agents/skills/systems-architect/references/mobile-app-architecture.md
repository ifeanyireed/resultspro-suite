# Mobile App Architecture & Indexed Screen Registry (`scholars_ng/mobile_app`)

Standardized companion Flutter app (**ResultsPro** display name, bundle ID `ng.scholars.app`, package `school_hub_flutter`) serving **Scholars.ng / CampusPRO**, **ClassroomPRO**, **ResultsPRO**, **TutorsPRO**, **PuzzlePRO** quick-tab integration, and **Field Agent Hub** (`Agent` role), plus **ExamsPRO** as a primary Student focus app (excluding **CoursesPRO**).

---

## 1. Core Standardization Layer (`lib/core/`)

1. **Networking & Auth (`core/network/api_client.dart`)**:
   - Central HTTP client attaching `Authorization: Bearer <jwt>`, `X-Tenant-ID`, and `X-Tenant-Slug` on every request, with automatic refresh (`POST /api/v1/auth/refresh`) on `401`.
2. **Typed Multi-App Service Clients (`core/services/`)**:
   - `UsersService` -> `service_users` (`/api/v1/auth/*`, `/intelligence/profile/{userId}`, `/api/v1/family/*`, `/api/v1/subscriptions/entitlements/check`, `/api/v1/subscriptions/limits`, `/api/v1/public/referrals/resolve`, `/api/v1/public/agents/onboard`, `/api/v1/agent/dashboard`, `/api/v1/agent/referral-code`, `/api/v1/agents/{id}/{portfolio,commissions,payout}`)
   - `CampusService` -> `service_campuspro` (`/api/v1/campus/*`, attendance, homework, transport, clinic, library, exeat, fees)
   - `ClassroomService` -> `service_classroompro` (`/api/content/*`, `/api/sync/push`, `/api/sync/status`, `/api/packs/*`)
   - `ResultsService` -> `service_resultspro` (results, report cards, scratch cards, AI marksheet OCR/audit)
   - `TutorsService` -> `service_tutorspro` (`/api/public/*`, `/api/tutor/*`, `/api/student/*`, `/api/parent/*`, `/api/school/*`, `/api/v1/tutor/onboarding`)
   - `ExamsService` -> `service_examspro` (standalone Student CBT, WAEC/JAMB/NECO/ICAN prep, coin economy, live battles)
3. **Tenant, Campus & Role Session Context (`core/session/session_context.dart`)**:
   - Hydrated from `service_users` JWT `tenants` claims (`tenant_id`, `campus_id`, `role`, `enabled_modules`).
   - Supports 6 canonical roles (`Student`, `Parent`, `Teacher`, `Tutor`, `School Admin`, `Agent`) and multi-role / multi-tenant switching (e.g., `Teacher` + `Independent Tutor`, or `Parent` across multiple schools).
4. **Entitlement & Module Gating (`core/entitlements/`)**:
   - Gates tabs, quick actions, and routes dynamically via `tenants.enabled_modules` and `GET /api/v1/subscriptions/entitlements/check`.
5. **Offline Sync (`core/offline/`)**:
   - `MobileSyncEngine` + `SqliteOfflineStore` (`ClassroomProSqliteSchema`) for offline NERDC lessons, flashcards, quizzes, and `revoked_pack_ids` purging.
6. **UI/Motion & Platform Chrome (`core/theme/`, `core/widgets/`)**:
   - `Dropa` typography (`app_theme.dart`), Heroicons-aligned `DesktopIcon` (`desktop_icons.dart`), `FramerPageTransitionsBuilder` / `MotionRise` / `MotionStagger` / `MotionTabSwitcher`, and 3-plane Gaussian-blurred `FloatingAmbientOrbs` (`framer_motion.dart`).
   - `ModernSubpageAppBar` (`modern_page_chrome.dart`), `AuthGradientScaffold` (`auth_chrome.dart`), `google_maps_flutter: ^2.10.0` live school bus tracking, and gradient bokeh app icons (15 opaque `RGB` iOS `AppIcon` PNGs + Android `mipmap-anydpi-v26/ic_launcher.xml` adaptive icon & rounded legacy mipmaps).

---

## 2. Indexed Module & Screen Registry (`lib/features/`)

### `MOD-00`: Core Identity, Auth & Shell (`service_users`)
- `SCR-001` Splash & Session Bootstrap (`features/splash/`)
- `SCR-002` Onboarding & Role Intent (`features/onboarding/` — Student, Parent, Teacher, Independent Tutor, School Admin)
- `SCR-003` School / Workspace Selector (`features/auth/presentation/pages/school_selection_page.dart`)
- `SCR-004` Login & MFA Challenge (`features/auth/presentation/pages/login_page.dart`)
- `SCR-005` Sign Up & Forgot Password (`features/auth/presentation/pages/{sign_up,forgot_password}_page.dart`)
- `SCR-006` Role-Adaptive Home Shell (`features/home/presentation/pages/dashboard_page.dart` — includes `AdminHomeView` Principal Pulse + Bursary Collection gauge and `AgentHomeView` Field Agent Hub)
- `SCR-007` Notifications Center (`features/notifications/`)
- `SCR-008` Profile & Tenant Switcher (`features/profile/`)

### `MOD-01`: CampusPRO — School Operations & Student Life (`service_campuspro`)
- `SCR-101` Student & Ward Directory (`student_management_page.dart`, `child_profile_page.dart`)
- `SCR-102` Class & Subject Allocations (`class_management_page.dart`)
- `SCR-103` Timetable & Daily Schedule (`timetable_page.dart`)
- `SCR-104` Attendance Rollcall & Clock-In (`attendance_register_page.dart`)
- `SCR-105` Bursary & Fee Management (`fee_management_page.dart`)
- `SCR-106` Transport & Bus Tracking (`transport_tracking_page.dart`)
- `SCR-107` Messaging, Circulars & Admissions (`parent_messaging_page.dart`, `chat_page.dart`, `new_chat_page.dart`, `communication_center_page.dart`)
- `SCR-108` Student Campus Services (`campus_services_page.dart` — clinic, hostel exeat, library reserve, facility reports)
- `SCR-109` Staff, Events & School Settings (`staff_management_page.dart`, `events_management_page.dart`, `school_settings_page.dart`, `subscription_billing_page.dart`)

### `MOD-02`: ClassroomPRO — Learning, Offline Packs & Mastery (`service_classroompro`)
- `SCR-201` My Learning & NERDC Curriculum (`my_learning_page.dart`)
- `SCR-202` Offline Study Packs & Sync Manager (`offline_packs_page.dart`)
- `SCR-203` Flashcards — SuperMemo-2 SRS (`flashcards_page.dart`)
- `SCR-204` Formative Quizzes & CBT Practice (`quizzes_page.dart`)
- `SCR-205` Homework & Assignments (`assignments_page.dart`, `assignment_manager_page.dart`)
- `SCR-206` Assessments & Resource Library (`assessment_manager_page.dart`, `resource_library_page.dart`, `classroom_activity_page.dart`, `assessments_page.dart`)
- `SCR-207` Topic Mastery & Learning Gaps (`topic_mastery_page.dart`)

### `MOD-03`: ResultsPRO — Grades, Report Cards & Score Sync (`service_resultspro`)
- `SCR-301` My Results & Report Cards (`my_results_page.dart`, `academic_progress_page.dart`)
- `SCR-302` Scratch Card PIN Checker (`scratch_card_page.dart`)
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
- `SCR-501` School Community Feed (`community_page.dart`)

### `MOD-06`: ExamsPRO — Student CBT & Exam Prep (`service_examspro`, Standalone)
- `SCR-601` Exam Center, CBT & Live Battles (`exam_center_page.dart`)

---

## 3. Role-Adaptive Bottom Navigation (5 Tabs)

| Role | Tab 1 | Tab 2 | Tab 3 | Tab 4 | Tab 5 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Student / Parent / Teacher / School Admin** *(Modular Suite)* | Home | Classroom | Tutors | Puzzle | Results |
| **Agent** *(Field Agent Hub)* | Home | Schools | Ledger | Referral | Onboard |
| **Tutor** *(Independent Tutor)* | Home | Sessions (`SCR-404`) | Calendar (`SCR-406`) | Earnings (`SCR-407`) | Messages (`SCR-107`) |

---

## 4. CI/CD, Build Hygiene & Automated Tests

- **CI/CD Workflows**:
  - `.github/workflows/mobile-apk.yml`: Builds release Android APK on Flutter `3.27.4` (`dev` / `main` pushes touching `scholars_ng/mobile_app/**`).
  - `codemagic.yaml`: `android-apk-dev` (Flutter `3.27.4`) and `ios-testflight` (bundle ID `ng.scholars.app`, Flutter `stable`, runs `flutter precache --ios`, `flutter pub get`, and `flutter build ios --release --config-only --no-codesign` before `pod install`, `xcode-project use-profiles`, `flutter build ipa --release`, and `submit_to_testflight: true`).
- **Git Hygiene**: Generated iOS/Flutter files (`ios/Flutter/Generated.xcconfig`, `ios/Pods/`, `ios/.symlinks/`, `ios/Flutter/ephemeral/`, `ios/Runner/GeneratedPluginRegistrant.*`, `.dart_tool/`, `.flutter-plugins*`) and Apple signing files (`*.p8`, `*.p12`, `*.mobileprovision`) are untracked/gitignored so CI regenerates them cleanly.
- **Automated Tests (`test/`)**: Includes `test/dashboard_rework_test.dart` (18 widget tests covering all 6 roles, `FloatingAmbientOrbs`, `SplashPage`, `TransportTrackingPage` Google Maps, `ModernSubpageAppBar`, and ResultsPro branding), plus `core_phase1_test.dart`, `phase2_wiring_test.dart`, `phase3_4_test.dart`, `onboarding_test.dart`, and `widget_test.dart`.

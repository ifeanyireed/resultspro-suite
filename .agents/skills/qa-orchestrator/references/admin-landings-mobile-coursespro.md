# Admin Command, Landing Pages, Mobile App & Standalone CoursesPRO — Test Playbook

Exhaustive QA specification for **Admin / Agent / Support** (`admin/` + `service_users/`), **Marketing Landing Pages** (`landing_page/` & `scholars_ng/landing_page/`), **Flutter Mobile App** (`scholars_ng/mobile_app/`), and **Standalone CoursesPRO** (`coursespro/` + `service_coursespro/`).

---

## Part A: Admin Command, Agent & Support Portal (`admin/` + `service_users/`)

### 1. Auth, Role Redirects & Next.js API Routes
- **Auth:** `/login` (`POST /api/v1/auth/admin-login`), single-flight 401 refresh (`POST /api/v1/auth/refresh`), role-based layout redirects (`agent` -> `/agent/dashboard`, `support` -> `/support/dashboard`, `super-admin`/`platform-admin` -> `/overview`).
- **Next.js API Routes:** `POST /api/upload` (Cloudinary), `GET/POST /api/vercel/domain` (DNS propagation + Vercel v9/v6 check), `GET/POST /api/webinars` (proxies `service_campuspro`).

### 2. SuperAdmin Command Center (`admin/src/app/(dashboard)/*`)
- `/overview`: KPIs, pending school verifications, agent payout queue (`GET /api/v1/admin/{stats,payouts}`, `GET /api/v1/tenants`).
- `/users`: Search/filter, toggle status, delete (`GET /api/v1/users`, `PATCH /api/v1/users/{id}/status`, `DELETE /api/v1/users/{id}`).
- `/subscriptions`: 5 canonical auto-seeded plans (`FREE`, `FAMILY PLUS`, `SCHOOL PRO`, `ENTERPRISE`, `ACADEMY`), plan CRUD (`GET/POST /api/v1/billing/plans`, `PUT/DELETE .../plans/{id}`, `POST /api/v1/admin/plans/seed?reset=true`).
- `/invoices`: `Invoices` + `Discount Links` tabs (`GET /api/v1/admin/invoices`, `/api/v1/billing/invoices/tenant/{id}`, `/api/v1/billing/discount-links`).
- `/demos`: Pipeline table + slide-over modal + status/notes update (`GET /api/v1/admin/demo-bookings`, `PUT .../status`).
- `/webinars`: Filter (`ALL`, `REGISTERED`, `ATTENDED`, `CERTIFICATE_DISPATCHED`), preview & single/batch certificate dispatch (`GET/POST /api/webinars`).
- `/agents`: 4 tabs (`AgentsListTab`, `ReferralsTab`, `AssignmentsTab`, `PayoutsTab`), approve/reject/mark-paid payouts (`PUT /api/v1/agents/payouts/{id}`).
- `/support`: Support overview & active tickets (`GET /api/v1/support/admin/tickets`).
- `/settings`: 2 tabs (`GlobalConfigTab`, `ReferralsTab`).
- `/cms/blog` (5 tabs: `posts`, `categories`, `tags`, `comments`, `subscribers`) + `/cms/blog/create` (full CRUD + bulk delete).
- `/cms/emails`: 4 tabs (`campaigns`, `lists`, `subscribers`, `inbox`) via `/api/v1/admin/notifications/*`.

### 3. Product Operations, CampusOS Mirror, School, Agent & Support Portals
- **Product Ops (`/(dashboard)/`):** `/scholars_ng` (4 tabs + module toggles), `/resultspro` (2 tabs + scratch card gen), `/classroompro` (5 tabs + gamification), `/tutorspro` (4 tabs), `/exampro` (10 tabs hitting `service_examspro`), `/coursespro/tenants` (academy provisioning, logo upload, Vercel custom domain DNS check, payment mode).
- **Admin CampusOS 7-Pillar Mirror (`/admin/campus-os/*`):** Tenant selector + `service_campuspro` live status across 25 routes: `academic/{overview,classes,timetable,homework}`, `staff`, `admissions/{overview,inquiries}`, `finance/{overview,fees,invoices}`, `library/{catalog,loans}`, `logistics/{transport,hostel,procurement}`, `communications/{notices,messages,mobile-accounts}`.
- **Agent Portal (`/agent/*`):** `/agent/dashboard`, `/leads`, `/store`, `/ledger` (`GET /api/v1/agents/{id}/commissions`, `POST /api/v1/agents/{id}/payout`), `/settings`, `/help`. Enforce `agent` RBAC & anti-IDOR.
- **Support Staff Portal (`/support/*`):** `/support/dashboard` (online/offline toggle), `/tickets`, `/tickets/[id]` (reply + status), `/chat` (`WS /api/v1/support/ws`, `/chat/sessions`, `/chat/history`), `/kb`, `/kb/new`, `/kb/[id]`. *(QA Gap: sidebar links to `/support/settings` and `/support/help` 404 — no page files exist.)*
- **School Command Center (`/school/*`):** 8 tabs (`/school`, `/students`, `/teachers`, `/results`, `/tutors`, `/classes`, `/analytics`, `/settings`).

### 4. `service_users` 10-Group API Verification
1. Health (`/health`, `/api/health`)
2. Central Auth & Account (`/api/v1/auth/{signup,login,admin-login,refresh,logout,logout-all,introspect,me,sso-code,sso-exchange,google,microsoft,send-phone-otp,verify-phone-otp,verify-email,forgot-password,reset-password,change-password,change-email}`, `/auth/mfa/{setup,verify,disable,challenge}`, `/api/v1/account/{overview,subscriptions/cancel}`)
3. Users & Profiles (`/intelligence/profile/{id}`, `/api/v1/users/profiles/bulk`, `/api/v1/users{,/{id}}`)
4. Tenants & Admin (`/api/public/tenant/resolve`, `/api/v1/admin/{stats,payouts,plans,invoices,agents}`, `/api/v1/tenants/{id}/{hierarchy,update,provision-dva,branding,custom-domain,verify,roles,sessions,classes,subjects}`)
5. Family & Academics Graph (`/api/v1/family/*`, `/api/v1/{sessions,terms,classes,sections,subjects,curriculums,enrollments,assignments}`)
6. Subscriptions, AI Credits, Voice Wallets, Entitlements, Central Checkout & Paystack (`/api/v1/subscriptions/{limits,entitlements/check,ai-credits/consume,voice/{wallet,check,consume,topup},packs/checkout}`, `/api/v1/billing/*`, `/api/v1/admin/plans/seed`, `/api/v1/checkout/{quote,sessions,sessions/{reference},sessions/{reference}/verify}`, `/api/v1/admin/payments/{intents,{reference}/refund,{reference}/retry-fulfillment}`, `/api/v1/payments/{initialize,verify}`, `/api/webhooks/paystack`)
7. Agents, Blog CMS & Support (`GET /api/v1/public/referrals/resolve`, `POST /api/v1/public/agents/onboard`, `PUT /api/v1/agent/referral-code`, `/api/v1/agent/dashboard`, `/api/v1/agents/{id}/*`, `/api/v1/cms/blog/*`, `/api/v1/support/*`; seeded `agent@scholars.ng` & independent `tutor@scholars.ng` with `Password123!`)
8. PuzzlePRO Orgs/Players & Demo Bookings (`/api/v1/{organisations,centres,groups,player/*,embed/*,public/demo-booking,admin/demo-bookings}`)
9. CampusPRO Tenant-Isolated Mirror (`/api/v1/campus/*`)
10. Notifications & Popups (`/api/v1/{notifs/*,notifications/*,admin/notifications/*}`)

---

## Part B: Marketing Landing Pages (`landing_page/` & `scholars_ng/landing_page/`)

### 1. Main Suite Marketing Site (`landing_page/`, `https://resultspro.ng`)
- **Home, Editorial, Account Portal & Ads:** `/`, `/sample-home`, `/about`, `/careers`, `/ican`, `/contact`, `/support`, `/privacy`, `/terms`, `/account` (4-tab Central Account, MFA, Subscriptions & Receipts portal with single-use `?sso_code=` handoff & allowlisted `return_to`), `/checkout/callback` (`src/lib/centralCheckout.ts`), plus global **`FloatingChat`** (`WS /api/v1/support/ws`). Verify `/llms.txt` (`public/llms.txt`, HTTP `200 OK` `text/plain` without auth redirect) across all 10 `resultspro-suite` frontend apps (`landing_page`, `scholars_ng/landing_page`, `scholars_ng/web_app`, `resultspro`, `classroompro`, `tutorspro`, `puzzlepro`, `examspro`, `coursespro`, `admin`).
- **8 Product Showcases:** `/campuspro` (`CampusProModulesGrid` — 20-module searchable, 5-category filterable showcase + deep-dive drawer), `/resultspro`, `/classroompro`, `/examspro`, `/coursespro`, `/tutorspro`, `/puzzlepro` (documents **White-Label iFrame Embed for School Portals** with `https://games.resultspro.ng/schools` CTAs), `/scholars_ng`.
- **Pricing (`/pricing`):** Dual interactive tables — `PricingSection` (`School`, `Family`, `Academy`, `Agent` with the 5 canonical plans + Pay-As-You-Go Add-Ons callout) & `ProductPricingSection`, fed by `GET /api/v1/billing/plans`.
- **Unified Onboarding (`@landing/*`):** `/onboard`, `/onboard/school` (8 steps + Termii SMS OTP + real `POST /api/v1/checkout/sessions` for `SCHOOL_PRO`/`ENTERPRISE`), `/onboard/parent` (6 steps + real `POST /api/v1/checkout/sessions` for `FAMILY_PLUS`), `/onboard/teacher` (4 steps), `/onboard/agent` (5 steps, free).
- **Blog (`/blog`, `/blog/[slug]`):** Category/search, Markdown + LaTeX, view counter, comments, newsletter subscribe.
- **Newsletter Subscribe/Unsubscribe (`/subscribe`, `/unsubscribe`):** *(QA Gap: calls `POST /api/subscribe` and `POST /api/unsubscribe` which do not exist in `landing_page/src/app/api/`.)*

### 2. Scholars.ng Landing Page (`scholars_ng/landing_page/`, `https://scholars.ng`)
- **Home (`/`):** `CampusProShowcase` (5 tabs: `Command Center`, `Rosters & Attendance`, `Bursary & Payroll`, `Unified Messaging`, `Voice AI Assistants`), `MobileAppSection`, `PricingSection` (Term vs Session 20%-off toggle + **Interactive Bursary Surplus / ROI Calculator**).
- **Smart School Webinar (`/smart_school`, `/smart-school`):** Countdown timer, multi-select pain points, `POST /api/webinar-register` -> `POST /api/public/campus/webinar/register` -> instant `SSW-XXXXXX` ticket + Zoom/WhatsApp card.
- **Support & Legal:** `/support`, `/privacy`, `/terms`.

---

## Part C: Flutter Mobile App (`scholars_ng/mobile_app/`)

### 1. Core Infrastructure (`lib/core/`), Branding & Platforms
- **Platforms, Branding & Native Plugins:** **ResultsPro** display name (`ng.scholars.app`), `ios/`, `android/`, and `web/`; native plugins `google_maps_flutter: ^2.10.0`, `image_picker: ^1.1.2`, and `url_launcher: ^6.3.1` in `pubspec.yaml`; gradient bokeh app icons (15 opaque `RGB` iOS `AppIcon` PNGs + Android `mipmap-anydpi-v26/ic_launcher.xml` adaptive icon & rounded legacy mipmaps).
- **Theme, Icons & Motion:** `Dropa` font (`app_theme.dart`), Heroicons-aligned `DesktopIcon` (`desktop_icons.dart`), `FramerPageTransitionsBuilder` / `MotionRise` / `MotionStagger` / `MotionTabSwitcher`, 3-plane Gaussian-blurred `FloatingAmbientOrbs` (`framer_motion.dart`), and `ModernSubpageAppBar` (`modern_page_chrome.dart`).
- **`SessionContext` (`lib/core/session/session_context.dart`):** `FlutterSecureStorage` persistence + auto-bootstrap on `SplashPage`, `TenantMembership` multi-tenant deduplication & `switchTenant()`, `email`, `parseEnabledModules()` (handling both `List` and JSON-encoded `String`), `entitlementsHydrated` flag, 6 roles (`Student`, `Parent`, `Teacher`, `Tutor`, `School Admin`, `Agent`), and `hasModule` gating (`CAMPUSPRO`, `CLASSROOMPRO`, `RESULTSPRO`, `TUTORSPRO`, `PUZZLEPRO`, `EXAMSPRO`).
- **`EntitlementService` (`lib/core/entitlements/entitlement_service.dart`):** Pre-dashboard middleware `resolveSubscribedModules()` (queries `GET /api/v1/tenants/:id`, `GET /api/v1/subscriptions/tenant/:id`, and `GET /api/v1/account/overview` before `DashboardPage` renders), `refreshTenantModules()`, and `checkModuleEntitlement()` (`GET /api/v1/subscriptions/entitlements/check`).
- **`api_client.dart` + `suite_services.dart`:** `SuiteEndpoints` (`--dart-define={USERS,CAMPUS,CLASSROOM,RESULTS,TUTORS,EXAMS}_API_URL` overrides defaulting to production), 6 typed clients (`users`, `campus`, `classroom`, `results`, `tutors`, `exams`) aligned to verified routes (`/api/v1/campus/{attendance/rollcall,fees,transport,timetable,homework,messages,notices,security}`, `/api/v1/cards/verify`, `/api/v1/results/{instances,scores,ocr/extract}`, `/api/exams`, `/api/user/dashboard`, `/api/v1/checkout/sessions`), with configurable auto-401 refresh (`POST /api/v1/auth/refresh`).
- **`SqliteOfflineStore` & `MobileSyncEngine` (`lib/core/offline/`):** `SqliteOfflineStore` (`sqflite` v2, real SQL CRUD across 6 tables + disk `.webp` assets with in-memory fallback on Web/headless tests) + authenticated `MobileSyncEngine` (`GET /api/content/packages/:id`, `POST /api/sync/push` idempotent `operation_id`, `GET /api/sync/status` + `syncStatusAndPruneRevoked()`).

### 2. Complete Screen Registry (`MOD-00`–`MOD-06`, All Reachable — 0 Orphans)
- **`MOD-00` Auth & Shell:** `splash_page` (auto session restore + `resolveSubscribedModules()` middleware + synchronized carousel feature tips + `FloatingAmbientOrbs`, routes straight to `login_page`), `login_page` (`EMAIL` + TOTP MFA challenge `POST /api/v1/auth/mfa/challenge` + `PHONE` SMS OTP `send-phone-otp`/`verify-phone-otp` + unverified email verify CTA), `sign_up_page` (track selector: `Join School`, `Parent`, `Create School`, `Tutor`, `Learner` + school lookup + phone OTP + referral), `verify_email_page` (`POST /api/v1/auth/verify-email` + track routing), `school_onboarding_page` (3-step `POST /api/v1/tenants` wizard), `parent_onboarding_page` (`POST /api/v1/family/relationships` ward linking), `join_school_page`, `forgot_password_page`, `dashboard_page` (subscription-gated Modular Suite bottom nav for Student/Parent/Teacher/School Admin — including Student **`Exams`** tab when `EXAMSPRO` is subscribed — plus pre-dashboard `resolveSubscribedModules()` verification gate; dedicated 5-tab nav for `Agent` & `Tutor`, live `SessionContext.fullName`, header `CommunityPage` icon, Student **Future Skills & Enrichment** quick-access strip), `notifications_page` (live notifications + **Emergency SOS** `POST /api/v1/campus/security` + persisted **Smart Reminders**), `community_page` (live `/api/v1/campus/notices` + category filters), `profile_page` (live email/tenant + **Switch Workspace / Role** bottom sheet + **Join Another School** / **Create a School Portal** + `settings_modals.dart`), `child_profile_page`.
- **`MOD-01`–`MOD-03` & `MOD-06` Student:** `my_learning_page` (live `/api/dashboard/subjects` + `/api/notes` reader), `offline_packs_page` (`SCR-202` real `MobileSyncEngine`/`SqliteOfflineStore` download/sync/purge), `flashcards_page` (`SCR-203` live `/api/flashcards` + SM-2 via `POST /api/flashcards/review`), `quizzes_page` (`SCR-204` multi-question + `recordOfflineQuizAttempt` sync), `topic_mastery_page` (`SCR-207` live `/api/learning-gaps/student/:id` + `<65%` pre-filtered jump to `TutorMarketplacePage(initialSubject: ...)`), `timetable_page` (`SCR-103` live `/api/v1/campus/timetable`), `campus_services_page` (`SCR-108` 4 live modals: exeat, clinic, library, facility), `my_results_page` (live results + subject bar chart), `scratch_card_page` (`SCR-302` term selector + `POST /api/v1/cards/verify` + summary), `assignments_page` (live `/api/v1/campus/homework`), `exam_center_page` (`SCR-601` 5-tab ExamsPRO Hub: `Practice`, `AI Tutor`, `Analytics`, `Leaderboard`, `Arena` + `ExamSubjectBrowserPage`, `ExamsCbtRunnerPage`, `ExamsArenaView` Bot/1v1 Queue/Tournaments/Live Quiz Rooms, and iOS App Store 3.1.1 **Buy Coins** SSO redirect to `https://exams.resultspro.ng/shop`), plus all 6 enrichment screens linked on Dashboard (`leaderboards_page`, `achievements_page`, `ai_lab_page`, `coding_academy_page`, `competitions_page`, `projects_portfolio_page`).
- **Teacher:** `class_management_page` (live `/api/v1/campus/classes`), `attendance_register_page` (live roster `getStudents()`, dynamic count, AppBar + Save button -> `POST /api/v1/campus/attendance/rollcall`), `assignment_manager_page`, `assessment_manager_page`, `results_manager_page` (live `/api/v1/results/instances` + **Enter Scores** -> `POST /api/v1/results/scores`), `ai_marksheet_ocr_page` (`SCR-304` `ImagePicker` camera/gallery -> `POST /api/v1/results/ocr/extract` -> inline row edit -> human approval -> `RESULTSPRO_OCR_MARKSHEET` sync), `resource_library_page`.
- **Parent:** `fee_management_page` (live `/api/v1/campus/fees` + `POST /api/v1/checkout/sessions` + `url_launcher` Paystack + `/verify`), `transport_tracking_page` (Lagos defaults + live `/api/v1/campus/transport`), `parent_messaging_page` (live `/api/v1/campus/messages`, category filters, `NewChatPage` FAB), `chat_page` (live `POST /api/v1/campus/messages`), `new_chat_page` (live `/api/v1/campus/staff` search), `academic_progress_page`, `assessments_page`, `classroom_activity_page`, `future_skills_page`.
- **School Admin & Field Agent:** `admin_home_view` (Principal Pulse + Bursary Collection gauge), `agent_home_view` (Field Agent Hub — `Schools`, `Ledger`, `Referral`, `Onboard` tabs + `/api/v1/agent/{dashboard,referral-code}`), `student_management_page`, `staff_management_page` (live `/api/v1/campus/staff`), `reports_analytics_page` (live result cycles & class avg KPIs), `communication_center_page`, `events_management_page`, `subscription_billing_page` (live `/api/v1/subscriptions/tenant/:id` plan/usage/status + active/disabled module indicators), `school_settings_page`.
- **`MOD-04` TutorsPRO (`SCR-401`–`SCR-408`):** `tutor_marketplace_page` (`initialSubject` support), `tutor_profile_page`, `tutor_booking_page` (`url_launcher` checkout handoff), `tutor_sessions_page` (`url_launcher` classroom join), `tutor_availability_page`, `tutor_earnings_page`, `tutor_onboarding_page`, `school_tutor_roster_page`.

### 3. Automated Tests (`test/`) & CI/CD
- **7 Test Suites (incl. 18 tests in `test/dashboard_rework_test.dart`):** `test/dashboard_rework_test.dart` (all 6 roles incl. Agent/Principal Pulse, `FloatingAmbientOrbs`, `SplashPage`, Google Maps `TransportTrackingPage`, `ModernSubpageAppBar`, ResultsPro branding), `test/exams_pro_phase1_test.dart` (ExamsPRO 5-tab hub, Arena, Buy Coins redirect, dynamic subscription-gated bottom nav & `Exams` tab), `test/core_phase1_test.dart`, `test/phase2_wiring_test.dart`, `test/phase3_4_test.dart`, `test/onboarding_test.dart`, and `test/widget_test.dart`.
- **CI/CD:** `.github/workflows/mobile-apk.yml` (Android APK on Flutter `3.27.4`) and `codemagic.yaml` (`android-apk-dev` + `ios-testflight` for `ng.scholars.app` on Flutter `stable`).

---

## Part D: Standalone CoursesPRO (`coursespro/` + `service_coursespro/`) & ExamsPRO Boundary

- **Boundary Rule:** `coursespro` and `examspro` are **excluded from the CampusPRO integration matrix** and integrate only with `service_users` (HS256 `JWT_SECRET`, `/api/public/tenant/resolve`, quotas, Paystack billing).
- **Canonical Guide & Port Note:** `coursespro/COURSESPRO_TESTING_GUIDE.html` (local dev runs on `:4008`; guide references `:3006`).
- **Additional Flows Beyond the HTML Guide (Must Also Test):**
  1. **Root `(platform)` Funnel (12 pages):** `/`, `/pricing` (`app_module=CoursesPRO`), `/the-standard`, `/login`, `/signup`, `/verify-email`, `/apply`, `/apply/mentor`, `/onboarding` (`POST /api/v1/tenants`), `/onboarding/{plan,orientation}`, `/portfolio/[username]`.
  2. **Student BuilderOS Gaps:** `/dashboard/courses`, `/dashboard/calendar` (RSVP `POST /api/student/events/:id/rsvp`), `UnenrolledDashboardView`, `/dashboard/journey/[moduleId]` Tier-1 protected video/audio playback (`GET /api/media/:assetId/playback` 30-min signed URL, moving watermark + `MutationObserver`).
  3. **Next.js API Routes:** `GET /api/{audio-proxy,html-proxy,pdf-proxy}`, `POST /api/upload`, `GET/POST /api/vercel/domain`.
  4. **Full `service_coursespro` Endpoints Not in Guide Section 9:**
     - Public: `/api/public/{cohorts,cohorts/:id,portfolio/:username,showcase,mentor/apply,store,store/:id}`
     - Admin CRUD: `/api/admin/{programs,stages,modules,quizzes,cohorts,cohort_resources,cohort_events,enrollments,students,mentors,mentor-applications,achievements,settings,store}`
     - Media & Storage Quotas: `POST /api/admin/media/{presign,:id/confirm}`, `DELETE /api/admin/media/:id`, `GET /api/admin/media/usage`, `GET /api/media/:assetId/playback`
     - AI Quiz Gen: `POST /api/ai/modules/:moduleId/generate-quiz`, `POST /api/admin/ai/generate-quiz-preview`
     - Student Billing/Events/WS: `/api/student/{dashboard/summary,enroll/confirm,billing/*,mentors,projects,classroom/session,resources,events,certificates,store}`, `GET /api/classroom/ws`, `POST /api/internal/enrollments/payment-callback`, `POST /api/internal/payments/settled`.

---

## Part E: Central Payment & Checkout Engine (`service_users`)

- **Models & Unified Webhook:** `service_users` (`models/checkout.go`, `handlers/checkout.go`, `services/checkout_engine.go`) persists `payment_intents`, `payment_outbox_events`, and `payment_ledger_entries`. `POST /api/webhooks/paystack` (`handlers/platform_payments.go`) handles `payment_intents` fast-path + BYO tenant Paystack HMAC-SHA512 verification + legacy fallback.
- **Shared Checkout API (`service_users`):**
  1. `POST /api/v1/checkout/quote`: Verify server-side calculation (base, discount code, 7.5% VAT, Paystack fee cap ₦2,000) without trusting client `amount`.
  2. `POST /api/v1/checkout/sessions`: Verify idempotency (`idempotency_key` returns existing `pending` session), `platform`/`tenant_subaccount`/`tenant_byo` settlement routing (fail-closed when `byo_paystack` lacks a tenant secret key), `pay_with_wallet` referral-wallet deduction, and ₦0 free bypass. `puzzlepro` `initializePlanCheckout`, `coursespro` (`PlanForm.tsx`, `(platform)/onboarding/plan`, `[tenant]/dashboard`), and `examspro` (`shop/page.tsx`, `shop/verify/page.tsx`) all route through `/api/v1/checkout/sessions` & `/verify` (with legacy fallback on 404).
  3. `GET /api/v1/checkout/sessions/{reference}` & `POST /api/v1/checkout/sessions/{reference}/verify`: Verify idempotent settlement (`FinalizePaymentIntent` `SELECT ... FOR UPDATE`) even when racing with `POST /api/webhooks/paystack`.
  4. **Outbox & Specialist Receivers:** Verify `payment_outbox_events` (`StartPaymentOutboxWorker`) dispatches signed (`X-Internal-Payment-Signature` HMAC-SHA256 / `X-Internal-Secret`) `POST /api/internal/payments/settled` to `service_campuspro`, `service_classroompro`, `service_tutorspro`, and `service_coursespro` with retries.
  5. **Admin Finance:** Verify `GET /api/v1/admin/payments/intents`, `POST /api/v1/admin/payments/{reference}/refund`, and `POST /api/v1/admin/payments/{reference}/retry-fulfillment`.
- **Shared Frontend Callback:** `landing_page` `/checkout/callback?reference=...&return_to=...` renders verified breakdown, fulfillment status, and return link.
- **Canonical Plan Seeding & Hard Limit Enforcement:** `service_users` auto-seeds the 5 canonical plans (`FREE`, `FAMILY PLUS`, `SCHOOL PRO`, `ENTERPRISE`, `ACADEMY`) on startup (`EnsureDefaultPlansSeeded`), counts students/teachers across `user_tenant_roles` and `campus_class_students`/`campus_staff`, `service_campuspro` enforces `402 PLAN_LIMIT_EXCEEDED` on branches/students/teachers, and `service_resultspro` enforces `402 AI_CREDITS_EXHAUSTED` on OCR/Audit/Comments/Intelligence.

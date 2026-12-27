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
- `/subscriptions`: 10 app module tabs / 33 canonical auto-seeded plans (`scholars_ng`, `CampusPRO`, `ResultsPRO`, `ExamsPRO`, `ClassroomPRO`, `TutorsPRO`, `CoursesPRO`, `PuzzlePRO`, `FamilyHub`, `AgentNetwork`), plan CRUD (`GET/POST /api/v1/billing/plans`, `PUT/DELETE .../plans/{id}`, `POST /api/v1/admin/plans/seed`).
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
7. Agents, Blog CMS & Support (`/api/v1/agent/dashboard`, `/api/v1/agents/{id}/*`, `/api/v1/cms/blog/*`, `/api/v1/support/*`)
8. PuzzlePRO Orgs/Players & Demo Bookings (`/api/v1/{organisations,centres,groups,player/*,embed/*,public/demo-booking,admin/demo-bookings}`)
9. CampusPRO Tenant-Isolated Mirror (`/api/v1/campus/*`)
10. Notifications & Popups (`/api/v1/{notifs/*,notifications/*,admin/notifications/*}`)

---

## Part B: Marketing Landing Pages (`landing_page/` & `scholars_ng/landing_page/`)

### 1. Main Suite Marketing Site (`landing_page/`, `https://resultspro.ng`)
- **Home, Editorial, Account Portal & Ads:** `/`, `/sample-home`, `/about`, `/careers`, `/ican`, `/contact`, `/support`, `/privacy`, `/terms`, `/account` (4-tab Central Account, MFA, Subscriptions & Receipts portal with single-use `?sso_code=` handoff & allowlisted `return_to`), `/checkout/callback` (`src/lib/centralCheckout.ts`), plus global **`FloatingChat`** (`WS /api/v1/support/ws`). Verify `/llms.txt` (`public/llms.txt`, HTTP `200 OK` `text/plain` without auth redirect) across all 10 `resultspro-suite` frontend apps (`landing_page`, `scholars_ng/landing_page`, `scholars_ng/web_app`, `resultspro`, `classroompro`, `tutorspro`, `puzzlepro`, `examspro`, `coursespro`, `admin`).
- **8 Product Showcases:** `/campuspro` (`CampusProModulesGrid` — 20-module searchable, 5-category filterable showcase + deep-dive drawer), `/resultspro`, `/classroompro`, `/examspro`, `/coursespro`, `/tutorspro`, `/puzzlepro` (documents **White-Label iFrame Embed for School Portals** with `https://games.resultspro.ng/schools` CTAs), `/scholars_ng`.
- **Pricing (`/pricing`):** Dual interactive tables — `PricingSection` (`School`, `Family`, `Agent` + billing toggle) & `ProductPricingSection` (7 product tabs; PuzzlePRO `SCHOOL STARTER` & `SCHOOL PRO` list `'White-Label iFrame Embed for School Portal'` and `'Ad-Free Student Coding Studio'`) fed by `GET /api/v1/billing/plans`.
- **Enterprise Demo (`/demo`):** 5-step wizard (`DemoBookingFlow`) -> `POST /api/demo` -> `POST /api/v1/public/demo-booking` -> generates `DEMO-RP-XXXX`.
- **Unified Onboarding (`@landing/*`):** `/onboard`, `/onboard/school` (8 steps + Termii SMS OTP + real `POST /api/v1/checkout/sessions` for paid `BASIC`/`PRO` plans), `/onboard/parent` (6 steps + real `POST /api/v1/checkout/sessions` for paid `BASIC`/`PRO`/`PREMIUM` plans), `/onboard/teacher` (4 steps), `/onboard/agent` (5 steps).
- **Blog (`/blog`, `/blog/[slug]`):** Category/search, Markdown + LaTeX, view counter, comments, newsletter subscribe.
- **Newsletter Subscribe/Unsubscribe (`/subscribe`, `/unsubscribe`):** *(QA Gap: calls `POST /api/subscribe` and `POST /api/unsubscribe` which do not exist in `landing_page/src/app/api/`.)*

### 2. Scholars.ng Landing Page (`scholars_ng/landing_page/`, `https://scholars.ng`)
- **Home (`/`):** `CampusProShowcase` (5 tabs: `Command Center`, `Rosters & Attendance`, `Bursary & Payroll`, `Unified Messaging`, `Voice AI Assistants`), `MobileAppSection`, `PricingSection` (Term vs Session 20%-off toggle + **Interactive Bursary Surplus / ROI Calculator**).
- **Smart School Webinar (`/smart_school`, `/smart-school`):** Countdown timer, multi-select pain points, `POST /api/webinar-register` -> `POST /api/public/campus/webinar/register` -> instant `SSW-XXXXXX` ticket + Zoom/WhatsApp card.
- **Support & Legal:** `/support`, `/privacy`, `/terms`.

---

## Part C: Flutter Mobile App (`scholars_ng/mobile_app/`)

### 1. Core Infrastructure (`lib/core/`)
- `SessionContext`: `FlutterSecureStorage` persistence, 5 roles (`Student`, `Parent`, `Teacher`, `Tutor`, `School Admin`), `hasModule` gating (`CAMPUSPRO`, `CLASSROOMPRO`, `RESULTSPRO`, `TUTORSPRO`, `EXAMSPRO`).
- `api_client.dart` + `suite_services.dart`: 6 typed clients (`users`, `campus`, `classroom`, `results`, `tutors`, `exams`) with auto-401 refresh (`POST /api/v1/auth/refresh`).
- `SqliteOfflineStore` (`sqflite` v2, 6 tables + disk `.webp` assets) + `MobileSyncEngine` (`GET /api/content/packages/:id`, `POST /api/sync/push` idempotent `operation_id`, `GET /api/sync/status` + revoked-pack pruning).

### 2. Complete 50-Screen Registry (`MOD-00`–`MOD-06`)
- **`MOD-00` Auth & Shell (12 files):** `splash_page`, `onboarding_page`, `login_page` (`EMAIL`/`PHONE`), `sign_up_page`, `forgot_password_page`, `school_selection_page`, `dashboard_page` (5-tab role-adaptive bottom nav), `notifications_page`, `community_page`, `profile_page` (+ `settings_modals.dart`), `child_profile_page`.
- **`MOD-01`–`MOD-03` & `MOD-06` Student (16 screens):** `my_learning_page`, `offline_packs_page` (`SCR-202`), `flashcards_page` (`SCR-203` SM-2), `quizzes_page` (`SCR-204`), `topic_mastery_page` (`SCR-207` + `<65%` TutorsPRO remediation CTA), `timetable_page` (`SCR-103`), `campus_services_page` (`SCR-108` 4 modals: exeat, clinic, library, facility), `my_results_page`, `scratch_card_page` (`SCR-302` 12-digit PIN), `assignments_page`, `exam_center_page` (`SCR-601` standalone ExamsPRO), `leaderboards_page`, `achievements_page`, `ai_lab_page`, `coding_academy_page`, `competitions_page`, `projects_portfolio_page`.
- **Teacher (7 screens):** `class_management_page`, `attendance_register_page` (`POST /v1/campus/attendance/rollcall`), `assignment_manager_page`, `assessment_manager_page`, `results_manager_page`, `ai_marksheet_ocr_page` (`SCR-304` human approval -> `RESULTSPRO_OCR_MARKSHEET` sync), `resource_library_page`.
- **Parent (9 screens):** `fee_management_page`, `transport_tracking_page`, `parent_messaging_page`, `chat_page`, `new_chat_page`, `academic_progress_page`, `assessments_page`, `classroom_activity_page`, `future_skills_page`.
- **School Admin (7 screens):** `student_management_page`, `staff_management_page`, `reports_analytics_page`, `communication_center_page`, `events_management_page`, `subscription_billing_page` (5-module toggles), `school_settings_page`.
- **`MOD-04` TutorsPRO (8 screens `SCR-401`–`SCR-408`):** `tutor_marketplace_page`, `tutor_profile_page`, `tutor_booking_page`, `tutor_sessions_page`, `tutor_availability_page`, `tutor_earnings_page`, `tutor_onboarding_page`, `school_tutor_roster_page`.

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
- **Canonical Plan Seeding & Hard Limit Enforcement:** `service_users` auto-seeds the 33 canonical plans on startup (`EnsureDefaultPlansSeeded`), counts students/teachers across `user_tenant_roles` and `campus_class_students`/`campus_staff`, `service_campuspro` enforces `402 PLAN_LIMIT_EXCEEDED` on branches/students/teachers, and `service_resultspro` enforces `402 AI_CREDITS_EXHAUSTED` on OCR/Audit/Comments/Intelligence.

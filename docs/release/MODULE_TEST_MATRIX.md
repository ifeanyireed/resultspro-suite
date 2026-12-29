# Scholars.ng / ResultsPRO Suite — Module & Task Progress Tracker

**Last Updated:** 2026-12-29  
**Scope:** All in-scope web apps, `service_voiceai`, `scholars_ng/mobile_app`, and standalone `coursespro` (`examspro` and `coursespro` remain excluded from the CampusPRO integration matrix per developer directive).  
**Playbooks:** See `.agents/skills/qa-orchestrator/references/*.md` for exhaustive sub-tab, modal, and API test steps per module.  
**Status Legend:** `PASSED` | `FAILED` | `BLOCKED` | `PENDING`

---

## Summary Progress

| Application | Modules Covered | Passed | Blocked | Pending |
| :--- | :---: | :---: | :---: | :---: |
| 1. `scholars_ng/web_app` | 30 | 2 | 0 | 28 |
| 2. `scholars_ng/landing_page` | 2 | 0 | 0 | 2 |
| 3. `landing_page` | 4 | 0 | 0 | 4 |
| 4. `resultspro` | 8 | 0 | 0 | 8 |
| 5. `classroompro` | 8 | 0 | 0 | 8 |
| 6. `tutorspro` | 6 | 0 | 0 | 6 |
| 7. `puzzlepro` | 6 | 0 | 0 | 6 |
| 8. `service_voiceai` | 3 | 0 | 0 | 3 |
| 9. `admin` | 8 | 0 | 0 | 8 |
| 10. `scholars_ng/mobile_app` | 8 | 0 | 0 | 8 |
| 11. `coursespro` | 5 | 0 | 0 | 5 |

---

## 1. `scholars_ng/web_app` (`https://*.scholars.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `NG-01` | Public Tenant Site & Resolution | `/`, `/[tenant]`, `/admissions`, `/facilities`, `/news`, `/notices`, `/team` | Resolve school subdomain/custom domain; render tenant branding; return unknown-tenant 404 on invalid subdomain (`FT-001`) | `PASSED` |
| `NG-02` | Auth & Role-to-Portal Guard | `/login`, `/school/login` | Sign in with tenant-scoped credentials; verify JWT session cookie (`POST /api/auth/session`); block cross-role portal access via edge `proxy.ts` (`FT-002`) | `PASSED` |
| `NG-03` | Registration, Recovery & Unified Onboarding | `/register`, `/forgot-password`, `/reset-password`, `/onboard`, `/onboard/{school,teacher,parent,agent}` | Submit forgot-password & reset-password (`/v1/auth/{forgot,reset}-password`); complete 8-step school, 4-step teacher, 5/6-step parent & 5-step agent wizards with Termii SMS OTP; verify `VoiceAdmissionsWidget` on `/[tenant]` | `PENDING` |
| `NG-04` | Admin — Principal Pulse, CampusOS Hub & Multi-Campus Branches | `/admin`, `/admin/pulse`, `/admin/campus-os` | View Principal Pulse KPIs (`/v1/campus/summary`); switch active campus (`scholars_selected_campus_id` + `?campus_id=`); CRUD branches via `CampusBranchModal` (verify `402 PLAN_LIMIT_EXCEEDED` on `POST /v1/campus/branches` when branch cap reached), promote Primary HQ (`is_main: true`), verify 21 module pills & `voice_education` gate | `PENDING` |
| `NG-05` | Admin — Website CMS & Embedded Specialist Containers | `/admin/website`, `/admin/{classrooms,results,tutors,puzzlepro,support}`, `/llms.txt` + legacy redirects | Edit Website CMS across 6 tabs (`hero` + custom domain, `notices`, `facilities`, `news`, `team`, `admissions`) + image upload; verify embedded ClassroomPRO (7 tabs), ResultsPRO (7 tabs), TutorsPRO (5 tabs) & PuzzlePRO (4 tabs incl. live `service_users` analytics + `"Configure White-Label Embed & Plan"` link) + `/llms.txt` + redirects | `PENDING` |
| `NG-06` | Teacher Portal — Dashboard, CampusOS (12 Sub-Tabs) & Specialist Embeds | `/teacher/{dashboard,campus-os,classroom,results,tutors,mentor-console,support}` | Clock in/out & create homework on dashboard; verify all 12 CampusOS tabs (`rollcall`, `timetable`, `homework`, `discipline`, `clinic`, `facilities`, `inventory`, `cocurricular`, `duty`, `hostel`, `library`, `messaging`) + 7 modals; verify embedded ClassroomPRO/ResultsPRO/TutorsPRO & Mentor Console | `PENDING` |
| `NG-07` | Student Portal — Dashboard, CampusOS (13 Sub-Tabs) & Specialist Embeds | `/student/{dashboard,campus-os,classroom,results,results/analytics,exams/progress,tutors,tutors/lessons,future-skills/*,support}` | View Student Pulse; verify all 13 CampusOS tabs + 4 self-service flows (Exeat, Facility Report, Sick-Bay Visit, Library Reserve); verify ClassroomPRO (8 tabs), ResultsPRO (4 tabs + analytics), TutorsPRO (4 tabs + lessons), Future Skills (`tracks`, `puzzle-studio`, `leaderboard`, cohort journey/project) | `PENDING` |
| `NG-08` | Parent Portal — Dashboard, CampusOS (8 Sub-Tabs) & Specialist Embeds | `/parent/{dashboard,campus-os,classroom,results,tutors,future-skills,support}` | Switch wards (`?ward=&subtab=`); verify all 8 CampusOS tabs + 3 modals (Paystack Bursary, Tuck Shop Top-Up, Digital Exeat) + Voice AI Pickup PIN & Opt-Out; verify embedded ClassroomPRO (6 tabs), ResultsPRO (4 tabs), TutorsPRO (3 tabs) & Future Skills (2 tabs) | `PENDING` |
| `NG-09` | CampusPRO — Academic Operations Hub | `/admin/campus-os/academic` (`?subtab=overview,session,classes,subjects,assigned-tutors,timetable`) | Create/activate sessions & terms, edit assessment windows, CRUD calendar events; CRUD classes & arms; CRUD subjects, assign tutors/arms & export CSV; assign tutors to classes; auto-generate, clear & print timetable | `PENDING` |
| `NG-10` | CampusPRO — Attendance & Biometrics | `/admin/campus-os/attendance` (`live`, `staff`, `students`, `biometrics`) | Trigger gate turnstile clock-in/out; edit/delete punch logs; enroll/delete biometric credentials; configure punctuality policy modal; send parent attendance alert; verify Teacher roll-call & Parent/Student logs | `PENDING` |
| `NG-11` | CampusPRO — Staff & Faculty HR | `/admin/campus-os/staff` | Filter staff by cadre/department/status/search; onboard new staff (verify `402 PLAN_LIMIT_EXCEEDED` on `TEACHING` staff when teacher cap reached), edit profile/designation, and remove staff (`/v1/campus/staff`) | `PENDING` |
| `NG-12` | CampusPRO — Students Directory & Roster | `/admin/campus-os/students` | Filter student roster by class/arm/search; enroll student into class arm (verify `402 PLAN_LIMIT_EXCEEDED` when student cap reached) and unenroll student (`/v1/campus/classes/arms/students`) | `PENDING` |
| `NG-13` | CampusPRO — Parents & Guardians CRM | `/admin/campus-os/parents` | Filter guardians; onboard/edit/delete guardian; link & unlink student wards (`/v1/campus/parents/wards`); dispatch PTA broadcast; export Directory CSV | `PENDING` |
| `NG-14` | CampusPRO — Financials & Institutional Bursary | `/admin/campus-os/financials` (`overview`, `structures`, `invoices`, `payments`, `debtors`) | Create/delete fee tariff structures; issue single & bulk class-arm invoices; record payment; verify `service_campuspro` signed `POST /api/internal/payments/settled` fee invoice settlement receiver; print Official Bursary Receipt & Exam Gate Clearance Card; verify Voice AI fee reminder deep link & Parent Paystack flow | `PENDING` |
| `NG-15` | CampusPRO — Library & Media Resource Center | `/admin/campus-os/library` (`catalog`, `circulation`) | Catalog/edit/delete books; issue book loans to student/staff borrowers and process returns; verify Student book reservation (`/v1/campus/student/library-reserve`) | `PENDING` |
| `NG-16` | CampusPRO — Inventory & Procurement | `/admin/campus-os/inventory` (`overview`, `catalog`, `movements`, `procurement`, `vendors`) | CRUD store SKUs; log stock issuances/movements; create/approve/delete Purchase Orders & print PO voucher; register vendors; verify Teacher requisition flow | `PENDING` |
| `NG-17` | CampusPRO — Transportation & Fleet | `/admin/campus-os/transportation` (`routes`, `manifest`) | CRUD bus route corridors; enroll/edit/delete student riders; verify Student & Parent transport GPS/driver details | `PENDING` |
| `NG-18` | CampusPRO — Admissions & Pipeline | `/admin/campus-os/admission` (`overview`, `inquiries`, `applications`, `tours_cbt`, `pipeline`) | Create inquiry; progress stages; schedule tour; record CBT score; issue admission offer & print dossier; enroll student; verify public `/api/public/campus/admissions/apply`, Voice AI link & legacy `/admin/admissions/tours` | `PENDING` |
| `NG-19` | CampusPRO — Messaging & Circulars | `/admin/campus-os/messaging` (`broadcasts`, `compose`, `inbox`) | Compose broadcast with merge tags across PORTAL/SMS/EMAIL/PUSH; view circular modal; reply in 2-way inbox; delete message; verify Teacher/Student/Parent notice visibility | `PENDING` |
| `NG-20` | CampusPRO — Clinic & Infirmary | `/admin/campus-os/clinic` (`overview`, `visits`, `passports`, `medications`) | Record visit, discharge patient & print Clinical Consultation Slip; save Student Medical Passport; administer medication MAR; verify Teacher sick-bay referral & Student appointment booking | `PENDING` |
| `NG-21` | CampusPRO — Hostel & Exeat | `/admin/campus-os/hostel` (`overview`, `allocations`, `exeats`, `rollcalls`) | Allocate bed; request & approve exeat; process gate checkout/checkin & print Digital Exeat Gate Pass; record nightly roll-call; verify Student/Parent exeat requests | `PENDING` |
| `NG-22` | CampusPRO — Security & Gate Safeguarding | `/admin/campus-os/security` (`overview`, `visitors`, `pickups`, `incidents`) | Check-in/check-out visitor & print Visitor Campus Badge; register authorized pickups; report perimeter incidents; verify Parent pickup PIN & QR pass | `PENDING` |
| `NG-23` | CampusPRO — Discipline & Pastoral Care | `/admin/campus-os/discipline` (`overview`, `demerits`, `merits`, `counseling`) | Record demerit infraction & print Disciplinary Notice Voucher; award merit; log confidential pastoral counseling; verify Teacher demerit/merit & Student conduct log | `PENDING` |
| `NG-24` | CampusPRO — Cafeteria & Cashless Tuck Shop | `/admin/campus-os/cafeteria` (`overview`, `wallets`, `pos_sales`, `menus`) | Enroll student cashless wallet; top-up balance; record POS tap checkout; save weekly dining menu; verify Parent wallet top-up & Student RFID ledger | `PENDING` |
| `NG-25` | CampusPRO — Co-Curricular, Clubs & Houses | `/admin/campus-os/co-curricular` (`overview`, `houses`, `clubs`, `fixtures`) | Create school house & award house points; create clubs; schedule sports fixtures & record results; verify Teacher house points & Student standing | `PENDING` |
| `NG-26` | CampusPRO — Facilities & Venue Reservations | `/admin/campus-os/facilities` (`overview`, `venues`, `bookings`, `equipment`) | Register campus venue; create & approve booking; print Facility Reservation Permit; verify Teacher lab/venue booking & Student facility issue report | `PENDING` |
| `NG-27` | CampusPRO — Alumni Relations & Credentials | `/admin/campus-os/alumni` (`overview`, `directory`, `transcripts`, `verifications`) | Register alumnus; request & dispatch transcript + print Transcript Dispatch Clearance; issue cryptographic verification credential | `PENDING` |
| `NG-28` | CampusPRO — Mobile App Accounts & Provisioning | `/admin/campus-os/mobile-app` | Filter by role (`All`, `Parent`, `Teacher`, `Driver`, `Admin`); preview `MOB-*` ID & deep-link; copy & persist mobile invite (`/v1/campus/mobile-accounts`) | `PENDING` |
| `NG-29` | CampusPRO — Voice AI Command Center | `/admin/campus-os/voice-ai` (`agents`, `knowledge`, `campaigns`, `numbers`, `logs`, `billing`) | Seed 5 Scholars templates & run Live Call Simulator; sync CampusPRO KB; create/dispatch WAT-compliant campaign; save masked Voicebip config & E.164 number; inspect logs & top-up voice minutes | `PENDING` |
| `NG-30` | CampusPRO — Webinars, Official Exam Score Sync & Voice Hooks | `service_campuspro` (`/api/v1/campus/webinar/*`, `/exam-scores/*`, `/voice/*`) | Register webinar & dispatch certificate; sync & list `campus_official_exam_scores`; verify `verify-parent`, `school-brief` & `payment-promises` hooks | `PENDING` |

---

## 2. `scholars_ng/landing_page` (`https://scholars.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `LP-01` | Marketing Home, CampusPRO 5-Tab Showcase & ROI Calculator | `/`, `/support`, `/privacy`, `/terms` | Navigate `CampusProShowcase` (5 tabs incl. Voice AI Assistants); toggle Term vs. Full Session pricing & test Bursary Surplus/ROI Calculator (`FT-006` footer/legal already verified) | `PENDING` |
| `LP-02` | Smart School Webinar Registration Funnel | `/smart_school`, `/smart-school` | Verify countdown timer, multi-select pain points & optional fields; submit `/api/webinar-register` -> `service_campuspro` `/api/public/campus/webinar/register`; verify instant `SSW-XXXXXX` ticket | `PENDING` |

---

## 3. `landing_page` (`https://resultspro.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `ML-01` | Main Marketing, 8 Product Showcases, Pricing, Central Account, Checkout Callback & `/llms.txt` | `/`, `/sample-home`, `/about`, `/careers`, `/ican`, `/campuspro`, `/{resultspro,classroompro,examspro,coursespro,tutorspro,puzzlepro,scholars_ng}`, `/pricing`, `/account`, `/checkout/callback`, `/llms.txt` | Filter & inspect `/campuspro` 20-module drawer; test `/pricing` 5-plan `PricingSection` (`School`, `Family`, `Academy`, `Agent` + Pay-As-You-Go Add-Ons) & `ProductPricingSection` backed by `GET /api/v1/billing/plans`; test `/account` 4-tab Central Account/MFA/Subscriptions/Payments portal + `?sso_code=` handoff & allowlisted `return_to`; verify `/checkout/callback` (`centralCheckout.ts`) & `/llms.txt` (`200 OK`) across all 10 `resultspro-suite` frontends | `PENDING` |
| `ML-02` | 5-Step Enterprise Demo Booking & Floating Live Chat | `/demo`, `/contact`, `/support`, `/privacy`, `/terms` | Complete 5-step `DemoBookingFlow` -> `POST /api/demo` -> `POST /api/v1/public/demo-booking` (`DEMO-RP-XXXX`); test global `FloatingChat` (`WS /api/v1/support/ws`) | `PENDING` |
| `ML-03` | Unified Onboarding Hub & 4 Role Wizards | `/onboard`, `/onboard/{school,parent,teacher,agent}`, `/login` | Complete canonical `@landing/*` onboarding wizards (8-step School `FREE`/`SCHOOL_PRO`/`ENTERPRISE`, 6-step Parent `FREE`/`FAMILY_PLUS`, 4-step Teacher, 5-step free Agent) with Termii SMS OTP, real `POST /api/v1/checkout/sessions` & `/login` | `PENDING` |
| `ML-04` | Editorial Blog & Newsletter Subscribe/Opt-Out | `/blog`, `/blog/[slug]`, `/subscribe`, `/unsubscribe` | Filter/search blog, render Markdown + LaTeX, increment view count, post comment & subscribe; audit `/subscribe` & `/unsubscribe` missing `/api/subscribe` route | `PENDING` |

---

## 4. `resultspro` (`https://app.resultspro.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `RP-01` | Public Pages, Auth & Scratch Card Check | `/`, `/about`, `/pricing`, `/schools`, `/contact`, `/support`, `/privacy`, `/terms`, `/login`, `/forgot-password`, `/reset-password`, `/check`, `/onboard/*` | Sign in & verify `service_campuspro` sync (`FT-003`); verify 12-digit PIN on `/check` (SHA-256 lookup, 5-attempt Redis IP rate limit, student lock, 5-use cap, `broadsheet` & `ai-interpreter` tabs); check `/cards/validate` vs `/verify` alignment | `PENDING` |
| `RP-02` | Admin Performance Intelligence & Publishing | `/dashboard`, `/dashboard/admin`, `/dashboard/admin/webinar` | Check AI Results Officer readiness (`GET /officer/readiness`); run NL cross-campus query (`1` AI credit / `402 AI_CREDITS_EXHAUSTED`); compile EOT & publish broadsheet (`POST .../compile`, `PATCH .../publish`) + verify Redis cache invalidation | `PENDING` |
| `RP-03` | Teacher Results & Comments | `/dashboard/teacher`, `/dashboard/teacher/{broadsheet,audit,comments,webinar}` | Enter/edit CA1/CA2/Exam scores (`POST /api/v1/results/scores`); review class broadsheet; run class OCR, audit & teacher remarks | `PENDING` |
| `RP-04` | Parent Results & Assessments | `/dashboard/parent`, `/dashboard/parent/{assessments,report-card}` | Switch wards; view AI Result Interpreter Q&A chips & ClassroomPRO remedial links; inspect assessment stream & print `CompactGradebook` | `PENDING` |
| `RP-05` | Student Report Card & AI Coach | `/dashboard/student`, `/dashboard/student/{report-card,ai-coach}` | View terminal average, class position, distinctions & CampusPRO attendance KPIs; print report card; interact with AI Study Coach | `PENDING` |
| `RP-06` | Admin Marksheet OCR Scanner & CampusPRO Sync | `/dashboard/admin/ocr` | Upload/re-scan handwritten marksheet (`POST /api/v1/results/ocr/extract`, `5` AI credits / `402 AI_CREDITS_EXHAUSTED`); resolve fuzzy matches & duplicate merges; approve rows & commit to `POST /api/v1/campus/exam-scores/sync` | `PENDING` |
| `RP-07` | Admin Pre-Publication AI Audit & Comment Studio | `/dashboard/admin/audit`, `/dashboard/admin/comments` | Run AI Audit (`POST .../audit`, `10` AI credits / `402 AI_CREDITS_EXHAUSTED`) across all 5 anomaly types; batch generate role/tone remarks (`POST /api/v1/results/comments/generate`, `1` AI credit), edit inline & approve | `PENDING` |
| `RP-08` | Official Broadsheet Preview & Scratch Card Batches | `/dashboard/broadsheet`, `/dashboard/scratch-cards` | Preview & print official `CompactGradebook`; generate scratch card batches (1–5,000, `POST /api/v1/cards/generate` vs `/batches` check); inspect `GET /api/v1/cards/{batches,history}` | `PENDING` |

---

## 5. `classroompro` (`https://classroom.resultspro.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `CP-01` | Public, Auth & Onboarding | `/`, `/about`, `/contact`, `/pricing`, `/schools`, `/support`, `/notes`, `/notes/[id]`, `/exams`, `/flashcards`, `/quizzes`, `/syllabus`, `/login`, `/verify-email`, `/forgot-password`, `/reset-password`, `/onboard/*` | Browse public syllabus/notes/quizzes/flashcards; sign in (email/OAuth/2FA MFA); test `/forgot-password` -> `/reset-password` & `/verify-email` | `PENDING` |
| `CP-02` | Student Learning, Quizzes & SM-2 Flashcards | `/dashboard`, `/dashboard/{subjects,syllabus,topic-hub,notes,notes/[id],videos,videos/[id],quizzes,quizzes/[id],quizzes/[id]/results,exams,exams/[id],flashcards,flashcards/[id],flashcards/analytics,progress,leaderboard,saved-content,notifications,settings,help}` | Read notes & toggle bookmarks; watch YouTube NERDC videos; complete timed quizzes & exams; review SM-2 flashcards & analytics; verify `settings` 3 tabs | `PENDING` |
| `CP-03` | Teacher Authoring & Trio Score Sync | `/dashboard/teacher`, `/dashboard/teacher/{classes,classes/[id],create-note,create-video,create-quiz,create-exam,create-flashcards,study-packs,analytics}` | Manage classes; author & publish notes, videos, AI NERDC quizzes, exams & flashcards; build Study Packs (`StudyPackCreatorStudio`); inspect learning gaps & batch Approve & Sync (`POST /api/teacher/assessments/:id/approve-and-sync`) | `PENDING` |
| `CP-04` | Parent Progress & Voice Safeguards View | `/dashboard/parent`, `/dashboard/parent/progress` | Switch wards; claim/checkout Study Packs & verify `service_classroompro` signed `POST /api/internal/payments/settled` Study Pack settlement receiver; compare ClassroomPRO syllabus vs CampusPRO official scores; configure `VoiceLearningOversightView` consent & daily cap | `PENDING` |
| `CP-05` | School Admin Management | `/dashboard/admin`, `/dashboard/admin/{subjects,study-packs,reports,leaderboard}` | Manage school subjects synced from CampusPRO, Study Pack entitlements (`service_users` + `service_campuspro`), reports & leaderboard | `PENDING` |
| `CP-06` | Super Admin Console | `/dashboard/super-admin`, `/dashboard/super-admin/{schools,users,syllabus,moderation,revenue,settings}` | Moderate Study Packs (`moderate` / `revoke`); manage schools, users, national syllabus, revenue & 5-tab settings | `PENDING` |
| `CP-07` | Offline Study Pack Player & IndexedDB Sync Engine | `/dashboard/downloads`, `/dashboard/offline` | Download Study Pack into IndexedDB across 7 pack tabs (`scheme`, `notes`, `videos`, `flashcards`, `quizzes`, `exams`, `badges`); run offline quiz/exam; push via `POST /api/sync/push` & verify `revoked_pack_ids` purge via `GET /api/sync/status` | `PENDING` |
| `CP-08` | ClassroomPRO AI Voice Tutor & In-Lesson Drawer | `/dashboard/voice-tutor`, `/dashboard/notes/[id]` (`AskAITutorDrawer`) | Test 3 modes (`CONCEPT_WALKTHROUGH`, `ORAL_QUIZ`, `PRONUNCIATION_COACH`) grounded on `GET /api/voice/context`; verify offline graceful fallback & formative-only `POST /api/voice/session-summary` | `PENDING` |

---

## 6. `tutorspro` (`https://tutors.resultspro.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `TP-01` | Public Directory, Auth & Onboarding | `/`, `/about`, `/apply`, `/contact`, `/faq`, `/how-it-works`, `/pricing`, `/schools`, `/support`, `/tutors`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/parent/login`, `/onboard/*` | Browse/filter `/tutors`; sign up/log in (resolve `BUG-015` cookie race & `BUG-016` `/parent/login` endpoint); verify `/forgot-password` & `/contact` | `PENDING` |
| `TP-02` | Student Tutoring, Redis Slot Lock & Wallet | `/student/{dashboard,find-tutor,bookings,classes,classroom,assignments,progress,certificates,wallet,settings,support}` | Search/book tutor (`POST /api/bookings` verifying `pack_id` entitlement & fail-closed 10-min Redis slot lock + meeting room URL); verify `service_tutorspro` signed `POST /api/internal/payments/settled` booking settlement receiver; join classroom/chat; check wallet, assignments, certificates & 4-tab settings | `PENDING` |
| `TP-03` | Tutor Workspace, Whiteboard & Payouts | `/tutor/{onboarding,dashboard,profile,calendar,planner,requests,classroom,whiteboard,resources,student-progress,reviews,earnings,payouts,settings,support}` | Complete onboarding & edit profile (`POST /api/tutor/onboarding`); manage calendar & booking requests; run HTML5 whiteboard & classroom; track earnings & request bank payout (`>= ₦1,000`, `POST /api/tutor/payouts`) | `PENDING` |
| `TP-04` | Parent Monitoring & Privacy Boundaries | `/parent/{dashboard,progress,history,feedback,notifications,settings,support}` | View child progress, session history & notifications; confirm `private_notes` are stripped from `GET /api/lessons/assessments` for parents/students | `PENDING` |
| `TP-05` | 5-Dimension Rubric, Decoupled Tutor Quality & Student Experience | `LessonAssessmentForm`, `StudentExperienceModal` (`/api/lessons/{assessment,assessments,experience}`) | Submit 5-dimension rubric (`S = (30U+25A+15E+15I+15P)/4`) verifying non-masking individual scores + decoupled 6-dimension Tutor Quality; submit 3-question Student/Parent Experience (`submittedByParent`) | `PENDING` |
| `TP-06` | Admin LQA Report & Non-Punitive Anomaly Flags | `service_tutorspro` (`/api/admin/{tutors,bookings,payouts,lqa-report}`) | Verify automatic LQA flags (`LOW_UNDERSTANDING_HIGH_PARTICIPATION`, `SHORT_SESSION_DURATION`, `MISSING_EXIT_ASSESSMENT`, `NO_HOMEWORK_ASSIGNED`) & aggregated LQA report metrics | `PENDING` |

---

## 7. `puzzlepro` (`https://games.resultspro.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `PP-01` | Public, Pricing, Access Codes & Game Worlds | `/`, `/about`, `/pricing`, `/contact`, `/codes`, `/privacy`, `/terms`, `/ads.txt`, `/llms.txt` | Verify 5 Progressive Learning Worlds landing (`Dropa` typography on `.public-page`), standalone `/pricing` (`FREE`, `FAMILY PLUS`, `SCHOOL PRO`, `ENTERPRISE`), `/llms.txt` (`200 OK`) & contact form; enter 6-digit group code (or `/codes?code=XXXXXX` prefill) on `/codes` (`GET /api/v1/group/students`) & launch 8-digit student code into `/studio` | `PENDING` |
| `PP-02` | Platform Controls Admin | `/controls` | Admin login + forgot/reset password code flow; CRUD organisations & toggle Google Ads; batch-import/CRUD users & assign Worlds 1–6; manage subscriptions & seats | `PENDING` |
| `PP-03` | Onboarding | `/onboard`, `/onboard/{school,teacher,parent,agent}`, `/onboarding` | Complete school/teacher/parent/agent onboarding flows | `PENDING` |
| `PP-04` | Interactive Code Studio, Worlds 1–6 & Redis Streaks | `/studio` | Switch `customizer`, `map` (Worlds 1–6, 636 adventures) & `studio` (Blockly + `GameCanvas`); verify restored `Varela Round` + `Inter` studio fonts, dynamic code-splitting/lazy sprites & versioned Cloudinary original maze assets (`/v1798328300/`) + `onError` fallback; complete level (`POST /api/v1/player/events`) verifying `GREATEST(stars/score)`, XP, Redis streak, `ZREVRANK` leaderboard & `ENFORCE_WORLD_ENTITLEMENTS`; test `RequireAdminAuth` on waypoints | `PENDING` |
| `PP-05` | Schools Console, Settings & Families Portal | `/schools`, `/schools/students`, `/schools/settings`, `/families`, `/families/children`, `/families/settings` | Verify auto-provisioned 6-digit School & Family Group Codes banner/badge + Copy + `/codes?code=` + printable cards; enforce seat limits; add/edit/delete students & wards (`RequireAuth` on mutating `service_users` routes), assign Worlds 1–6 (`PUT /api/v1/users/world`), sync CampusPRO students & poll progress; on `/schools/settings` & `/families/settings`, save domain (`POST /api/v1/organisations/profile`), rotate `EMB.*` token, toggle Live Preview, check seat bar/ad-free status & `initializePlanCheckout` (`POST /api/v1/checkout/sessions`, 404 fallback `/api/v1/billing/initialize`) | `PENDING` |
| `PP-06` | White-Label Iframe Embed, Origin Guard & Landing Docs | `/embed`, `/studio`, `/`, `landing_page` (`/puzzlepro`, `/pricing`) | Verify `/embed?org_token=EMB.*` mounts `StudioPage` with CSP `frame-ancestors` headers & `Varela Round` + `Inter` studio font parity, `GET /api/v1/embed/verify` returns `entitlements` on whitelisted origin vs `403` refusal screen on unauthorized host, `TestPuzzleEmbedToken*` passes, and landing/pricing pages document embed & ad-free studio | `PENDING` |

---

## 8. `service_voiceai` (`:8085` / Voice AI Platform)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `VA-01` | Voice Agents, Knowledge Sync & Live Sessions | `/api/v1/voice/{agents,knowledge,sessions,analytics}` | Seed 5 Scholars + 6 Ofia templates; CRUD agents; upload KB doc & sync CampusPRO brief (`POST /knowledge/sync`); run `sessions/{start,turn,end}` verifying Gemini fallback & analytics | `PENDING` |
| `VA-02` | Voicebip PSTN, Campaigns, DNC & Tool Whitelist | `/api/v1/voice/{campaigns,telephony/inbound,voicebip/*,webhooks/voicebip,phone-numbers,opt-outs,tools/{toolName}}` | Save masked Voicebip config; enforce WAT quiet hours (`08:00–19:00 Africa/Lagos`), SHA-256 DNC opt-out & live-invoice-only `FEE_REMINDER`; test idempotent `call.completed` webhook & 403/200 `allowed_tools_json` tool whitelist | `PENDING` |
| `VA-03` | Voice Wallet Billing & Child Safeguarding Guardrails | `/api/v1/voice/guardrails` + `service_users` `/api/v1/subscriptions/voice/{wallet,check,consume,topup}` | Verify fail-closed `402` quota check, WebRTC (800 kobo/min) vs PSTN (3500 kobo/min) idempotent billing, Tier-1 parent PIN gate, `parent_consent_granted` & daily minute cap reset | `PENDING` |

---

## 9. `admin` (Platform, Agent, Support & `service_users`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `AD-01` | Auth & Platform Overview | `/`, `/login`, `/overview`, `/users`, `/subscriptions`, `/invoices`, `/demos`, `/webinars`, `/settings` | Sign in as `super-admin`/`platform-admin` (verify 401 single-flight refresh & role redirects); manage users, 5 canonical auto-seeded subscription plans (`FREE`, `FAMILY PLUS`, `SCHOOL PRO`, `ENTERPRISE`, `ACADEMY`; `POST /api/v1/admin/plans/seed`), invoices/discount links, 5-step demos, webinar certificates & global settings | `PENDING` |
| `AD-02` | Product Operations & Custom Domains | `/scholars_ng`, `/resultspro`, `/classroompro`, `/tutorspro`, `/exampro`, `/coursespro/tenants` | Manage tenant verifications/branding/module toggles; generate scratch cards; inspect ClassroomPRO/TutorsPRO/ExamsPRO ops; provision CoursesPRO tenants & verify live DNS/Vercel custom domains (`/api/vercel/domain`) | `PENDING` |
| `AD-03` | CampusOS Admin Console (7 Pillars) | `/admin/campus-os/{academic,staff,admissions,finance,library,logistics,communications}/*` (25 routes) | Switch target tenant & verify `service_campuspro` live indicator across Academic, Staff HR, Admissions, Finance, Library, Logistics & Communications | `PENDING` |
| `AD-04` | Agent Portal & Referral Operations | `/agents`, `/agent`, `/agent/{dashboard,leads,ledger,store,settings,help}` | Verify `agent` RBAC & anti-IDOR on `/api/v1/agents/{id}/*`; inspect referrals/leads/store; validate commission ledger & non-destructive payout request; test admin `/agents` 4-tab approval | `PENDING` |
| `AD-05` | Support Staff & Knowledge Base | `/support`, `/support/{dashboard,tickets,tickets/[id],chat,kb,kb/new,kb/[id]}` | Toggle staff online status; triage/reply/update tickets; handle live WebSocket chat (`/api/v1/support/ws`); CRUD KB categories/articles; audit 404 sidebar links `/support/{settings,help}` | `PENDING` |
| `AD-06` | School Admin Console (Admin App) | `/school/{page,analytics,classes,results,students,teachers,tutors,settings}` | Manage classes, students, teachers, results, tutors & analytics across all 8 horizontal tabs | `PENDING` |
| `AD-07` | Blog CMS & Email Broadcasts | `/cms/blog`, `/cms/blog/create`, `/cms/emails` | CRUD/bulk-delete blog posts, categories, tags, comments & subscribers; compose/schedule email campaigns & notification popups (`/api/v1/admin/notifications/*`) | `PENDING` |
| `AD-08` | Central `service_users` Auth, Account Portal, MFA, Termii OTP & Central Payment Engine | `service_users` (`/api/v1/auth/*`, `/api/v1/account/*`, `/api/v1/checkout/*`, `/api/v1/admin/payments/*`, `/api/webhooks/paystack`, `/api/v1/subscriptions/*`) | Verify JWT parity, TOTP MFA setup/challenge, single-use `/api/v1/auth/sso-{code,exchange}`, self-scoped `/api/v1/account/{overview,subscriptions/cancel}`, Termii SMS OTP cooldown/attempts, `/intelligence/*` family/academic graph, AI credit consumption; verify Central Payment & Checkout Engine (`/api/v1/checkout/{quote,sessions,sessions/:ref,sessions/:ref/verify}`, `payment_intents`/`payment_outbox_events`/`payment_ledger_entries`, unified `/api/webhooks/paystack` incl. BYO tenant HMAC-SHA512, signed outbox dispatch & `/api/v1/admin/payments/{intents,:ref/refund,:ref/retry-fulfillment}`) | `PENDING` |

---

## 10. `scholars_ng/mobile_app` (Flutter — Side-by-Side with Desktop Web)

| Task ID | Module / Area | Screens (`lib/features/*/presentation/pages/*`) | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `MB-01` | Splash, Onboarding & Auth (`MOD-00`) | `splash_page`, `onboarding_page`, `school_selection_page`, `login_page`, `sign_up_page`, `forgot_password_page` | Side-by-side with Desktop auth: verify `SplashPage` session restore, TOTP MFA challenge, Termii SMS OTP, `EntitlementService.resolveSubscribedModules()` pre-dashboard middleware (`BUG-008` fixed) | `PENDING` |
| `MB-02` | Home, Profile, Community & Notifications (`MOD-00`, `MOD-05`) | `dashboard_page`, `profile_page`, `child_profile_page`, `community_page`, `notifications_page` | Side-by-side with Desktop portals: verify subscription-gated modular bottom nav (incl. Student `Exams` tab only when `EXAMSPRO` is active), workspace/role switching, `agent@scholars.ng` & `tutor@scholars.ng`, SOS & live notices | `PENDING` |
| `MB-03` | Student Modules (`MOD-01`–`MOD-03`) | `my_learning_page`, `offline_packs_page`, `flashcards_page`, `quizzes_page`, `topic_mastery_page`, `timetable_page`, `campus_services_page`, `my_results_page`, `scratch_card_page`, `assignments_page`, `ai_lab_page`, `coding_academy_page`, `projects_portfolio_page`, `competitions_page`, `achievements_page`, `leaderboards_page` | Side-by-side with Student web portal: verify `SCR-103`, `SCR-108` 4 modals, `SCR-202`–`SCR-207`, `SCR-302` scratch card, and enrichment quick-access strip | `PENDING` |
| `MB-04` | Teacher Modules (`MOD-01`–`MOD-03`) | `class_management_page`, `attendance_register_page`, `assignment_manager_page`, `assessment_manager_page`, `results_manager_page`, `ai_marksheet_ocr_page`, `resource_library_page` | Side-by-side with Teacher web portal: verify roll-call, results entry, and `SCR-304` AI Marksheet OCR -> `RESULTSPRO_OCR_MARKSHEET` sync | `PENDING` |
| `MB-05` | Parent & Admin Modules (`MOD-01`, `MOD-03`) | Parent: `academic_progress_page`, `assessments_page`, `classroom_activity_page`, `fee_management_page`, `transport_tracking_page`, `future_skills_page`, `parent_messaging_page`, `chat_page`, `new_chat_page`; Admin: `student_management_page`, `staff_management_page`, `events_management_page`, `communication_center_page`, `reports_analytics_page`, `subscription_billing_page`, `school_settings_page` | Side-by-side with Parent/Admin web portals: verify Paystack fee checkout, transport map, messaging, Principal Pulse & Bursary gauge, and live module billing status | `PENDING` |
| `MB-06` | Mobile TutorsPRO Suite (`MOD-04`) | `tutor_marketplace_page`, `tutor_profile_page`, `tutor_booking_page`, `tutor_sessions_page`, `tutor_availability_page`, `tutor_earnings_page`, `tutor_onboarding_page`, `school_tutor_roster_page` | Side-by-side with `tutors.resultspro.ng`: verify `SCR-401`–`SCR-408` marketplace, booking, calendar, earnings, `tutor@scholars.ng`, and school roster | `PENDING` |
| `MB-07` | Offline SQLite Store & Sync Engine | `SqliteOfflineStore`, `MobileSyncEngine`, `api_client.dart` | Verify 6-table SQLite schema, disk `.webp` assets, idempotent `POST /api/sync/push` & `revoked_pack_ids` purge reflected on Desktop ClassroomPRO | `PENDING` |
| `MB-08` | Student ExamsPRO Hub, Battle Arena & iOS Buy Coins Redirect (`MOD-06`) | `exam_center_page`, `exam_subject_browser_page`, `exams_cbt_runner_page`, `exams_arena_view` | Side-by-side with `exams.resultspro.ng`: verify 5 tabs (`Practice`, `AI Tutor`, `Analytics`, `Leaderboard`, `Arena`), past questions CBT runner + `-3` coin hint, Bot/1v1 Queue, Tournaments, Live Quiz Rooms, and iOS App Store 3.1.1 Buy Coins SSO redirect to `https://exams.resultspro.ng/shop` | `PENDING` |

---

## 11. `coursespro` (Standalone BuilderOS LMS — Excluded from CampusPRO)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `CR-01` | Platform Funnel, Tenant Public Campus & Custom Domain DNS | `/(platform)/*` (12 pages), `/[tenant]/*` (11 pages), `/api/vercel/domain` | Test platform pricing/onboarding; resolve custom domain via `middleware.ts` & Vercel DNS check; submit student/mentor applications; test `/[tenant]/cohorts`, `/store`, `/the-standard` & `/portfolio/[username]` | `PENDING` |
| `CR-02` | Student BuilderOS Portal, Calendar RSVP & Protected Playback | `/[tenant]/(app)/dashboard/*` (18 routes) | Test `UnenrolledDashboardView`, `/courses`, `/calendar` RSVP, `/journey/[moduleId]` Tier-1 protected video/audio playback (`GET /api/media/:assetId/playback` 30-min signed URL + moving watermark), Kanban `/workspace`, `/projects`, Daily.co `/classroom` + WS, `/portfolio`, `/store` & `/billing` | `PENDING` |
| `CR-03` | Mentor Studio & Payouts | `/mentor`, `/mentor/{cohorts,reviews,sessions,earnings,settings}` | Review projects & block submissions (`PROJECTS`/`BLOCKS` tabs); inspect assigned cohorts & sessions; request NUBAN bank payout | `PENDING` |
| `CR-04` | Academy Admin, Program Builder, S3 Media & AI Quiz Gen | `/admin`, `/admin/{program-builder/[id],cohorts,students,mentors,payments,store,achievements,reports,settings}` | Presign/upload/confirm/delete S3 media (`STARTER`/`PRO`/`ENTERPRISE` quotas & 413 checks); run AI Quiz Generator (`/api/ai/modules/:id/generate-quiz`); manage cohorts, students, mentor apps, store & `service_users` payment ledger | `PENDING` |
| `CR-05` | Platform SuperAdmin & Standalone Payment Callback | `/platform-admin/tenants{,/[id]/payments}`, `POST /api/internal/enrollments/payment-callback`, `POST /api/internal/payments/settled` | Provision tenants, configure payment mode/DVA & platform fee; verify signed `POST /api/internal/payments/settled` receiver & legacy `payment-callback` enrollment confirmation, and confirm zero CampusPRO coupling | `PENDING` |

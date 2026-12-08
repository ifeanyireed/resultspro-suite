# Scholars.ng / ResultsPRO Suite — Module & Task Progress Tracker

**Last Updated:** 2026-12-07  
**Scope:** All 7 in-scope web apps + `scholars_ng/mobile_app` (`examspro` and `coursespro` excluded per developer directive).  
**Status Legend:** `PASSED` | `FAILED` | `BLOCKED` | `PENDING`

---

## Summary Progress

| Application | Modules Covered | Passed | Blocked | Pending |
| :--- | :---: | :---: | :---: | :---: |
| 1. `scholars_ng/web_app` | 7 | 2 | 0 | 5 |
| 2. `scholars_ng/landing_page` | 1 | 0 | 0 | 1 |
| 3. `resultspro` | 5 | 1 | 0 | 4 |
| 4. `classroompro` | 6 | 0 | 0 | 6 |
| 5. `tutorspro` | 4 | 0 | 0 | 4 |
| 6. `puzzlepro` | 3 | 0 | 0 | 3 |
| 7. `admin` | 5 | 0 | 0 | 5 |
| 8. `scholars_ng/mobile_app` | 5 | 0 | 5 | 0 |

---

## 1. `scholars_ng/web_app` (`https://*.scholars.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `NG-01` | Public Tenant Site & Resolution | `/`, `/[tenant]`, `/admissions`, `/facilities`, `/news`, `/notices`, `/team` | Resolve school subdomain/custom domain; render tenant branding; return unknown-tenant 404 on invalid subdomain (`FT-001`) | `PASSED` |
| `NG-02` | Auth & Role-to-Portal Guard | `/login`, `/school/login` | Sign in with tenant-scoped credentials; verify JWT session cookie (`POST /api/auth/session`); block cross-role portal access via edge `proxy.ts` (`FT-002`) | `PASSED` |
| `NG-03` | Registration, Recovery & Onboarding | `/register`, `/forgot-password`, `/onboard`, `/onboard/{school,teacher,parent,agent}` | Submit forgot-password recovery (`/v1/auth/forgot-password`); register/activate portal account; submit role onboarding forms | `PENDING` |
| `NG-04` | Admin — CampusOS Core | `/admin`, `/admin/pulse`, `/admin/campus-os`, `/admin/campus-os/{academic,admission,students,staff,parents,attendance,financials,messaging,mobile-app}` | View 360° School Pulse; manage admissions inquiries/pipeline/tours (`/admin/admissions/*`); CRUD students, staff, parents; record attendance & financials | `PENDING` |
| `NG-05` | Admin — Operations & Specialist Embeds | `/admin/campus-os/{alumni,cafeteria,clinic,co-curricular,discipline,facilities,hostel,inventory,library,security,transportation}`, `/admin/{classrooms,cohorts,enrollment,fees,hostel,insights,library,messaging,operations,performance,procurement,puzzlepro,results,support,timetable,transport,tutors,website}` | Manage hostel, transport, library, inventory, procurement, timetable, website CMS, and embedded specialist dashboards | `PENDING` |
| `NG-06` | Teacher Portal | `/teacher/{dashboard,classes,assessments,exams,homework,results,classroom,campus-os,mentor-console,tasks,tutors,support}` | View assigned classes; enter CA/exam results; create homework & assessments; publish classroom handouts; view tasks & support | `PENDING` |
| `NG-07` | Student & Parent Portals | `/student/{dashboard,learning,homework,exams,exams/progress,results,results/analytics,timetable,tutors,tutors/lessons,classroom,campus-os,future-skills,progress,support}`<br>`/parent/{dashboard,reports,results,payments,exams,classroom,campus-os,communications,events,future-skills,tutors,support}` | Student: view timetable, lessons, homework, take CBT/exams, view results, access Future Skills cohorts/projects.<br>Parent: view child reports/results, pay school fees, view events & communications | `PENDING` |

---

## 2. `scholars_ng/landing_page`

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `LP-01` | Marketing & Smart-School Lead Capture | `/`, `/smart-school`, `/smart_school` | Navigate sections & CTAs; submit Smart School registration (`/api/smart_school/register`) and webinar registration (`/api/webinar-register`) | `PENDING` |

---

## 3. `resultspro` (`https://app.resultspro.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `RP-01` | Public Pages, Auth & Scratch Card Check | `/`, `/about`, `/pricing`, `/schools`, `/contact`, `/support`, `/privacy`, `/terms`, `/login`, `/forgot-password`, `/check`, `/onboard/*` | Click Forgot Password (`/forgot-password`); sign in; verify `service_campuspro` data load (`FT-003`); check student result via scratch card PIN on `/check` | `PASSED` |
| `RP-02` | Admin Results & AI Studio | `/dashboard`, `/dashboard/admin`, `/dashboard/admin/{audit,comments,ocr,webinar}`, `/dashboard/broadsheet`, `/dashboard/scratch-cards` | View school broadsheet; run OCR marksheet scan; run AI result audit & comment studio; generate/manage scratch card batches | `PENDING` |
| `RP-03` | Teacher Results & Comments | `/dashboard/teacher`, `/dashboard/teacher/{broadsheet,audit,comments,webinar}` | Enter/edit CA & exam scores; review class broadsheet; generate/edit teacher remarks | `PENDING` |
| `RP-04` | Parent Results & Assessments | `/dashboard/parent`, `/dashboard/parent/{assessments,report-card}` | View child assessments and download/print terminal report card | `PENDING` |
| `RP-05` | Student Report Card & AI Coach | `/dashboard/student`, `/dashboard/student/{report-card,ai-coach}` | View terminal report card & subject breakdown; interact with AI Study Coach | `PENDING` |

---

## 4. `classroompro` (`https://classroom.resultspro.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `CP-01` | Public, Auth & Onboarding | `/`, `/about`, `/contact`, `/pricing`, `/schools`, `/support`, `/notes`, `/notes/[id]`, `/exams`, `/flashcards`, `/quizzes`, `/syllabus`, `/login`, `/verify-email`, `/forgot-password`, `/reset-password`, `/onboard/*` | Browse public syllabus/notes; sign in; test `/forgot-password` → `/reset-password` and `/verify-email` | `PENDING` |
| `CP-02` | Student Learning & Offline Sync | `/dashboard`, `/dashboard/{subjects,syllabus,topic-hub,notes,notes/[id],videos,videos/[id],quizzes,quizzes/[id],quizzes/[id]/results,exams,exams/[id],flashcards,flashcards/[id],flashcards/analytics,progress,leaderboard,saved-content,downloads,offline,notifications,settings,help}` | Read notes, watch videos, complete quizzes/exams, review Leitner SRS flashcards, save/download content for offline sync | `PENDING` |
| `CP-03` | Teacher Authoring & Analytics | `/dashboard/teacher`, `/dashboard/teacher/{classes,classes/[id],create-note,create-video,create-quiz,create-exam,create-flashcards,study-packs,analytics}` | Manage classes; create & publish note, video, quiz, exam, flashcard deck; assign Study Packs; view class analytics | `PENDING` |
| `CP-04` | Parent Progress View | `/dashboard/parent`, `/dashboard/parent/progress` | Monitor child lesson completion, quiz scores, and study streak | `PENDING` |
| `CP-05` | School Admin Management | `/dashboard/admin`, `/dashboard/admin/{subjects,study-packs,reports,leaderboard}` | Manage school subjects, Study Pack entitlements (`service_users` + `service_campuspro`), reports, and leaderboard | `PENDING` |
| `CP-06` | Super Admin Console | `/dashboard/super-admin`, `/dashboard/super-admin/{schools,users,syllabus,moderation,revenue,settings}` | Moderate content; manage schools, users, national syllabus, and revenue | `PENDING` |

---

## 5. `tutorspro` (`https://tutors.resultspro.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `TP-01` | Public Directory, Auth & Onboarding | `/`, `/about`, `/contact`, `/faq`, `/how-it-works`, `/pricing`, `/schools`, `/tutors`, `/login`, `/signup`, `/parent/login`, `/onboard/*` | Browse/filter tutors on `/tutors`; sign up / log in (student, tutor, parent); test Forgot Password link (`/contact`) | `PENDING` |
| `TP-02` | Student Tutoring & Wallet | `/student/{dashboard,find-tutor,bookings,classes,classroom,assignments,progress,certificates,wallet,settings,support}` | Search/book tutor; join live classroom; submit assignments; view progress/certificates; check wallet | `PENDING` |
| `TP-03` | Tutor Workspace & Payouts | `/tutor/{onboarding,dashboard,profile,calendar,planner,requests,classroom,whiteboard,resources,student-progress,reviews,earnings,payouts,support}` | Complete tutor onboarding; set availability calendar; accept/decline booking requests; run classroom & whiteboard; track earnings & payouts | `PENDING` |
| `TP-04` | Parent Monitoring | `/parent/{dashboard,progress,history,feedback,notifications,support}` | View child tutoring progress, session history, tutor feedback, and notifications | `PENDING` |

---

## 6. `puzzlepro` (`https://games.resultspro.ng`)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `PP-01` | Public, Access Codes & Game Worlds | `/`, `/about`, `/contact`, `/codes`, `/families`, `/schools`, `/embed`, `/privacy`, `/terms` | Enter student/admin access code on `/codes`; launch interactive puzzle worlds/adventures; verify embed mode (`/embed`) | `PENDING` |
| `PP-02` | Parental Controls | `/controls` | Configure screen-time / world access controls | `PENDING` |
| `PP-03` | Onboarding | `/onboard`, `/onboard/{school,teacher,parent,agent}`, `/onboarding` | Complete school/family/agent onboarding flows | `PENDING` |

---

## 7. `admin` (Platform & Institutional Command)

| Task ID | Module / Area | Routes | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `AD-01` | Auth & Platform Overview | `/`, `/login`, `/overview`, `/users`, `/subscriptions`, `/invoices`, `/demos`, `/webinars`, `/settings` | Sign in as `superadmin` / `platform-admin`; inspect metrics, manage users, subscriptions, invoices, demos, and webinars | `PENDING` |
| `AD-02` | Product Operations & CMS | `/scholars_ng`, `/resultspro`, `/classroompro`, `/tutorspro`, `/exampro`, `/coursespro`, `/coursespro/tenants`, `/cms/blog`, `/cms/blog/create`, `/cms/emails` | Manage suite product modules; create/publish CMS blog posts and email campaigns | `PENDING` |
| `AD-03` | CampusOS Admin Console | `/admin/campus-os`, `/admin/campus-os/{academic,admissions,communications,finance,library,logistics,staff}` | Manage cross-tenant CampusOS academic, admissions, finance, library, logistics, and staff records | `PENDING` |
| `AD-04` | Agent & School Portals | `/agents`, `/agent/{dashboard,leads,ledger,store,settings,help}`, `/school/{page,analytics,classes,results,students,teachers,tutors,settings}` | Agent: track leads, commission ledger, store.<br>School: manage classes, students, teachers, results, analytics | `PENDING` |
| `AD-05` | Support & Knowledge Base | `/support`, `/support/{dashboard,tickets,tickets/[id],chat,kb,kb/new,kb/[id]}` | Triage/reply to support tickets; handle live chat; create/edit KB articles | `PENDING` |

---

## 8. `scholars_ng/mobile_app` (Flutter)

| Task ID | Module / Area | Screens (`lib/features/*/presentation/pages/*`) | Performable Tasks to Verify | Status |
| :--- | :--- | :--- | :--- | :--- |
| `MB-01` | Splash, Onboarding & Auth | `splash_page`, `onboarding_page`, `school_selection_page`, `login_page`, `sign_up_page`, `forgot_password_page` | Blocked on `BUG-008` (`flutter analyze` fails; `http` missing in `pubspec.yaml` and no live `service_users` wiring) | `BLOCKED` |
| `MB-02` | Home, Profile & Community | `dashboard_page`, `profile_page`, `child_profile_page`, `community_page`, `notifications_page` | Blocked on `BUG-008` | `BLOCKED` |
| `MB-03` | Student Modules | `my_learning_page`, `assignments_page`, `exam_center_page`, `my_results_page`, `ai_lab_page`, `coding_academy_page`, `projects_portfolio_page`, `competitions_page`, `achievements_page`, `leaderboards_page` | Blocked on `BUG-008` | `BLOCKED` |
| `MB-04` | Teacher Modules | `class_management_page`, `attendance_register_page`, `assignment_manager_page`, `assessment_manager_page`, `results_manager_page`, `resource_library_page` | Blocked on `BUG-008` | `BLOCKED` |
| `MB-05` | Parent & Admin Modules | Parent: `academic_progress_page`, `assessments_page`, `classroom_activity_page`, `fee_management_page`, `transport_tracking_page`, `future_skills_page`, `parent_messaging_page`, `chat_page`, `new_chat_page`<br>Admin: `student_management_page`, `staff_management_page`, `events_management_page`, `communication_center_page`, `reports_analytics_page`, `subscription_billing_page`, `school_settings_page` | Blocked on `BUG-008` | `BLOCKED` |

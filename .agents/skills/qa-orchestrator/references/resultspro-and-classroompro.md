# ResultsPRO & ClassroomPRO — Complete Submodule & Flow Test Playbook

Exhaustive QA specification for **ResultsPRO** (`resultspro/` + `service_resultspro/`, `https://app.resultspro.ng`) and **ClassroomPRO** (`classroompro/` + `service_classroompro/`, `https://classroom.resultspro.ng`).

---

## Part A: ResultsPRO (`resultspro/` + `service_resultspro/`)

### 1. Public Pages, Auth, Onboarding & Scratch Card Checker
- **Public & Legal:** `/`, `/about`, `/contact`, `/pricing`, `/schools`, `/support`, `/privacy`, `/terms`.
- **Auth & Session:** `/login` (`POST /api/v1/auth/login`), `/forgot-password` (`POST /api/v1/auth/forgot-password`), `/reset-password` (`POST /api/v1/auth/reset-password`), `/api/auth/session`.
- **Unified Onboarding:** `/onboard`, `/onboard/{school,teacher,parent,agent}`.
- **Public Scratch Card Checker (`/check`):**
  - **Inputs:** School/Campus selector, Admission Number, Term selector, 12-digit PIN, "Load Demo PIN" helper.
  - **Backend Verification (`POST /api/v1/cards/verify`):**
    1. SHA-256 PIN hash lookup + serial verification.
    2. Fail-closed Redis IP rate limit: **5 failed attempts / 15 min** -> `429 Too Many Requests`.
    3. Student lock on first use + **max 5 usages** enforcement.
    4. Reads student metadata from `campus_class_students` and EOT result from `res_student_results`.
  - **Post-Verification Sub-Tabs:** `broadsheet` (printable `CompactGradebook` with subjects, attendance, affective/psychomotor domains, grading legend, teacher/principal remarks + Print/Save PDF) and `ai-interpreter` (`ParentResultInterpreter`).
  - **Known Frontend/Backend Path Mismatch to Verify:** `/check/page.tsx` and `resultspro/src/modules.tsx` (`ResultCheckerView`) call `POST /api/v1/cards/validate` (falling back to demo), whereas `components/ResultCheckerView.tsx` calls `POST /api/v1/cards/verify` (registered in `service_resultspro/main.go`).

### 2. Admin, Teacher, Parent & Student Submodules (`resultspro/src/app/dashboard/*`)
Shared `CampusProContext.tsx` preloads CampusPRO summary, branches, classes/arms, students, subjects, staff, sessions/terms, parent wards, and official exam scores (`/api/v1/campus/*`).

| Role / Area | Route(s) | Sub-Tabs / Modes | Performable Flows & Checks | APIs |
| :--- | :--- | :--- | :--- | :--- |
| **Dashboard Root** | `/dashboard` | `?tab=intelligence\|ocr\|audit\|comments\|parent\|webinar` | Defaults to `StudentResultsSummaryView`; sidebar adapts dynamically per role prefix. | Context + Results APIs |
| **Admin Intelligence** | `/dashboard/admin` | Multi-campus filter | Check AI Results-Processing Officer readiness; run natural-language cross-campus queries; **Compile & Publish Broadsheet**; quick Scratch Card batch generation. | `GET /api/v1/results/officer/readiness`, `POST /api/v1/results/intelligence/query`, `POST .../compile`, `PATCH .../publish`, `POST /api/v1/cards/generate` |
| **Admin OCR Scanner** | `/dashboard/admin/ocr` | Campus / class-arm / subject / term selectors | Upload/re-scan handwritten marksheets; fuzzy-match & merge duplicate student identities; inline score edit; row-by-row human approval; commit to CampusPRO Official Exam Ledger & compile EOT. | `POST /api/v1/results/ocr/extract`, `POST /api/v1/campus/exam-scores/sync`, `POST /api/v1/results/instances/:id/compile` |
| **Admin AI Audit** | `/dashboard/admin/audit` | Campus filter | Run pre-publication anomaly audit across 5 anomaly types (`MISSING_ASSESSMENT`, `CALCULATION_OVERFLOW`, `ATTENDANCE_CONFLICT`, `DUPLICATE_IDENTITY`, `HISTORICAL_VARIATION`); resolve anomalies. | `POST /api/v1/results/instances/:id/audit` |
| **Admin Comment Studio** | `/dashboard/admin/comments` | Role (`CLASS_TEACHER`, `PRINCIPAL`, `HEAD_TEACHER`, `SUBJECT_TEACHER`) + Tone + Class Arm | Batch regenerate AI remarks grounded in CampusPRO scores/attendance + ClassroomPRO topic gaps; inline edit & per-student approval toggle. | `POST /api/v1/results/comments/generate` |
| **Admin Broadsheet & Scratch Cards** | `/dashboard/broadsheet`, `/dashboard/scratch-cards`, `/dashboard/admin/webinar` | Campus & student selector; Batch generator (`100`/`250`/`500`/`1000`, ₦1,000–₦2,500) | Preview & print official `CompactGradebook`; generate scratch card batches (1–5,000); inspect active batches & PIN verification audit log; run Connected Trio webinar demo. *(Note: `ScratchCardBatchManagerView` calls `POST /api/v1/cards/batches` whereas backend registers `POST /api/v1/cards/generate`.)* | `GET /api/v1/results/instances/:id/broadsheet`, `POST /api/v1/cards/generate`, `GET /api/v1/cards/batches`, `GET /api/v1/cards/history` |
| **Teacher Console** | `/dashboard/teacher`, `/teacher/{audit,comments,broadsheet,webinar}` | OCR Scanner, Audit, Comments, Broadsheet, Webinar | Enter/edit CA1/CA2/Exam scores (`POST /api/v1/results/scores`); run class OCR, audit, comments, and broadsheet preview. | `POST /api/v1/results/scores` + above |
| **Parent Console** | `/dashboard/parent`, `/parent/{assessments,report-card}` | Ward switcher, Q&A chips | Interpret ward performance (`ParentResultInterpreter`), view subject-by-subject official score stream, view/print `CompactGradebook`, follow remedial ClassroomPRO Study Pack links. | `GET /api/v1/campus/parent/dashboard`, `GET /api/v1/results/instances/:id/students/:studentId` |
| **Student Console** | `/dashboard/student`, `/student/{ai-coach,report-card}` | Summary, AI Coach, Report Card | Inspect Terminal Average, Class Position, Distinctions, CampusPRO Attendance KPIs; chat with AI Study Coach; print report card. | `GET /api/v1/results/instances/:id/students/:studentId` |

### 3. `service_resultspro` Complete Endpoint Matrix (14 Endpoints + Cache Checks)
- **Public:** `GET /health` (Redis status), `POST /api/v1/cards/verify`.
- **Protected (`middleware.AuthMiddleware`):**
  - `POST /api/v1/results/instances`, `GET /api/v1/results/instances`, `POST /api/v1/results/instances/:instanceId/compile`, `PATCH /api/v1/results/instances/:instanceId/publish` (must invalidate Redis broadsheet & analytics caches).
  - `POST /api/v1/results/scores` (must invalidate broadsheet, section broadsheet, student result, and analytics Redis caches).
  - `GET /api/v1/results/instances/:instanceId/students/:studentId` (2h Redis cache), `GET /api/v1/results/students/:studentId/history` (chronological multi-term report card history), `GET .../broadsheet?section_id=`, `GET .../sections/:sectionId/broadsheet` (1h Redis cache), `GET .../analytics` (1h Redis cache).
  - `POST /api/v1/cards/generate` (returns plaintext PINs once), `POST /api/v1/cards/verify` (supports `student_code` & `term_id`), `GET /api/v1/cards/batches`, `GET /api/v1/cards/history`.
  - `POST /api/v1/results/ocr/extract` (`5` AI credits), `POST /api/v1/results/instances/:instanceId/audit` (`10` AI credits), `POST /api/v1/results/comments/generate` (`1` AI credit), `POST /api/v1/results/intelligence/query` (`1` AI credit) — each enforces `service_users` `/api/v1/subscriptions/ai-credits/consume` via `enforceAndConsumeAICredits` (`402 AI_CREDITS_EXHAUSTED`), plus `GET /api/v1/results/officer/readiness`.
  - **Direct FCM HTTP v1 Push (`handlers/push_client.go`):** Non-blocking pushes via `service_users` `/api/v1/push/send` on `PublishResults` (`parent`/`student`), `CompileInstanceFromCampusPRO` (`school_admin`/`admin`/`principal`), `EnterStudentMarks` (when `PUBLISHED`), `RunAIResultAudit` (anomalies), `GenerateScratchCards`, and `VerifyScratchCard` (PIN access alert to student + linked parents).

---

## Part B: ClassroomPRO (`classroompro/` + `service_classroompro/`)

### 1. Public Catalogs, Auth & Onboarding
- **Marketing & Legal:** `/`, `/about`, `/contact`, `/pricing`, `/schools`, `/support`, `/privacy`, `/terms`.
- **Public Browsable Catalogs:** `/notes`, `/notes/[id]` (`NoteDetailClient`), `/quizzes`, `/exams`, `/flashcards`, `/syllabus`.
- **Auth & Onboarding:** `/login` (`SharedLoginPage`: `/api/v1/auth/login`, Google `/api/v1/auth/google`, Microsoft `/api/v1/auth/microsoft`, 2FA MFA), `/forgot-password`, `/reset-password`, `/verify-email`, `/api/auth/session`, `/onboard/{school,teacher,parent,agent}`.

### 2. Student Portal (`/dashboard/*`)
| Route(s) | Sub-Tabs / Modes | Performable Flows & Checks | APIs |
| :--- | :--- | :--- | :--- |
| `/dashboard` | Header `OfflineSyncBanner` | View active Study Pack Scheme-of-Work stream, resume learning, toggle offline mode & trigger manual sync. | `GET /api/packs/me`, `GET /api/sync/status` |
| `/dashboard/{subjects,syllabus,topic-hub}` | Search & term/week filter | Browse CampusPRO + Study Pack subjects, NERDC week-by-week syllabus checklist, unified topic resource hub. | `GET /api/dashboard/{subjects,syllabus,progress}`, `GET /api/topics` |
| `/dashboard/notes`, `/dashboard/notes/[id]` | Lesson reader + `AskAITutorDrawer` | Read Markdown note, toggle bookmark, open in-lesson `AskAITutorDrawer` for Voice AI revision (graceful offline fallback if `!navigator.onLine`). | `GET /api/notes/:id`, `POST /api/bookmarks/toggle`, `GET /api/voice/context` |
| `/dashboard/videos`, `/dashboard/videos/[id]` | Video + Markdown summary | Watch YouTube-linked NERDC lesson, read offline Markdown summary, jump to linked quiz/flashcards. | `GET /api/videos/:id` |
| `/dashboard/quizzes/[id]`, `/quizzes/[id]/results`, `/dashboard/exams/[id]` | Timed CBT player | Answer questions, flag for review, bookmark, submit timed quiz/exam, inspect results breakdown. | `GET /api/quizzes/:id`, `GET /api/exams`, `POST /api/gamification/session` |
| `/dashboard/flashcards/[id]`, `/flashcards/analytics` | SM-2 SRS card queue | Flip card, rate recall (SM-2 spaced repetition), inspect XP/level/retention analytics. | `GET /api/flashcards`, `POST /api/flashcards/review`, `GET /api/gamification/profile` |
| `/dashboard/{progress,leaderboard,saved-content}` | Scope toggle (`class` / school / global) | Inspect mastery & syllabus completion, Hall of Fame leaderboard, bookmarked notes/quizzes. | `GET /api/progress/overview`, `GET /api/gamification/leaderboard`, `GET /api/bookmarks` |
| `/dashboard/downloads` (and `/dashboard/offline` redirect) | **7 Pack Tabs:** `scheme`, `notes`, `videos`, `flashcards`, `quizzes`, `exams`, `badges` | Download Study Pack into IndexedDB; remove pack; run offline quiz/exam & unlock badge; trigger manual Offline Upload Sync Queue; verify `revoked_pack_ids` purge. | `GET /api/content/manifests`, `GET /api/content/packages/:packageId`, `POST /api/sync/push`, `GET /api/sync/status`, `POST /api/packs/:packId/purge-ack` |
| `/dashboard/voice-tutor` | **3 Modes:** `CONCEPT_WALKTHROUGH`, `ORAL_QUIZ`, `PRONUNCIATION_COACH` | Pick NERDC quick-topic chip or enter custom topic; launch `AskAITutorDrawer` (`en-NG` SpeechRecognition + TTS); verify formative-only sync on close & recent revision history. | `GET /api/voice/context`, `POST /api/voice/session-summary`, `GET /api/voice/sessions` |
| `/dashboard/notifications`, `/dashboard/settings`, `/dashboard/help` | Settings **3 tabs:** `profile`, `security`, `notifications` | View CampusPRO notices; update profile, password, 2FA; access guides & FAQs. | `GET /api/campus/notices` |

### 3. Teacher, Parent, School Admin & Super Admin Portals
- **Teacher (`/dashboard/teacher/*`):**
  - `/dashboard/teacher`, `/classes`, `/classes/[id]`: View CampusPRO assigned classes & student rosters (`GET /api/campus/classes`, `/api/campus/students`).
  - `/study-packs` (`StudyPackCreatorStudio`): Load multi-week NERDC scheme, set `FREE`/paid pricing & sync component (`CA1`/`CA2`/`EXAM`), configure badges, publish (`POST /api/teacher/packs`).
  - `/create-{note,video,quiz,flashcards,exam}`: Author & publish NERDC notes, YouTube videos, AI-generated NERDC quizzes, flashcards, and exams (`POST /api/teacher/{notes,videos,quizzes,flashcards}`).
  - `/analytics`: Inspect topic mastery & learning gaps (`GET /api/learning-gaps/student/:studentId`) and batch **"Approve & Sync All"** to CampusPRO Official Exam Ledger (`POST /api/teacher/assessments/:id/approve-and-sync`).
- **Parent (`/dashboard/parent`, `/dashboard/parent/progress`):**
  - Switch wards (`GET /api/campus/parent/wards`), claim/checkout Study Packs (`POST /api/packs/:packId/{claim,checkout}`), compare ClassroomPRO syllabus completion vs. CampusPRO official approved scores, manage `VoiceLearningOversightView` (`GET/PUT /api/voice/guardrails` parental consent toggle & 5–60 min daily cap slider).
- **School Admin (`/dashboard/admin/*`):**
  - `/admin`, `/admin/subjects`, `/admin/study-packs`, `/admin/reports`, `/admin/leaderboard` — Manage school subjects, Study Pack entitlements, reports, and leaderboard.
- **Super Admin (`/dashboard/super-admin/*`):**
  - `/super-admin`, `/schools`, `/users`, `/syllabus` (add/delete syllabus topics), `/moderation` (`POST /api/admin/packs/:packId/moderate`, `POST /api/admin/packs/entitlements/:id/revoke`), `/revenue`, `/settings` (**5 tabs:** `general`, `billing`, `seo`, `notifications`, `security`).

### 4. `service_classroompro` Complete Endpoint Verification
- **Public / OptionalAuth:** `GET /health`, `GET /api/{notes,notes/:id,videos,videos/:id,quizzes,quizzes/:id,flashcards,subjects,topics,exams}`, `GET /api/dashboard/{subjects,syllabus,progress}`, `GET /api/progress/overview`, `GET /api/gamification/leaderboard`, `GET /api/content/{manifests,packages/:packageId,versions/:contentId}`, `POST /api/content/publish`, `POST /api/admin/content/refresh` (GitHub/jsDelivr CDN cache refresh via `X-Internal-Content-Secret` or admin/teacher JWT), `POST /api/sync/push`, `GET /api/sync/status`, `GET /api/packs/{catalog,me,:slug}`, `POST /api/packs/:packId/{claim,checkout,download-token,purge-ack}`, `POST /api/webhooks/paystack`, `POST /api/internal/payments/settled` (`handlers/internal_payments.go` HMAC-SHA256 signed receiver from `service_users` transactional outbox for Study Pack orders/entitlements), `GET /api/campus/{classes,students,parent/wards,exam-scores/official,branches,staff,notices,summary,users}`, `GET /api/voice/context`.
- **Protected (`AuthMiddleware`):** `POST /api/teacher/{notes,videos,quizzes,flashcards,packs}`, `POST /api/admin/packs/:packId/moderate`, `POST /api/admin/packs/entitlements/:id/revoke`, `POST /api/flashcards/review`, `POST /api/gamification/session`, `GET /api/gamification/profile`, `POST/GET /api/bookmarks{/toggle}`, `POST /api/teacher/assessments/:id/approve-and-sync`, `GET /api/learning-gaps/student/:studentId`, `POST /api/voice/session-summary`, `GET /api/voice/sessions`, `GET/PUT /api/voice/guardrails`.
- **Direct FCM HTTP v1 Push (`handlers/push_client.go`):** Non-blocking pushes via `service_users` `/api/v1/push/send` on `CreateNote`/`PublishLessonContent`, `CreateQuiz`, Redis-debounced `CreateFlashcard`, `ModerateStudyPack`, `HandlePaystackPackWebhook`/`HandleInternalPaymentSettled`, `RevokePackEntitlement`, `ApproveAndSyncAssessment` (score sync to students), and `RecordVoiceSessionSummary`.

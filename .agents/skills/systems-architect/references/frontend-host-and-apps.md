# Frontend Host Architecture, Onboarding & App Boundaries

Distilled from `AGENT.md`, `.agents/AGENT.md`, `blueprint.md`, `campuspro_classroompro_resultspro.md`, `trio_onboarding_architecture.md`, `scholars_ng/**/*`, `classroompro/*.md`, `tutorspro/*.md`, `puzzlepro/*.md`, `resultspro/slugs.md`, `landing_page/*.md`, `coursespro/*.md`, `examspro/*.md`.

---

## 1. ScholarsNG Dual Architecture & Universal Host Pattern (`scholars_ng/web_app`)

1. **Product Landing (`src/app/(scholars_ng)`)**: Rendered at apex (`scholars.ng`, `www.scholars.ng`, `localhost:3004`).
2. **Multi-Tenant Shell (`src/app/(scholars_workspace)/[tenant]`)**: Rendered for `*.scholars.ng`, `*.localhost:3004`, and custom domains (`portal.school.com`).
3. **Edge Middleware (`src/proxy.ts` / `middleware.ts`)**:
   - Reads `host` header (strips port).
   - Resolves tenant via L1 in-memory (60s) -> L2 Upstash Redis (24h, `1.5s` timeout) -> L3 `service_users` `/api/public/tenant/resolve?domain=<hostname>` (`3.5-4s` timeout) with `React.cache()` deduplication.
   - Injects `x-tenant-slug`, `x-tenant-id`, `x-tenant-name`, `x-tenant-domain` and rewrites `/` -> `/${tenantSlug}`, `/${subroute}` -> `/${tenantSlug}/${subroute}`.
   - Unresolved tenant subdomains render **"School Workspace Not Found"** (never fall back to a mock tenant).
   - Enforces role-to-portal guards on `/admin`, `/teacher`, `/parent`, `/student` and module entitlement (`hasModule` / `403 Forbidden`).
4. **Role Portals & Horizontal Subtabs**:
   - Unauthenticated `/` = school public website/admissions.
   - Visiting `/resultspro`, `/classroompro`, `/tutorspro`, `/puzzlepro` redirects to `/<role>/<app>` (or `/login?redirect=...`).
   - Inside each role portal, each specialist app is 1 left-sidebar entry opening a `SpecialistAppContainer` with horizontal subtabs (matching `admin/src/app/(dashboard)/classroompro/page.tsx`).

### 5 Universal Host Pattern Mods (Zero Code Duplication)
Standalone apps (`resultspro`, `classroompro`, `tutorspro`, `puzzlepro`) MUST NOT be copy-pasted into `scholars_ng/web_app`:
1. **Host Shell Separation**: Export full-page views accepting `{ standalone?: boolean }`; suppress standalone navbars/footers when `standalone: false`.
2. **Navigation Translation (`HostNavigationProvider` / `useAppNavigate`)**: Map internal paths to ScholarsNG horizontal subtabs; decouple `react-router-dom` in `resultspro`.
3. **Auth & Tenant Bridge (`AppHostContext` / `AppHostProvider`)**: Supply `{ tenant, user, token, standalone }`; `useAuthStore` checks it first; seed `localStorage` (`accessToken`, `token`, `authToken`).
4. **API Client Interceptor**: Attach `Authorization: Bearer <token>`, `x-tenant-id`, `x-tenant-slug`.
5. **Monorepo Transpilation**: `scholars_ng/web_app/next.config.ts` declares `transpilePackages: ['@classroompro', '@resultspro', '@tutorspro', '@puzzlepro']` + `experimental: { externalDir: true }`; `tsconfig.json` maps path aliases; each standalone app exports via `src/modules.ts`.

---

## 2. Zero-Duplication Screen Ownership Matrix

- **CampusPRO (`scholars_ng/web_app` `/admin/campus-os/*`, `/teacher/campus-os`, `/parent/campus-os`, `/student/campus-os`)**: Owns campus setup, sessions/terms, classes/arms, subjects, staff/allocations (`StaffManager.tsx`), students/admissions (`StudentManager.tsx`), parent-ward linking (`ParentManager.tsx`), messaging/circulars, attendance, bursary, timetable, hostel, library, transport. *(All duplicated setup/messaging/admin screens removed from `classroompro`, `resultspro`, `tutorspro`, `puzzlepro`.)*
- **ClassroomPRO (`classroompro`)**: Owns notes, AI storybooks, YouTube video lessons, SRS flashcards, quizzes, Study Packs, offline sync.
- **ResultsPRO (`resultspro`)**: Owns marksheets/OCR, broadsheets, report cards, scratch cards, AI Result Audit/Remarks/Copilot.
- **TutorsPRO (`tutorspro`)**: Retains only 1-on-1 tutor discovery, bookings/calendar, live video/whiteboard, lesson workspace & assessment tools (`LessonAssessmentForm.tsx`, `StudentExperienceModal.tsx`), parent/admin progress reporting, and payouts (see [`tutorspro-lesson-assessment.md`](./tutorspro-lesson-assessment.md)). Runs Next `16.5.1` with `ModernDashboardLayout`, user-aware role switcher, `/forgot-password`, `/reset-password`, `/tutor/settings`, and `/parent/settings`.
- **PuzzlePRO (`puzzlepro`)**: Retains Blockly studio, 636 coding adventures (Worlds 1–6), cohort world assignment, STEM XP leaderboards; public editorial Swiss landing page at `/` (with `Dropa` font and Cloudinary-synced assets via `.cloudinary_sync.json`), interactive Code Studio at `/studio`, public pages (`/about`, `/codes`, `/schools`, `/families`, `/controls`, `/contact`, `/privacy`, `/terms`), `ModernDashboardLayout` portals, and white-label iframe embed (`/embed?org_token=<TOKEN>`) with domain whitelist + Student Access Code login.
- **20 Integration Screens (`scholars_ng_20_Integration_Screens.md`)**: Maps cross-product dashboard/analytics widgets across ClassroomPRO (#1, #2, #11, #16, #20), ExamPRO (#3, #4, #12, #17, #20), ResultsPRO (#5, #6, #13, #19), TutorsPRO (#7, #8, #14, #18, #20), and Scholars.ng (#9, #10, #15, #20).

---

## 3. Unified Onboarding (`@landing/*`)

Canonical source lives in `landing_page/src/app/(marketing)/onboard/*` and `landing_page/src/lib/trioOnboardingApi.ts`, mounted via `@landing/*` in `scholars_ng`, `tutorspro`, `puzzlepro`, `classroompro`, and `resultspro`. All 4 onboarding flows integrate Termii SMS OTP phone verification (`PhoneOtpField.tsx` -> `/api/v1/auth/{send-phone-otp,verify-phone-otp}`):
- `/onboard/school` (8 steps): Link existing school (`resolveExistingEntityOnSuite`) or create new tenant -> curriculum, PuzzlePRO org (`POST /api/v1/organisations`), session/terms, classes/arms, subjects, teachers, initial students, `enabled_modules`.
- `/onboard/parent` (5 steps): Optional school link -> lookup/enroll child -> grade, curriculum, subjects, PuzzlePRO player (`POST /api/v1/player/users`).
- `/onboard/teacher` (4 steps): `SCHOOL_STAFF` | `INDEPENDENT_TUTOR` | `BOTH` -> writes to `service_users`, `service_campuspro`, and `service_tutorspro`.
- `/onboard/agent` (5 steps): Territory, KYC, bank payout, custom referral slug (`resultspro.ng/ref/<slug>`).

---

## 4. Other Applications

- **`admin` (`:3005`, 73 routes)**: Platform super-admin, agent oversight, school verification, Blog CMS, CampusOS ops.
- **`landing_page` (`:3000`)**: `resultspro.ng` gateway, agent portal (`/agent/*`), global admin (`/admin/*`), blog, contact.
- **`scholars_ng/landing_page` (9 routes)**: Apex marketing for Scholars.ng, `/smart-school`, `/api/webinar-register`.
- **`scholars_ng/mobile_app` (Flutter)**: Standardized multi-app companion (`MOD-00`–`MOD-06`, see [`mobile-app-architecture.md`](./mobile-app-architecture.md), incl. iOS Xcode/CocoaPods scaffold in `ios/`) covering `service_users`, CampusPRO, ClassroomPRO (`MobileSyncEngine`/`SqliteOfflineStore`), ResultsPRO, TutorsPRO, and standalone Student ExamsPRO across Student, Parent, Teacher, Independent Tutor, and School Admin roles.
- **`coursespro` (`:3006`)** & **`examspro`**: Standalone Next.js apps excluded from CampusPRO integration.

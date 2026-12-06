# Scholars.ng / ResultsPRO Suite — Architecture & Dependency Audit (Phase One)

**Generated:** 2026-12-06  
**Scope:** 6 In-Scope Applications (**Scholars.ng**, **Campus Pro**, **Results Pro**, **Classroom Pro**, **Tutors Pro**, **Puzzle Pro**) + **`service_users`** (Central Identity & Billing) + **`scholars_ng/mobile_app`**  
**Excluded from CampusPRO Integration Matrix:** `examspro` (`service_examspro`) and `coursespro` (`service_coursespro`) per developer directive.

---

## 1. Ecosystem Architecture Map

| Product | Frontend App(s) | Backend Service | Primary Data Ownership | Auth & Tenant Mechanism |
| :--- | :--- | :--- | :--- | :--- |
| **Central Identity & Billing** | Embedded across all portals + `admin` | `service_users` (`:7000` / Render) | Users, tenants, `user_tenant_roles`, plans, subscriptions, `tenant_ai_credits`, `suite_pack_entitlements`, Paystack webhooks, notifications | Issues JWT (`Bearer` / `rp_access_token`), JTI blacklist, `RequireAuth`, `RequireRole`, `RequireAppAuth` |
| **Scholars.ng** | `scholars_ng/web_app`, `scholars_ng/landing_page`, `landing_page` | `service_users` + `service_campuspro` + embedded specialist slices | Multi-tenant shell & edge routing (`src/proxy.ts` L1 mem $\rightarrow$ L2 Upstash Redis $\rightarrow$ L3 `service_users`) | Resolves tenant via `host` header; embeds `@classroompro/*`, `@resultspro/*`, `@tutorspro/*`, `@puzzlepro/*` |
| **Campus Pro** | `scholars_ng/web_app` (`/admin/*`, `/teacher/*`, `/parent/*`, `/student/*`), `admin` | `service_campuspro` (Render) | **Authoritative Academic & Institutional Core**: `campus_academic_sessions`, `campus_academic_terms`, `campus_classes`, `campus_class_arms`, `campus_class_students`, `campus_subjects`, `campus_class_subjects`, `campus_subject_teachers`, `campus_staff`, `campus_parents`, `campus_parent_wards`, `campus_branches`, admissions, fees, attendance, clinic, hostel, library, official exam score ledger | `middleware.RequireTenantScope` **ONLY** (**CRITICAL GAP: No JWT auth middleware**) |
| **Results Pro** | `resultspro` (also exported via `src/modules.tsx`) | `service_resultspro` (Render) | `res_instances`, `res_student_results`, `res_scratch_card_batches`, `res_scratch_cards` | `middleware.AuthMiddleware()` (JWT + optional `service_users` introspection) + `ResolveCanonicalTenantID` |
| **Classroom Pro** | `classroompro` (also exported via `src/modules.ts`) | `service_classroompro` (Render) | `cls_notes`, `cls_quizzes`, `cls_quiz_attempts`, `cls_flashcards`, `cls_flashcard_progress`, `cls_bookmarks`, Study Packs | `middleware.OptionalAuthMiddleware()` / `AuthMiddleware`; proxies academic roster/subjects/parents to `service_campuspro`; checks Study Pack entitlements via `service_users` |
| **Tutors Pro** | `tutorspro` (also exported via `src/modules.ts`) | `service_tutorspro` (Render) | Tutor profiles, bookings, sessions | JWT auth middleware (no `service_campuspro` or `service_users` entitlement HTTP calls found) |
| **Puzzle Pro** | `puzzlepro` (also exported via `src/modules.ts`) | `service_puzzlepro` (`:8082` / Render) | Game worlds, adventures, levels, waypoints (`puzzle_*` org/user/sub tables in `service_users/db/puzzle_schema.go`) | Standalone game engine + `service_users` player/puzzle auth |
| **Mobile App** | `scholars_ng/mobile_app` (Flutter) | None wired | Local/static UI shell (`pubspec.yaml` has no `http`/`dio` client) | Not yet wired to `service_users` or `service_campuspro` |

---

## 2. Campus Pro as Authoritative Academic Source of Truth

### Verified Integrations
- **`service_classroompro` $\rightarrow$ `service_campuspro` (GOOD):** `service_classroompro/handlers/campuspro_client.go` & `trio_sync.go` actively query `service_campuspro` for subjects (`/api/v1/campus/subjects`), classes (`/api/v1/campus/classes`), student rosters (`/api/v1/campus/classes/arms/students`), parent wards (`/api/v1/campus/parents`), branches (`/api/v1/campus/branches`), staff (`/api/v1/campus/staff`), notices, and summary, and push approved quiz/assessment scores to `POST /api/v1/campus/exam-scores/sync`.

### Conflicting / Missing Academic Ownership
1. **Legacy Overlapping Tables in `service_users/schema.sql`:** `service_users/schema.sql` still defines legacy `academic_sessions`, `terms`, `classes`, `sections`, `usr_subjects`, and duplicate `campus_*` tables (`campus_timetable_slots`, `campus_admissions_inquiries`, `campus_fee_structures`, `campus_student_invoices`, `campus_library_books`, `campus_transport_routes`, `campus_hostel_allocations`, etc.) alongside `service_campuspro/db/schema.go`. Because all services target the same Neon Postgres database, schema ownership is ambiguous if both services auto-migrate or query different table sets.
2. **`service_resultspro` Decoupled from `service_campuspro`:** `service_resultspro` has **no** HTTP client calling `service_campuspro` for authoritative students, classes, subjects, or academic sessions/terms, and does not sync published results back to `service_campuspro`'s official exam score ledger (`POST /api/v1/campus/exam-scores/sync`). (`resultspro` frontend has `src/context/CampusProContext.tsx`, but backend `service_resultspro` operates standalone on `res_instances` / `res_student_results`.)
3. **Hardcoded Tenant Alias Fallbacks:** Both `service_campuspro/middleware/tenant.go` and `service_resultspro/middleware/auth.go` hardcode `"greenwoodhigh"` / `"tenant-1"` $\rightarrow$ `"tenant-greenwoodhigh"` (and `service_resultspro` also maps `"laurel"` / `"laurelacademy"` $\rightarrow$ `"tenant-greenwoodhigh"`!). That cross-tenant alias (`laurel` $\rightarrow$ `tenant-greenwoodhigh`) is a tenant-isolation risk.

---

## 3. Central Identity & Billing (`service_users`) Audit

### Verified Integrations
- `service_users` owns central JWT issuance, JTI revocation, `plans`, `TenantAICredit`, `SuitePackEntitlement`, and Paystack webhooks.
- `service_classroompro/handlers/study_packs.go` calls `service_users` `/api/v1/subscriptions/entitlements/check` for ClassroomPRO Study Pack access.

### Critical Gaps & Deviations from `resultspro_suite_pricing.md`
1. **P0 — `service_campuspro` Has No Authentication Middleware:** `service_campuspro/main.go` wraps all routes only in `middleware.RequireTenantScope(handler)`. There is **no** `RequireAuth` or `RequireRole` JWT verification in `service_campuspro/middleware/`. Any request with an `X-Tenant-ID` / `X-Tenant-Slug` header can read or mutate institutional records unauthenticated.
2. **`service_resultspro` AI Credits Not Wired:** `service_resultspro` has no calls to `service_users` `/api/v1/subscriptions/ai-credits/consume` or `/api/v1/subscriptions/limits`.
3. **`service_tutorspro` & `service_puzzlepro` Entitlements Not Wired:** Neither service calls `service_users` `/api/v1/subscriptions/entitlements/check` or session-pack verification endpoints.
4. **CORS Header Gaps on Satellite Services:** `service_classroompro/main.go`, `service_tutorspro/main.go`, and `service_examspro/main.go` omit `X-Tenant-ID`, `X-Tenant-Slug`, and `X-Tenant-Domain` from CORS `AllowHeaders`, breaking browser requests that attach tenant headers per `.agents/AGENT.md` Mod 4.

---

## 4. Universal Host Pattern (`scholars_ng/web_app`) Audit
- **Configured:** `scholars_ng/web_app/next.config.ts` declares `transpilePackages: ['@classroompro', '@resultspro', '@tutorspro', '@puzzlepro']` and `experimental: { externalDir: true }`; `tsconfig.json` maps `@classroompro/*`, `@resultspro/*`, `@tutorspro/*`, `@puzzlepro/*`.
- **Export Barrels:** `classroompro/src/modules.ts`, `resultspro/src/modules.tsx`, `tutorspro/src/modules.ts`, `puzzlepro/src/modules.ts` all exist.
- **Mobile App Gap:** `scholars_ng/mobile_app` (`school_hub_flutter`) has no HTTP/API client dependency (`http`/`dio`) in `pubspec.yaml` and no references to `service_users` or `service_campuspro` in `lib/`.

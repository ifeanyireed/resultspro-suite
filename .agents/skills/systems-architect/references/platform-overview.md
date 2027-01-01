# Platform Overview, Invariants & Infrastructure

Distilled from `AGENT.md`, `.agents/AGENT.md`, `README.md`, `blueprint.md`, `campuspro_classroompro_resultspro.md`, `resultspro_redis_infrastructure.md`, `resultspro_suite_pricing.md`, `trio_onboarding_architecture.md`, `classroompro_architecture.md`, `classroompro_study_packs_architecture.md`.

---

## 1. Ecosystem Topology & Scope

| Layer | Component | Port / Domain | Role |
| :--- | :--- | :--- | :--- |
| **Core Identity & Billing** | `service_users` | `:7000` / `users.resultspro.ng` | Central IdP, HS256 JWT, RBAC/tenant roles, tenant resolution, Paystack, plans, AI credits, entitlements, Brevo SMTP |
| **Academic System of Record** | `service_campuspro` | Go `net/http` | Authoritative school/campus ERP: sessions, terms, classes/arms, subjects, staff, students, parents, attendance, bursary, timetable, hostel, library, transport, official exam score ledger |
| **Specialist Backends** | `service_resultspro` | `:5000` / Go Gin | Marksheet OCR, pre-pub AI audit, deterministic grading/broadsheets/PDF report cards, SHA-256 scratch cards |
| | `service_classroompro` | `:8080` / Go Gin | NERDC curriculum, Markdown notes, AI storybooks, YouTube video links, SuperMemo-2 flashcards, quizzes, Study Packs, offline sync |
| | `service_tutorspro` | `:8080` / Go Gin | 1-on-1 tutor marketplace, calendar slots, bookings, reviews, payouts |
| | `service_puzzlepro` | `:8082` / Go `net/http` | 636 coding adventures (Worlds 1–6), execution telemetry, school/class STEM XP leaderboards |
| **Standalone (Out of CampusPRO Scope)** | `service_coursespro` | `:8080` / Go Gin + WS | BuilderOS cohort LMS (`crs_*`, `X-Tenant-Domain`) |
| | `service_examspro` | `:8080` / Go Gin + Melody WS | CBT engine, WAEC/JAMB/NECO/ICAN prep, coin economy, live battles |
| **In-Scope Frontends** | `scholars_ng/web_app` | `:3004` / `*.scholars.ng` | White-label multi-tenant shell + product landing + embedded specialist slices + CampusPRO UI |
| | `scholars_ng/landing_page` | Next.js 16 | Scholars.ng apex marketing, `/smart-school`, `/api/webinar-register` |
| | `admin` | `:3005` / Next.js 16 | Platform super-admin, agent oversight, school verification, CMS, CampusOS ops |
| | `resultspro`, `classroompro`, `tutorspro`, `puzzlepro` | Next.js 16 | Standalone specialist apps + exportable `@<app>/*` feature slices |
| | `landing_page` | `:3000` / `resultspro.ng` | Commercial gateway, agent/admin portals, canonical `@landing/*` onboarding (`src/app/(marketing)/onboard/*`) |
| **Mobile App** | `scholars_ng/mobile_app` | Flutter (`school_hub_flutter`) | Standardized `MOD-00`–`MOD-06` companion (CampusPRO, ClassroomPRO offline SQLite, ResultsPRO, TutorsPRO, Student ExamsPRO) |

**Scope Directive (2026-12-06):** `examspro` (`service_examspro`) and `coursespro` (`service_coursespro`) are standalone products and **excluded** from the CampusPRO integration matrix.

---

## 2. Three Architectural Laws (Connected Trio)

1. **System-of-Record Boundaries**:
   - **CampusPRO (`service_campuspro`)** owns: Student identity & enrolment, multi-campus branches (`school_id` + `campus_id`), classes/arms, subjects, teacher allocations, sessions/terms, attendance, exam configs (`CA1: 20`, `CA2: 20`, `Exam: 60`, grading boundaries), **approved official exam score records**, bursary/fees, timetable, hostel, library, transport, and **all messaging/circulars**.
   - **ClassroomPRO (`service_classroompro`)** owns: NERDC notes, AI storybooks, YouTube video lessons, SRS flashcards, formative quizzes/CBT attempts, **multi-year attempt history & question-level telemetry**, and **topic-level learning-gap analytics** (`clp_student_topic_mastery`). Pushes *only* teacher-approved scores to CampusPRO.
   - **ResultsPRO (`service_resultspro`)** owns: AI marksheet OCR & roster reconciliation (syncs approved scores to CampusPRO), pre-pub AI result auditing, deterministic score consolidation/grading/ranking/broadsheets/PDF report cards, scratch cards, AI remarks/copilot.
2. **Foundational Multi-Campus Isolation**: Every record across the Trio carries both `school_id` and `campus_id`. Teachers see only assigned `campus_subject_allocations`; Campus Principals see their campus; Group Admins get per-campus + consolidated views.
3. **AI for Perception & Synthesis, Deterministic Software for Arithmetic**: AI never silently resolves uncertain roster matches or mutates scores without explicit human approval; all totals, scaling, grades, ranks, and promotions are deterministic code.

---

## 3. Tenancy, Zero-PII & Database Topology

- **Database Engine**: Shared **Neon Serverless PostgreSQL** (`odd-brook-45979703`, PG 18, `aws-us-east-2`) using `DATABASE_URL` pooled endpoints across microservices. Never spin up separate per-tenant or per-service Postgres databases. *(Legacy `README.md` / `service_users/DOCUMENTATION.md` references to MySQL 8.0 or SQLite `dev.db` are superseded in production by Neon Postgres.)*
- **Zero-PII Standard for Sub-Apps**: `service_users` is the sole IdP for human PII (`email`, `full_name`, `avatar_url`, `phone`, `sex`, `date_of_birth`, `address`, `mfa_enabled`). Sub-apps store only immutable `user_id` UUIDs + local `role` / `tenant_id` / `class_id`. Profile updates (`PATCH /user/profile`) proxy to `service_users` first.
- **Snake Case Mandate**: All JSON payloads and central-mirrored identity fields use `snake_case`.
- **Tenancy Models**:
  - **School/Family Tenant-Aware**: `TutorsPro`, `ResultsPro`, `ClassroomPro`, `PuzzlePro`, `CampusPro` (via `ScholarsNG`).
  - **Standalone**: `CoursesPro` (Educator -> Courses -> Students -> Enrolments -> Payments), `ExamsPro` (User -> Exam Prep -> Coin Balance -> Purchases).

---

## 4. Centralized Billing, Pricing Tiers & Entitlements (`service_users`)

All subscription handlers, checkout sessions, Paystack webhooks, pack/world entitlement minting, AI credit accounting, and quota enforcement live exclusively in `service_users` (`models/subscription.go`, `models/checkout.go`, `utils/subscription_helper.go`, `services/checkout_engine.go`, `handlers/checkout.go`, `handlers/subscription.go`, `seed/seed_plans.go`). Middleware (`RequireTenantSubscription` / `RequirePackOrWorldAccess`) fails closed (`403 Forbidden` or `402 Payment Required`).

- **Central Payment & Checkout Engine Invariant (`service_users`)**:
  - `service_users` is the **sole Paystack gateway owner** (`payment_intents`, `payment_outbox_events`, `payment_ledger_entries`), supporting `platform`, `tenant_subaccount`, and `tenant_byo` settlement modes behind a unified gateway abstraction.
  - **Server-Side Authoritative Pricing:** Frontends send `{ app_module, payment_type, resource_id, billing_cycle, discount_code, idempotency_key }` — never raw `amount` for catalog/plan/pack purchases.
  - **Idempotent Settlement & Transactional Outbox:** Both Paystack webhook (`POST /api/webhooks/paystack`) and return-URL verification (`GET|POST /api/v1/checkout/sessions/{reference}/verify`) converge on `FinalizePaymentIntent()` (`SELECT ... FOR UPDATE`). Local entitlements (subscriptions, PuzzlePRO seats/worlds, ExamsPRO coins/ICAN, Voice AI minutes, AI credits) commit atomically; cross-service fulfillments (`service_campuspro`, `service_classroompro`, `service_tutorspro`, `service_coursespro`) are queued into `payment_outbox_events` and delivered with exponential backoff + HMAC-SHA256 (`X-Internal-Payment-Signature`) to `POST /api/internal/payments/settled`.
  - Specialist services must **never** add new standalone Paystack secret keys or independent Paystack webhook handlers.

- **Central User Account & MFA Portal (`landing_page` `/account` + `service_users`)**:
  - Single-source profile, TOTP MFA (`/api/v1/auth/mfa/{setup,verify,disable,challenge}`), cross-app subscriptions (`GET /api/v1/account/overview`, step-up verified `POST /api/v1/account/subscriptions/cancel`), and payment history (`payment_intents`) + referral wallet.
  - Cross-domain apps (`ClassroomPRO`, `TutorsPRO`, `ExamsPRO`, `PuzzlePRO`, `CoursesPRO`) link via single-use 60s Redis SSO handoff codes (`POST /api/v1/auth/sso-code` -> `POST /api/v1/auth/sso-exchange`) with allowlisted `return_to` redirects.

- **Canonical Billing Plans Catalog (5 Plans + Free Agents + Pay-As-You-Go Add-Ons — `service_users/services/plan_seeder.go`)**:
  - Auto-seeded at `service_users` startup when `plans` is empty (`EnsureDefaultPlansSeeded`) and manually re-seedable via `POST /api/v1/admin/plans/seed` (`?reset=true` replaces legacy rows; `super-admin`/`platform-admin`).

| # | Plan (`app_module`) | Target Buyer | Price | Enforced Quotas & Entitlements (`SubHelper`) |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **`FREE`** (`suite`) | Small Schools, Parents (1 ward), Learners | **₦0 / forever** | `500` students · `50` teachers · `1` campus · `100` AI credits/mo · `5` GB · `0` free scratch cards · CampusPRO/ResultsPRO Core + World 1 preview |
| **2** | **`FAMILY PLUS`** (`suite`) | Parents & Individual Learners | **₦5,000 / mo** *(₦50,000 / yr)* | `5` wards · `100` AI credits/mo · PuzzlePRO all 6 worlds (ad-free) · ClassroomPRO Study Packs + offline + Voice Tutor · ExamsPRO Premium + ICAN |
| **3** | **`SCHOOL PRO`** (`suite`) | Single-Campus Schools | **₦65,000 / term** *(₦156,000 / yr)* | `2,000` students · `300` teachers · `1` campus · `1,000` AI credits/mo · `25` GB (`500` MB/file) · 21-module CampusPRO · ResultsPRO AI · PuzzlePRO iFrame Embed · Custom domain |
| **4** | **`ENTERPRISE`** (`suite`) | Multi-Campus Schools & Institutions | **₦180,000 / term** *(₦432,000 / yr)* | `Unlimited` students/teachers/campuses · `5,000` AI credits/mo · `100` GB (`2` GB/file) · Cross-branch analytics · Voice AI + Voicebip PSTN · Priority SLA |
| **5** | **`ACADEMY`** (`CoursesPRO`) | Standalone Training Academies | **₦35,000 / mo** *(₦350,000 / yr)* | `1,000` learners · `25` courses · `500` AI credits/mo · `25` GB S3 (`500` MB/file) · BYO Paystack / Managed DVA (isolated from CampusPRO) |

  - **Agents:** Free commission-based partner onboarding (`/onboard/agent`, ₦0 subscription).
  - **Pay-As-You-Go Add-Ons** (via `service_users` `POST /api/v1/checkout/sessions`): ResultsPRO Scratch Card batches, ExamsPRO Coin & ICAN packs, TutorsPRO session blocks, ClassroomPRO/PuzzlePRO individual packs, Voice AI minutes, and extra AI credits.

- **Central Limit Normalization & Server-Side Enforcement Matrix**:
  - `utils.SubHelper.GetPlanLimits` (`service_users/utils/subscription_helper.go`) maps the 5 canonical plans (`FREE`, `FAMILY PLUS`, `SCHOOL PRO`, `ENTERPRISE`, `ACADEMY`) plus legacy aliases (`scale`, `pro`, `growth`, `multi-campus`, `premium`, `basic`).
  - **`service_users`**: `countTenantStudents` & `countTenantTeachers` (max of `user_tenant_roles` and `campus_class_students`/`campus_staff`) feed `GET /api/v1/subscriptions/limits`, `POST /api/v1/subscriptions/ai-credits/consume` (`RequireTenantSubscription`), `GET /api/v1/subscriptions/entitlements/check`, and Voice AI wallet (`402`).
  - **`service_campuspro`**: `checkCampusPlanLimit` (`handlers/subscription_guard.go`) enforces `402 PLAN_LIMIT_EXCEEDED` on `POST /api/v1/campus/branches` (`campuses`), `POST /api/v1/campus/classes/arms/students` (`students`), and `POST /api/v1/campus/staff` (`teachers`, `cadre=TEACHING`; `ENFORCE_SUBSCRIPTION_LIMITS=strict` fails closed).
  - **`service_resultspro`**: `enforceAndConsumeAICredits` (`handlers/ai_credits_guard.go`) enforces `402 AI_CREDITS_EXHAUSTED` on OCR (`5`), AI Audit (`10`), Comment Studio (`1`), and Intelligence Query (`1`; `ENFORCE_AI_CREDITS=strict` fails closed).
  - **`service_coursespro`**: S3 storage & file-size quotas (`5`/`25`/`100` GB, `413`).
- **ScholarsNG Mobile App**: 100% free; surfaces underlying `service_users` entitlements.

---

## 5. Redis, Caching & Concurrency (`resultspro_redis_infrastructure.md`)

- **Topology**: One shared **Upstash Redis** instance (`rediss://` TLS).
  - Go services: `github.com/redis/go-redis/v9` (`REDIS_URL`, `REDIS_MAX_RETRIES=3`, `REDIS_DIAL_TIMEOUT=3s`, `REDIS_READ_TIMEOUT=2s`, `REDIS_WRITE_TIMEOUT=2s`) via `pkg/redis` / `internal/cache`.
  - Next.js Edge: `@upstash/redis` via HTTPS REST (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`; never `NEXT_PUBLIC_`).
- **Key Namespace**: `resultspro:{env}:{service}:{tenant_scope}:{resource}:{identifier}`
  - `{service}`: `users` | `campus` | `results` | `classroom` | `courses` | `exams` | `tutors` | `puzzle`
  - `{tenant_scope}`: `global` | `school_{tenant_id}` | `tenant_{tenant_id}`
- **TTLs & Use Cases**:
  - `users`: tenant domain (`24h`), role membership (`30m`), subscription limits (`2h`), `token_blacklist:{jti}` (remaining token TTL), login brute-force (`5` fails / `5m`), OTP (`10m`), phone SMS OTP (`phone_otp` `10m`, `phone_otp_cooldown` `45s`, `ratelimit:phone_otp` `5`/`15m`, `ratelimit:phone_otp_ip` `20`/`15m`, `phone_verified`/`phone_verif_token` `1h`).
  - `campus`: live school bus telemetry `transport_live:{route_id}` (`10m` TTL, cleared immediately on trip end; throttled Neon trip snapshot persistence every `30s`).
  - `results`: broadsheets (`1h`), report summaries (`2h`), scratch card PIN brute-force (`5` fails / `15m`), `queue:pdf_generation`.
  - `classroom`: NERDC topics (`7d`), published notes (`12h`).
  - `tutors`: verified public directory (`directory:v2`, `4h`; skips caching empty results), booking slot mutex (`SET NX EX 600` = `10m`).
  - `exams`: CBT pools (`24h`), server-authoritative timers, live battle state (`1h`), answer throttle (`2/sec`).
  - `puzzle`: school/class XP Sorted Sets (`ZADD`/`ZINCRBY`/`ZREVRANGE`).
- **Consistency & Fail Policy**: Explicit TTL on every key; write-through / after-commit eviction only; TTL jitter (`±10%`).
  - **Fail-Open** (fallback to Neon): API read caches, Auth/RBAC, CBT live timer (reverts to Neon start + duration), XP leaderboards.
  - **Fail-Closed**: Scratch card PIN verification (require CAPTCHA / reject rapid attempts), Tutor slot booking lock (require Neon `SELECT FOR UPDATE`).

---

## 6. Content, Media Storage & Offline-First Sync

- **GitHub Markdown Library + Cloudinary CDN (`ifeanyireed/classnotes`)**: National NERDC curriculum content (`curriculum/nerdc/{primary,junior-secondary,senior-secondary}/<class>/<subject>/<term>/{week-XX.md,quizzes.json,flashcards.json,videos.json,exam.json}`) and compiled Study Pack bundles (`dist/packs/<package_id>.json`, indexed by `content-manifests/nerdc-manifest.json`) are authored by the `classroompro-content-agent` in `ifeanyireed/classnotes` and delivered to `service_classroompro` over **jsDelivr / GitHub Raw CDN** (`CLASSROOM_CONTENT_BASE_URL` + `CLASSROOM_CONTENT_FALLBACK_URL`) with Redis/in-memory TTL caching and `POST /api/admin/content/refresh` — **zero Postgres reads** for national curriculum content. Postgres stores thin metadata, `PackEntitlement`/`PackOrder`, student attempts/progress, and teacher-private overrides.
- **YouTube Video Lessons**: Curated YouTube URLs/IDs + duration + offline summary/transcript only (**zero raw video uploads**).
- **Cloudinary & Neon Object Storage**:
  - Curriculum & Website CMS images upload to Cloudinary (`asset://cld-*` WebP `f_auto,q_auto,w_800` / `w_320` in `content-manifests/asset-registry.json`, or `POST /api/v1/upload` for Website CMS).
  - Teacher-authored Study Packs can compile into `CompiledStudyPackBundle` (`packs/{tenant_or_global}/{pack_id}/v{version}/bundle.json` with `checksum_sha256`).
- **Offline Stores**:
  - Web (`classroompro`): PWA Service Worker + IndexedDB (`offlineDb.ts`, `DB_VERSION = 2`: `packages`, `lessons`, `assets`, `quizzes`, `flashcards`, `progress`, `bookmarks`, `sync_queue`, `videos`, `exams`, `badges`).
  - Mobile (`scholars_ng/mobile_app`): SQLite for structured content/attempts/sync queue; local file storage for binary images.
- **Sync & Revocation**: Idempotent operation IDs (`POST /api/sync/push`); `GET /api/sync/status` returns `revoked_pack_ids` -> client purges local package (`offlineDb.deletePackage`).

---

## 7. Operational, Email & Asset Invariants

- **SMTP (`service_users/utils/email.go`)**: Default **Port `465` (Direct SSL/TLS)** for Brevo (`smtp-relay.brevo.com`) because Port `587` times out on Render; failover `465 -> 2525 -> 587`. `SMTP_FROM` defaults to `hello@resultspro.ng` with `<Tenant Name> <hello@resultspro.ng>`.
- **Email Client Logo Compatibility**: Email clients (Gmail, Apple Mail, Outlook) reject `.avif` and `.webp`. Store permanent **`.png`** (or `.jpg`) Cloudinary URLs directly in `tenants.logo_url`.
- **Static Fallback Assets (`scholars_ng/web_app/public/`)**: Resize/compress JPEGs (`max 1600px`, ~78% quality, `<550 KB`); hero uses `loading="eager" fetchPriority="high"`; below-the-fold uses `loading="lazy"`.
- **SMS OTP (`service_users/services/termii.go`, `handlers/sms.go`)**: Uses Termii (`https://api.ng.termii.com/api/sms/send`) with Sender ID `ResultsPRO` and default channel `generic` (for active NG SMS routing). Never send unsolicited SMS OTPs to real user phone numbers during testing.
- **Direct FCM HTTP v1 Push Notifications (`service_users/services/fcm.go`, `handlers/push_notifications.go`, `service_{campuspro,examspro,tutorspro,classroompro,resultspro}/handlers/push_client.go`)**: Uses Google FCM HTTP v1 (`$0` unlimited Android + iOS via APNs `.p8`) with `FIREBASE_SERVICE_ACCOUNT_JSON` (RS256 OAuth2) on `service_users` and shared `INTERNAL_PUSH_SECRET` across `service_users`, `service_campuspro`, `service_examspro`, `service_tutorspro`, `service_classroompro`, and `service_resultspro`. Never commit service-account JSONs or `.p8` keys; client-side Firebase configs (`google-services.json`, `GoogleService-Info.plist`) and `Runner.entitlements` (`aps-environment: production`) are wired in `scholars_ng/mobile_app`.
- **Media & Object Storage Ownership**: Mobile uploads (`POST /api/v1/upload` in `service_users`, `campus_feed` & `campus_chat` scopes — strictly JPEG/PNG/WebP photos ≤5 MB and PDFs ≤10 MB, zero video/audio) currently store to **Cloudinary** (`service_users/utils/upload.go`). Only `service_coursespro/storage/s3.go` is wired to AWS S3 (`AWS_S3_BUCKET`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`).
- **HQ Address, Legal Jurisdiction & Typography**: Official corporate/platform HQ address across all apps is `4th Floor, Tower C, Churchgate Plaza, Constitution Avenue, Central Business District, Abuja, Nigeria` (governing law: Abuja, FCT, Nigeria). Suite-wide UI typography uses `Dropa` (`Dropa-Regular.woff2` / `nets.css` / `globals.css`).
- **Logging Security**: Never log raw scratch card PINs, passwords, JWTs, Redis credentials, or unencrypted PII.

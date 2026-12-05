# ResultsPRO Suite — Unified Pricing & Central Subscription Architecture

> **Single Source of Truth:** All subscription plans, tenant quotas, AI credit balances, pack entitlements, and billing checks across the ResultsPRO Suite are centrally governed by **`service_users`**.

---

## 1. Executive Summary by Product

| Product | Pricing Model | Free Allowance | Paid / Premium Scope |
| :--- | :--- | :--- | :--- |
| **ResultsPRO** | Freemium by student count | **First 500 active students** (1 campus) | **Additional students (>500)**, **Multi-Campus**, **Scratch Cards**, and **AI Credit top-ups** |
| **CampusPRO** | Freemium by student count | **First 500 active students** (1 campus) | **Additional students (>500)** and **Multi-Campus** (`campus_branches > 1`) |
| **ResultsPRO Scratch Cards** | **Always Paid** (never free) | **0 free PINs** | Paid per PIN / batch (no free PINs bundled in any tier) |
| **ResultsPRO AI Features** | **Monthly AI Credits per Tenant** | Monthly base credit grant per tenant | Higher monthly credit pools on paid tiers + purchasable credit top-up packs |
| **ClassroomPRO** | **Paid Study Packs** | Free-tagged public preview packs only | **Single Pack** (1 student) & **Group Pack** (tenant / family, time-boxed) |
| **PuzzlePRO** | **Paid World Packs** | Free preview / demo world only | **Each World = 1 Pack**; buyable **Singly** (1 student) or **Group** (tenant / family, time-boxed) |
| **TutorsPRO** | **Pay-per-Session** | None | Priced per tutoring session / hour block |
| **CoursesPRO** | **Fully Paid (3 Tiers)** | **None** (no free tier) | 3 paid tiers: **Starter**, **Pro**, **Enterprise** |
| **ExamsPRO** | **Coin Economy + Exam Packs** | Free practice / starter coins | Coin Store purchases, Exam Packs, Battle Stakes & Tournaments |
| **ScholarsNG Mobile App** | **100% Free** | **Free for all users** | No app fee; respects underlying tenant/pack/coin entitlements |

---

## 2. Detailed Product Pricing & Entitlement Rules

### 2.1 ResultsPRO & CampusPRO (Shared School Core)
- **Free Tier (`FREE_500`, ₦0 / forever — 1 Campus):**
  - **Up to 500 active students** per tenant (`user_tenant_roles` where `role = 'student'` and `status = 'active'`).
  - **Single campus only** (`max_campuses = 1` in `campus_branches`).
  - Includes **ResultsPRO** core (CA1/CA2/Exam broadsheets, deterministic grade computation, standard PDF report cards, parent result lookup) and **CampusPRO** core (student/staff directory, admissions funnel, attendance, timetable, public school website CMS, parent portal).
  - **Scratch cards are NOT included** — 0 free PINs.
  - **Monthly AI Credits:** Base monthly tenant allocation (e.g., `100` credits/month) for trying AI features.
- **Additional Students (`SCALE` / `GROWTH` — Single Campus, >500 Students):**
  - Triggered once a tenant exceeds **500 active students** on a single campus.
  - Supports either **student-bracket tiers** (e.g., 501–1,500 / 1,501–3,000) or **per-additional-student/term** overage billing (`billable_students = max(0, active_students - 500)`).
  - Includes expanded monthly AI credits per tenant.
- **Multi-Campus Premium (`MULTI_CAMPUS` / `INSTITUTIONAL`):**
  - Required whenever a tenant creates or operates **more than 1 campus** (`campus_branches > 1`).
  - Unlocks cross-branch analytics, consolidated bursary/payroll telemetry, multi-branch admin roles, and institutional AI credit pools.

---

### 2.2 ResultsPRO Scratch Cards (Strictly Paid)
- **Zero Free PINs:** Neither the 500-student free tier nor any paid subscription tier includes free scratch card PINs.
- **Per-PIN / Batch Billing:** Schools (or parents directly) purchase encrypted scratch card batches via Paystack. Schools may configure a markup per PIN on top of the platform unit cost.

---

### 2.3 ResultsPRO AI Features (Monthly Credits per Tenant)
AI capabilities in ResultsPRO (Marksheet OCR, Voice Score Entry, Pre-Publication AI Result Auditor, AI Teacher/Principal Remarks Studio, AI Parent Result Interpreter) are metered via **monthly AI credits assigned per tenant** in `service_users`.

- **Allocation & Reset:**
  - Each tenant receives a monthly credit allowance based on its active tier (`FREE_500`, `SCALE`, `MULTI_CAMPUS`).
  - Credits reset on the tenant's monthly billing/cycle anchor (`ai_credits_reset_at`). Unused base monthly credits do not roll over unless purchased as a top-up pack.
- **Suggested Credit Costs per Action:**
  - `1 credit`: Single student AI remark / Parent Result Interpreter summary
  - `5 credits`: AI Marksheet OCR page scan / Voice score sheet batch
  - `10 credits`: Full-class Pre-Publication AI Result Audit
- **Enforcement:** `service_resultspro` and `resultspro` call `service_users` to check and atomically decrement `tenant_ai_credits` before running an AI job.

---

### 2.4 ClassroomPRO (Paid Study Packs: Single & Group)
ClassroomPRO does **not** grant free school-wide curriculum access. Study Packs already define their `subject`, `class`, `level`, `term`, etc., and can be purchased either for a **single student** or for a **group of students**:

1. **Single Pack Purchase (Individual Student):**
   - Purchased by an individual student (or a parent for 1 specific child) for a single `pack_id`.
   - Grants access only to that single beneficiary student for the pack's allotted term/duration (`grant_source = "PARENT_PURCHASE"` or `"INDIVIDUAL_PURCHASE"`).
2. **Group Pack Purchase (School Tenant or Family Group):**
   - Purchased by a **school (tenant)** or a **family (parent group)** for a group of students.
   - **Every student under that tenant (or family group)** automatically gets access to the purchased pack during the **allotted time** (e.g., `valid_from` → `valid_until` / term expiry), governed by a tenant/family-scoped entitlement (`grant_source = "SCHOOL_BULK"` or `"FAMILY_GROUP"`).
3. **Entitlement Sync:** Study Pack orders, time-boxed group entitlements, and individual licenses are verified/registered with `service_users` so cross-app identity and `scholars_ng/mobile_app` resolve a student's unlocked packs uniformly.

---

### 2.5 TutorsPRO (Pay-per-Session)
- Remains **priced per session** (or prepaid session/hour blocks: e.g., 1 session, 5-hour, 20-hour, 100-hour blocks).
- No subscription tier in ResultsPRO/CampusPRO unlocks free TutorsPRO sessions.

---

### 2.6 CoursesPRO (Fully Paid — 3 Tiers)
CoursesPRO has **no free tier**. All creators/academies must subscribe to one of **3 paid tiers** managed in `service_users` (`app_module = "CoursesPRO"`):

| Tier | Target Audience | Scope |
| :--- | :--- | :--- |
| **Tier 1: Starter** | Solo creators & small academies | Up to 100 students, up to 5 courses, standard video hosting, basic certificates |
| **Tier 2: Pro** | Growing training academies | Up to 1,000 students, up to 25 courses, custom domain, automated certificates, priority support |
| **Tier 3: Enterprise** | Large institutions & bootcamps | Unlimited students & courses, white-label certificates, dedicated account manager, 24/7 SLA |

---

### 2.7 ExamsPRO (Coin Economy + Exam Packs)
ExamsPRO operates on a **Coin Economy** paired with **Exam Packs**:
- **Coins (`coin_balance`):** Users purchase Coin Bundles in the Coin Store (or earn bonus coins via streaks/tournaments) and spend coins on CBT Exam Packs, 1v1 Battle Mode stakes, Tournament registrations, and AI Tutor explanations.
- **Exam Packs:** Subject/exam bundles (e.g., JAMB UTME Pack, WAEC/NECO Pack, ICAN Diet/Level Pack) unlocked via coins or direct Paystack checkout.

---

### 2.8 PuzzlePRO (Paid World Packs: Single & Group)
PuzzlePRO follows the **exact same pack model as ClassroomPRO**, handled centrally in `service_users`:
- **Each World is a Pack** (`world_id` / `pack_id`).
- **Single World Pack Purchase:** Bought for a **single student**, unlocking that World for that individual student.
- **Group World Pack Purchase:** Bought by a **school (tenant)** or **family**, granting **every student under that tenant (or family)** access to that World during the **allotted time** (`valid_from` → `valid_until`).

---

### 2.9 ScholarsNG Mobile App (`scholars_ng/mobile_app`)
- **Free for all users** (Students, Parents, Teachers, School Admins) on iOS and Android.
- No standalone mobile app subscription or download fee.
- Surfaces the user's existing `service_users` entitlements (school campus access, purchased ClassroomPRO packs, PuzzlePRO world packs, TutorsPRO bookings, ExamsPRO coin balance, and paid ResultsPRO scratch card results).

---

## 3. Centralized `service_users` Subscription Engine & Middleware

**All subscription handlers across the entire system live in `service_users`.** Satellite services (`service_resultspro`, `service_campuspro`, `service_classroompro`, `service_tutorspro`, `service_coursespro`, `service_examspro`) do **not** implement separate subscription/billing handlers; all plan checkout, Paystack webhooks, pack/world entitlement minting, AI credit accounting, and quota enforcement are handled in `service_users`.

### 3.1 Tenant Access & Subscription Middleware
Before any protected content or feature is served, requests must pass through **subscription & tenant-access middleware**:
1. **Verify Identity & Tenant Membership:** Validate the `service_users` JWT and confirm the user has an active role/membership (`user_tenant_roles.status = 'active'`) in the requested `tenant_id` (or family group).
2. **Verify Tenant Subscription / Entitlement:**
   - **ResultsPRO / CampusPRO:** Confirm tenant is within the **500-student free tier** (and `1` campus) or holds an active paid `SCALE` / `MULTI_CAMPUS` subscription.
   - **ClassroomPRO / PuzzlePRO:** Confirm the student holds either an active **Single Pack / World** entitlement or an active, non-expired **Group Pack / World** entitlement for their `tenant_id` / family.
   - **CoursesPRO:** Confirm an active paid tier (`Starter`, `Pro`, or `Enterprise`).
   - **ResultsPRO AI:** Confirm sufficient `tenant_ai_credits` before executing AI jobs.
3. **Fail Closed:** Return `403 Forbidden` if the user lacks tenant access, or `402 Payment Required` (with upgrade/pack checkout metadata) if the required subscription, pack, or world entitlement is missing or expired.

### 3.2 Core Data Model Extensions in `service_users`
1. **`plans` & `PlanLimits`** (`service_users/models/subscription.go`, `service_users/utils/subscription_helper.go`):
   - `max_students` (default `FREE_500` = `500`)
   - `max_campuses` (default `FREE_500` & `SCALE` = `1`; `MULTI_CAMPUS` = `999999`)
   - `max_teachers` (e.g., `50` on `FREE_500`)
   - `monthly_ai_credits` (per-tenant monthly AI credit grant)
   - `app_module` (`scholars_ng`, `ResultsPRO`, `CampusPRO`, `CoursesPRO`, `TutorsPRO`, `ClassroomPRO`, `PuzzlePRO`, `ExamsPRO`)
2. **Unified Pack & World Entitlements (`service_users`):**
   - Covers both **ClassroomPRO Study Packs** and **PuzzlePRO Worlds** (`app_module`: `ClassroomPRO` | `PuzzlePRO`, `pack_id` / `world_id`).
   - `scope`: `SINGLE` (single `student_id`) or `GROUP` (`tenant_id` or `family_id` with `valid_from` and `valid_until`).
3. **`tenant_ai_credits`** (`service_users`):
   - `tenant_id`, `monthly_allowance`, `credits_used`, `bonus_credits` (purchased top-ups), `cycle_start`, `cycle_end`
   - Atomic deduction (`UPDATE ... SET credits_used = credits_used + $cost WHERE (monthly_allowance - credits_used + bonus_credits) >= $cost`)
4. **Central Subscription & Entitlement Endpoints (`service_users/main.go`):**
   - `POST /api/v1/subscriptions/checkout` & `POST /api/v1/subscriptions/webhook` — Central checkout & payment verification for all suite tiers, packs, worlds, and AI credit top-ups.
   - `GET /api/v1/subscriptions/tenant/{tenantId}` — Active tier, `active_students`, `free_allowance: 500`, `billable_students`, `active_campuses`, `max_campuses`, and `ai_credits` balance.
   - `GET /api/v1/subscriptions/limits?tenant_id={id}&resource=students|campuses|teachers|ai_credits` — Real-time gate check before creating a student, branch, or AI job.
   - `GET /api/v1/subscriptions/entitlements/check?user_id=...&tenant_id=...&app_module=...&pack_id=...` — Used by middleware and satellite services before serving content.
   - `POST /api/v1/subscriptions/ai-credits/consume` — Atomically deducts AI credits for a tenant (`tenant_id`, `action`, `units`, `idempotency_key`).
   - `GET /api/v1/subscriptions/plans?app_module=...` — Single source of truth for pricing pages across all frontends.

---

## 4. Implementation Roadmap Across the Repo

1. **`service_users` (All Subscription Handlers & Middleware)**:
   - Implement tenant-access + subscription middleware (`RequireTenantSubscription` / `RequirePackOrWorldAccess`) that verifies active tenant membership and entitlement before serving content.
   - Consolidate all subscription, pack/world checkout, and Paystack webhook handlers into `service_users` (for ResultsPRO, CampusPRO, ClassroomPRO, PuzzlePRO, CoursesPRO, TutorsPRO, and ExamsPRO).
   - Update `GetPlanLimits` in `service_users/utils/subscription_helper.go` (`FREE` = `500` students, `1` campus, monthly AI credits; `MULTI_CAMPUS` for `>1` campus).
   - Add `campuses`, `ai_credits`, and `entitlements/check` handlers in `service_users/handlers/subscription.go`, plus `POST /api/v1/subscriptions/ai-credits/consume`.
   - Enforce `max_campuses` on branch creation in `campus_ops` / `tenant` handlers.
   - Update `service_users/seed/seed_plans.go` to reflect all unified plans (ResultsPRO & CampusPRO 500-student free tier, 0 free scratch cards, CoursesPRO 3 paid tiers, TutorsPRO session-based, ClassroomPRO Single/Group Packs, PuzzlePRO Single/Group World Packs, ExamsPRO coin & exam packs).
2. **`classroompro` & `puzzlepro` (Packs & Worlds via `service_users`)**:
   - Route Single Pack / Single World and Group Pack / Group World purchases through `service_users` (`SINGLE` for 1 student; `GROUP` for school tenant or family with `valid_from` → `valid_until`).
   - Enforce `service_users` tenant-access & pack/world entitlement middleware before serving Study Pack or World content.
   - Update `classroompro/src/app/pricing/page.tsx` and PuzzlePRO pricing UI to showcase **Single** vs **Group** (school tenant / family) pack purchases.
3. **`resultspro` & `scholars_ng/landing_page`**:
   - Update `resultspro/src/app/pricing/page.tsx`, `resultspro/src/legacy-pages/Pricing.tsx`, and `scholars_ng/landing_page/src/components/PricingSection.tsx` so:
     - Free tier = **500 students, 1 campus** (ResultsPRO + CampusPRO).
     - Scratch cards are clearly marked **paid separately**.
     - AI features display **monthly tenant credits**.
     - Additional students (>500) & Multi-Campus are clearly marked **Premium**.
   - Wire `resultspro` AI endpoints to call `service_users` `ai-credits/consume`.
4. **`coursespro` & `examspro`**:
   - Ensure `coursespro` pricing & onboarding enforce the 3 paid tiers via `service_users`.
   - Ensure `examspro` coin store & exam pack purchases sync entitlements cleanly with `service_users`.

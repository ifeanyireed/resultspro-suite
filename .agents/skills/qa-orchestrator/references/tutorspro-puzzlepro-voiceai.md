# TutorsPRO, PuzzlePRO & Voice AI Platform — Complete Submodule & Flow Test Playbook

Exhaustive QA specification for **TutorsPRO** (`tutorspro/` + `service_tutorspro/`), **PuzzlePRO** (`puzzlepro/` + `service_puzzlepro/`), and **Voice AI Platform** (`service_voiceai/`).

---

## Part A: TutorsPRO (`tutorspro/` + `service_tutorspro/`, `https://tutors.resultspro.ng`)

### 1. Public Directory, Auth & Onboarding
- **Public & Legal:** `/`, `/tutors` (searchable tutor directory + instant booking drawer), `/apply`, `/how-it-works`, `/pricing`, `/schools`, `/about`, `/contact` (`POST /api/v1/contact/send`), `/faq`, `/support`, `/privacy`, `/terms`.
- **Auth & Onboarding:** `/login` (`SharedLoginPage`), `/signup`, `/forgot-password`, `/reset-password`, `/parent/login`, `/onboard`, `/onboard/{school,teacher,parent,agent}`, `/api/auth/session`.
  - **Active Open Bugs (`BUG-015`, `BUG-016`):** Verify `SharedLoginPage` / `useAuthStore` awaits `POST /api/auth/session` before `router.push` (no cookie race), and verify `/parent/login` posts to `${USERS_API}/api/v1/auth/login` with `/forgot-password` link.

### 2. Student, Tutor, Parent & Admin Portals (`tutorspro/src/app/*`)
| Portal | Routes | Sub-Tabs / Modes | Performable Flows & Checks | APIs |
| :--- | :--- | :--- | :--- | :--- |
| **Student (11 routes)** | `/student/dashboard`, `/find-tutor`, `/bookings`, `/classes`, `/classroom`, `/assignments`, `/progress`, `/certificates`, `/wallet`, `/settings`, `/support` | `/classroom`: `Chat` tab.<br>/settings: **4 tabs** (`profile`, `notifications`, `security`, `billing`). | Search & filter tutors; create 1-on-1 booking (verify optional `pack_id` entitlement + fail-closed Redis 10-min slot lock preventing double booking + `https://meet.resultspro.ng/room/{uuid}` generation); submit post-lesson `StudentExperienceModal` (3 questions + conditional low-rating prompt); view assignments/certificates/progress; check wallet & entitlements; submit support ticket. | `GET /api/public/tutors`, `GET/POST /api/bookings`, `GET /api/entitlements/check`, `GET /api/lessons/assessments`, `POST /api/lessons/experience`, `/api/v1/support/tickets` |
| **Tutor (15 routes)** | `/tutor/onboarding`, `/dashboard`, `/profile`, `/calendar`, `/planner`, `/requests`, `/classroom`, `/whiteboard`, `/resources`, `/student-progress`, `/reviews`, `/earnings`, `/payouts`, `/settings`, `/support` | `/classroom`: `chat` tab + post-lesson rubric. | Complete unified onboarding; edit headline/bio/subjects/hourly rate (`POST /api/tutor/onboarding` invalidates `directory:v2` Redis cache); inspect calendar & booking requests; teach on collaborative HTML5 pointer whiteboard; submit **5-Dimension Student Rubric** (`S = (30U + 25A + 15E + 15I + 15P)/4`, non-masking individual dimensions) + **decoupled 6-dimension Tutor Quality** (`LessonAssessmentForm`); verify 4 non-punitive LQA flags (`LOW_UNDERSTANDING_HIGH_PARTICIPATION`, `SHORT_SESSION_DURATION`, `MISSING_EXIT_ASSESSMENT`, `NO_HOMEWORK_ASSIGNED`); request bank payout (`>= ₦1,000`). | `POST /api/tutor/onboarding`, `GET /api/bookings`, `POST /api/lessons/assessment`, `GET /api/lessons/assessments`, `POST /api/tutor/payouts`, `/api/v1/support/tickets` |
| **Parent (7 routes)** | `/parent/dashboard`, `/progress`, `/history`, `/feedback`, `/notifications`, `/settings`, `/support` | `/notifications`: `all` filter. | View ward learning score & attendance; inspect cumulative progress & session history; confirm `private_notes` are stripped for non-tutors; submit `StudentExperienceModal` with `submittedByParent=true`. | `GET /api/lessons/assessments`, `GET /api/bookings`, `POST /api/lessons/experience`, `/api/v1/support/tickets` |
| **Admin Oversight** | `service_tutorspro` Admin APIs | — | Inspect tutors, bookings, payouts, and LQA report (aggregated flagged lessons, avg student score, avg decoupled tutor quality). | `GET /api/admin/{tutors,bookings,payouts,lqa-report}` |

- **Note on Frontend Fallback-Only Endpoints:** `/public/content/*`, `/public/faq`, `/student/schedule`, `/student/progress`, `/student/settings/*` are not registered in `service_tutorspro/main.go` and degrade via graceful frontend fallbacks.

---

## Part B: PuzzlePRO (`puzzlepro/` + `service_puzzlepro/` + `service_users`, `https://games.resultspro.ng`)

### 1. Public, Code Studio, Schools, Families, Controls & Embed
| Submodule | Route(s) | Sub-Tabs / Modes | Performable Flows & Checks | Backend APIs (`service_puzzlepro` + `service_users`) |
| :--- | :--- | :--- | :--- | :--- |
| **Public & Legal** | `/`, `/about` (redirects `/`), `/contact`, `/privacy`, `/terms`, `/ads.txt` | — | Verify editorial Swiss landing, 5 Progressive Learning Worlds showcase, **White-Label iFrame Embed** section (`/schools/settings` & `/onboard/school` CTAs + `games.resultspro.ng/embed?org_token=EMB.*` snippet), and contact form submission (`/api/contact` -> `/api/v1/contact/send`). | `POST /api/v1/contact/send` |
| **Code Studio** | `/studio` | **3 modes:** `customizer` (avatar + leaderboard), `map` (Worlds 1–6, 636 adventures), `studio` (Blockly + `GameCanvas` + `VictoryModal` + admin waypoint editor) | Sign in via 8-digit student code (`/api/v1/player/code-login`) or verify session (`/api/v1/player/verify-session`); run Blockly blocks on `GameCanvas`; complete level -> verify `GREATEST(stars/score)` upsert, XP update, Redis daily streak increment, Redis Sorted Set (`ZADD`/`ZREVRANK`) rank update, and leaderboard cache invalidation; test admin waypoint & max-blocks persistence. | `service_puzzlepro`: `GET /api/v1/game/{worlds,adventures,levels}`, `POST/PUT /api/v1/game/admin/levels/waypoints`, `POST /api/v1/player/events`, `GET /api/v1/player/{progress,leaderboard,streak,rank}` |
| **Group Code Lookup** | `/codes` | — | Enter 6-digit group code -> render student cards with avatar, XP, and copy/launch 8-digit student access code into `/studio`. | `service_users`: `GET /api/v1/group/students?code=` |
| **Schools Console** | `/schools`, `/schools/students`, `/schools/settings` | Directory + modals + Settings & Billing | View cohorts, mastery %, enrolled coders; add/edit/delete students; assign Worlds 1–6; sync CampusPRO students; print student access codes; poll progress. On `/schools/settings`: save authorised school domain (`POST /api/v1/organisations/profile`), view/rotate signed `EMB.*` token (`POST /api/v1/embed/generate-token`), copy `<iframe src="https://games.resultspro.ng/embed?org_token=...">` snippet, toggle Live Embed Preview, verify seat usage bar + ad-free status + monthly/annual plan toggle + Paystack checkout (`GET /api/v1/billing/plans?app_module=PuzzlePRO`, `POST /api/v1/billing/initialize`), and edit school profile. | `service_users`: `GET/POST/DELETE /api/v1/users`, `PUT /api/v1/users/world`, `POST /api/v1/users/sync-tenant`, `POST /api/v1/organisations/profile`, `POST /api/v1/embed/generate-token`, `GET /api/v1/billing/plans`, `POST /api/v1/billing/initialize`; `service_puzzlepro`: `GET /api/v1/player/progress` |
| **Families Portal** | `/families`, `/families/children` | Directory | View child mastery %, combined XP, badges; add child; assign Worlds 1–6; poll progress. | Same as Schools Console (student/progress endpoints) |
| **Platform Controls Admin** | `/controls` | **3 tabs:** `organisations`, `users`, `subscriptions` | Admin sign-in + forgot/reset password code flow; CRUD organisations (schools/families) + toggle Google Ads; verify `https://games.resultspro.ng/embed?org_token=...` snippet and **Regenerate Signed Token** action inside iFrame Embed Modal; filter/CRUD/batch-import users + assign World 1–6; manage subscriptions & seats. | `service_users`: `/api/v1/organisations{,/google-ads,/profile,/password}`, `/api/v1/{centres,groups,subscriptions}`, `/api/v1/embed/generate-token`, `/api/v1/users/batch`, `/api/v1/auth/{forgot-password,reset-password}` |
| **Iframe Embed & Onboarding** | `/embed`, `/onboarding`, `/onboard/*` | — | Verify `/embed?org_token=EMB.*` mounts `StudioPage` directly, sends parent referrer origin to `GET /api/v1/embed/verify`, enforces `org.Domain` origin whitelist (`403` refusal screen on unauthorized host; allows exact/subdomain match, `*.resultspro.ng`, `*.scholars.ng`, local dev), and returns `organisation`, `entitlements` (`google_ads_enabled`, `plan_name`, `status`, `seats`, `allowed_worlds`, `allowed_domain`), and `token_info`; verify unified onboarding wizards. | `service_users`: `GET /api/v1/embed/verify`, `POST /api/v1/embed/generate-token`, `POST /api/v1/player/handshake` |

---

## Part C: Voice AI Platform (`service_voiceai/` + `service_users` Wallet)

All `/api/v1/voice/*` routes enforce `RequireTenantAndOptionalAuth` (`X-Tenant-ID`, `X-Campus-ID`, Bearer JWT).

### 1. Endpoint Groups & Functional Flows
1. **Agents & Templates (`handlers/agents.go`):**
   - `GET/POST /api/v1/voice/agents`, `PUT/PATCH/DELETE /api/v1/voice/agents/{id}`, `POST /api/v1/voice/agents/seed-templates`.
   - Verify auto-seeding of 5 Scholars templates (`ADMISSIONS_ASSISTANT`, `PARENT_ENGAGEMENT`, `FEES_RECEIVABLES`, `STAFF_ASSISTANT`, `LEARNING_TUTOR`) and 6 Ofia catalog templates.
2. **Knowledge Base & CampusPRO Sync (`handlers/knowledge.go`):**
   - `GET/POST /api/v1/voice/knowledge`, `DELETE /api/v1/voice/knowledge/{id}`, `POST /api/v1/voice/knowledge/sync` (pulls `GET /api/public/campus/voice/school-brief` and stores SHA-256 checksummed `CAMPUSPRO_SYNC` doc).
3. **Outbound Campaigns (`handlers/campaigns.go`):**
   - `GET/POST /api/v1/voice/campaigns`, `POST /api/v1/voice/campaigns/dispatch`.
   - Verify: fail-closed `service_users` PSTN quota check (`402`), `08:00–19:00 Africa/Lagos` WAT quiet hours (`409` unless `force_test`), DNC opt-out skipping, and `FEE_REMINDER` live-invoice check (`GET /api/v1/campus/fees`) skipping `PAID` or `balance_due <= 0`.
4. **Interactive Sessions & Analytics (`handlers/sessions.go`):**
   - `GET /api/v1/voice/sessions`, `POST /api/v1/voice/sessions/{start,turn,end}`, `GET /api/v1/voice/analytics`.
   - Verify: AI disclosure on start; DTMF `9` / `"opt out"` -> DNC + end; DTMF `0` / `"human"` -> `SCHOOL_DESK` escalation; Tier-1 4-digit Parent PIN gate (`POST /api/v1/campus/voice/verify-parent`) before student fee/record disclosure; payment promise logging (`POST /api/v1/campus/fees/payment-promises`); WebRTC (800 kobo/min) & PSTN (3500 kobo/min) billing via idempotent `POST /api/v1/subscriptions/voice/consume`; `WEBRTC_LEARNING` parental consent + daily cap + formative-only `POST /api/voice/session-summary`.
5. **Telephony, Voicebip PSTN, Phone Numbers & DNC (`handlers/telephony.go`):**
   - `POST /api/v1/voice/telephony/inbound`, `GET/PUT/POST /api/v1/voice/voicebip/config` (verify secret masking: `has_api_key`/`has_api_secret` booleans only), `POST /api/v1/voice/voicebip/outbound` (E.164 normalization, DNC, quiet hours, `VB-SIM-*` sandbox), `POST /api/v1/voice/webhooks/voicebip` (`call.inbound` + idempotent `call.completed` deduplicated by `tenant_id + call_id`), `GET/POST /api/v1/voice/phone-numbers`, `GET/POST/DELETE /api/v1/voice/opt-outs` (SHA-256 `phone_hash` only).
6. **Mid-Call Tool Execution (`handlers/tools.go`):**
   - `POST /api/v1/voice/tools/{toolName}` — Enforces `allowed_tools_json` whitelist (`403` when disallowed) across `get_school_brief`, `create_admission_inquiry`, `book_campus_tour`, `verify_parent_pin`, `lookup_live_fee_balance` (hard-blocked unless `parent_verified: true`), `record_payment_promise`, `transfer_human`.
7. **Student Safeguarding Guardrails (`handlers/telephony.go`):**
   - `GET/PUT/POST /api/v1/voice/guardrails` — Enforces `parent_consent_granted`, `daily_minute_cap` (default 20), and daily UTC reset of `minutes_used_today`.

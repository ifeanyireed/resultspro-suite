# Scholars.ng / ResultsPRO Suite — Project Inventory (Phase Zero)

**Generated:** 2026-12-06  
**Repository:** `ifeanyireed/resultspro-suite` (branch: `main`, HEAD: `de9ad24c`)  
**Mode:** Read-Only Discovery  
**Scope Note (2026-12-06):** Per developer directive, `examspro` (`service_examspro`) and `coursespro` (`service_coursespro`) are **excluded from the CampusPRO integration matrix** (they remain standalone products and are NOT to be integrated into CampusPRO).

---

## 1. Repository & Project Instructions Found
- `.agents/AGENT.md` — SMTP Port 465 failover, Cloudinary PNG logo rules for email clients, tenant branding resolution in `service_users`, multi-tenant custom domain routing (`coursespro`), ScholarsNG dual architecture (`(scholars_ng)` landing vs `(scholars_workspace)/[tenant]`), and Universal Host Pattern (5 mods).
- `.agents/skills/qa-orchestrator/SKILL.md` — Phased QA & production readiness playbook (Phases 0–8, Levels 1–3).
- `resultspro_suite_pricing.md` — Unified pricing & central subscription engine in `service_users` (ResultsPRO/CampusPRO 500-student 1-campus free tier, paid scratch cards, monthly AI credits, ClassroomPRO/PuzzlePRO Single & Group packs, TutorsPRO pay-per-session, CoursesPRO 3 paid tiers, ExamsPRO coin economy, free mobile app).
- Additional architecture docs at root: `AGENT.md`, `blueprint.md`, `campuspro_classroompro_resultspro.md`, `classroompro_architecture.md`, `classroompro_study_packs_architecture.md`, `resultspro_redis_infrastructure.md`, `trio_onboarding_architecture.md`, `TESTING_GUIDE.md`, `COURSESPRO_TESTING_GUIDE.md`.

---

## 2. Frontend Applications

| App Directory | Package Name | Framework | Dev Port / Script | Build / Lint Scripts | QA / Test Tooling | Deployment Config |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `scholars_ng/web_app` | `scholars_ng_crm` | Next.js `16.2.6` (App Router + `src/proxy.ts`) | `next dev` | `next build`, `eslint` | None | `vercel.json` (`main: true, dev: false`) |
| `scholars_ng/landing_page` | `scholars_ng_landing` | Next.js `16.2.6` | `next dev` | `next build`, `eslint` | None | `scholars_ng/vercel.json` |
| `scholars_ng/mobile_app` | `school_hub_flutter` | Flutter (Dart SDK `>=3.4.3 <4.0.0`) | `flutter run` | `flutter_lints` | `flutter_test` (dev dep) | `vercel.json` |
| `admin` | `admin-resultspro` | Next.js `^16.3.1` | `next dev -p 3005` | `next build`, `next lint` | None | `vercel.json` |
| `resultspro` | `vite_react_shadcn_ts` | Next.js `^16.1.7` (+ Vite `^5.4.19` legacy) | `next dev` | `next build`, `eslint .` | None | `vercel.json` |
| `classroompro` | `classroompro` | Next.js `16.1.7` | `next dev` | `next build`, `eslint` | None | `vercel.json` |
| `coursespro` | `coursespro` | Next.js `latest` (`src/middleware.ts`) | `next dev -p 3006` | `next build`, `next lint` | None | `vercel.json` |
| `examspro` | `exams_resultspro` | Next.js `16.1.7` | `next dev` | `next build`, `eslint` | None | `vercel.json` |
| `tutorspro` | `resultspro_online_tutors` | Next.js `16.1.7` | `next dev` | `next build`, `eslint` | None | `vercel.json` |
| `puzzlepro` | `puzzlepro` | Next.js `16.2.12` | `next dev` | `next build` (no `lint` script) | None | Asset scripts (`python3`) |
| `landing_page` | `frontend` | Next.js `16.2.3` | `next dev` | `next build`, `eslint` | None | `vercel.json` |

---

## 3. Backend Microservices (Go)

| Service Directory | Go Module | Go Version | HTTP Framework | Test Files (`*_test.go`) | Target Deployment URL (from `.env.example`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `service_users` | `service_users.resultspro.ng` | `1.26.0` | `net/http` (`http.ServeMux`) | `handlers/notifications_test.go` | `https://resultspro-service-users.onrender.com` |
| `service_campuspro` | `service_campuspro.resultspro.ng` | `1.26.0` | `net/http` (`http.ServeMux`) | 0 | `https://resultspro-service-campuspro.onrender.com` |
| `service_resultspro` | `service_resultspro.resultspro.ng` | `1.25.0` | Gin (`gin-gonic/gin`) | 0 | `https://resultspro-service-resultspro.onrender.com` |
| `service_classroompro` | `service_classroompro` | `1.25.0` | Gin (`gin-gonic/gin`) | `handlers/offline_sync_test.go` | `https://resultspro-service-classroompro.onrender.com` |
| `service_coursespro` | `service_coursespro` | `1.25.0` | Gin (`gin-gonic/gin`) + WebSocket | `db/redis_test.go` | `https://resultspro-service-coursespro.onrender.com` |
| `service_examspro` | `exams-resultspro-backend` | `1.25.0` | Gin (`gin-gonic/gin`) + Melody WS | 0 | `https://resultspro-service-examspro.onrender.com` |
| `service_tutorspro` | `service_tutorspro` | `1.25.0` | Gin (`gin-gonic/gin`) | `db/redis_test.go` | `https://resultspro-service-tutorspro.onrender.com` |
| `service_puzzlepro` | `service_puzzlepro` | `1.24` | `net/http` (`http.ServeMux`) | `internal/database/cache_test.go` | `https://resultspro-service-puzzlepro.onrender.com` |

---

## 4. Database, Cache, Auth & Tenant Architecture
- **Database:** Neon Serverless Postgres (Project `resultspro`, ID `odd-brook-45979703`, PG 18, `aws-us-east-2`, `c-5.us-east-2.aws.neon.tech`).
- **Cache:** Upstash Redis / Redis (`REDIS_URL`, `UPSTASH_REDIS_REST_URL`) used across Go services and `scholars_ng/web_app` edge proxy.
- **Central Auth & Billing (`service_users`):**
  - JWT (`golang-jwt/jwt/v5`) via `Authorization: Bearer` or `rp_access_token` / `rp_refresh_token` cookies, with JTI blacklist support (`utils.IsTokenBlacklisted`).
  - RBAC via `middleware.RequireRole(...)` (`super-admin`, `platform-admin`, etc.).
  - App-to-app auth via `X-App-ID` / `X-App-Secret` (`RequireAppAuth`).
  - Central subscription, quota, AI credits, and Paystack webhook engine (`plans`, `TenantAICredit`, `SuitePackEntitlement`).
- **Tenant Resolution:**
  - `scholars_ng/web_app/src/proxy.ts` resolves hostnames via L1 in-memory cache (60s) $\rightarrow$ L2 Upstash Redis (24h) $\rightarrow$ L3 `service_users` (`/api/public/tenant/resolve?domain=...`).
  - `coursespro/src/middleware.ts` handles custom-domain rewriting to `/[tenant]/...`.

---

## 5. Available CLI Tools & Environment
- `git` (`2.51.0`), `go` (`go1.26.4 darwin/amd64`), `node` (`v24.17.0`), `npm` (`11.13.0`), `npx` (`11.13.0`)
- `psql` (`14.18`), `neon` (`6.2.3`), `vercel` (`60.1.3`), `flutter` (`/usr/local/share/flutter/bin/flutter`), `docker` (`28.3.3`)
- Not globally installed: `tsc`, `eslint`, `playwright`, `render` (local `node_modules` / `npx` can run project `tsc` and `eslint`).

---

## 6. Immediate Discovery Observations & Risks
1. **CORS Header Mismatch on Satellite Go Services:** `service_classroompro/main.go`, `service_tutorspro/main.go`, and `service_examspro/main.go` do not allow `X-Tenant-ID`, `X-Tenant-Slug`, or `X-Tenant-Domain` in `AllowHeaders` (and `service_examspro` sets `AllowCredentials: false`), conflicting with `.agents/AGENT.md` Mod 4.
2. **Dockerfile Go Version Skew:** `service_puzzlepro/Dockerfile` uses `golang:1.22-alpine` while `service_puzzlepro/go.mod` specifies `go 1.24`.
3. **Missing `.env` / `.env.example`:** `service_campuspro` has neither `.env` nor `.env.example` locally.
4. **Zero Frontend Automated Tests & No CI/CD:** No `.github/workflows` found; 0 frontend unit/integration/E2E test suites; only 5 `*_test.go` files across 8 Go services.
5. **Render Cold-Start / Reachability:** Initial 5s `curl` probe to `service_users` `/health` timed out (000); remaining Render endpoints need higher timeout / cold-start verification in Phase Three.
6. **Legacy Artifacts in Repo:** Compiled Go binaries (`service_users/api_server`, `test_build`, `tmp_build`, `service_classroompro/service_classroompro`, `service_resultspro/service_resultspro.resultspro.ng`), backup `.zip` files in `admin/` and `scholars_ng/web_app/`, and one-off `fix_*.js` scripts in `scholars_ng/web_app/`.

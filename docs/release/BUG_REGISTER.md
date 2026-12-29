# Scholars.ng / ResultsPRO Suite — Bug Register

**Last Updated:** 2026-12-29  
**Severities:** `P0` Critical (Release Blocker) | `P1` High | `P2` Medium | `P3` Low

---

## Active & Resolved Bugs

| Bug ID | App / Service | Feature | Severity | Status | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **BUG-001** | `service_campuspro` | API Authentication & Tenant Isolation | `P0` | `FIXED (Level 1 Verified)` | All protected institutional routes in `service_campuspro/main.go` now enforce `middleware.RequireAuth` (HS256 JWT + tenant membership) while keeping `/health` and `/api/public/campus/*` public. Verified via `auth_test.go` (7/7 subtests pass). |
| **BUG-002** | `service_resultspro` | Tenant Resolution | `P1` | `FIXED (Level 1 Verified)` | Removed hardcoded `"laurel"`, `"laurelacademy"`, `"laurel-academy"` -> `"tenant-greenwoodhigh"` alias in `service_resultspro/middleware/auth.go`. Verified via `auth_test.go`. |
| **BUG-003** | `service_classroompro`, `service_tutorspro` | CORS Preflight (`X-Tenant-*` Headers) | `P1` | `FIXED (Level 1 Verified)` | Added `X-Tenant-ID`, `x-tenant-id`, `X-Tenant-Slug`, `x-tenant-slug`, `X-Tenant-Domain`, `x-tenant-domain` to `AllowHeaders` in `service_classroompro/main.go` and `service_tutorspro/main.go`. |
| **BUG-004** | `service_puzzlepro` | Docker Build | `P2` | `FIXED (Level 1 Verified)` | Updated `service_puzzlepro/Dockerfile` base image from `golang:1.22-alpine` to `golang:1.24-alpine` to match `go.mod`. |
| **BUG-005** | `service_users` | Go Workspace Build (`./...`) | `P1` | `OPEN` | `go build ./...`, `go vet ./...`, and `go test ./...` fail in `service_users` because `scripts/` and `seed/` each contain multiple standalone `func main()` files in the same package directory. |
| **BUG-006** | Core Frontends (`scholars_ng/web_app`, `admin`, `resultspro`, `classroompro`) | ESLint / Next.js 16 Lint | `P2` | `OPEN (tutorspro fixed)` | `npm run lint` still fails in `web_app`, `admin` (`next lint` removed in Next 16), `resultspro`, and `classroompro` (missing `eslint.config.*`). `tutorspro` now passes (`0 errors, 270 warnings` via `tutorspro/eslint.config.mjs`). |

---

## Detailed Bug Entries

### BUG-001 — `service_campuspro` Missing JWT Authentication Middleware
- **Application:** `service_campuspro`
- **Feature:** Protected institutional endpoints (`/api/v1/campus/*`, `/api/student/*`, `/api/parent/*`, `/api/teacher/*`)
- **Severity / Priority:** `P0` / Immediate
- **Root Cause:** `service_campuspro/main.go:222` wrapped all routes in `middleware.RequireTenantScope(handler)` without verifying `service_users` JWTs.
- **Reproduction Steps:** Send `GET /api/v1/campus/staff` with `X-Tenant-ID: tenant-greenwoodhigh` and no `Authorization` header or cookie; returns `200` instead of `401 Unauthorized`.
- **Proposed Fix:** Add `middleware.RequireAuth` in `service_campuspro/middleware/auth.go` verifying HS256 `service_users` JWTs (`Authorization: Bearer` or `rp_access_token` cookie) + tenant membership check, and apply it to all protected routes while keeping `/health` and `/api/public/campus/*` accessible.
- **Files Affected:** `service_campuspro/middleware/auth.go`, `service_campuspro/main.go`, `service_campuspro/middleware/auth_test.go`

### BUG-002 — `service_resultspro` Cross-Tenant Alias (`laurel` -> `tenant-greenwoodhigh`)
- **Application:** `service_resultspro`
- **Feature:** Tenant ID resolution
- **Severity / Priority:** `P1` / High
- **Root Cause:** `service_resultspro/middleware/auth.go:42` included `"laurel", "laurelacademy", "laurel-academy"` in the Greenwood High switch case.
- **Reproduction Steps:** Call `ResolveCanonicalTenantID("laurelacademy")`; returns `"tenant-greenwoodhigh"`.
- **Proposed Fix:** Remove the `"laurel"`, `"laurelacademy"`, `"laurel-academy"` case values from `ResolveCanonicalTenantID`.
- **Files Affected:** `service_resultspro/middleware/auth.go`, `service_resultspro/middleware/auth_test.go`

### BUG-003 — `service_classroompro` & `service_tutorspro` CORS Missing `X-Tenant-*` Headers
- **Application:** `service_classroompro`, `service_tutorspro`
- **Feature:** Cross-origin browser API calls
- **Severity / Priority:** `P1` / High
- **Root Cause:** `cors.Config{ AllowHeaders: ... }` in `main.go` only listed `Origin, Content-Type, Accept, Authorization, X-App-ID, X-App-Secret`.
- **Proposed Fix:** Add `X-Tenant-ID`, `x-tenant-id`, `X-Tenant-Slug`, `x-tenant-slug`, `X-Tenant-Domain`, `x-tenant-domain` to `AllowHeaders`.
- **Files Affected:** `service_classroompro/main.go`, `service_tutorspro/main.go`

### BUG-004 — `service_puzzlepro` Dockerfile Go Version Skew
- **Application:** `service_puzzlepro`
- **Feature:** Container build
- **Severity / Priority:** `P2` / Medium
- **Root Cause:** `service_puzzlepro/Dockerfile:1` pins `FROM golang:1.22-alpine AS builder` while `go.mod` specifies `go 1.24`.
- **Proposed Fix:** Update `FROM golang:1.22-alpine AS builder` to `FROM golang:1.24-alpine AS builder`.
- **Files Affected:** `service_puzzlepro/Dockerfile`
| **BUG-007** | `scholars_ng/web_app`, `resultspro` | Tenant Resolution Fallback | `P1` | `FIXED (Level 1 Verified)` | Removed hardcoded `'tenant-greenwoodhigh'` / `'reedbreed.resultspro.ng'` fallbacks in `scholars_ng/web_app/src/app/layout.tsx`, `scholars_ng/web_app/src/app/(portal)/student/future-skills/[cohortId]/peers/page.tsx`, `resultspro/src/context/CampusProContext.tsx`, and `resultspro/src/lib/api.ts`. Verified via `tsc --noEmit` + `next build`. |
| **BUG-008** | `scholars_ng/mobile_app` | Flutter Build & Dependencies | `P1` | `NEEDS RE-VERIFICATION` | `pubspec.yaml` now declares `http: ^1.2.2`, `flutter_secure_storage`, `sqflite`, and `path_provider`, and `api_client.dart` / `suite_services.dart` / `session_context.dart` were added (`586f0e44`, `f7c9797e`, `6a82858e`). `flutter analyze` / `flutter test` could not run inside the sandbox (`operation not permitted: flutter`). |
| **BUG-009** | `scholars_ng/web_app` | Edge Portal Role Authorization | `P2` | `FIXED (Level 1 Verified)` | Added role-to-portal enforcement in `scholars_ng/web_app/src/proxy.ts` for `/admin`, `/teacher`, `/parent`, and `/student` (allowing `super-admin`/`platform-admin`, redirecting mismatched roles to their primary dashboard or `/login?reason=forbidden`). Verified via `tsc --noEmit` + `next build`. |
| **BUG-010** | `scholars_ng/web_app`, `admin`, `resultspro`, `classroompro`, `tutorspro`, `scholars_ng/landing_page` | Dead Links & Placeholders | `P2` | `FIXED (Auth Links)` | Wired all 6 `href="#"` Forgot Password links (`SharedLoginPage.tsx` in `web_app`, `classroompro` -> `/forgot-password`; `admin`, `resultspro` -> `/support`; `tutorspro` -> `/contact`). Minor `admin/classroompro` `"coming soon"` notice & `landing_page` footer `#` link remain low-priority `P3`. |
| **BUG-011** | `scholars_ng/web_app` | Quick Demo Dashboard Access (`/login`) | `P2` | `FIXED (Level 1 Verified)` | Gated Quick Demo Dashboard Access in `scholars_ng/web_app/src/app/login/page.tsx` to `NODE_ENV === 'development'` on `localhost` / `127.0.0.1` / `*.localhost`, and updated `handleQuickDemo` to populate `identifier` (`cfg.demoEmail`) and `password` (`Password123!`) instead of setting a fake `demo-jwt-*` cookie. Verified via `npx tsc --noEmit`. |
| **BUG-012** | `scholars_ng/web_app` | Login Endpoint Path (`/login`) | `P0` | `FIXED (Level 1 Verified)` | `scholars_ng/web_app/src/app/login/page.tsx` called `api.post('/auth/login', ...)` where `api.baseURL` already ends in `/api`, hitting `/api/auth/login` (`404 page not found`) on `service_users`. Updated to `api.post('/v1/auth/login', ...)` and verified via `npx tsc --noEmit`. |
| **BUG-013** | `service_classroompro` | Startup Gin Route Panic | `P0` | `FIXED (Level 1 Verified)` | `service_classroompro/main.go` registered `/teacher/packs`, `/admin/packs/:packId/moderate`, `/admin/packs/entitlements/:id/revoke`, and `/learning-gaps/student/:studentId` in both `content` and `protected` groups, causing Gin startup panic (`handlers are already registered for path '/api/teacher/packs'`). Removed the 4 duplicate registrations from `content`, keeping them in `protected`. |
| **BUG-014** | `resultspro` | Student Dashboard Profile Fallback | `P2` | `FIXED (Level 1 Verified)` | `resultspro/src/app/dashboard/layout.tsx` `activeProfile` checked `pathname.startsWith("/dashboard/student")` (missing `pathname === "/dashboard"`), causing the Student Dashboard (`/dashboard`) to fall through to the Principal profile with hardcoded `@laurel.scholars.ng` emails. Updated to match `pathname === "/dashboard" || pathname.startsWith("/dashboard/student")`, read `localStorage.getItem("user")`, and remove hardcoded `@laurel.scholars.ng` fallback emails. |
| **BUG-015** | `tutorspro` | Login Session Cookie Race (`SharedLoginPage` / `useAuthStore`) | `P1` | `OPEN` | `tutorspro/src/store/useAuthStore.ts:51` invokes `void persistClientSession(token, refreshToken)` without awaiting `POST /api/auth/session`, and `SharedLoginPage.tsx:66-69` immediately calls `router.push(targetPath)` (`/(tutor\|student\|parent)/dashboard`), racing `tutorspro/src/middleware.ts` cookie validation. |
| **BUG-016** | `tutorspro` | Parent Login Endpoint & Forgot Password Link (`/parent/login`) | `P1` | `OPEN` | `tutorspro/src/app/parent/login/page.tsx:23` posts to `api.post('/auth/login', ...)` (targeting `service_tutorspro` instead of `${USERS_API}/api/v1/auth/login` on `service_users`), omits `refresh_token` / awaited cookie persistence, and line 72 links Forgot Password to `/contact` instead of `/forgot-password`. |
| **BUG-017** | `service_users` | `go vet` IPv6 Host-Port Format (`utils/email.go`) | `P3` | `OPEN` | `go vet ./utils/...` reports `utils/email.go:86:22: address format "%s:%s" does not work with IPv6 (passed to net.Dial at L154)`. Use `net.JoinHostPort(smtpHost, smtpPort)` instead of `fmt.Sprintf("%s:%s", ...)`. |

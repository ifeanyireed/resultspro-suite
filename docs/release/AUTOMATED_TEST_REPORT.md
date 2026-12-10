# Scholars.ng / ResultsPRO Suite — Automated Test Report (Level 1)

**Last Updated:** 2026-12-10  
**Scope:** Batch 1 — Build, Vet, Unit Tests (6 in-scope Go services) & TypeScript/Lint Checks (6 core frontends).  
**Note:** `examspro` (`service_examspro`) and `coursespro` (`service_coursespro`) are excluded from the CampusPRO integration matrix.

---

## 1. Go Backend Services — Batch 1 Results

| Service | `go build ./...` | `go vet ./...` | `go test ./...` | Outcome | Details / Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `service_users` | **FAIL** (`./...`) / **PASS** (`.`) | **FAIL** (`./...`) / **PASS** (`.`) | **PASS** (`./handlers/...`, `1.268s`) | **PARTIAL / FAIL** | `./...` fails because `scripts/` (`fix_db.go`, `check_db.go`, `fix_pass.go`, `test_apps.go`, `test_db.go`, `test_hash.go`) and `seed/` (`seed_plans.go`, `main.go`, `seed_tutors.go`) each declare multiple `func main()` in the same package directory. Main server (`go build -o /dev/null .`, `go vet .`) and `handlers` tests pass. |
| `service_campuspro` | **PASS** | **PASS** | `[no test files]` | **PASS (0 tests)** | Compiles and passes `go vet ./...`; 0 unit/integration test files exist. |
| `service_resultspro` | **PASS** | **PASS** | `[no test files]` | **PASS (0 tests)** | Compiles and passes `go vet ./...`; 0 unit/integration test files exist. |
| `service_classroompro` | **PASS** | **PASS** | **PASS** (`handlers`, `1.481s`) | **PASS** | `service_classroompro/handlers` (`offline_sync_test.go`) passed in `1.481s`. |
| `service_tutorspro` | **PASS** | **PASS** | **PASS** (`db`, `3.087s`) | **PASS** | `service_tutorspro/db` (`redis_test.go`) passed in `3.087s`. |
| `service_puzzlepro` | **PASS** | **PASS** | **PASS** (`internal/database`, `1.087s`) | **PASS** | `service_puzzlepro/internal/database` (`cache_test.go`) passed in `1.087s`. |

---

## 2. Core Frontend Applications — Batch 1 Results

| Application | `npx tsc --noEmit` | `npm run lint` | Outcome | Details / Evidence |
| :--- | :--- | :--- | :--- | :--- |
| `scholars_ng/web_app` | **PASS** | **FAIL** | **FAIL (Lint)** | `eslint` reported **703 problems (433 errors, 270 warnings)**: root one-off CommonJS scripts (`fix_*.js`, `generate_*.js`, `mockPulse.js`) trigger `@typescript-eslint/no-require-imports`, plus `@typescript-eslint/no-explicit-any` and `react-hooks/set-state-in-effect` in `src/lib/landingConfig.ts:306`. |
| `admin` | **PASS** | **FAIL** | **FAIL (Lint config)** | `next lint` failed: `Invalid project directory provided, no such directory: .../admin/lint` (Next.js 16 CLI removed `next lint`). |
| `resultspro` | **PASS** | **FAIL** | **FAIL (Lint)** | `eslint .` reported **1,475 problems (705 errors, 770 warnings)** — also linting `.next/dev/` build output (`ESLintEnvWarning`) plus `@typescript-eslint/no-explicit-any` and `react-refresh/only-export-components`. |
| `classroompro` | **PASS** | **FAIL** | **FAIL (Lint config)** | `eslint` failed: `ESLint couldn't find an eslint.config.(js|mjs|cjs) file` (ESLint 9 flat config missing). |
| `tutorspro` | **PASS** | **FAIL** | **FAIL (Lint)** | `eslint` reported **386 problems (179 errors, 207 warnings)** (`@typescript-eslint/no-explicit-any`, `react/no-unescaped-entities`, unused vars). |
| `puzzlepro` | **PASS** | **N/A** | **PASS (No lint script)** | `tsc --noEmit` passed; `package.json` defines no `lint` script. |

---

## 3. Phase 1 Defect Fix Regression Verification (2026-12-06)

| Service | Verification Command | Result | Evidence |
| :--- | :--- | :--- | :--- |
| `service_campuspro` | `go build ./... && go vet ./... && go test -v ./middleware/...` | **PASS** | `TestRequireAuthAndTenantIsolation` (7/7 subtests: missing token 401, invalid sig 401, expired 401, mismatched tenant 403, Bearer 200, `rp_access_token` cookie 200, super-admin cross-tenant 200) passed in `1.172s`. |
| `service_resultspro` | `go build ./... && go vet ./... && go test -v ./middleware/...` | **PASS** | `TestResolveCanonicalTenantID_NoCrossTenantLaurelAlias` passed in `0.929s`. |
| `service_classroompro` | `go build ./... && go vet ./... && go test ./...` | **PASS** | Compiles cleanly with updated CORS `AllowHeaders`; `handlers` tests pass. |
| `service_tutorspro` | `go build ./... && go vet ./... && go test ./...` | **PASS** | Compiles cleanly with updated CORS `AllowHeaders`; `db` tests pass. |
| `service_puzzlepro` | `Dockerfile` updated to `golang:1.24-alpine` | **PASS (Config)** | Matches `go.mod` (`go 1.24`). |

---

## 4. Batch 2 — Next.js Production Builds & Flutter Analyze (2026-12-06)

| Application | Command | Result | Details / Evidence |
| :--- | :--- | :--- | :--- |
| `scholars_ng/web_app` | `npm run build` (`next build`) | **PASS** | Compiled in 50s, TypeScript finished, 106/106 pages generated (`BUILD_WEBAPP_OK`). |
| `scholars_ng/landing_page` | `npm run build` (`next build`) | **PASS** | Compiled in 43s, TypeScript finished, 9/9 pages generated (`BUILD_SCHOLARS_LP_OK`). |
| `admin` | `npm run build` (`next build`) | **PASS** | Compiled in 3.1m, TypeScript finished, 73/73 pages generated (`BUILD_ADMIN_OK`). |
| `resultspro` | `npm run build` (`next build`) | **PASS** | Compiled in 7.4m, 39/39 pages generated (`BUILD_RESULTSPRO_OK`). |
| `classroompro` | `npm run build` (`next build`) | **PASS** | Compiled in 3.4m, TypeScript finished, 66/66 pages generated (`BUILD_CLASSROOMPRO_OK`). |
| `tutorspro` | `npm run build` (`next build`) | **PASS** | Compiled in 3.2m, 52/52 pages generated (`BUILD_TUTORSPRO_OK`). |
| `puzzlepro` | `npm run build` (`next build`) | **PASS** | Compiled in 4.2m, 23/23 pages generated (`BUILD_PUZZLEPRO_OK`). |
| `scholars_ng/mobile_app` | `flutter analyze --no-pub` | **FAIL** | Missing `package:http/http.dart` in `pubspec.yaml` (`lib/core/offline/mobile_sync_engine.dart:10`) + unfetched Flutter packages. |

---

## 5. Batch 3 — Post-Fix Frontend Verification (`BUG-007`, `BUG-009`, `BUG-010`) (2026-12-06)

| Application | Verification Command | Result | Evidence |
| :--- | :--- | :--- | :--- |
| `scholars_ng/web_app` | `npx tsc --noEmit && npm run build` | **PASS** | 106/106 pages compiled & generated (`VERIFY_WEBAPP_OK`). |
| `resultspro` | `npx tsc --noEmit && npm run build` | **PASS** | 39/39 pages compiled & generated (`VERIFY_RESULTSPRO_OK`). |
| `classroompro` | `npx tsc --noEmit && npm run build` | **PASS** | 66/66 pages compiled & generated (`VERIFY_CLASSROOMPRO_OK`). |
| `admin` | `npx tsc --noEmit && npm run build` | **PASS** | 73/73 pages compiled & generated (`VERIFY_ADMIN_OK`). |
| `tutorspro` | `npx tsc --noEmit && npm run build` | **PASS** | 52/52 pages compiled & generated (`VERIFY_TUTORSPRO_OK`). |
| Live Render HTTP Probe | `curl -m 30 .../health` | **BLOCKED (Sandbox)** | Outbound network `curl` requires interactive permission in this environment; live API/browser verification deferred to Phase Four interactive testing with developer. |

---

## 6. Batch 4 — Post-Sync Re-Verification (`dev` HEAD `6a82858e`) (2026-12-10)

| Application / Service | Verification Command | Result | Details / Evidence |
| :--- | :--- | :--- | :--- |
| `service_tutorspro` | `go build ./... && go vet ./... && go test ./...` | **PASS** | `service_tutorspro/db` and `service_tutorspro/handlers` (including new `lesson_assessment_test.go`) passed. |
| `tutorspro` | `npx tsc --noEmit && npm run lint` | **PASS** | `eslint` exited 0 with `0 errors, 270 warnings` (`tutorspro/eslint.config.mjs`). |
| `scholars_ng/mobile_app` | `flutter analyze` | **BLOCKED (Sandbox)** | `flutter` binary could not execute inside sandbox (`operation not permitted: flutter`). `pubspec.yaml` now includes `http: ^1.2.2`, `flutter_secure_storage`, `sqflite`, `path_provider`. |

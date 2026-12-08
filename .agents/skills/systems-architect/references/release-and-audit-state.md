# Release, Audit & Known Gaps State

Distilled from `docs/release/{PROJECT_INVENTORY,ARCHITECTURE_AUDIT,APPLICATION_READINESS,AUTOMATED_TEST_REPORT,BUG_REGISTER,FRONTEND_TEST_REPORT,MODULE_TEST_MATRIX,RELEASE_STATUS,SESSION_LOG}.md`, `TESTING_GUIDE.md`, `COURSESPRO_TESTING_GUIDE.md`, and `last_cli_memory.md`.

*(Snapshot as of 2026-12-07 — verify against current code before acting.)*

---

## 1. Open Architectural Gaps (`ARCHITECTURE_AUDIT.md`)

1. **Ambiguous Postgres Table Ownership (`service_users` vs `service_campuspro`)**: `service_users/schema.sql` still defines legacy academic tables (`academic_sessions`, `terms`, `classes`, `sections`, `usr_subjects`) and duplicate `campus_*` tables (`campus_timetable_slots`, `campus_admissions_inquiries`, `campus_fee_structures`, `campus_student_invoices`, `campus_library_books`, `campus_transport_routes`, `campus_hostel_allocations`) alongside `service_campuspro/db/schema.go` in the same Neon Postgres DB.
2. **`service_resultspro` Decoupled from `service_campuspro` & `service_users`**:
   - No HTTP client querying `service_campuspro` for authoritative students, classes, subjects, or sessions/terms.
   - Does not sync published results to `POST /api/v1/campus/exam-scores/sync`.
   - Does not call `service_users` `/api/v1/subscriptions/ai-credits/consume` or `/api/v1/subscriptions/limits`.
3. **Unwired Entitlements (`service_tutorspro` & `service_puzzlepro`)**: Neither service calls `service_users` `/api/v1/subscriptions/entitlements/check` (only `service_classroompro/handlers/study_packs.go` is wired).
4. **Hardcoded Tenant Alias in `service_campuspro`**: `service_campuspro/middleware/tenant.go` flagged for hardcoded `"greenwoodhigh"` / `"tenant-1"` -> `"tenant-greenwoodhigh"` fallback.
5. **Test & CI Gaps**: `service_campuspro` and `service_resultspro` have 0 handler/DB CRUD tests; `service_campuspro` lacks local `.env`/`.env.example`; all 11 frontends lack automated unit/E2E suites; no `.github/workflows` exist.
6. **Mobile App Wiring & Verification**: `scholars_ng/mobile_app` now includes `http`/`flutter_secure_storage`/`sqflite`/`path_provider`, `SuiteServices`, `SessionContext`, and primary `MOD-00`–`MOD-06` wiring; `flutter analyze` and `MB-01`–`MB-05` simulator/device verification remain pending on a Flutter SDK host.
7. **Repo Clutter & Excluded Service CORS**: Compiled Go binaries and backup `.zip` files exist in repo; `service_examspro/main.go` lacks `X-Tenant-*` CORS headers.

---

## 2. Bug Register Summary (`BUG_REGISTER.md`)

### Open
- **`BUG-005` (`P1`, `service_users`)**: `go build ./...`, `go vet ./...`, `go test ./...` fail due to multiple `func main()` files in `scripts/` and `seed/` (`go build .`, `go vet .`, `go test ./handlers/...` pass).
- **`BUG-006` (`P2`, 5 Core Frontends)**: `npm run lint` fails across `scholars_ng/web_app`, `admin` (`next lint` removed in Next 16), `resultspro` (lints `.next/dev/`), `classroompro` (missing ESLint 9 flat config), `tutorspro`.
- **`BUG-008` (`P1`, `scholars_ng/mobile_app`)**: `http: ^1.2.2` added to `pubspec.yaml`; pending `flutter pub get` + `flutter analyze` verification on a Flutter SDK host.
- **Minor `P3` (`BUG-010`)**: `admin/classroompro/page.tsx:68` placeholder text; `scholars_ng/landing_page/Footer.tsx:133` `href="#"`.

### Fixed (Level 1 Verified)
- `BUG-001` (`service_campuspro` `RequireAuth` HS256 JWT + tenant check), `BUG-002` (`service_resultspro` removed cross-tenant alias), `BUG-003` (`service_classroompro`/`service_tutorspro` `X-Tenant-*` CORS headers), `BUG-004` (`service_puzzlepro` Go 1.24 Dockerfile), `BUG-007` (removed hardcoded tenant fallbacks in `web_app`/`resultspro`), `BUG-009` (`web_app` role-to-portal guard in `src/proxy.ts`), `BUG-010` (wired Forgot Password links), `BUG-011` (gated Quick Demo login to dev localhost), `BUG-012` (`web_app` `/v1/auth/login` + `JWT_SECRET` parity), `BUG-013` (`service_classroompro` duplicate Gin routes), `BUG-014` (`resultspro` `/dashboard` route match).

---

## 3. Release Readiness (`RELEASE_STATUS.md`, `MODULE_TEST_MATRIX.md`)

- **Overall Status**: `NOT READY`
- **Phases**: Discovery (`PASSED`), Architecture Audit (`PASSED`), App Readiness (`PASSED`), Level 1 Automated (`PASSED` locally: `tsc` + `next build` on 7 Next.js apps; Go unit tests), Level 2 Browser (`IN PROGRESS`: `FT-001`–`FT-003` passed; `FT-004`–`FT-006` queued), Level 3 Cross-App E2E / Security / Deployment (`NOT STARTED`).
- **Module Matrix (36 groups)**: 3 `PASSED` (`NG-01`, `NG-02`, `RP-01`), 28 `PENDING`, 5 `BLOCKED` (`MB-01`–`MB-05` mobile app on `BUG-008`).

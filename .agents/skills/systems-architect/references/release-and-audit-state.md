# Release, Audit & Known Gaps State

Distilled from `docs/release/{PROJECT_INVENTORY,ARCHITECTURE_AUDIT,APPLICATION_READINESS,AUTOMATED_TEST_REPORT,BUG_REGISTER,FRONTEND_TEST_REPORT,MODULE_TEST_MATRIX,RELEASE_STATUS,SESSION_LOG}.md`, `TESTING_GUIDE.md`, `COURSESPRO_TESTING_GUIDE.md`, and `last_cli_memory.md`.

*(Snapshot as of 2026-12-29, `dev` `1d149ae5` — verify against current code before acting.)*

---

## 1. Open Architectural Gaps (`ARCHITECTURE_AUDIT.md`)

1. **Ambiguous Postgres Table Ownership (`service_users` vs `service_campuspro`)**: `service_users/schema.sql` still defines legacy academic tables (`academic_sessions`, `terms`, `classes`, `sections`, `usr_subjects`) and duplicate `campus_*` tables (`campus_timetable_slots`, `campus_admissions_inquiries`, `campus_fee_structures`, `campus_student_invoices`, `campus_library_books`, `campus_transport_routes`, `campus_hostel_allocations`) alongside `service_campuspro/db/schema.go` in the same Neon Postgres DB.
2. **`service_resultspro` Decoupled from `service_campuspro` & `service_users`**:
   - No HTTP client querying `service_campuspro` for authoritative students, classes, subjects, or sessions/terms.
   - Does not sync published results to `POST /api/v1/campus/exam-scores/sync`.
   - Does not call `service_users` `/api/v1/subscriptions/ai-credits/consume` or `/api/v1/subscriptions/limits`.
3. **Unwired Entitlements (`service_puzzlepro`)**: `service_puzzlepro` does not yet call `service_users` `/api/v1/subscriptions/entitlements/check` (`service_classroompro/handlers/study_packs.go` and `service_tutorspro/handlers/entitlements.go` are wired).
4. **Hardcoded Tenant Alias in `service_campuspro`**: `service_campuspro/middleware/tenant.go` flagged for hardcoded `"greenwoodhigh"` / `"tenant-1"` -> `"tenant-greenwoodhigh"` fallback.
5. **Test & CI Gaps**: `service_campuspro` and `service_resultspro` have 0 handler/DB CRUD tests; `service_campuspro` lacks local `.env`/`.env.example`; all 11 frontends lack automated unit/E2E suites. Mobile CI is now configured via `.github/workflows/mobile-apk.yml` (Android APK) and `codemagic.yaml` (`android-apk-dev` + `ios-testflight` for `ng.scholars.app`), and `service_users/handlers/agent_referral_test.go` covers referral resolution.
6. **Mobile App Wiring & Verification**: `scholars_ng/mobile_app` is rebranded to **ResultsPro** with `http`/`flutter_secure_storage`/`sqflite`/`path_provider`/`google_maps_flutter`, `SuiteServices` (production `*.vercel.app` defaults), `SessionContext` (`avatarUrl`, 6 roles incl. Field Agent Hub), `EntitlementService.resolveSubscribedModules()`, `ProfilePage` 4-tab `/account` parity (with 20 bundled web character avatars), `MOD-00`–`MOD-06` (ExamsPRO 4-tab hub with `Analytics` welcome tab, `Battle Mode` E2E, 4-step web Quiz Setup, `Exams` 2nd bottom-nav tab, and `SqliteOfflineStore` v3 + `ExamsOfflineSyncEngine` offline packs), Gaussian-blurred `FloatingAmbientOrbs`, gradient bokeh iOS/Android adaptive icons, and passing `flutter analyze` + automated tests (`dashboard_rework_test.dart`, `exams_pro_phase1_test.dart`, `profile_account_test.dart`, `exams_offline_pack_test.dart`). Real device / TestFlight interactive QA (`MB-01`–`MB-08`) remains pending.
7. **Repo Clutter & Excluded Service Hygiene**: Compiled Go binaries and backup `.zip` files exist in repo; `service_examspro` CORS (`X-Tenant-*` + `AllowCredentials: true`), `332,370` `nat_exams_question_options` Neon Postgres backfill, and Redis empty-options cache guard are now resolved on `dev`.

---

## 2. Bug Register Summary (`BUG_REGISTER.md`)

### Open
- **`BUG-005` (`P1`, `service_users`)**: `go build ./...`, `go vet ./...`, `go test ./...` fail due to multiple `func main()` files in `scripts/` and `seed/` (`go build .`, `go vet .`, `go test ./handlers/... ./services/... ./utils/...` pass).
- **`BUG-006` (`P2`, 4 Core Frontends)**: `npm run lint` fails across `scholars_ng/web_app`, `admin` (`next lint` removed in Next 16), `resultspro` (lints `.next/dev/`), and `classroompro` (missing ESLint 9 flat config). `tutorspro` now passes (`0 errors, 270 warnings` via `tutorspro/eslint.config.mjs`).
- **`BUG-008` (`P1`, `scholars_ng/mobile_app`)**: Resolved locally/CI — `flutter analyze` (`No issues found!` on `framer_motion.dart`) and `test/dashboard_rework_test.dart` (18/18 passed) pass on Flutter SDK host; only sandboxed `flutter` execution is restricted (`operation not permitted: flutter`).
- **`BUG-017` (`P3`, `service_users`)**: `go vet ./utils/...` flags `utils/email.go:86:22` (`"%s:%s"` IPv6 host-port warning).
- **Seed Coverage**: All 6 `@scholars.ng` roles (`student`, `parent`, `teacher`, `admin`, `agent`, and independent `tutor`) are seeded in Neon Postgres (`Password123!`).
- **`BUG-015` (`P1`, `tutorspro`)**: Login session cookie race in `tutorspro/src/store/useAuthStore.ts` (`void persistClientSession` not awaited before `router.push` in `SharedLoginPage.tsx`), racing `middleware.ts`.
- **`BUG-016` (`P1`, `tutorspro`)**: `tutorspro/src/app/parent/login/page.tsx` posts to `/auth/login` on `service_tutorspro` instead of `${USERS_API}/api/v1/auth/login` on `service_users` and links Forgot Password to `/contact` instead of `/forgot-password`.
- **Minor `P3` (`BUG-010`)**: `admin/classroompro/page.tsx:68` placeholder text; `scholars_ng/landing_page/Footer.tsx:133` `href="#"`.

### Fixed (Level 1 Verified)
- `BUG-001` (`service_campuspro` `RequireAuth` HS256 JWT + tenant check), `BUG-002` (`service_resultspro` removed cross-tenant alias), `BUG-003` (`service_classroompro`/`service_tutorspro` `X-Tenant-*` CORS headers), `BUG-004` (`service_puzzlepro` Go 1.24 Dockerfile), `BUG-007` (removed hardcoded tenant fallbacks in `web_app`/`resultspro`), `BUG-009` (`web_app` role-to-portal guard in `src/proxy.ts`), `BUG-010` (wired Forgot Password links), `BUG-011` (gated Quick Demo login to dev localhost), `BUG-012` (`web_app` `/v1/auth/login` + `JWT_SECRET` parity), `BUG-013` (`service_classroompro` duplicate Gin routes), `BUG-014` (`resultspro` `/dashboard` route match).

---

## 3. Release Readiness (`RELEASE_STATUS.md`, `MODULE_TEST_MATRIX.md`)

- **Overall Status**: `NOT READY`
- **Phases**: Discovery (`PASSED`), Architecture Audit (`PASSED`), App Readiness (`PASSED`), Level 1 Automated (`PASSED` locally: Batch 5 on `2026-12-29` re-verified all 9 Go backend services + all 10 Next.js frontends `tsc` + `/llms.txt` + `service_users` `agent_referral_test.go` + `scholars_ng/mobile_app` `dashboard_rework_test.dart` 18/18), Level 2 Browser (`IN PROGRESS`: `FT-001`–`FT-007` passed; `FT-008` (`puzzlepro`) & `FT-009` (`admin`) pending), Level 3 Cross-App E2E / Security / Deployment (`NOT STARTED`).
- **Module Matrix (36 groups)**: 3 `PASSED` (`NG-01`, `NG-02`, `RP-01`), 28 `PENDING`, 5 `BLOCKED` (`MB-01`–`MB-05` mobile app on `BUG-008`).

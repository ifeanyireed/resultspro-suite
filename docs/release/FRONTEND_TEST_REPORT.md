# Scholars.ng / ResultsPRO Suite — Interactive Frontend Test Report (Phase Four)

**Last Updated:** 2027-01-01  
**Target Environment:** Production (`*.scholars.ng`, `app.resultspro.ng`, `classroom.resultspro.ng`, `tutors.resultspro.ng`, `games.resultspro.ng`, `exams.resultspro.ng`, Flutter Mobile)  
**Status:** `IN PROGRESS` — `FT-001`–`FT-007` `PASSED`; `FT-008`–`FT-014` pending developer run (incl. paired Desktop + Mobile batches)

---

## Summary Matrix

| Test ID | Application | Feature | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `FT-001` | `scholars_ng/web_app` | Tenant Resolution & Unknown-Tenant 404 | `PASSED` | Verified by developer in browser (`BUG-007` & `c8d124c4`) |
| `FT-002` | `scholars_ng/web_app` | Auth, Forgot Password & Role-to-Portal Guard | `PASSED` | Verified by developer in browser (`BUG-009`, `BUG-010`, `BUG-011`, `BUG-012`) |
| `FT-003` | `resultspro` | Login, Tenant Resolution & CampusPRO Sync | `PASSED` | Verified by developer in browser on `app.resultspro.ng` (`BUG-001`, `BUG-007`, `BUG-014`, `JWT_SECRET` parity) |
| `FT-004` | `classroompro` | Login Eye Toggle, Cookie Race Fix & Dev Role Switcher | `PASSED` | Verified by developer in browser (`cb9603d2`, `955411ee`, `/terms`, `/privacy`) |
| `FT-005` | `scholars_ng/web_app` | `.nip.io` LAN Tenant Routing & Dev Role Switcher | `PASSED` | Verified by developer in browser (`0da7a82f`, `955411ee`, `/terms`, `/privacy`) |
| `FT-006` | `scholars_ng/landing_page` | Footer Links, CampusPRO Tour Anchor & Support/Legal Pages | `PASSED` | Verified by developer in browser (`53b98f3f`, `/#campuspro-tour`, `/support`, `/terms`, `/privacy`) |
| `FT-007` | `tutorspro` | Public Directory, Auth & Support/Legal Footer Pages | `PASSED` | Verified by developer in browser (`/tutors`, `/login`, `/support`, `/terms`, `/privacy`). Note: `BUG-015` & `BUG-016` remain open for `/parent/login` and slow-network cookie race. |
| `FT-008` | `puzzlepro` | Landing Page, Code Studio (`/studio`), Auth & Legal Pages | `PENDING` | Verifies `/`, `/studio`, `/about`, `/codes`, `/schools`, `/families`, `/contact`, `/privacy`, `/terms` |
| `FT-009` | `admin` | Super-Admin Login, Auth & Overview Telemetry | `PENDING` | Verifies `/login` (`ResultsPRO Edu Suite`) and `/overview` |
| `FT-010` | `scholars_ng/web_app, scholars_ng/mobile_app` | Side-by-Side Subscription Middleware & Modular Bottom Nav (`Exams` Tab) | `PENDING` | Verify `EntitlementService.resolveSubscribedModules()` hides unsubscribed suites on both Desktop and Mobile and shows Student `Exams` tab only when `EXAMSPRO` is subscribed |
| `FT-011` | `examspro, scholars_ng/mobile_app` | Side-by-Side Student ExamsPRO Hub, Battle Mode & iOS Buy Coins Web Redirect (NGN/USD) | `PENDING` | Verify 4-tab mobile `ExamCenterPage` (`Analytics` welcome tab -> `Practice` 4-step CBT -> `Battle Mode` E2E -> `AI Tutor`), `flutter_math_fork` LaTeX rendering, `ExamsOfflineSyncEngine` offline packs, coin/rank sync, and iOS `Buy Coins` SSO redirect to `https://exams.resultspro.ng/shop` (incl. `NGN`/`USD` currency toggle, pack loading & retry, and `rp_access_token` checkout/verify) |
| `FT-012` | `scholars_ng/web_app, scholars_ng/mobile_app` | Mobile Account Provisioning, `/invite` Activation & Direct Chat (Photos/PDFs & Broadcasts) | `PENDING` | Verify `/admin/campus-os/mobile-app` live search + create/suspend/revoke (`/v1/mobile-accounts`), `/invite?code=MOB-*` & mobile `LoginPage` invite modal, strict 1-to-1 Direct Chat (`scope=direct&order=asc`) with photo/PDF-only attachments & read receipts, `Broadcasts` tab, unread counts, Staff+Parents directory, and class-targeted broadcasts |
| `FT-013` | `scholars_ng/web_app, scholars_ng/mobile_app` | Live Bus Tracking (Per-Stop ETAs), Arrival/Dismissal Rollcall, GPS SOS & Social Feed | `PENDING` | Verify `DriverHomeView` (`SCR-111`) foreground GPS trip lifecycle, Parent `TransportTrackingPage` live map + stop markers + Stop ETAs strip + `bus_stop_approaching` push, `PrincipalTransportActivityPage` (`SCR-110`), `AttendanceRegisterPage` Arrival/Dismissal rollcall pushes, 1-tap GPS SOS from `DashboardPage`, and Campus Social Feed |
| `FT-014` | `scholars_ng/mobile_app, service_users, service_campuspro, service_examspro, service_tutorspro, service_classroompro, service_resultspro, service_puzzlepro` | Direct FCM HTTP v1 Push, Smart Reminders, Results Checker PDF & Store Builds | `PENDING` | Verify signed TestFlight (iOS) & Play Internal (Android API 36, `1.0.1+1`) builds for `ng.scholars.app`: push-token registration, lock-screen FCM alerts & tap routing across all 6 suites (Campus, ExamsPRO, TutorsPRO + 30-min reminders, ClassroomPRO, ResultsPRO, PuzzlePRO `puzzle_milestone`), Smart Reminders, and `MyResultsPage` CA/Exam/trend chart/official PDF for Students, Parents & Scratch Card |

---

## Batch 1 — Core Auth, Tenant Isolation & Portal Routing

- **FT-001:** `scholars_ng/web_app` — Tenant resolution on valid school subdomain vs unknown subdomain (`404` without hardcoded Greenwood fallback).
- **FT-002:** `scholars_ng/web_app` — Login flow, `/forgot-password` link, and edge role-to-portal redirect (`/admin`, `/teacher`, `/parent`, `/student`).
- **FT-003:** `resultspro` (`https://app.resultspro.ng`) — Login, `/support` link from Forgot Password, `/dashboard` load, and authenticated `service_campuspro` data fetch.

---

## Batch 2 — ClassroomPRO, LAN `.nip.io` Routing & Scholars.ng Landing Page (`PASSED`)

- **FT-004:** `classroompro` — Login password toggle, session cookie persistence before redirect, dev-only role switcher, and `/terms` + `/privacy`.
- **FT-005:** `scholars_ng/web_app` — `.nip.io` wildcard LAN tenant resolution, dev-only role switcher, and `/terms` + `/privacy`.
- **FT-006:** `scholars_ng/landing_page` — Footer **CampusPRO Institutional ERP** → `/#campuspro-tour`, `/support`, `/terms`, `/privacy`, and `@resultsprong` social links.

---

## Batch 3 — TutorsPRO, PuzzlePRO & Admin Console (`IN PROGRESS`)

- **FT-007 (`PASSED`):** `tutorspro` (`https://tutors.resultspro.ng` or `:4004`) — Public directory (`/tutors`), `/login`, `/support`, `/terms`, `/privacy`.
- **FT-008 (`PENDING`):** `puzzlepro` (`https://games.resultspro.ng` or `:4005`) — Public landing (`/`), Code Studio (`/studio`), `/codes`, `/schools`, `/families`, `/about`, `/contact`, `/privacy`, `/terms`.
- **FT-009 (`PENDING`):** `admin` (`:4006`) — Login (`/login`) with `ResultsPRO Edu Suite` branding and `/overview` dashboard telemetry load.

---

## Batch 4 — Side-by-Side Desktop + Mobile Parity (`PENDING`)

- **FT-010 (`PENDING`):** `scholars_ng/web_app` + `scholars_ng/mobile_app` — Sign into the same tenant/student account on Desktop and Mobile; confirm `EntitlementService.resolveSubscribedModules()` gates unsubscribed modular suites before `DashboardPage` renders and exposes the Student `Exams` bottom nav tab only when `EXAMSPRO` is subscribed.
- **FT-011 (`PENDING`):** `examspro` (`https://exams.resultspro.ng`) + `scholars_ng/mobile_app` — Verify the 4-tab `ExamCenterPage` (`Analytics` welcome tab -> `Practice` 4-step CBT -> `Battle Mode` E2E -> `AI Tutor`), `flutter_math_fork` LaTeX rendering, `ExamsOfflineSyncEngine` offline packs, coin/rank sync, and iOS App Store 3.1.1 **Buy Coins** SSO redirect to `https://exams.resultspro.ng/shop` (incl. `NGN`/`USD` currency toggle, pack loading & retry, and `rp_access_token` checkout/verify).

---

## Batch 5 — Mobile Provisioning, Messaging/Feed, Live Bus & Direct FCM Push (`PENDING`)

- **FT-012 (`PENDING`):** `scholars_ng/web_app` + `scholars_ng/mobile_app` — Verify `/admin/campus-os/mobile-app` live search + create/suspend/revoke (`/v1/mobile-accounts`), `/invite?code=MOB-*` & mobile `LoginPage` invite modal, strict 1-to-1 Direct Chat (`scope=direct&order=asc`) with photo/PDF-only attachments & read receipts, `Broadcasts` tab, unread counts, Staff+Parents directory, and class-targeted broadcasts.
- **FT-013 (`PENDING`):** `scholars_ng/web_app` + `scholars_ng/mobile_app` — Verify `DriverHomeView` (`SCR-111`) foreground GPS trip lifecycle (`trips/start`, `ping`, `boarding`, `trips/end`), Parent `TransportTrackingPage` live map + stop markers + Stop ETAs strip + `bus_stop_approaching` push, `PrincipalTransportActivityPage` (`SCR-110`), `AttendanceRegisterPage` Arrival/Dismissal rollcall parent pushes, 1-tap GPS SOS from `DashboardPage`, and tenant-isolated Campus Social Feed.
- **FT-014 (`PENDING`):** `scholars_ng/mobile_app` + `service_users` + `service_campuspro` + `service_examspro` + `service_tutorspro` + `service_classroompro` + `service_resultspro` + `service_puzzlepro` — Verify signed TestFlight (iOS) & Play Internal (Android API 36, `1.0.1+1`) builds for `ng.scholars.app`: push-token registration, lock-screen Direct FCM HTTP v1 alerts & tap routing across all 6 suites (Campus, ExamsPRO, TutorsPRO + 30-min reminders, ClassroomPRO, ResultsPRO, PuzzlePRO `puzzle_milestone`), automated/custom Smart Reminders, and `MyResultsPage` CA/Exam/trend chart/official PDF for Students, Parents & Scratch Card.

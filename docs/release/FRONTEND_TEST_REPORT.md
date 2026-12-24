# Scholars.ng / ResultsPRO Suite — Interactive Frontend Test Report (Phase Four)

**Last Updated:** 2026-12-11  
**Target Environment:** Production (`*.scholars.ng`, `app.resultspro.ng`, `classroom.resultspro.ng`, `tutors.resultspro.ng`, `games.resultspro.ng`)  
**Status:** `IN PROGRESS` — `FT-001`–`FT-007` `PASSED`; `FT-008` (`puzzlepro`) & `FT-009` (`admin`) pending developer run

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

# Scholars.ng / ResultsPRO Suite — Interactive Frontend Test Report (Phase Four)

**Last Updated:** 2026-12-08  
**Target Environment:** Production (`*.scholars.ng`, `app.resultspro.ng`, `classroom.resultspro.ng`, `tutors.resultspro.ng`, `games.resultspro.ng`)  
**Status:** `IN PROGRESS` — Batch 1 `PASSED`; Batch 2 issued to developer

---

## Summary Matrix

| Test ID | Application | Feature | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `FT-001` | `scholars_ng/web_app` | Tenant Resolution & Unknown-Tenant 404 | `PASSED` | Verified by developer in browser (`BUG-007` & `c8d124c4`) |
| `FT-002` | `scholars_ng/web_app` | Auth, Forgot Password & Role-to-Portal Guard | `PASSED` | Verified by developer in browser (`BUG-009`, `BUG-010`, `BUG-011`, `BUG-012`) |
| `FT-003` | `resultspro` | Login, Tenant Resolution & CampusPRO Sync | `PASSED` | Verified by developer in browser on `app.resultspro.ng` (`BUG-001`, `BUG-007`, `BUG-014`, `JWT_SECRET` parity) |

---

## Batch 1 — Core Auth, Tenant Isolation & Portal Routing

- **FT-001:** `scholars_ng/web_app` — Tenant resolution on valid school subdomain vs unknown subdomain (`404` without hardcoded Greenwood fallback).
- **FT-002:** `scholars_ng/web_app` — Login flow, `/forgot-password` link, and edge role-to-portal redirect (`/admin`, `/teacher`, `/parent`, `/student`).
- **FT-003:** `resultspro` (`https://app.resultspro.ng`) — Login, `/support` link from Forgot Password, `/dashboard` load, and authenticated `service_campuspro` data fetch.

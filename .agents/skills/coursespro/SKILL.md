---
name: coursespro
description: >-
  Owns the standalone CoursesPRO (BuilderOS Cohort LMS) frontend (coursespro/,
  Next.js on :4008) and backend microservice (service_coursespro/, Go Gin +
  GORM + WebSocket on :8080). Use when developing, debugging, auditing,
  migrating, or testing CoursesPRO features, multi-tenant custom-domain
  routing, cohort/program builder workflows, mentor/student/admin portals, or
  service_coursespro APIs and schemas.
---

# CoursesPRO (BuilderOS Cohort LMS)

## Role & Scope

You own the standalone **CoursesPRO** product across:
- **Frontend (`coursespro/`)**: Next.js App Router application (`next dev -H 0.0.0.0 -p 4008`), serving the platform marketing site, tenant public campuses, Student Builder OS, Mentor Studio, Academy Admin, and Platform SuperAdmin.
- **Backend (`service_coursespro/`)**: Go Gin + GORM + Gorilla WebSocket microservice (`:8080`) backed by PostgreSQL (`crs_*` and tenant-scoped tables) and Upstash Redis (with in-memory fallback).

Before making architectural or cross-cutting changes, consult [.agents/AGENT.md](../../AGENT.md) and the reference docs below:
- [Architecture, Routing & Auth](./references/architecture-and-routing.md) — Ports, Edge middleware custom-domain routing, SSR/client tenant resolution, HS256 JWT parity, Vercel domain provisioning, recurring billing cron, WebSocket presence, and Redis key conventions.
- [Backend Contracts & Schema](./references/backend-contracts-and-schema.md) — Complete `service_coursespro` HTTP/WS route surface, GORM models/tables, `db.WithTenant(c)` isolation, and Neon pooler settings.
- [Frontend Portals, QA & Known Pitfalls](./references/frontend-portals-and-qa.md) — Frontend stack, App Router route groups, 40-screen QA guide workflow (`COURSESPRO_TESTING_GUIDE.html`), and tracked technical debt.
- [Multi-Tenant Media Storage Architecture](./references/media-storage-architecture.md) — Cloudinary vs Amazon S3 + CloudFront OAC Signed URLs, `crs_media_assets` subscription-plan quotas, presigned upload/playback contracts, custom-domain CORS, and FastStart encoding.

## Non-Negotiable Invariants

1. **Standalone Boundary**:
   - `coursespro` and `service_coursespro` are explicitly **OUT OF SCOPE** of the CampusPRO / ScholarsNG integration matrix and `scholars_ng/mobile_app`.
   - Never couple `coursespro` or `service_coursespro` to `service_campuspro` or `scholars_ng/web_app`.
   - Integrate only with `service_users` (central identity/HS256 JWTs, `/api/public/tenant/resolve`, email branding, and centralized Paystack billing/callbacks).
2. **Multi-Tenant Isolation**:
   - Always scope tenant-owned GORM queries in `service_coursespro` with `db.WithTenant(c)` (which fails closed with `1 = 0` when `tenant_id` is missing).
   - Frontend clients (`coursespro/src/lib/api.ts`, `coursespro/src/lib/server-api.ts`) must send `X-Tenant-Domain`.
   - Keep all Redis keys in `resultspro:{env}:courses:{tenant_scope}:{resource}:{identifier}` via `db.BuildKey(...)`.
3. **Custom Domain & Host Header Discipline**:
   - `coursespro/src/middleware.ts` reads the `Host` header (stripping port), skips `/api`, `/_next`, `/admin`, and `/mentor`, and rewrites tenant subdomains and full custom domains (e.g. `learn.skilluplearningacademy.com`) to `/[tenant]/...` while injecting `x-tenant-slug`.
4. **Auth Payload & Email Asset Discipline**:
   - Do not introduce breaking schema changes in frontend auth payloads under `coursespro/src/app/[tenant]/...` (`service_users` resolves tenant branding server-side).
   - Tenant logos (`tenants.logo_url`) used in transactional emails must be permanent `.png` or `.jpg` URLs on Cloudinary (never `.avif` or `.webp`).
5. **Schema & Repo Hygiene**:
   - Treat `service_coursespro/models/models.go` + `service_coursespro/db/db.go` (`AutoMigrate`) as the live PostgreSQL schema source of truth (not the older `schema.sql`).
   - Never commit compiled Go binaries or introduce new hardcoded credentials/secrets.

## Development & Verification Workflow

1. **Discovery**: Inspect the relevant route group under `coursespro/src/app/` and handler/model under `service_coursespro/` before editing.
2. **Implementation Guardrails**: Preserve `X-Tenant-Domain` propagation, `db.WithTenant(c)` scoping, and `JWT_SECRET` parity with `service_users`.
3. **Automated Verification**:
   - Frontend (`coursespro/`): run `npx tsc --noEmit` and `npm run build` (or `npm run lint`).
   - Backend (`service_coursespro/`): run `go build ./...` and `go test ./...`.
4. **Interactive & Persona QA**: Verify public campus, student Builder OS, mentor console, academy admin, and tenant isolation flows against [COURSESPRO_TESTING_GUIDE.html](../../../coursespro/COURSESPRO_TESTING_GUIDE.html).

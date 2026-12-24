# CoursesPRO Architecture, Routing & Auth

## Service Topology & Ports

| Component | Path | Runtime / Port | Responsibility |
| :--- | :--- | :--- | :--- |
| **Frontend** | `coursespro/` | Next.js App Router (`next dev -H 0.0.0.0 -p 4008`) | Platform landing, tenant public campus, Student Builder OS, Mentor Studio, Academy Admin, Platform SuperAdmin |
| **Backend** | `service_coursespro/` | Go Gin + GORM + Gorilla WS (`:8080`, `PORT` env) | Cohort LMS domain logic, curriculum/programs, submissions, presence WS, AI quiz jobs, store, messaging |
| **Central Identity & Billing** | `service_users/` | Go microservice (external to CoursesPRO) | User auth & HS256 JWTs, `/api/public/tenant/resolve`, email verification branding, Paystack billing & callbacks |

---

## Edge Middleware & Custom Domain Routing (`coursespro/src/middleware.ts`)

- **Host Header Source of Truth**: Reads `req.headers.get('host')` and strips the port (`hostHeader.split(':')[0]`).
- **Platform Hostnames** (`isPlatform = true`):
  - `hostname === platformDomain` (`NEXT_PUBLIC_PLATFORM_DOMAIN`, default `'localhost'`)
  - `hostname === coursespro.${platformDomain}`
  - `hostname === 'resultspro-service-coursespro.onrender.com'`
- **Tenant Slug Extraction**:
  - Custom domain (`!hostname.includes(platformDomain) && !hostname.includes('onrender.com')`): uses the full `hostname` (e.g., `learn.skilluplearningacademy.com`) so `service_users` can resolve by `custom_domain`.
  - Subdomain: uses `hostname.split('.')[0]`.
  - Injects `x-tenant-slug` into `requestHeaders` when `!isPlatform`.
- **Skipped Paths** (not rewritten into `[tenant]`):
  - `/api/*`, `/_next/*`, paths containing `.` (static files)
  - `/admin/*` and `/mentor/*` route groups
- **Rewriting**:
  - When `isPlatform`, serves `(platform)` routes directly without rewriting.
  - Otherwise rewrites `/` $\rightarrow$ `/${tenantSlug}` and `/${path}` $\rightarrow$ `/${tenantSlug}${url.pathname}`.

---

## SSR & Client Tenant Resolution

### Server-Side (`coursespro/src/lib/tenant.ts`, `coursespro/src/lib/server-api.ts`)
- `getTenant(tenantSlug)` fetches `${NEXT_PUBLIC_USERS_API}/api/public/tenant/resolve?domain=${tenantSlug}` with `cache: 'no-store'`.
- `getServerTenantSlug()` reads `x-tenant-slug` from `headers()` (falling back to `NEXT_PUBLIC_TENANT_SLUG || 'localhost'`).
- `getServerAuthToken()` reads the `token` cookie from `cookies()`.
- `serverFetch(url, options)` attaches `Content-Type: application/json`, `X-Tenant-Domain: <tenant>`, and `Authorization: Bearer <token>` (if present).

### Client-Side (`coursespro/src/lib/api.ts`)
- Exports two Axios instances:
  - `api` (`baseURL: NEXT_PUBLIC_USERS_API`)
  - `coursesApi` (`baseURL: NEXT_PUBLIC_COURSES_API`)
- `getTenantSlug()` resolution order:
  1. `localStorage.getItem('tenant_slug')` if `localStorage.getItem('tenant_slug_host') === window.location.hostname`
  2. If `window.location.hostname` is a platform host (`localhost`, `platformDomain`, `coursespro.${platformDomain}`, `*.onrender.com`, `www`), returns `NEXT_PUBLIC_TENANT_SLUG || ''`
  3. Custom domain (`!hostname.includes(platformDomain) && !hostname.includes('localhost')`): returns full `hostname`
  4. Otherwise returns `hostname.split('.')[0]`
- Request interceptors attach `X-Tenant-Domain` and `Authorization: Bearer <token>` (from `Cookies.get('token') || localStorage.getItem('token')`).
- **401 Response Interceptor**: Intentionally inspects `error.response?.data` — if the serialized error contains `'tenant'`, it does **not** wipe the auth token; otherwise it clears `token` cookies (including `.${platformDomain}` root domain) and `localStorage`.

### Client Auth Store (`coursespro/src/store/useAuthStore.ts`)
- Zustand store persisted to `localStorage` under key `auth-storage` (`user`, `token`, `isAuthenticated`).
- `setAuth(user, token)` sets `token` cookie (7-day expiry, scoped to `.${platformDomain}` when on platform subdomains) and `localStorage.setItem('token', token)`.
- `logout()` clears cookies + `localStorage` and redirects to `/login`.
- `fetchUser()` is an intentional no-op; hydration comes from persisted storage and expiry is handled by Axios 401 interceptors.

---

## Backend JWT & Tenant Context (`service_coursespro/middleware/auth.go`)

- `AuthMiddleware()` extracts the JWT from `Authorization: Bearer <token>` or `?token=<token>` query param (needed for WebSocket upgrades).
- Verifies HS256 signature using `JWT_SECRET` (must match `service_users`).
- Extracts `sub` $\rightarrow$ `c.Set("user_id", sub)` and `email` $\rightarrow$ `c.Set("user_email", email)`.
- Reads domain from `X-Tenant-Domain` header or `?domain=` query param.
- When `domain` is present and not `localhost`, `coursespro`, or `resultspro-service-coursespro`:
  - Looks up `claims["tenants"][domain]`.
  - If that exact domain key is missing (e.g., testing via a generic Render URL), falls back to the first tenant entry in `claims["tenants"]`.
  - Rejects with `401` (`tenant_not_found` / `user_not_in_tenant`) if `tenants` is missing or empty.
  - Sets `c.Set("tenant_role", role)` and `c.Set("tenant_id", tenantID)`.

---

## Custom Domain Provisioning & DNS Verification (`coursespro/src/app/api/vercel/domain/route.ts`)

- **`POST /api/vercel/domain`**: Registers `{ domain }` on Vercel via `POST https://api.vercel.com/v10/projects/${VERCEL_PROJECT_ID}/domains` (with optional `teamId`). Treats `409` / `domain_already_in_use` as success. Skips cleanly if `VERCEL_API_TOKEN` or `VERCEL_PROJECT_ID` is unset.
- **`GET /api/vercel/domain?domain=...`**:
  - Validates hostname format (flags `@` typos with `INVALID_DOMAIN`).
  - Resolves DNS via Google (`8.8.8.8`) and Cloudflare (`1.1.1.1`):
    - Subdomains (`parts.length > 2`): expects `CNAME` $\rightarrow$ `cname.vercel-dns.com` (or `*.vercel-dns.com`).
    - Apex domains: expects `A` $\rightarrow$ `76.76.21.21` (or `76.223.126.88`).
  - Checks Vercel domain verification (`/v9/projects/.../domains/...`) and config (`/v6/domains/.../config`).
  - Returns `status`: `PROPAGATED` | `MISCONFIGURED` | `PENDING` | `INVALID_DOMAIN`.

---

## Centralized Payments & Recurring Billing

- Paystack webhooks and payment initiation are centralized in `service_users`.
- **Hourly Subscription Cron (`service_coursespro/cron/cron.go`)**:
  - Queries `crs_enrollments` where `billing_cycle = 'monthly'`, `subscription_id` is non-empty, and `next_billing_date <= now`.
  - Computes monthly installment from `cohort.Price` + optional upfront markup in `TenantSettings` divided by `5.0`.
  - Calls `POST ${USERS_SERVICE_URL}/api/internal/payments/charge-authorization` with `X-Internal-Secret` and advances `next_billing_date` by 1 month on `2xx`.
- **Internal Callback (`service_coursespro/handlers/payments.go`)**:
  - `POST /api/internal/enrollments/payment-callback` validates `X-Internal-Secret` (skipped only when `NODE_ENV=development`) and creates or updates `crs_enrollments` on `SUCCESS`.

---

## Realtime WebSocket & Upstash Redis

- **WebSocket Presence (`service_coursespro/ws/hub.go`)**:
  - `GET /api/classroom/ws` (behind `AuthMiddleware`) upgrades to WebSocket and tracks `(TenantID, UserID, Room)`.
  - Broadcasts `{"type": "PRESENCE_UPDATE", "active_users": [...]}` scoped strictly to clients with matching `TenantID`.
- **Redis Client (`service_coursespro/db/redis.go`)**:
  - Uses `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` / `KV_REST_API_TOKEN`) with a 3s HTTP timeout and automatic in-memory `sync.Map` fallback when unconfigured.
  - Key format: `resultspro:{env}:courses:{tenant_scope}:{resource}:{identifier}` via `db.BuildKey(...)`.

---

## Environment Variables (Names Only)

- **Frontend (`coursespro/.env.example`)**:
  - `NEXT_PUBLIC_USERS_API`, `NEXT_PUBLIC_COURSES_API`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_PLATFORM_DOMAIN`, `NEXT_PUBLIC_TENANT_SLUG`
  - `NEXT_PUBLIC_RESULTS_API`, `NEXT_PUBLIC_EXAMS_API`, `NEXT_PUBLIC_CLASSROOM_API`, `NEXT_PUBLIC_TUTORS_API`
  - `VERCEL_API_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID`
  - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- **Backend (`service_coursespro/.env.example`)**:
  - `PORT` (default `8080`), `DATABASE_URL`, `JWT_SECRET`, `USERS_SERVICE_URL`
  - `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY`, `DAILY_API_KEY`
  - `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_*`), `REDIS_ENV` / `ENV`

# CoursesPRO Multi-Tenant Amazon S3 Media Storage Architecture

## 1. Overview & Why Direct Presigned S3 + CloudFront Is Required

CoursesPRO uses **platform-managed Amazon S3** for storing large course media (videos, audio lectures, PDFs/PPTs, downloadable store products, and project attachments) paired with **Amazon CloudFront (Origin Access Control + Signed URLs)** for playback, while keeping small images on **Cloudinary**:

| Storage Backend | Asset Types | Why |
| :--- | :--- | :--- |
| **Cloudinary** (existing) | Tenant logos (`.png`/`.jpg` for transactional emails), cohort covers, user avatars, RichTextEditor inline images | Small images that benefit from Cloudinary CDN, image transforms, and email-client compatibility |
| **Amazon S3 + CloudFront** (`service_coursespro/storage/s3.go`) | Course videos (`MP4`), audio lectures (`MP3`/`M4A`), large PDFs/PPTs, downloadable store products (`crs_store_products`), student project attachments | Large binaries (>5 MB), HTTP `Range` video seeking, strict tenant-gated signed access, and **1 TB/month free CloudFront egress forever** (vs 100 GB/mo direct S3) |

Uploads and playback **must not** be proxied through Next.js (4.5 MB Vercel limit) or Go (`service_users` 10 MB limit). The browser uploads directly to your private Amazon S3 bucket using short-lived SigV4 presigned `PUT` URLs ($0 ingress) and streams playback via 30-minute **CloudFront Signed URLs** (with automatic fallback to S3 presigned `GetObject` URLs if CloudFront env vars are not set).

---

## 2. Platform-Managed Storage & Subscription Plan Limits

For security and ease of use, **all S3 storage is strictly Platform-Managed** (configured once in `service_coursespro` environment variables). Academy admins do **not** enter or manage AWS credentials in `/admin/settings`. Storage capacity and maximum single-file upload sizes are gated by the tenant's CoursesPRO subscription plan (`service_users/seed/seed_plans.go` + `service_users/utils/subscription_helper.go`):

| Plan | Monthly Price | Total Storage Quota (`storage_gb`) | Max Single File Upload |
| :--- | :--- | :--- | :--- |
| **STARTER** | ₦15,000/mo | **5 GB** | **250 MB** |
| **PRO** | ₦35,000/mo | **25 GB** | **500 MB** |
| **ENTERPRISE** | ₦80,000/mo | **100 GB** *(+ optional `TenantSettings.StorageQuotaGBOverride`)* | **2 GB** |

- `service_coursespro` resolves the tenant's `subscription_tier` from `service_users` (`/api/public/tenant/resolve`, cached in Redis for 5 minutes) and checks `TenantSettings.StorageQuotaGBOverride` / `MaxFileSizeMBOverride` for Enterprise overrides.
- `service_coursespro/storage/s3.go` implements a **zero-dependency pure-Go AWS Signature Version 4 (SigV4)** path-style signer against Amazon S3 (`https://s3.<AWS_REGION>.amazonaws.com`).

---

## 3. Multi-Tenant Isolation & Bucket CORS

### Single Private Bucket + Server-Generated Tenant Prefixes
Keep one **100% private** Amazon S3 bucket (Block Public Access enabled) and generate object keys **server-side** from the JWT's `tenant_id`:

```text
tenants/<tenant_id>/modules/<module_id>/<asset_id>.<ext>
tenants/<tenant_id>/cohorts/<cohort_id>/resources/<asset_id>.<ext>
tenants/<tenant_id>/store/<product_id>/<asset_id>.<ext>
tenants/<tenant_id>/submissions/<submission_id>/<asset_id>.<ext>
```

### Custom-Domain-Safe S3 Bucket CORS
Because academies use arbitrary subdomains (`*.ofia.shop`) and custom domains (`learn.skilluplearningacademy.com`), configure your Amazon S3 bucket CORS policy once to allow browser `PUT` uploads and `GET`/`Range` video playback:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "HEAD", "PUT"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": ["ETag", "Content-Range", "Accept-Ranges"],
    "MaxAgeSeconds": 3600
  }
]
```

This is safe with Block Public Access enabled because every `PUT` and `GET` requires a short-lived cryptographic SigV4 signature minted by `service_coursespro`.

---

## 4. Schema & `crs_media_assets` (`service_coursespro/models/models.go`)

- `MediaAsset` (`crs_media_assets`) tracks `id`, `tenant_id`, `uploaded_by`, `scope_type`, `scope_id`, `provider` (`"s3"`), `bucket`, `storage_key`, `original_name`, `mime_type`, `size_bytes`, `status` (`PENDING` | `READY` | `DELETED`), and timestamps.
- Tenant quota check: `SELECT COALESCE(SUM(size_bytes), 0) FROM crs_media_assets WHERE tenant_id = ? AND status != 'DELETED'`.
- Course blocks in `crs_journey_modules.contents_json` store `{ asset_id, storage_provider: "s3", storage_key, file_name, file_size }` alongside existing `url` support for YouTube/Vimeo/external links.

---

## 5. API & Cron Contracts (`service_coursespro`)

1. **`POST /api/admin/media/presign`** (`AuthMiddleware`, staff role): Validates MIME type, per-file size limit, and tenant storage quota; creates a `PENDING` row in `crs_media_assets`; returns a 15-minute SigV4 `PutObject` URL locked to `Content-Length` and `Content-Type`.
2. **`POST /api/admin/media/:id/confirm`** (`AuthMiddleware`, staff role, `db.WithTenant(c)`): Calls S3 `HeadObject` to verify existence and actual byte size, then flips status to `READY`.
3. **`GET /api/media/:assetId/playback`** (`AuthMiddleware`, `db.WithTenant(c)`): Verifies staff role or active `crs_enrollments` record, then returns a 30-minute CloudFront Signed URL (when `CLOUDFRONT_*` is configured) or S3 presigned `GetObject` URL fallback.
4. **`DELETE /api/admin/media/:id`** (`AuthMiddleware`, staff role, `db.WithTenant(c)`): Calls S3 `DeleteObject` and marks the row `DELETED` to reclaim quota.
5. **`GET /api/admin/media/usage`** (`AuthMiddleware`, staff role, `db.WithTenant(c)`): Returns `{ plan, used_bytes, quota_bytes, max_file_size_bytes, asset_count, s3_configured, cloudfront_configured, region }`.
6. **Cron Cleanup (`service_coursespro/cron/cron.go`)**: Hourly sweep deletes any abandoned `PENDING` uploads older than 2 hours from S3 and marks them `DELETED`.

---

## 6. Environment Variables (`service_coursespro/.env`)

- `AWS_S3_BUCKET` — Private Amazon S3 bucket name
- `AWS_REGION` — AWS region (e.g., `eu-west-1` or `us-east-1`)
- `AWS_ACCESS_KEY_ID` — IAM access key with `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`, `s3:HeadObject` on `arn:aws:s3:::<bucket>/tenants/*`
- `AWS_SECRET_ACCESS_KEY` — IAM secret key
- Optional CloudFront CDN (1 TB/mo free egress):
  - `CLOUDFRONT_DOMAIN` — Distribution domain (e.g., `d123456abcdef.cloudfront.net`)
  - `CLOUDFRONT_KEY_PAIR_ID` — CloudFront Public Key ID from your Key Group
  - `CLOUDFRONT_PRIVATE_KEY_BASE64` (or `CLOUDFRONT_PRIVATE_KEY`) — Base64-encoded RSA-2048 private key PEM
- Optional: `AWS_SESSION_TOKEN`, `AWS_S3_ENDPOINT`

---

## 7. S3 + CloudFront Origin Access Control (OAC) Setup Checklist

1. **Create Private S3 Bucket**: Enable **Block all public access** (keep bucket 100% private) and apply the CORS JSON policy above.
2. **Generate RSA-2048 Key Pair**:
   - `openssl genrsa -out cf_private_key.pem 2048`
   - `openssl rsa -pubout -in cf_private_key.pem -out cf_public_key.pem`
   - Base64-encode `cf_private_key.pem` into `CLOUDFRONT_PRIVATE_KEY_BASE64` (keep the private key off git).
3. **Create CloudFront Public Key & Key Group**: In CloudFront $\rightarrow$ **Public keys**, upload `cf_public_key.pem`, note its ID (`CLOUDFRONT_KEY_PAIR_ID`), and add it to a **Key Group**.
4. **Create CloudFront Distribution with OAC**:
   - Origin: your S3 bucket, **Origin Access Control (OAC)** enabled (recommended settings).
   - Default Cache Behavior: **Restrict viewer access = Yes** $\rightarrow$ select your **Trusted Key Group**; allow `GET, HEAD, OPTIONS`; forward `Origin` / CORS headers (CloudFront supports HTTP `Range` requests for MP4 seeking out of the box).
   - Copy the generated S3 Bucket Policy from CloudFront and paste it into S3 $\rightarrow$ **Permissions $\rightarrow$ Bucket policy**.
5. **Set Billing Guardrail**: In **AWS Billing $\rightarrow$ Budgets**, create a `$5` monthly Budget Alert immediately.

---

## 7. Video Encoding & Bandwidth Optimization

- **Mandatory MP4 FastStart**: Videos must be encoded with `moov` atom at the start (`-movflags +faststart` in FFmpeg or **Web Optimized** in HandBrake) so `<video>` can seek immediately via HTTP `Range` requests.
- **Recommended 720p FFmpeg Preset**:
  ```bash
  ffmpeg -i input.mp4 -vf "scale=-2:720" -c:v libx264 -crf 24 -preset slow -movflags +faststart -c:a aac -b:a 112k output_720p.mp4
  ```

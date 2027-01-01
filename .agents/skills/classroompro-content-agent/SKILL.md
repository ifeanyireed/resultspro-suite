---
name: classroompro-content-agent
description: >-
  ClassroomPRO NERDC Resource-Creation Agent & GitHub/Cloudinary Markdown Library
  workflow. Use when generating, validating, compiling, or publishing NERDC
  lessons, MCQs, SM-2 flashcards, YouTube video summaries, Mock CBT exams, or
  Study Pack bundles in /Volumes/ReedBreedCC/classnotes (ifeanyireed/classnotes)
  and refreshing service_classroompro via GitHub/jsDelivr CDN + Cloudinary.
---

# CLASSROOMPRO CONTENT AGENT (`ifeanyireed/classnotes` → `service_classroompro`)

## 1. Architecture Overview (Zero Postgres Content Reads)

National NERDC content is authored and stored in the **GitHub Markdown Library** (`https://github.com/ifeanyireed/classnotes`, local clone `/Volumes/ReedBreedCC/classnotes`), images are hosted on **Cloudinary** (`asset://cld-*` WebP URLs), and compiled Study Pack bundles are delivered over **jsDelivr / GitHub Raw CDN** (`CLASSROOM_CONTENT_BASE_URL`) so `service_classroompro` serves curriculum content with **zero Postgres content reads**.

- **Authoring Source (`ifeanyireed/classnotes`):**
  - `curriculum/nerdc/<education_level>/<class_code>/<subject_id>/<term>/week-XX.md`
  - `curriculum/nerdc/<education_level>/<class_code>/<subject_id>/<term>/quizzes.json`
  - `curriculum/nerdc/<education_level>/<class_code>/<subject_id>/<term>/flashcards.json`
  - `curriculum/nerdc/<education_level>/<class_code>/<subject_id>/<term>/videos.json`
  - `curriculum/nerdc/<education_level>/<class_code>/<subject_id>/<term>/exam.json`
  - `content-manifests/asset-registry.json` (Cloudinary `asset://cld-*` map)
  - `content-manifests/nerdc-manifest.json` (master index + `bundle_url` pointers)
  - `dist/packs/<package_id>.json` (compiled `CompiledStudyPackBundle` JSON per term)
- **Delivery Layer (`service_classroompro`):**
  - `CLASSROOM_CONTENT_BASE_URL` (e.g. `https://cdn.jsdelivr.net/gh/ifeanyireed/classnotes@main`)
  - `CLASSROOM_CONTENT_FALLBACK_URL` (e.g. `https://raw.githubusercontent.com/ifeanyireed/classnotes/main`)
  - `GITHUB_TOKEN` (optional, sent only to `raw.githubusercontent.com` / `api.github.com`)
  - `CLASSROOM_CONTENT_CACHE_TTL_SEC` (default `300`)
  - `CLASSROOM_CONTENT_WEBHOOK_SECRET` (for `POST /api/admin/content/refresh` via `X-Internal-Content-Secret`)
- **Postgres (`service_classroompro`):** Stores only transactional & tenant-scoped data (`PackEntitlement`, `PackOrder`, `PackDownload`, `QuizAttempt`, `FlashcardProgress`, `StudentLessonProgress`, `OfflineSyncOperation`, `StudySession`, `VoiceLearningSession`, and teacher-private overrides).

---

## 2. Strict Authoring & Validation Invariants

Every generated or edited resource MUST pass `npm run agent:validate`:
1. **Lesson Markdown (`week-XX.md`):**
   - Must start with YAML frontmatter (`--- ... ---`) containing `content_id`, `curriculum`, `class_code`, `subject_id`, `term`, `week`, and `topic`.
   - Must contain at least one top-level Markdown heading (`# `).
   - Use `$ ... $` and `$$ ... $$` for LaTeX math (the agent normalizes `\( ... \)` / `\[ ... \]`).
2. **YouTube-Only Video Policy:** Zero `.mp4`, `.mov`, or `.webm` URLs anywhere in Markdown or `videos.json`.
3. **Cloudinary-Only Asset Policy:**
   - Zero `images.unsplash.com`, `unsplash.com`, or `localhost` image URLs.
   - Every `asset://...` reference must use `asset://cld-*` and exist in `content-manifests/asset-registry.json` with `https://res.cloudinary.com/` `delivery_url` (`f_auto,q_auto,w_800`) and `thumbnail_url` (`f_auto,q_auto,w_320`).
4. **ClassroomPRO MCQ Schema (`quizzes.json`):**
   - Each question has non-empty `question`, **4** distinct non-empty `options` (no `A.`/`B.` prefixes), integer `correct_index` (`0..3`), and non-empty `explanation`.
5. **SM-2 Flashcards (`flashcards.json`):** Each card has `id`, `topic_id`, non-empty `front`, `back`, and `hint`.

---

## 3. Agent CLI Commands (`/Volumes/ReedBreedCC/classnotes`)

```bash
cd /Volumes/ReedBreedCC/classnotes

# List available NERDC (class, subject, term) packs from syllabus.csv
npm run agent:list -- --class jss-1 --limit 20

# Generate a full term pack (notes, MCQs, flashcards, mock exam, Cloudinary visuals)
npm run agent:generate -- --class jss-1 --subject mathematics --term first-term --mcqs 15 --flashcards 8

# Generate without Cloudinary/image generation (text/notes/quizzes/flashcards only)
npm run agent:generate -- --class jss-1 --subject mathematics --term first-term --skip-images

# Validate all Markdown, JSON, assets, and manifest
npm run agent:validate

# Compile curriculum/nerdc/ -> dist/packs/*.json + content-manifests/nerdc-manifest.json
npm run agent:compile

# Validate + compile + optional git push + trigger POST /api/admin/content/refresh
npm run agent:publish -- --git-push

# Run automated agent unit tests
npm test
```

---

## 4. Refreshing `service_classroompro` After Content Updates

After pushing new or updated packs to `ifeanyireed/classnotes@main`, `.github/workflows/compile-and-refresh.yml` (or `npm run agent:publish`) calls:

```http
POST /api/admin/content/refresh
X-Internal-Content-Secret: <CLASSROOM_CONTENT_WEBHOOK_SECRET>
```

This clears the in-memory & Redis `curriculum`/`lessons` caches in `service_classroompro` and reloads `nerdc-manifest.json` + compiled `dist/packs/*.json` bundles without redeploying the backend.

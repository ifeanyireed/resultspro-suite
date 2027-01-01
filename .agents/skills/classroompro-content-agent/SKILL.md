---
name: classroompro-content-agent
description: >-
  ClassroomPRO NERDC Resource-Creation Agent & GitHub/Cloudinary Markdown Library
  workflow. Use when scaffolding, authoring, validating, compiling, or publishing
  NERDC lessons, MCQs, SM-2 flashcards, YouTube video summaries, Mock CBT exams,
  or Study Pack bundles in /Volumes/ReedBreedCC/classnotes (ifeanyireed/classnotes)
  and refreshing service_classroompro via GitHub/jsDelivr CDN + Cloudinary.
---

# CLASSROOMPRO CONTENT AGENT (`ifeanyireed/classnotes` → `service_classroompro`)

## 1. Architecture Overview (Zero Postgres Content Reads)

National NERDC content is authored and stored in the **GitHub Markdown Library** (`https://github.com/ifeanyireed/classnotes`, local clone `/Volumes/ReedBreedCC/classnotes`) using **zero external npm dependencies** (pure Node.js 20+ built-ins + `.md` agent skills). Images are hosted on **Cloudinary** (`asset://cld-*` WebP URLs), and compiled Study Pack bundles are delivered over **jsDelivr / GitHub Raw CDN** (`CLASSROOM_CONTENT_BASE_URL`) so `service_classroompro` serves curriculum content with **zero Postgres content reads**.

- **Agent Skills in `classnotes` (`.md`):**
  - `/Volumes/ReedBreedCC/classnotes/AGENTS.md`
  - `/Volumes/ReedBreedCC/classnotes/.agents/skills/classroompro-content-agent/SKILL.md`
  - `/Volumes/ReedBreedCC/classnotes/.agents/skills/classroompro-content-agent/references/{lesson-note-template,assessments-and-flashcards-spec,cloudinary-and-publishing}.md`
- **Authoring Source (`ifeanyireed/classnotes`):**
  - `curriculum/nerdc/<education_level>/<class_code>/<subject_id>/<term>/{week-XX.md,quizzes.json,flashcards.json,videos.json,exam.json}`
  - `content-manifests/asset-registry.json` (Cloudinary `asset://cld-*` map)
  - `content-manifests/nerdc-manifest.json` (master index + `bundle_url` pointers)
  - `dist/packs/<package_id>.json` (compiled `CompiledStudyPackBundle` JSON per term)
- **Delivery Layer (`service_classroompro`):**
  - `CLASSROOM_CONTENT_BASE_URL` (`https://cdn.jsdelivr.net/gh/ifeanyireed/classnotes@main`)
  - `CLASSROOM_CONTENT_FALLBACK_URL` (`https://raw.githubusercontent.com/ifeanyireed/classnotes/main`)
  - `GITHUB_TOKEN` (optional, sent only to `raw.githubusercontent.com` / `api.github.com`)
  - `CLASSROOM_CONTENT_CACHE_TTL_SEC` (default `300`)
  - `CLASSROOM_CONTENT_WEBHOOK_SECRET` (for `POST /api/admin/content/refresh` via `X-Internal-Content-Secret`)

---

## 2. Strict Authoring & Validation Invariants

Every generated or authored resource MUST pass `npm run agent:validate`:
1. **Lesson Markdown (`week-XX.md`):** YAML frontmatter (`content_id`, `curriculum`, `class_code`, `subject_id`, `term`, `week`, `topic`), `# ` heading, and `$ ... $` / `$$ ... $$` LaTeX.
2. **YouTube-Only Video Policy:** Zero `.mp4`, `.mov`, or `.webm` URLs anywhere.
3. **Cloudinary-Only Asset Policy:** Zero Unsplash or `localhost` URLs; every `asset://cld-*` must exist in `content-manifests/asset-registry.json` with `https://res.cloudinary.com/`.
4. **ClassroomPRO MCQ Schema (`quizzes.json`):** 4 distinct non-empty `options` (no `A.`/`B.` prefixes), integer `correct_index` (`0..3`), and non-empty `explanation`.

---

## 3. Zero-Dependency CLI Commands (`/Volumes/ReedBreedCC/classnotes`)

```bash
cd /Volumes/ReedBreedCC/classnotes

npm run agent:list -- --class jss-1 --limit 20
npm run agent:scaffold -- --class jss-1 --subject mathematics --term first-term --weeks 1-4
npm run agent:upload-image -- --content-id nerdc-jss-1-mathematics-t1-w01 --class jss-1 --subject mathematics --file ./diagram.png --alt "Place Value Chart"
npm run agent:compile
npm run agent:validate
npm run agent:publish -- --git-push
npm test
```

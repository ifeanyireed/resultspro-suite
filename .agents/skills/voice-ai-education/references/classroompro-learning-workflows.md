# ClassroomPRO Voice Learning Workflows & Safeguards

## 1. `service_classroompro` Endpoints

- `GET /api/voice/context?note_id=...&topic_id=...&subject_id=...`: Returns explicit NERDC `cls_notes`, `cls_lesson_versions`, `cls_flashcards`, and `cls_quizzes` scoped by `tenant_id` for strict curriculum grounding.
- `POST /api/voice/session-summary`: Internal webhook from `service_voiceai` on session end. Persists `cls_voice_learning_sessions`, logs `cls_study_sessions` (`activity = "VOICE_TUTOR"`), and awards formative gamification XP. Never writes to `campus_official_exam_scores`.
- `GET /api/voice/sessions`: Lists student/ward/class voice tutoring summaries and surfaced misconceptions.
- `GET|PUT /api/voice/guardrails`: Manages `cls_voice_learning_guardrails` (`parent_consent_granted`, `daily_minute_cap`, `allowed_modes_json`).

## 2. `classroompro` UI Components (Universal Host Pattern)

Exported from `classroompro/src/modules.ts` (using only dependencies shared with `scholars_ng/web_app`):
- `VoiceTutorView` (`classroompro/src/app/dashboard/voice-tutor/page.tsx`): Full-page tutor supporting 4 modes (*Concept Walkthrough*, *Oral Quiz & Flashcard Drill*, *Reading & Pronunciation Coach*, *Revision History*).
- `AskAITutorDrawer` (`classroompro/src/components/voice/AskAITutorDrawer.tsx`): In-lesson voice overlay mounted inside `DashboardNoteDetailClient.tsx`.
- `VoiceLearningOversightView` (`classroompro/src/components/voice/VoiceLearningOversightView.tsx`): Parent & Teacher safeguards + progress view.

Mounted in `scholars_ng/web_app`:
- `/student/classroom` -> `AI Voice Tutor` subtab (`VoiceTutorView`, gated by `hasModule('voice_learning')`)
- `/parent/classroom` & `/teacher/classroom` -> `AI Voice Safeguards & Progress` subtab (`VoiceLearningOversightView`)

## 3. Offline-First Behavior

- Live conversational Voice AI checks `navigator.onLine` and degrades gracefully with an offline notice when disconnected.
- Study Packs may bundle pre-generated audio clips inside IndexedDB (`offlineDb.ts`) without requiring live LLM calls.

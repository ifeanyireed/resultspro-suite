---
name: voice-ai-education
description: >-
  Education Voice AI integration guide for CampusPRO operational support (scholars_ng/web_app
  and service_campuspro) and ClassroomPRO learning support (classroompro and service_classroompro).
  Use when implementing or extending AI Admissions, Parent Engagement, Fees & Receivables,
  Internal Staff Assistant, or ClassroomPRO AI Voice Tutor workflows.
---

# Voice AI for Education (`Scholars.ng` & `ClassroomPRO`)

## Two Distinct Education Surfaces

1. **CampusPRO Operational Support (`scholars_ng/web_app` + `service_campuspro`)**:
   - **AI Admissions Assistant**: Inbound/WebRTC inquiries, tour booking, incomplete inquiry follow-up.
   - **AI Parent Engagement & Receptionist**: Term dates, PTA/events, circular Q&A, department routing.
   - **AI Fees & Receivables Assistant**: Live-invoice balance checks, Paystack/bank instructions, payment promise logging, bursar escalation.
   - **AI Internal Staff Assistant**: Timetable/meeting reminders and scheduled principal voice briefings.
2. **ClassroomPRO Learning Support (`classroompro` + `service_classroompro`)**:
   - **AI Academic Support & Learning Assistant**: Grounded Socratic concept walkthroughs, oral quiz & SuperMemo-2 flashcard drills, reading/pronunciation coaching, and revision reminders.

## Architectural Rules

- **Universal Host Pattern (Zero Duplication)**: Build `VoiceTutorView`, `AskAITutorDrawer`, and `VoiceLearningOversightView` inside `classroompro/` and export them via `classroompro/src/modules.ts` into `scholars_ng/web_app` (`/student/classroom`, `/teacher/classroom`, `/parent/classroom`). Never copy-paste screens into `scholars_ng/web_app`.
- **Law #3 (Formative-Only AI)**: ClassroomPRO Voice Tutor logs `cls_voice_learning_sessions`, `cls_study_sessions` (`activity = "VOICE_TUTOR"`), and formative mastery deltas. It **never** mutates `campus_official_exam_scores`.
- **Live-Invoice-Only Rule**: Fees Assistant must query live `campus_student_invoices` at dial/turn time and never claim a parent owes money when `balance_due <= 0` or `status == "PAID"`.
- **Child Safeguarding**: Student voice tutoring requires parental/school consent (`cls_voice_learning_guardrails.parent_consent_granted`) and enforces a daily minute cap.

## Detailed References

- [CampusPRO Operational Workflows & UI Mounts](./references/campuspro-ops-workflows.md)
- [ClassroomPRO Learning Workflows, Grounding & Safeguards](./references/classroompro-learning-workflows.md)

## Verification Commands

```bash
cd service_campuspro && go build ./...
cd service_classroompro && go build ./...
cd classroompro && npx tsc --noEmit
cd scholars_ng/web_app && npx tsc --noEmit
```

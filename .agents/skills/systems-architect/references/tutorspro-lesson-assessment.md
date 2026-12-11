# TutorsPRO: Lesson Quality & Student Progress Assessment System

Architectural specification for TutorsPRO (`tutorspro` + `service_tutorspro`) and its integration with Scholars.ng (`CampusPRO`, `ClassroomPRO`, `ResultsPRO`). Rather than a simple post-lesson score box, TutorsPRO operates as a **three-level** (lesson, student, tutor), **three-audience** (tutor, student, parent/school admin) assessment and classroom delivery system.

---

## 1. Core Objectives & Audience Needs

Every completed private online lesson must answer five core questions:
1. Did the student understand what was taught?
2. Did the student actively participate?
3. Did the student demonstrate the required skills?
4. Did the tutor achieve the lesson objectives?
5. What should happen before the next lesson?

### Audience Requirements
- **Tutor:** Tools to teach, assess in-session, record observations, and plan the next lesson.
- **Student:** Engaging workspace, immediate feedback, interactive activities, and visibility into personal progress.
- **Parent / School Administrator:** Concrete evidence of learning, attendance, tutor performance, consistency, and early-intervention flags.

### Benchmark Synthesis
TutorsPRO combines four proven models:
- **Preply:** 4-dimension feedback (clarity, progress, preparation, reassurance), tutor next-step notes, and opt-in AI lesson insights.
- **Cambly:** 1–5 post-lesson student satisfaction ratings with follow-up diagnostic prompts on low ratings and public testimonials.
- **Khan Academy:** Individual skill-level mastery tracking, assignment/attempt analytics, and multi-level admin reporting (by course, school, grade, teacher, skill).
- **Tutor.com:** Structured methodology (prior-knowledge check -> clear objectives -> open-ended questioning -> confidence check -> dual post-session surveys).

---

## 2. Three Independent Assessment Streams

**Critical Architectural Rule:** **Never** use a student's academic score as a direct measure of tutor quality. A student may struggle due to prior learning gaps or topic difficulty even when the tutor teaches well. TutorsPRO tracks three separate streams:

### Stream A: Student Learning Assessment (5-Dimension Rubric)
Completed by the tutor after each session (target: < 2 minutes), auto-populated with quiz/activity data where available. Each dimension is scored **1–4**:

| Dimension | Weight | 4 (Highest) | 3 | 2 | 1 (Lowest) |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **1. Understanding (`U`)** | 30% | Fully understood & explained independently | Understood with minor assistance | Partial understanding; needs guidance | Significant difficulty |
| **2. Practical Application (`A`)** | 25% | Solves new problems independently | Applies with minor assistance | Applies with significant assistance | Cannot yet apply |
| **3. Participation & Engagement (`E`)** | 15% | Very active; asks questions & contributes | Participates consistently | Occasionally participates | Rarely participates |
| **4. Independent Problem-Solving (`I`)** | 15% | Works independently | Needs occasional hints | Needs frequent guidance | Requires step-by-step help |
| **5. Improvement During Lesson (`P`)** | 15% | Significant improvement | Noticeable improvement | Slight improvement | No observable improvement yet |

**Weighted Percentage Formula:**
$$S = \frac{30U + 25A + 15E + 15I + 15P}{4}$$

| Percentage Band | Performance Level |
| :--- | :--- |
| `90–100%` | Excellent mastery |
| `75–89%` | Good progress |
| `60–74%` | Developing |
| `Below 60%` | Needs additional support |

**Non-Masking Rule:** Always display all five individual dimension scores alongside `S` so high participation/effort never hides a serious gap in understanding or application.

### Stream B: Tutor Lesson Quality Score
Measures teaching process quality independently of student grades, combining automated telemetry (materials uploaded, report submitted on time, scheduled vs. actual duration), tutor self-assessment, student feedback, and periodic supervisor observation:

| Dimension | Weight | What Is Measured |
| :--- | :---: | :--- |
| Lesson preparation | 15% | Objectives defined, materials ready |
| Content delivery | 20% | Clarity, structure, explanation quality |
| Student interaction | 20% | Open-ended questioning, encouragement, engagement |
| Teaching adaptability | 15% | Responsiveness to student difficulties |
| Objective achievement | 20% | Whether planned learning objectives were addressed |
| Lesson management | 10% | Time management and professional conduct |

### Stream C: Student Experience (Satisfaction)
Short 3-question post-lesson check (5-star or 3-level scale; parents may submit on behalf of younger children):
1. Did your tutor explain things clearly?
2. Did you understand something new today?
3. Did you feel comfortable asking questions?
*(Low ratings trigger a diagnostic follow-up prompt; written testimonials can be surfaced on public tutor profiles.)*

---

## 3. Integrated Virtual Classroom & Lesson Tools

Tutors and students should work inside a single integrated workspace rather than switching across external tools:

1. **Interactive Whiteboard (Foundational):** Multi-user drawing/writing, math problem solving, diagram annotation, text highlighting, and export/save as lesson notes.
2. **Live Quizzes & Knowledge Checks (Foundational):** MCQ, True/False, fill-in-the-gap, matching, short-answer, and timed challenges with auto-scoring and missed-question logging.
3. **Shared Notes & Documents (Foundational):** Collaborative live doc for explanations, student exercises, and tutor corrections, persisted under student lesson history.
4. **Screen Sharing & Document Annotation (Foundational):** In-browser annotation for PDF textbooks, worksheets, assignments, images, and slides without download/re-upload cycles.
5. **Lesson Timer & Activity Planner (Foundational):** Time-boxed lesson segments (e.g., 5m revision, 10m intro, 20m guided teaching, 15m independent practice, 10m assessment & feedback).
6. **Flashcards & Revision Exercises (Phase 2):** In-lesson flashcard creation for formulas, vocabulary, and terminology with between-lesson accuracy tracking.
7. **Subject-Specific Tools (Phase 2):** Dynamic tools by subject/lesson type (graphing calculator, geometry tools, periodic table, coding editor/runner, language audio/reading tools).
8. **AI Lesson Assistant (Phase 3):** Opt-in transcription, concept summarization, question extraction, gap detection, suggested revision/homework, and draft lesson reports (tutor must review and confirm before submission).

---

## 4. Standard 7-Stage Lesson Workflow

1. **Before Lesson — Preparation:** Tutor reviews prior lesson report, outstanding homework, weak topics, planned objectives, and materials; confirms/edits the lesson plan.
2. **Lesson Begins — Diagnostic Assessment:** Quick 3-question check on prior lesson concepts to establish baseline and surface gaps.
3. **Teaching — Guided Learning:** Concept delivery using whiteboard, annotations, and subject tools; tutor tags covered concepts.
4. **Practice — Student Participation:** Guided and independent exercises; platform logs attempts, accuracy, time spent, and assistance needed.
5. **End of Lesson — Exit Assessment:** Short objective-aligned assessment providing concrete evidence of session learning.
6. **Post-Lesson — Tutor Report:** Tutor confirms auto-populated report, enters 5-dimension rubric, adds observations, assigns homework, and sets next lesson objectives. Student feedback is collected separately.
7. **Reporting — Parent & Admin:** Automated post-lesson notification + cumulative progress record update.

---

## 5. Role-Specific Dashboards & Reports

- **Tutor Lesson Workspace:** Displays today's lesson metadata, previous lesson understanding/homework status, objectives, embedded classroom tools, auto-populated quiz/attendance metrics, and the 5-dimension post-lesson rubric + observation/next-step form.
- **Parent Learning Report:** Weekly consolidated summary (`Overall learning performance %`, per-subject trend, attendance counts for Attended/Rescheduled/Missed, tutor weekly comment, recommended home activities) plus access to individual lesson reports, homework status, upcoming schedule, messaging, quality concern escalation, and monthly/termly downloads. *(Private internal tutor/admin notes remain hidden from parents.)*
- **School Administrator 5-Report Suite:**
  1. **Student Progress:** Improvement by subject, topic/skill, and student.
  2. **Tutor Performance:** Preparation, delivery, feedback ratings, and report completion timeliness.
  3. **Lesson Effectiveness:** Objectives achieved, exit assessment outcomes, and participation.
  4. **Attendance & Utilisation:** Scheduled, completed, cancelled, and missed sessions.
  5. **Intervention Report:** Flags students with persistent difficulties or declining scores (high-priority / monitor) and tutors needing support.

---

## 6. Learning Objectives & 6-Stage Skill Mastery

Every lesson must link to specific learning objectives rather than operating as an isolated session. Mastery is tracked longitudinally across 6 states:
1. **Taught** -> Concept covered by tutor.
2. **Practised** -> Student attempted exercises.
3. **Assessed** -> Student tested on the objective.
4. **Developing** -> Partial understanding demonstrated.
5. **Proficient** -> Applies concept independently in-session.
6. **Mastered** -> Consistent understanding confirmed across **subsequent/later assessments** (never marked mastered from immediate post-explanation recall alone).

---

## 7. Lesson Quality Assurance (LQA) Record

Every lesson generates an immutable quality record capturing:
- Scheduled vs. actual duration
- Whether objectives were prepared and covered
- Student participation & assessment completion
- Feedback & homework provision
- Student satisfaction, tutor observations, and supporting learning evidence

**Pattern Flagging (Non-Punitive):** System flags anomalies (e.g., reports submitted without assessments, lessons repeatedly ending early, regular attendance without progress) to trigger academic supervisor review—never automatic punitive penalties.

---

## 8. Technical Architecture, Data Model & Integration

### Native Modules (`tutorspro` / `service_tutorspro`)
| Module | Responsibility |
| :--- | :--- |
| `Lesson Management` | Scheduling, attendance, lesson objectives & activity plans |
| `Virtual Classroom` | Video, whiteboard, screen sharing, document annotation |
| `Assessment Engine` | Live quizzes, 5-dimension rubrics, exit assessments |
| `Learning Progress` | 6-stage skill mastery, topic history, improvement trends |
| `Tutor Evaluation` | 6-dimension teaching quality & student satisfaction streams |
| `Lesson Reporting` | Post-session summaries, parent weekly/termly reports, admin suite |
| `AI Lesson Assistant` | Opt-in transcription, summaries, exercise/homework suggestions |
| `Notifications` | Parent, student, tutor, and administrator alerts |

### Core Data Hierarchy
```text
Student
  └── Learning Plan
       └── Subject
            └── Learning Objectives ──▶ Skill Mastery History (Initial, Lesson, Subsequent, Current Level)
                 └── Lessons
                      ├── Attendance & Duration (Scheduled vs Actual)
                      ├── Lesson Objectives Covered & Activities
                      ├── Quiz Attempts & Evidence
                      ├── Student Assessment (5-dimension rubric)
                      ├── Tutor Evaluation (6-dimension quality)
                      ├── Student Feedback (3-question experience)
                      ├── Lesson Notes, Homework & LQA Record
                      └── Lesson Report
```

### Architectural Guardrails
1. Every assessment must reference a specific `student_id`, `lesson_id`, and `learning_objective_id`.
2. Preserve immutable assessment history (append-only; never overwrite prior scores).
3. Support configurable rubrics and grading scales per subject, age group, lesson type, and school tenant.
4. Enforce visibility boundaries: parents see published reports, never private internal tutor/admin notes.
5. **Privacy & AI Consent:** Obtain explicit guardian consent for minors before enabling AI transcription/audio analysis; enforce controlled access and retention limits. Audio/video recording must **never** be mandatory to mark a lesson complete.

### Phased Delivery Plan
- **Phase 1 (Essential — Implemented on `dev`):** Lesson objectives/prep, 5-dimension student rubric, separate tutor evaluation, attendance, basic whiteboard, live quizzes/exit assessments, homework, parent reports, student progress history, LQA record (`service_tutorspro/handlers/lesson_assessment.go`, `lesson_assessment_test.go`, `POST /api/lessons/assessment`, `GET /api/lessons/assessments`, `POST /api/lessons/experience`, `GET /api/admin/lqa-report`; `tutorspro/src/components/LessonAssessmentForm.tsx`, `StudentExperienceModal.tsx`).
- **Phase 2 (Enhanced Learning):** Shared notes & doc annotation, flashcards/revision, subject-specific tools, 6-stage skill mastery tracking, learning analytics, tutor performance dashboard, admin 5-report suite & intervention flags, student self-assessment.
- **Phase 3 (AI-Assisted Teaching):** Optional transcription, AI lesson summaries, follow-up exercise generation, learning gap detection, suggested next objectives, automated parent summaries, tutor coaching recommendations.

### Scholars.ng Cross-Product Loop
| Product | Authoritative Responsibility |
| :--- | :--- |
| **CampusPRO** | Student identity, classes, school & academic structure |
| **ClassroomPRO** | School curriculum, classroom learning & formative assessments |
| **ResultsPRO** | Formal school examinations, gradebooks & academic records |
| **TutorsPRO** | Private/remedial lessons, individual learning plans, tutor assessments & personalized progress |

**Intervention Loop:** `ResultsPRO` identifies an academic weakness (e.g., Fractions) -> `TutorsPRO` delivers targeted 1-on-1 intervention and records lesson/mastery evidence -> Permitted progress evidence flows back to `ClassroomPRO` / `ResultsPRO` to inform school-level learning.

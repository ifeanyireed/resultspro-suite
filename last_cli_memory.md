▸ Thought for 3s, 281 tokens

  Here is Phase 4 — Interactive Browser Testing (Batch 2) across ClassroomPRO, TutorsPRO, and PuzzlePRO:
  ──────
  TEST ID: FT-004 (CP-01, CP-02)
  APPLICATION: ClassroomPRO (https://classroom.resultspro.ng)
  FEATURE: Public Catalog, SSO Login & Study Pack Access
  USER ROLE: Student (student@example.com / Password123!)
  TEST OBJECTIVE: Verify service_classroompro health, student login, and Study Pack / learning content loading.

  PRECONDITIONS: Open https://classroom.resultspro.ng in a browser with DevTools → Network tab open.

  STEP 1:
  Action: Visit https://classroom.resultspro.ng/notes and https://classroom.resultspro.ng/pricing.
  Expected result: Public notes load with 200 OK (no 500 FUNCTION_INVOCATION_FAILED from resultspro-service-classroompro.vercel.app), and /pricing displays Single Study Pack and Group Pack (Family / School Tenant).

  STEP 2:
  Action: Navigate to /login, click Forgot Password (verify it routes to /forgot-password), then return and sign in as student@example.com.
  Expected result: Redirects to /dashboard with rp_access_token cookie set and zero console/CORS errors.

  STEP 3:
  Action: Open /dashboard/subjects or a Study Pack / quiz.
  Expected result: Subjects/packs render cleanly, and paid packs without entitlement show a purchase/locked prompt rather than crashing.

  FINAL EXPECTED OUTCOME: ClassroomPRO serves public notes, authenticates via service_users, and loads student learning views without 500 or CORS errors.
  ──────
  TEST ID: FT-005 (TP-01, TP-02)
  APPLICATION: TutorsPRO (https://tutors.resultspro.ng)
  FEATURE: Tutor Discovery, Login & Student Workspace
  USER ROLE: Student (student@example.com / Password123!)
  TEST OBJECTIVE: Verify tutor directory, SSO session, and student dashboard/wallet.

  PRECONDITIONS: Open https://tutors.resultspro.ng.

  STEP 1:
  Action: Open https://tutors.resultspro.ng/tutors and filter by a subject.
  Expected result: Seeded tutors render cleanly with session-based pricing and no console/CORS errors.

  STEP 2:
  Action: Go to /login, verify Forgot Password navigates to /contact, then sign in as student@example.com.
  Expected result: Redirects to /student/dashboard (or /dashboard) with rp_access_token set.

  STEP 3:
  Action: Navigate to /student/find-tutor and /student/wallet.
  Expected result: Both pages load cleanly without 401 / 500 errors.

  FINAL EXPECTED OUTCOME: TutorsPRO tutor discovery and authenticated student workspace work end-to-end.
  ──────
  TEST ID: FT-006 (PP-01)
  APPLICATION: PuzzlePRO (https://games.resultspro.ng)
  FEATURE: Access Code Entry & Interactive Puzzle World Launch
  USER ROLE: Student (Alex Johnson, Access Code 83920193)
  TEST OBJECTIVE: Verify PuzzlePRO access-code login and interactive world launch.

  PRECONDITIONS: Open https://games.resultspro.ng.

  STEP 1:
  Action: Visit https://games.resultspro.ng/codes and enter access code 83920193 (or sign in via /codes).
  Expected result: Authenticates cleanly without CORS or 500 errors.

  STEP 2:
  Action: Launch an available puzzle world/quest and complete 1 exercise step.
  Expected result: Puzzle canvas renders, exercise validates, and progress/XP updates without console errors.

  FINAL EXPECTED OUTCOME: PuzzlePRO access-code authentication and puzzle gameplay work in production.
  ──────
  Run FT-004, FT-005, and FT-006 and reply with what you observe (including any HTTP status codes or console errors)!


# CampusPRO & Scholars.ng — Complete Submodule & Flow Test Playbook

Exhaustive QA specification for **CampusPRO** (`service_campuspro`) and **Scholars.ng** (`scholars_ng/web_app`, `https://*.scholars.ng`). Use this playbook during Phase 2 (Readiness), Phase 3 (API), Phase 4 (Browser), and Phase 5 (E2E).

---

## 1. Global Shell, Principal Pulse & Multi-Campus Management

### 1.1 Principal Pulse & Admin Root
- **Routes:** `/admin`, `/admin/pulse` (`PrincipalDashboard`)
- **APIs:** `GET /api/v1/campus/summary`, `GET /api/v1/campus/notices`, `GET /api/v1/campus/staff`
- **Flows to Verify:**
  1. Render executive KPIs (Revenue MTD, Enrollment, Academic Health, Parent Logins, Staff Availability, Bursary Collection, Campus Notices).
  2. Switch active campus from header/hub and verify summary metrics scope to selected `campus_id`.

### 1.2 CampusOS Hub, Multi-Campus Switcher & Branch Modal
- **Routes:** `/admin/campus-os` (`layout.tsx` + `page.tsx` redirector supporting `?tab=<slug>&subtab=<slug>`, defaults to `/admin/campus-os/academic`)
- **APIs:** `GET/POST/PUT/DELETE /api/v1/campus/branches`, `GET /api/v1/campus/summary`
- **Flows to Verify:**
  1. **Multi-Campus Switcher:** Select `all` or a specific campus branch; confirm persistence in `localStorage` (`scholars_selected_campus_id`) and URL `?campus_id=` propagation across submodules.
  2. **Manage Institutional Campus Sites Modal (`CampusBranchModal.tsx`):**
     - `list` view: list branches with status & counts.
     - `create` view: create new campus branch (`POST /api/v1/campus/branches`).
     - `edit` view: update branch details (`PUT /api/v1/campus/branches`), promote branch to Primary Headquarters (`PUT` `is_main: true`).
     - Delete non-primary branch (`DELETE /api/v1/campus/branches?id=`).
     - Activate branch filter directly from modal.
  3. **Horizontal Sticky Pill Bar:** Verify all 21 submodule pills render with live badge counts from `GET /api/v1/campus/summary`, and `voice-ai` pill is conditionally gated by `hasModule('voice_education')`.

---

## 2. All 21 CampusPRO Admin Submodules (`/admin/campus-os/*`)

| # | Submodule & Route | Sub-Tabs / Query Params | Performable UI Flows (CRUD, Modals, Exports, Prints, Deep Links) | `service_campuspro` APIs | Cross-Portal Touchpoints |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Academic Operations Hub**<br>`/admin/campus-os/academic` | `?subtab=overview\|session\|classes\|subjects\|assigned-tutors\|timetable` | **Overview:** Renders `TimetableManager` (note quirk #2).<br>**Session (`AcademicSessionManager`):** Create session, switch selected session, activate session (`action: set_active_session`), activate term (`action: set_active_term`), edit term dates & CA/Exam assessment windows, create/delete calendar events & holidays.<br>**Classes (`ClassManager`):** Create class level, add/edit/delete class arms.<br>**Subjects (`SubjectManager`):** Create/edit/delete subjects; open allocation modal (`tutors` \| `arms` sub-tabs) to assign/remove tutors (`type=teacher`) & class arms (`type=arm`); **Export CSV** (`handleExportCSV`).<br>**Assigned Tutors (`TutorAssignmentManager`):** Toggle `tutors` \| `classes` view; assign/quick-assign/edit/unassign tutor-class-subject allocations.<br>**Timetable (`TimetableManager`):** Toggle `class` \| `teacher` \| `room` view; create/edit/delete slot; **Auto-Generate Timetable**; **Clear Arm Schedule**; **Print Timetable** (`window.print()`). | `GET/POST/PUT/DELETE /api/v1/campus/academic-sessions`, `/academic-terms`, `/academic-events`, `/classes`, `/classes/arms`, `/subjects`, `/subjects/allocations`, `/tutors`, `/timetable`, `POST /api/v1/campus/timetable/generate`, `GET/POST/PUT/DELETE /api/v1/campus/bell-schedule` | **Teacher:** `/teacher/campus-os?subtab=timetable` & `homework`, `/teacher/dashboard` (`POST /v1/campus/homework`).<br>**Student:** `/student/campus-os` (`timetable` tab), `/student/dashboard`. |
| **2** | **Attendance & Biometrics**<br>`/admin/campus-os/attendance` | `live`, `staff`, `students`, `biometrics` | Gate turnstile clock-in/out; edit/adjust or delete punch logs; enroll or delete biometric credentials; view attendance summary; view/configure punctuality policy modal; send parent attendance alert modal. | `GET /api/v1/campus/attendance/summary`, `GET/PUT/DELETE /api/v1/campus/attendance/logs`, `POST /api/v1/campus/attendance/clock`, `GET/POST/DELETE /api/v1/campus/attendance/profiles`, `GET/PUT /api/v1/campus/attendance/policies` | **Teacher:** `/teacher/campus-os?subtab=rollcall` (`GET/POST /v1/campus/attendance/rollcall` bulk All Present/Absent, per-student PRESENT/LATE/ABSENT/EXCUSED + pastoral notes) & `duty` (`POST /v1/campus/attendance/clock`).<br>**Student:** `/student/campus-os` (`attendance` tab: gate log, %, streak, 7-day audit).<br>**Parent:** `/parent/campus-os?subtab=attendance` (turnstile check-in, SMS status, roll-call ledger). |
| **3** | **Staff & Faculty HR**<br>`/admin/campus-os/staff` | Single directory + filters (`cadre`, `department`, `status`, `search`) + KPI cards | Onboard new staff; edit staff profile/cadre/designation; remove staff. | `GET/POST/PUT/DELETE /api/v1/campus/staff` | Feeds Principal Pulse staff availability, Teacher workspace profile, Attendance & Library borrowers. |
| **4** | **Students Directory & Roster**<br>`/admin/campus-os/students` | Filterable roster (`class`, `arm`, `search`) | Fetch classes & students; enroll student into class arm; unenroll student. | `GET /api/v1/campus/classes`, `GET /api/v1/campus/students`, `GET/POST/DELETE /api/v1/campus/classes/arms/students` | **Student:** `/student/campus-os` (`idcard` & `leadership` tabs).<br>**Teacher:** roll-call roster.<br>**Parent:** multi-ward switcher. |
| **5** | **Parents & Guardians CRM**<br>`/admin/campus-os/parents` | Directory + filters (`fee_status`, `relationship_type`, `status`, `search`) + modals | Onboard/edit/delete guardian; open Linked Student Wards modal to link/unlink ward; send PTA broadcast (`POST /v1/campus/messages`); **Export Directory CSV** (`handleExportDirectory`). | `GET/POST/PUT/DELETE /api/v1/campus/parents`, `POST/DELETE /api/v1/campus/parents/wards`, `POST /api/v1/campus/messages` | **Parent:** `/parent/dashboard`, `/parent/campus-os` multi-ward resolution, pickup PIN & Voice AI parent verification. |
| **6** | **Financials & Institutional Bursary**<br>`/admin/campus-os/financials` | `overview`, `structures`, `invoices`, `payments`, `debtors` | Create/delete fee tariff structure (`action: create_structure`); issue single invoice (`action: create_invoice`) or **Bulk Generate Class Arm Invoices** (`action: bulk_generate_invoices`); delete invoice; record fee payment (`action: record_payment`); **Print** Official Bursary Receipt & Exam Gate Clearance Card; **Voice AI Trigger** deep link to `/admin/campus-os/voice-ai?subtab=campaigns&type=FEE_REMINDER`. | `GET/POST/PUT/PATCH/DELETE /api/v1/campus/fees` (`type=invoice\|structure\|payment`, `tab`, `term`, `class_name`, `status`) | **Parent:** `/parent/campus-os?subtab=bursary`, `/parent/dashboard` (itemized fee schedule + Paystack settlement `POST /v1/campus/fees`).<br>**Student:** `/student/campus-os` (`financials` tab: fee summary, breakdown, Exam Clearance code). |
| **7** | **Library & Media Resource Center**<br>`/admin/campus-os/library` | `catalog`, `circulation` | Catalog new book; edit accession; delete book; issue book loan to student/staff borrower; return active loan. | `GET/POST/PUT/DELETE /api/v1/campus/library`, `GET /api/v1/campus/students`, `GET /api/v1/campus/staff` | **Student:** `/student/campus-os` (`library` tab: borrowed books, catalog search, **Reserve Book** `POST /v1/campus/student/library-reserve`).<br>**Teacher:** `/teacher/campus-os?subtab=library`. |
| **8** | **Inventory & Procurement**<br>`/admin/campus-os/inventory` | `overview`, `catalog`, `movements`, `procurement`, `vendors` | Create/edit/delete store SKU (`type=item`); log stock movement/issuance (`action: stock_movement`); create/approve/delete Purchase Order (`action: create_procurement`, `type=procurement`); register supplier (`action: add_vendor`, `type=vendor`); **Print** PO voucher. | `GET/POST/PUT/PATCH/DELETE /api/v1/campus/inventory` (alias `/api/v1/campus/procurement`) | **Teacher:** `/teacher/campus-os?subtab=inventory` (submit classroom/lab supply requisitions `action: create_procurement` & track approval). |
| **9** | **Transportation & Fleet**<br>`/admin/campus-os/transportation` | `routes`, `manifest` | Create/edit/delete bus route corridor; enroll/edit/delete student rider from student roster. | `GET/POST/PUT/DELETE /api/v1/campus/transport`, `GET/POST/PUT/DELETE /api/v1/campus/transport/riders`, `GET /api/v1/campus/students` | **Student:** `/student/campus-os` (`transport` tab).<br>**Parent:** `/parent/campus-os?subtab=transport` (assigned bus, driver direct-call link, pickup/drop stop, live GPS status). |
| **10** | **Admissions & Pipeline**<br>`/admin/campus-os/admission` | `?subtab=overview\|inquiries\|applications\|tours_cbt\|pipeline` | Create inquiry (`action: create_inquiry`); transition stage (`PUT`); schedule campus tour (`action: schedule_tour`); record CBT score (`action: record_cbt`); issue admission offer (`action: issue_offer`); enroll student into roster (`action: enroll_student`); delete inquiry; **Print** offer/dossier; **Voice AI Trigger** deep link to `/admin/campus-os/voice-ai?subtab=campaigns&type=ADMISSIONS_FOLLOWUP`. | `GET/POST/PUT/PATCH/DELETE /api/v1/campus/admissions`, `POST /api/public/campus/admissions/apply` | **Public:** `/[tenant]` & `/` online application form + `VoiceAdmissionsWidget` WebRTC AI agent. |
| **11** | **Messaging & Circulars**<br>`/admin/campus-os/messaging` | `broadcasts`, `compose`, `inbox` | Dispatch broadcast (`PORTAL`/`SMS`/`EMAIL`/`PUSH`); insert dynamic merge tags (`handleInsertTag`); view circular modal; reply in 2-way inbox; delete message. | `GET/POST/PUT/DELETE /api/v1/campus/messages`, `GET/POST/PUT/DELETE /api/v1/campus/notices` | **Teacher:** `/teacher/campus-os?subtab=messaging`.<br>**Student:** `/student/campus-os` (`notices` tab).<br>**Parent:** `/parent/campus-os?subtab=notices`. |
| **12** | **Clinic & Infirmary**<br>`/admin/campus-os/clinic` | `?subtab=overview\|visits\|passports\|medications` | Record clinic visit (`action: record_visit`); discharge patient (`PUT`); create/save student medical passport (`action: save_health_record`); dispense medication MAR (`action: administer_medication`); delete record; **Print** Clinical Consultation Slip. | `GET/POST/PUT/PATCH/DELETE /api/v1/campus/clinic` | **Teacher:** `/teacher/campus-os?subtab=clinic` (view admitted learners, create sick-bay referral `action: log_visit`).<br>**Student:** `/student/campus-os` (`clinic` tab: blood group/allergies/MAR + book sick-bay visit `POST /v1/campus/student/clinic-appointment`).<br>**Parent:** `/parent/campus-os?subtab=clinic`. |
| **13** | **Hostel & Exeat**<br>`/admin/campus-os/hostel` | `?subtab=overview\|allocations\|exeats\|rollcalls` | Allocate bed (`action: allocate_bed`); request exeat (`action: request_exeat`); approve exeat (`action: approve_exeat`); gate checkout/checkin (`action: gate_checkout`, `action: gate_checkin`); record nightly roll-call (`action: record_rollcall`); delete record; **Print** Official Digital Exeat Gate Pass. | `GET/POST/DELETE /api/v1/campus/hostel` | **Teacher:** `/teacher/campus-os?subtab=hostel`.<br>**Student:** `/student/campus-os` (`hostel` tab + header CTA: `POST /v1/campus/student/exeat`).<br>**Parent:** `/parent/campus-os?subtab=hostel`, `/parent/dashboard` (parent-authorized exeat). |
| **14** | **Security & Gate Safeguarding**<br>`/admin/campus-os/security` | `?subtab=overview\|visitors\|pickups\|incidents` | Check-in/check-out visitor (`action: checkin_visitor`, `action: checkout_visitor`); register authorized pickup (`action: register_pickup`); report perimeter incident (`action: report_incident`); delete record; **Print** Visitor Campus Badge. | `GET/POST/DELETE /api/v1/campus/security` | **Parent:** `/parent/campus-os?subtab=security` (dynamic pickup PIN, QR pass, authorized pickup delegates). |
| **15** | **Discipline & Pastoral Care**<br>`/admin/campus-os/discipline` | `?subtab=overview\|demerits\|merits\|counseling` | Record infraction (`action: record_infraction`); award merit (`action: award_merit`); log confidential pastoral counseling (`action: log_counseling`); delete record; **Print** Disciplinary Notice Voucher. | `GET/POST/DELETE /api/v1/campus/discipline` | **Teacher:** `/teacher/campus-os?subtab=discipline` (`record_infraction` & `award_merit`).<br>**Student:** `/student/campus-os` (`discipline` tab: conduct rating, merit points, commendations). |
| **16** | **Cafeteria & Cashless Tuck Shop**<br>`/admin/campus-os/cafeteria` | `?subtab=overview\|wallets\|pos_sales\|menus` | Enroll wallet (`action: create_wallet`); top-up wallet (`action: topup_wallet`); record POS tap checkout (`action: record_pos_transaction`); schedule weekly dining menu (`action: save_menu`); delete record. | `GET/POST/DELETE /api/v1/campus/cafeteria` | **Student:** `/student/campus-os` (`cafeteria` tab: RFID balance, daily limit, allergies, 3-course menu, POS ledger).<br>**Parent:** `/parent/campus-os?subtab=cafeteria`, `/parent/dashboard` (top-up ward wallet `POST /v1/campus/cafeteria`). |
| **17** | **Co-Curricular, Clubs & Houses**<br>`/admin/campus-os/co-curricular` | `?subtab=overview\|houses\|clubs\|fixtures` | Create house (`action: create_house`); award house points (`action: update_house_points`); create club (`action: create_club`); schedule sports fixture (`action: schedule_fixture`); record fixture result (`action: record_fixture_result`); delete record. | `GET/POST/DELETE /api/v1/campus/co-curricular` | **Teacher:** `/teacher/campus-os?subtab=cocurricular` (leaderboard & award house points).<br>**Student:** `/student/campus-os` (`cocurricular` tab: house points, clubs, fixtures). |
| **18** | **Facilities & Venue Reservations**<br>`/admin/campus-os/facilities` | `?subtab=overview\|venues\|bookings\|equipment` | Register venue (`action: create_facility`); create booking (`action: book_facility`); approve booking (`action: approve_booking`); delete record; **Print** Facility Reservation Permit. | `GET/POST/DELETE /api/v1/campus/facilities` | **Teacher:** `/teacher/campus-os?subtab=facilities` (book labs/CBT halls).<br>**Student:** `/student/campus-os` header CTA "Report Issue" (`POST /v1/campus/student/facility-report`). |
| **19** | **Alumni Relations & Credentials**<br>`/admin/campus-os/alumni` | `?subtab=overview\|directory\|transcripts\|verifications` | Register alumnus (`action: register_alumnus`); request transcript (`action: request_transcript`); dispatch transcript (`action: dispatch_transcript`); issue cryptographic credential (`action: issue_credential`); delete record; **Print** Transcript Dispatch Clearance. | `GET/POST/DELETE /api/v1/campus/alumni` | Admin-only registry; external cryptographic verification tokens. |
| **20** | **Mobile App Accounts & Provisioning**<br>`/admin/campus-os/mobile-app` | Role filter pills (`All`, `Parent`, `Teacher`, `Driver`, `Admin`) | Select role & campus scope; preview auto-generated `MOB-{PRN\|TCH\|STD\|DRV\|ADM}-*` ID & deep-link; copy invite link; create & persist invite; list accounts. | `GET/POST/PUT/DELETE /api/v1/campus/mobile-accounts` | Provisioned invites link directly to `scholars_ng/mobile_app`. |
| **21** | **Voice AI Command Center**<br>`/admin/campus-os/voice-ai` | `?subtab=agents\|knowledge\|campaigns\|numbers\|logs\|billing` (gated by `hasModule('voice_education')`) | **Agents:** List agents, seed 5 Scholars templates, run **Live Call Demo Simulator** (start/turn with 4-digit Parent PIN/end).<br>**Knowledge:** List/add RAG docs, **Sync CampusPRO** calendar/notices.<br>**Campaigns:** Create & dispatch `ADMISSIONS_FOLLOWUP` / `FEE_REMINDER` / `PARENT_EVENT` with WAT quiet-hours sandbox toggle.<br>**Numbers:** Configure masked Voicebip SIP/API credentials, place safe test outbound call to own test number, assign E.164 number.<br>**Logs:** Inspect sessions, duration, verification, cost.<br>**Billing:** Check minute wallet + **+100 Top-up Minutes** + call analytics. | `service_voiceai`: `/api/v1/voice/{agents,knowledge,campaigns,sessions,voicebip/*,phone-numbers,analytics}` + `service_users`: `/api/v1/subscriptions/voice/{wallet,topup}` | **Public (`/[tenant]`):** `VoiceAdmissionsWidget`.<br>**Parent (`/parent/campus-os?subtab=notices`):** 4-digit Ward Pickup PIN + **Opt Out of Automated Calls** (`POST /api/v1/voice/opt-outs`).<br>**Admissions & Financials:** Deep links into `voice-ai?subtab=campaigns`. |

---

## 3. Non-CampusOS Admin Routes & Shared `service_campuspro` Endpoints

### 3.1 Standalone Admin Pages (`scholars_ng/web_app`)
- **Website CMS (`/admin/website`):** 6 sub-tabs (`hero` incl. Custom Domain Routing, `notices`, `facilities`, `news`, `team`, `admissions`) using `GET/PUT /api/v1/campus/website-config` + `POST {usersApi}/api/v1/upload`.
- **Embedded Specialist Containers:**
  - `/admin/classrooms`: `SpecialistAppContainer` (ClassroomPRO) — 7 tabs (`oversight`, `study-packs`, `notes`, `videos`, `quizzes`, `flashcards`, `create-note`).
  - `/admin/results`: `SpecialistAppContainer` (ResultsPRO) — 7 tabs (`intelligence`, `marksheet-ocr`, `audit`, `comments`, `broadsheet`, `scratch-batches`, `validator`).
  - `/admin/tutors`: `TutorsPRODashboard` + `SpecialistAppContainer` — 5 tabs (`analytics`, `directory`, `calendar`, `bookings`, `classroom`).
  - `/admin/puzzlepro`: Hybrid Embedded + `PuzzlePROStudentManager` — 4 tabs (`analytics` backed by live `service_users` analytics + `"Configure White-Label Embed & Plan"` link, `students` CRUD/groups/centres/bulk world assignment/copy codes, `curriculum` 636 adventures, `leaderboard`).
  - `/admin/support`: Standalone Help & FAQ page.
- **Admin Redirects:** `/admin/operations` -> `/admin/campus-os`; `/admin/admissions{,/inquiries,/applications,/pipeline}` -> `/admin/campus-os/admission`; `/admin/cohorts` -> `/admin/campus-os/academic`; `/admin/timetable` -> `/admin/campus-os/academic?subtab=timetable`; `/admin/enrollment` -> `/admin/campus-os/students`; `/admin/fees` -> `/admin/campus-os/financials`; `/admin/hostel` -> `/admin/campus-os/hostel`; `/admin/library` -> `/admin/campus-os/library`; `/admin/messaging` -> `/admin/campus-os/messaging`; `/admin/procurement` -> `/admin/campus-os/inventory`; `/admin/transport` -> `/admin/campus-os/transportation`; `/admin/{insights,performance}` -> `/admin/results`.

### 3.2 `service_campuspro` Cross-Service Endpoints
- **Webinars & Certificates (`handlers/webinar.go`):** `POST /api/public/campus/webinar/register`, `GET /api/v1/campus/webinar/registrations`, `POST /api/v1/campus/webinar/dispatch-certificate`.
- **Official Exam Score Ledger (`handlers/exam_scores.go`):** `POST /api/v1/campus/exam-scores/sync`, `GET /api/v1/campus/exam-scores/official` (consumed by ClassroomPRO & ResultsPRO).
- **Voice AI Tool Hooks (`handlers/voice_tools.go`):** `GET/POST /api/v1/campus/fees/payment-promises`, `POST /api/v1/campus/voice/verify-parent`, `GET /api/v1/campus/voice/school-brief`, `GET /api/public/campus/voice/school-brief`.
- **Central Payment Settlement (`handlers/internal_payments.go`):** `POST /api/internal/payments/settled` verifying HMAC-SHA256 `X-Internal-Payment-Signature` / `X-Internal-Secret` to settle `campus_fee_invoices`.
- **Subscription Limit Enforcement (`handlers/subscription_guard.go`):** `POST /api/v1/campus/branches` (`campuses`), `POST /api/v1/campus/classes/arms/students` (`students`), and `POST /api/v1/campus/staff` (`teachers` when `cadre=TEACHING`) check `service_users` `/api/v1/subscriptions/limits` and return `402 PLAN_LIMIT_EXCEEDED` when plan caps are reached.

---

## 4. Role Portals in `scholars_ng/web_app`

### 4.1 Teacher Portal (12 Routes)
1. `/teacher/dashboard`: `TeacherDashboard` — `GET /api/v1/campus/teacher/dashboard`, clock-in/out (`POST /v1/campus/attendance/clock`), homework creation (`POST /v1/campus/homework`), messages, suite bridges.
2. `/teacher/campus-os`: **12 sub-tabs** (`rollcall`, `timetable`, `homework`, `discipline`, `clinic`, `facilities`, `inventory`, `cocurricular`, `duty`, `hostel`, `library`, `messaging`) + multi-campus switcher + 7 interactive modals (Roll Call, Homework, Demerit/Merit, Clinic referral, Lab/Venue booking, Supply requisition, House points).
3. `/teacher/classroom`: 8 tabs (`dashboard`, `classes`, `study-packs`, `create-note`, `create-video`, `create-quiz`, `analytics`, `voice-oversight`).
4. `/teacher/results`: 4 tabs (`marksheet-ocr`, `audit`, `comments`, `broadsheet`).
5. `/teacher/tutors`: 3 tabs (`schedule`, `calendar`, `dashboard`) backed by `GET /teacher/tutors`.
6. `/teacher/mentor-console`: `GET /mentor/submissions`, `POST /mentor/submissions/${id}/review`.
7. `/teacher/support`: Help & FAQ.
8. **Redirects:** `/teacher/classes` -> `/teacher/campus-os?subtab=rollcall`; `/teacher/{assessments,homework}` -> `/teacher/classroom`; `/teacher/exams` -> `/teacher/results`; `/teacher/tasks` -> `/teacher/campus-os?subtab=roster` *(see Quirk #3)*.

### 4.2 Student Portal (20 Page Files)
1. `/student/dashboard`: `StudentDashboard` (`GET /v1/campus/student/dashboard`).
2. `/student/campus-os`: **13 sub-tabs** (`timetable`, `attendance`, `cafeteria`, `cocurricular`, `discipline`, `financials`, `transport`, `library`, `hostel`, `clinic`, `leadership`, `idcard`, `notices`) + **4 self-service actions**: Apply Exeat (`POST /v1/campus/student/exeat`), Report Facility Issue (`POST /v1/campus/student/facility-report`), Book Sick-Bay Visit (`POST /v1/campus/student/clinic-appointment`), Reserve Library Book (`POST /v1/campus/student/library-reserve`).
3. `/student/classroom`: 8 tabs (`dashboard`, `downloads`, `notes`, `videos`, `quizzes`, `flashcards`, `exams`, `voice-tutor`).
4. `/student/results`: 4 tabs (`summary`, `ai-coach`, `report-card`, `checker`) + standalone `/student/results/analytics`.
5. `/student/exams/progress`: Practice analytics & subject mastery.
6. `/student/tutors`: 4 tabs (`itinerary`, `discover`, `bookings`, `classroom`) + `/student/tutors/lessons`.
7. `/student/future-skills`: 3 tabs (`tracks`, `puzzle-studio`, `leaderboard`) + `/progress` + `/[cohortId]` (Journey), `/[cohortId]/module/[moduleId]` (Player), `/[cohortId]/peers` (Roster), `/[cohortId]/project/[stageNumber]` (Submit).
8. `/student/support`: Help & FAQ.
9. **Redirects:** `/student/{exams,progress}` -> `/student/results`; `/student/{homework,learning}` -> `/student/classroom`; `/student/timetable` -> `/student/campus-os?subtab=schedule` *(see Quirk #3)*.

### 4.3 Parent Portal (12 Routes)
1. `/parent/dashboard`: `ParentDashboard` (`GET /v1/campus/parent/dashboard`), multi-ward KPIs, Paystack fee payment, wallet top-up, exeat request, tab switch (`overview`, `modular`, `campus-os`).
2. `/parent/campus-os`: **8 sub-tabs** (`bursary`, `attendance`, `transport`, `security`, `clinic`, `hostel`, `cafeteria`, `notices`) + Multi-Ward Switcher (`?ward=&subtab=`) + 3 action modals (Paystack Bursary Payment, Tuck Shop Wallet Top-Up, Digital Boarder Exeat) + Voice AI Pickup PIN & Opt-Out (`POST /api/v1/voice/opt-outs`).
3. `/parent/classroom`: 6 tabs (`hub`, `progress`, `handouts`, `videos`, `quizzes`, `voice-oversight`).
4. `/parent/results`: 4 tabs (`ai-interpreter`, `assessments`, `report-card`, `checker`).
5. `/parent/tutors`: 3 tabs (`active`, `discover`, `bookings`).
6. `/parent/future-skills`: 2 tabs (`journey`, `leaderboard`).
7. `/parent/support`: Help & FAQ.
8. **Redirects:** `/parent/payments` -> `/parent/campus-os?subtab=bursary`; `/parent/{communications,events}` -> `/parent/campus-os?subtab=notices`; `/parent/{exams,reports}` -> `/parent/results`.

---

## 5. Public Tenant Website, Auth & Unified Onboarding

- **Public School Site:** `/` & `/[tenant]` (`GET /api/public/campus/website-config`, `POST /api/public/campus/admissions/apply`, `VoiceAdmissionsWidget` on `/[tenant]`), `/facilities`, `/news`, `/notices`, `/team`, `/admissions` (redirects `/#admissions`), `/privacy`, `/terms`.
- **Auth & Session:** `/login` & `/school/login` (`POST /v1/auth/login` + dev-only Quick Demo Login presets + `/api/auth/session` `GET`/`POST`/`DELETE`), `/forgot-password` (`POST /v1/auth/forgot-password`), `/reset-password` (`POST /v1/auth/reset-password`).
- **Unified Onboarding (`@landing/*`):** `/register` & `/onboard`, `/onboard/school` (8 steps), `/onboard/teacher` (4 steps), `/onboard/parent` (5–6 steps), `/onboard/agent` (5 steps).

---

## 6. Known Route & Wiring Quirks to Verify During QA

1. **`/admin/admissions/tours`:** Still a legacy standalone mock-proxy page instead of redirecting to `/admin/campus-os/admission?subtab=tours_cbt`.
2. **`/admin/campus-os/academic`:** Renders `<TimetableManager />` for both `overview` and `timetable` sub-tabs.
3. **Broken Redirect Subtab Query Params:**
   - `/teacher/tasks` redirects to `/teacher/campus-os?subtab=roster` (no `roster` tab exists; valid keys are `rollcall`, `duty`, etc.).
   - `/student/timetable` redirects to `/student/campus-os?subtab=schedule` (`student/campus-os` uses `timetable` and does not parse `?subtab=`).
4. **`PortalSidebar` Help Link:** Targets `/support` (no root `/support` route exists; role-scoped pages live at `/{admin,teacher,student,parent}/support`).

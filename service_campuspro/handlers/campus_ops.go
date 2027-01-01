package handlers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"service_campuspro.resultspro.ng/db"
	"service_campuspro.resultspro.ng/middleware"
)

// resolveHandlerTenantID resolves the active tenant ID using middleware or fallback query/headers
func resolveHandlerTenantID(r *http.Request) string {
	tID := middleware.GetTenantID(r)
	if tID != "" {
		res := middleware.ResolveCanonicalTenantID(tID)
		if res == "tenant-greenwoodhigh" {
			_ = SeedGreenwoodHighAllModules("tenant-greenwoodhigh")
		}
		return res
	}
	for _, c := range []string{
		strings.TrimSpace(r.URL.Query().Get("tenant_id")),
		strings.TrimSpace(r.URL.Query().Get("tenant")),
		strings.TrimSpace(r.Header.Get("X-Tenant-ID")),
		strings.TrimSpace(r.Header.Get("X-Tenant-Slug")),
		strings.TrimSpace(r.Header.Get("X-Tenant-Domain")),
	} {
		if c != "" {
			res := middleware.ResolveCanonicalTenantID(c)
			if res == "tenant-greenwoodhigh" {
				_ = SeedGreenwoodHighAllModules("tenant-greenwoodhigh")
			}
			return res
		}
	}
	return ""
}

// seedTenantOperationalDataIfEmpty seeds initial persistent database rows for a tenant on first visit
// so every module has real Postgres-persisted records isolated by tenant_id.
func seedTenantOperationalDataIfEmpty(tenantID string) {
	if tenantID == "" {
		return
	}

	// Check if already seeded for this tenant (via timetable or fees count)
	var feeCount int
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_fee_structures WHERE tenant_id = ?", tenantID).Scan(&feeCount)
	if feeCount > 0 {
		return
	}

	var schoolName string
	_ = db.DB.QueryRow("SELECT name FROM tenants WHERE id = ?", tenantID).Scan(&schoolName)
	if schoolName == "" {
		schoolName = "Scholars Academy"
	}

	// 1. Seed Timetable Slots
	_, _ = db.DB.Exec(`
		INSERT INTO campus_timetable_slots (id, tenant_id, class_name, day_of_week, period_label, start_time, end_time, subject_name, teacher_name, room, status)
		VALUES
		(?, ?, 'JSS 1 Gold', 'Monday', 'Period 1', '08:00 AM', '08:45 AM', 'Mathematics', 'Mr. Babatunde Adewale', 'Room 101', 'SCHEDULED'),
		(?, ?, 'JSS 1 Gold', 'Monday', 'Period 2', '08:45 AM', '09:30 AM', 'English Language', 'Mrs. Ngozi Okafor', 'Room 101', 'SCHEDULED'),
		(?, ?, 'SS 2 Science', 'Tuesday', 'Period 1', '08:00 AM', '08:45 AM', 'Physics', 'Engr. Ibrahim Musa', 'Physics Lab', 'SCHEDULED'),
		(?, ?, 'SS 3 Commercial', 'Wednesday', 'Period 3', '10:00 AM', '10:45 AM', 'Financial Accounting', 'Mr. Chinedu Eze', 'Room 204', 'SCHEDULED')
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	// 2. Seed Admissions Inquiries
	_, _ = db.DB.Exec(`
		INSERT INTO campus_admissions_inquiries (id, tenant_id, applicant_name, target_grade, parent_name, parent_email, parent_phone, stage, entrance_score, notes, assigned_counselor, application_date)
		VALUES
		(?, ?, 'Kamsiyochukwu Nwosu', 'JSS 1', 'Dr. Emeka Nwosu', 'emeka.nwosu@gmail.com', '+234 803 412 8890', 'INTERVIEW_SCHEDULED', 86, 'Strong mathematics aptitude; requested boarding tour.', 'Mrs. Funke Adebayo', '2026-10-18'),
		(?, ?, 'Amina Abdullahi', 'SS 1 Science', 'Alhaji Yusuf Abdullahi', 'y.abdullahi@yahoo.com', '+234 809 221 3409', 'OFFER_EXTENDED', 92, 'Top 5% in entrance CBT assessment.', 'Mrs. Funke Adebayo', '2026-10-20'),
		(?, ?, 'Toluwani Ogunleye', 'Grade 4', 'Mrs. Bukola Ogunleye', 'bukola.o@outlook.com', '+234 812 778 9012', 'INQUIRY', 0, 'Submitted inquiry via school portal landing page.', 'Mr. Segun Lawal', '2026-11-02')
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	// 3. Seed Fee Structures & Student Invoices
	_, _ = db.DB.Exec(`
		INSERT INTO campus_fee_structures (
			id, tenant_id, title, category, class_level, term_name, amount,
			tuition_fee, development_levy, ict_stem_fee, exam_materials_fee, total_due,
			is_mandatory, due_date
		)
		VALUES
		(?, ?, 'Termly Tuition & Academic Levy', 'TUITION', 'Junior Secondary (JSS 1-3)', 'First Term', 185000, 135000, 25000, 15000, 10000, 185000, true, '2026-12-01'),
		(?, ?, 'Senior Secondary Science & Lab Fee', 'TUITION', 'Senior Secondary (SS 1-3)', 'First Term', 225000, 165000, 30000, 18000, 12000, 225000, true, '2026-12-01'),
		(?, ?, 'STEM Robotics & Digital Learning Levy', 'ICT_LEVY', 'All Levels', 'First Term', 25000, 0, 0, 25000, 0, 25000, true, '2026-12-01'),
		(?, ?, 'Campus Shuttle Bus Service (Optional)', 'TRANSPORT', 'All Levels', 'First Term', 65000, 0, 0, 0, 0, 65000, false, '2026-12-01')
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	_, _ = db.DB.Exec(`
		INSERT INTO campus_student_invoices (
			id, tenant_id, invoice_no, student_name, class_name, term_name,
			tuition_fee, development_levy, ict_stem_fee, exam_materials_fee,
			total_billed, amount_paid, balance_due, status, payment_method, due_date
		)
		VALUES
		(?, ?, 'INV-2026-001', 'Chizaram Okafor', 'SS 2 Science', 'First Term', 180000, 30000, 25000, 15000, 250000, 250000, 0, 'PAID', 'Paystack DVA', '2026-10-01'),
		(?, ?, 'INV-2026-002', 'Ayomide Balogun', 'JSS 2 Gold', 'First Term', 150000, 25000, 20000, 15000, 210000, 140000, 70000, 'PARTIAL', 'Bank Transfer', '2026-10-15'),
		(?, ?, 'INV-2026-003', 'Zainab Danjuma', 'SS 1 Arts', 'First Term', 165000, 30000, 18000, 12000, 225000, 0, 225000, 'UNPAID', 'Pending', '2026-11-15')
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	// 4. Seed Library Books & Loans
	book1ID := uuid.New().String()
	book2ID := uuid.New().String()
	_, _ = db.DB.Exec(`
		INSERT INTO campus_library_books (id, tenant_id, isbn, title, author, category, shelf_location, total_copies, available_copies, status)
		VALUES
		(?, ?, '978-0198422006', 'New General Mathematics for Senior Secondary Schools', 'M.F. Macrae et al.', 'STEM & Mathematics', 'Aisle B · Shelf 04', 45, 38, 'AVAILABLE'),
		(?, ?, '978-0435905255', 'Things Fall Apart (Annotated WAEC Edition)', 'Chinua Achebe', 'African Literature', 'Aisle A · Shelf 01', 60, 52, 'AVAILABLE'),
		(?, ?, '978-0521680585', 'Essential Physics for Cambridge IGCSE & WAEC', 'Jim Breithaupt', 'Sciences', 'Aisle C · Shelf 02', 30, 27, 'AVAILABLE')
	`, book1ID, tenantID, book2ID, tenantID, uuid.New().String(), tenantID)

	_, _ = db.DB.Exec(`
		INSERT INTO campus_library_loans (id, tenant_id, book_id, book_title, borrower_name, borrower_role, class_name, issued_date, due_date, fine_amount, status)
		VALUES
		(?, ?, ?, 'New General Mathematics for Senior Secondary Schools', 'Chizaram Okafor', 'student', 'SS 2 Science', '2026-11-01', '2026-11-15', 0, 'BORROWED'),
		(?, ?, ?, 'Things Fall Apart (Annotated WAEC Edition)', 'Ayomide Balogun', 'student', 'JSS 2 Gold', '2026-10-20', '2026-11-05', 500, 'OVERDUE')
	`, uuid.New().String(), tenantID, book1ID, uuid.New().String(), tenantID, book2ID)

	// 5. Seed Inventory & Procurement
	_, _ = db.DB.Exec(`
		INSERT INTO campus_inventory_items (id, tenant_id, sku, item_name, category, unit, quantity_in_stock, reorder_level, unit_cost, location, supplier_name, status)
		VALUES
		(?, ?, 'INV-LAB-01', 'Digital Compound Microscopes (Olympus CX23)', 'Laboratory', 'Units', 24, 5, 185000, 'Main Science Block Store', 'Finlab Nigeria Ltd', 'IN_STOCK'),
		(?, ?, 'INV-STA-04', 'A4 80gsm Exam Answer Booklets (Cartons)', 'Stationery', 'Cartons', 8, 15, 38000, 'Bursary Central Store', 'Academy Press Lagos', 'LOW_STOCK'),
		(?, ?, 'INV-ICT-09', 'Chromebook 11" CBT Assessment Terminals', 'ICT Hardware', 'Units', 65, 10, 210000, 'CBT Hall Server Room', 'Slot Enterprise B2B', 'IN_STOCK')
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	_, _ = db.DB.Exec(`
		INSERT INTO campus_procurement_requests (id, tenant_id, po_number, department, requested_by, vendor_name, items_summary, total_amount, priority, status)
		VALUES
		(?, ?, 'PO-2026-084', 'Sciences Department', 'Engr. Ibrahim Musa', 'Finlab Nigeria Ltd', 'Titration burettes, hydrochloric acid reagents & 30 lab coats', 420000, 'HIGH', 'PENDING_APPROVAL'),
		(?, ?, 'PO-2026-081', 'Examinations Committee', 'Mrs. Ngozi Okafor', 'Academy Press Lagos', '20 Cartons of WAEC-standard answer booklets', 760000, 'NORMAL', 'APPROVED')
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	// 6. Seed Transport Routes
	_, _ = db.DB.Exec(`
		INSERT INTO campus_transport_routes (id, tenant_id, route_name, bus_number, driver_name, driver_phone, attendant_name, capacity, assigned_students, stops_summary, morning_departure, afternoon_return, term_fee, gps_status)
		VALUES
		(?, ?, 'Route A · Lekki Phase 1 / Ikate Corridor', 'BUS-01 (Toyota Coaster)', 'Mr. Sunday Adeleke', '+234 802 331 4450', 'Ms. Grace Udoh', 30, 27, 'Admiralty Way → Freedom Way → Ikate Elegushi → Campus Gate', '06:35 AM', '03:30 PM', 65000, 'EN_ROUTE'),
		(?, ?, 'Route B · Ikeja GRA / Maryland Express', 'BUS-02 (Mercedes Sprinter)', 'Mr. Segun Obasanjo', '+234 805 662 1190', 'Mrs.Bisi Alabi', 22, 19, 'Joel Ogunnaike → Isaac John → Maryland Mall → Campus Gate', '06:40 AM', '03:30 PM', 60000, 'PARKED_ON_CAMPUS')
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	// 7. Seed Hostel Allocations
	_, _ = db.DB.Exec(`
		INSERT INTO campus_hostel_allocations (id, tenant_id, hostel_name, wing_or_floor, room_number, bed_label, capacity, occupants_count, student_name, class_name, matron_name, exeat_status, status)
		VALUES
		(?, ?, 'Queen Amina Hall (Girls)', 'First Floor · Wing A', 'Room 104', 'Bed B', 4, 4, 'Chizaram Okafor', 'SS 2 Science', 'Matron Comfort Eze', 'ON_CAMPUS', 'OCCUPIED'),
		(?, ?, 'Nelson Mandela Hall (Boys)', 'Second Floor · Wing B', 'Room 208', 'Bed A', 4, 3, 'Ayomide Balogun', 'JSS 2 Gold', 'Housemaster Tunde Peters', 'WEEKEND_EXEAT', 'OCCUPIED')
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	// 8. Seed Notices, Events & Broadcast Messages
	_, _ = db.DB.Exec(`
		INSERT INTO campus_notices_and_events (id, tenant_id, title, category, audience, event_date, event_time, location, content, author_name, is_pinned)
		VALUES
		(?, ?, 'First Term Mid-Term Continuous Assessment (CBT) Schedule', 'ACADEMIC_CALENDAR', 'ALL', '2026-11-20', '08:30 AM', 'Campus CBT Complex', 'All JSS 1 to SS 3 students are to complete their mid-term continuous assessment on ExamsPRO.', 'Principal''s Office', true),
		(?, ?, 'PTA General Assembly & Open Day Review', 'EVENT', 'PARENTS', '2026-11-28', '10:00 AM', 'Main Multipurpose Hall', 'Parents are invited to review continuous assessment dossiers with form teachers.', 'PTA Secretariat', false)
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	_, _ = db.DB.Exec(`
		INSERT INTO campus_messages (id, tenant_id, sender_name, sender_role, recipient_group, recipient_name, channel, subject, body, delivery_status, read_count)
		VALUES
		(?, ?, 'Bursary Department', 'admin', 'ALL_PARENTS', 'All Parents & Guardians', 'SMS_AND_EMAIL', 'First Term Fee Completion Reminder', 'Dear Parents, kindly settle any outstanding First Term balance via your dedicated Paystack Virtual Account on the Parent Portal.', 'DELIVERED', 142),
		(?, ?, 'Academic Vice Principal', 'admin', 'ALL_TEACHERS', 'All Academic Staff', 'IN_APP', 'Continuous Assessment Broadsheet Submission Deadline', 'All subject teachers must publish CA1 and CA2 scores on ResultsPRO before Friday 4:00 PM.', 'DELIVERED', 28),
		(?, ?, 'School Administration', 'admin', 'SENIOR_SECONDARY', 'Senior Secondary (SS 1 - SS 3)', 'WHATSAPP', 'WAEC & JAMB Registration Profile Verification', 'Notice to all SS 3 Parents: Biometric NIN and date-of-birth verification commences on Monday at the CBT Hall.', 'DELIVERED', 86),
		(?, ?, 'Chief & Mrs. O. Adeleke', 'parent', 'DIRECT_THREAD', 'Chief & Mrs. O. Adeleke', 'WHATSAPP', 'Confirmation of 1st Term Mid-Term Excursion Fee', 'Good morning Principal, we have completed the transfer for Tomiwa and Kemi’s STEM Robotics Excursion. Kindly confirm receipt on the portal.', 'DELIVERED', 1),
		(?, ?, 'School Administration', 'admin', 'DIRECT_THREAD', 'Chief & Mrs. O. Adeleke', 'WHATSAPP', 'Re: Confirmation of 1st Term Mid-Term Excursion Fee', 'Good morning Chief Adeleke! Payment has been verified by the Bursary and both students are cleared for the excursion.', 'DELIVERED', 1),
		(?, ?, 'Mr. David Jenkins', 'teacher', 'DIRECT_THREAD', 'Mr. David Jenkins', 'PORTAL', 'SS 3 WAEC Mock CBT Question Bank Ready', 'All 120 objective and theory questions for Further Maths have been uploaded to ClassroomPRO for the SS 3 Mock Exam.', 'DELIVERED', 1),
		(?, ?, 'School Administration', 'admin', 'DIRECT_THREAD', 'Mr. David Jenkins', 'PORTAL', 'Re: SS 3 WAEC Mock CBT Question Bank Ready', 'Thank you Mr. Jenkins. The Academic Office has scheduled the CBT slot for Friday Period 6.', 'DELIVERED', 1)
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	// 9. Seed Mobile App Accounts
	_, _ = db.DB.Exec(`
		INSERT INTO campus_mobile_app_accounts (id, tenant_id, full_name, email, phone, role, linked_ward_or_class, app_version, device_platform, push_enabled, invite_code, account_status)
		VALUES
		(?, ?, 'Chief & Mrs. Okafor', 'okafor.family@gmail.com', '+234 803 555 0192', 'parent', 'Ward: Chizaram Okafor (SS 2 Science)', 'v2.5.1', 'iOS (iPhone 15 Pro)', true, 'SCH-PR-8821', 'ACTIVE'),
		(?, ?, 'Mr. Babatunde Adewale', 'b.adewale@school.edu.ng', '+234 806 221 9044', 'teacher', 'Form Teacher · JSS 1 Gold', 'v2.5.1', 'Android (Samsung S23)', true, 'SCH-TR-4402', 'ACTIVE'),
		(?, ?, 'Chizaram Okafor', 'chizaram.o@student.scholars.ng', '+234 810 004 2219', 'student', 'Class: SS 2 Science', 'v2.5.1', 'iPadOS / Web PWA', true, 'SCH-ST-1094', 'ACTIVE')
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	// 10. Seed Homework & Assessments
	_, _ = db.DB.Exec(`
		INSERT INTO campus_homework_and_assessments (id, tenant_id, title, subject_name, class_name, teacher_name, assessment_type, due_date, max_score, instructions, submissions_count, total_students, status)
		VALUES
		(?, ?, 'Quadratic Equations & Factorization Problem Set', 'Mathematics', 'SS 2 Science', 'Mr. Babatunde Adewale', 'HOMEWORK', '2026-11-18', 20, 'Solve exercises 4a–4f showing full working steps and upload via ClassroomPRO.', 24, 28, 'PUBLISHED'),
		(?, ?, 'Laws of Motion & Projectile Lab Report', 'Physics', 'SS 2 Science', 'Engr. Ibrahim Musa', 'LAB_ASSESSMENT', '2026-11-21', 30, 'Complete the pendulum oscillation table and calculate acceleration due to gravity.', 19, 28, 'PUBLISHED')
	`, uuid.New().String(), tenantID, uuid.New().String(), tenantID)

	// 11. Seed Academic Sessions, Terms and Calendar Events
	var sessCount int
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_academic_sessions WHERE tenant_id = ?", tenantID).Scan(&sessCount)
	if sessCount == 0 {
		currentSessID := uuid.New().String()
		archivedSessID := uuid.New().String()

		_, _ = db.DB.Exec(`
			INSERT INTO campus_academic_sessions (id, tenant_id, session_name, academic_year, start_date, end_date, is_current, status, terms_count, description)
			VALUES
			(?, ?, '2026 / 2027 Session', '2026/2027', '2026-09-09', '2027-07-23', true, 'ACTIVE', 3, 'Active academic year covering Harmattan, Rain, and Promotional terms.'),
			(?, ?, '2025 / 2026 Session', '2025/2026', '2025-09-11', '2026-07-25', false, 'ARCHIVED', 3, 'Concluded and archived academic session.')
		`, currentSessID, tenantID, archivedSessID, tenantID)

		term1ID := uuid.New().String()
		term2ID := uuid.New().String()
		term3ID := uuid.New().String()

		_, _ = db.DB.Exec(`
			INSERT INTO campus_academic_terms (
				id, tenant_id, session_id, term_name, term_alias, term_order, is_current, status,
				resumption_date, mid_term_break_start, mid_term_break_end, exams_start_date, exams_end_date, vacation_date,
				teaching_days, weeks_count, ca1_start_date, ca1_end_date, ca1_submission_deadline,
				ca2_start_date, ca2_end_date, ca2_submission_deadline, terminal_exam_submission_deadline,
				broadsheet_approval_date, results_release_date, notes
			)
			VALUES
			(?, ?, ?, 'First Term', 'Harmattan', 1, true, 'ACTIVE',
			 '2026-09-09', '2026-10-26', '2026-10-30', '2026-11-30', '2026-12-09', '2026-12-16',
			 68, 14, '2026-10-05', '2026-10-16', '2026-10-19',
			 '2026-11-09', '2026-11-20', '2026-11-23', '2026-12-11',
			 '2026-12-14', '2026-12-16', 'Harmattan term active. Continuous assessment and terminal CBT exams scheduled.'),
			(?, ?, ?, 'Second Term', 'Rain', 2, false, 'UPCOMING',
			 '2027-01-11', '2027-02-22', '2027-02-26', '2027-03-22', '2027-04-02', '2027-04-09',
			 63, 13, '2027-02-01', '2027-02-12', '2027-02-15',
			 '2027-03-01', '2027-03-12', '2027-03-15', '2027-04-05',
			 '2027-04-07', '2027-04-09', 'Rain term preparation and curriculum coverage.'),
			(?, ?, ?, 'Third Term', 'Promotional', 3, false, 'PLANNED',
			 '2027-04-26', '2027-06-07', '2027-06-11', '2027-07-05', '2027-07-16', '2027-07-23',
			 62, 13, '2027-05-17', '2027-05-28', '2027-05-31',
			 '2027-06-21', '2027-07-02', '2027-07-05', '2027-07-19',
			 '2027-07-21', '2027-07-23', 'Promotional exams, broadsheets compilation, and graduation.')
		`, term1ID, tenantID, currentSessID, term2ID, tenantID, currentSessID, term3ID, tenantID, currentSessID)

		_, _ = db.DB.Exec(`
			INSERT INTO campus_calendar_events (id, tenant_id, session_id, term_id, title, category, start_date, end_date, is_statutory_holiday, description)
			VALUES
			(?, ?, ?, ?, 'Independence Day Holiday', 'HOLIDAY', '2026-10-01', '2026-10-01', true, 'Federal Republic of Nigeria Independence Day public holiday.'),
			(?, ?, ?, ?, 'First Term Mid-Term Break', 'ACADEMIC', '2026-10-26', '2026-10-30', false, 'School-wide mid-term rest and teacher marking break.'),
			(?, ?, ?, ?, 'Annual Inter-House Sports Championship', 'SPORTS', '2026-11-14', '2026-11-14', false, 'Track and field events at the main campus sports arena.'),
			(?, ?, ?, ?, 'Speech & Prize-Giving Assembly', 'ACADEMIC', '2026-12-15', '2026-12-15', false, 'Awards presentation for academic excellence and leadership.'),
			(?, ?, ?, ?, 'Christmas & New Year Vacation', 'HOLIDAY', '2026-12-17', '2027-01-08', true, 'Statutory end-of-year festive vacation.')
		`, uuid.New().String(), tenantID, currentSessID, term1ID,
			uuid.New().String(), tenantID, currentSessID, term1ID,
			uuid.New().String(), tenantID, currentSessID, term1ID,
			uuid.New().String(), tenantID, currentSessID, term1ID,
			uuid.New().String(), tenantID, currentSessID, term1ID)
	}
}

// ============================================================================
// 1. WEBSITE CMS & LANDING CONFIG (PERSISTENT IN tenants.settings + columns)
// ============================================================================

func HandleCampusWebsiteConfig(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	if r.Method == http.MethodGet {
		cacheKey := ""
		if db.GlobalRedis != nil {
			cacheKey = db.GlobalRedis.BuildKey("school_"+tenantID, "website", "config")
			if cached, ok := db.GlobalRedis.Get(r.Context(), cacheKey); ok && cached != "" {
				w.Header().Set("Content-Type", "application/json")
				w.Header().Set("X-Cache", "HIT")
				w.WriteHeader(http.StatusOK)
				_, _ = w.Write([]byte(cached))
				return
			}
		}

		var name, slug, defaultSubdomain, customDomain, motto, logoURL, primaryColor, secondaryColor, accentColor, contactEmail, contactPhone, fullAddress, settings sql.NullString
		err := db.DB.QueryRow(`
			SELECT name, slug, default_subdomain, custom_domain, motto, logo_url, primary_color, secondary_color, accent_color, contact_email, contact_phone, full_address, settings
			FROM tenants WHERE id = ?`, tenantID).Scan(
			&name, &slug, &defaultSubdomain, &customDomain, &motto, &logoURL, &primaryColor, &secondaryColor, &accentColor, &contactEmail, &contactPhone, &fullAddress, &settings,
		)
		if err != nil {
			JSONError(w, http.StatusNotFound, "Tenant not found")
			return
		}

		var parsedSettings map[string]interface{}
		if settings.Valid && settings.String != "" {
			_ = json.Unmarshal([]byte(settings.String), &parsedSettings)
		}
		if parsedSettings == nil {
			parsedSettings = map[string]interface{}{}
		}

		respData := map[string]interface{}{
			"tenant_id":         tenantID,
			"name":              name.String,
			"slug":              slug.String,
			"default_subdomain": defaultSubdomain.String,
			"custom_domain":     customDomain.String,
			"motto":             motto.String,
			"logo_url":          logoURL.String,
			"primary_color":     primaryColor.String,
			"secondary_color":   secondaryColor.String,
			"accent_color":      accentColor.String,
			"contact_email":     contactEmail.String,
			"contact_phone":     contactPhone.String,
			"full_address":      fullAddress.String,
			"config":            parsedSettings["landing_config"],
			"settings":          parsedSettings,
		}

		if db.GlobalRedis != nil && cacheKey != "" {
			_ = db.GlobalRedis.SetJSON(r.Context(), cacheKey, respData, 86400) // 24h cache
		}

		JSONResponse(w, http.StatusOK, respData)
		return
	}

	if r.Method == http.MethodPost || r.Method == http.MethodPut || r.Method == http.MethodPatch {
		var payload map[string]interface{}
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}

		// Load existing settings JSON so we merge cleanly
		var existingSettingsRaw sql.NullString
		_ = db.DB.QueryRow("SELECT settings FROM tenants WHERE id = ?", tenantID).Scan(&existingSettingsRaw)
		settingsMap := map[string]interface{}{}
		if existingSettingsRaw.Valid && existingSettingsRaw.String != "" {
			_ = json.Unmarshal([]byte(existingSettingsRaw.String), &settingsMap)
		}

		if cfg, ok := payload["config"].(map[string]interface{}); ok {
			settingsMap["landing_config"] = cfg
			// Sync top-level tenant columns from landing_config if present
			now := time.Now().UTC().Format("2006-01-02 15:04:05")
			if sName, ok := cfg["schoolName"].(string); ok && sName != "" {
				_, _ = db.DB.Exec("UPDATE tenants SET name = ?, updated_at = ? WHERE id = ?", sName, now, tenantID)
			}
			if tagline, ok := cfg["tagline"].(string); ok && tagline != "" {
				_, _ = db.DB.Exec("UPDATE tenants SET motto = ?, updated_at = ? WHERE id = ?", tagline, now, tenantID)
			}
			if pColor, ok := cfg["primaryColor"].(string); ok && pColor != "" {
				_, _ = db.DB.Exec("UPDATE tenants SET primary_color = ?, updated_at = ? WHERE id = ?", pColor, now, tenantID)
			}
			if sColor, ok := cfg["secondaryColor"].(string); ok && sColor != "" {
				_, _ = db.DB.Exec("UPDATE tenants SET secondary_color = ?, updated_at = ? WHERE id = ?", sColor, now, tenantID)
			}
			if logo, ok := cfg["logoUrl"].(string); ok && logo != "" {
				_, _ = db.DB.Exec("UPDATE tenants SET logo_url = ?, updated_at = ? WHERE id = ?", logo, now, tenantID)
			}
			if cEmail, ok := cfg["contactEmail"].(string); ok && cEmail != "" {
				_, _ = db.DB.Exec("UPDATE tenants SET contact_email = ?, updated_at = ? WHERE id = ?", cEmail, now, tenantID)
			}
			if cPhone, ok := cfg["contactPhone"].(string); ok && cPhone != "" {
				_, _ = db.DB.Exec("UPDATE tenants SET contact_phone = ?, updated_at = ? WHERE id = ?", cPhone, now, tenantID)
			}
			if addr, ok := cfg["address"].(string); ok && addr != "" {
				_, _ = db.DB.Exec("UPDATE tenants SET full_address = ?, updated_at = ? WHERE id = ?", addr, now, tenantID)
			}
		} else {
			settingsMap["landing_config"] = payload
		}

		if customDomain, ok := payload["custom_domain"].(string); ok {
			cleaned := normalizeDomainInput(customDomain)
			var domVal interface{}
			if cleaned != "" {
				domVal = cleaned
			}
			_, _ = db.DB.Exec("UPDATE tenants SET custom_domain = ? WHERE id = ?", domVal, tenantID)
		}

		mergedJSON, _ := json.Marshal(settingsMap)
		now := time.Now().UTC().Format("2006-01-02 15:04:05")
		_, err := db.DB.Exec("UPDATE tenants SET settings = ?, updated_at = ? WHERE id = ?", string(mergedJSON), now, tenantID)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to persist website configuration")
			return
		}

		// Invalidate website configuration in Redis
		if db.GlobalRedis != nil {
			_ = db.GlobalRedis.Delete(r.Context(), db.GlobalRedis.BuildKey("school_"+tenantID, "website", "config"))
		}

		JSONResponse(w, http.StatusOK, map[string]interface{}{
			"success":   true,
			"tenant_id": tenantID,
			"message":   "Website configuration saved to database",
		})
		return
	}

	JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
}

// ============================================================================
// 2. CAMPUS SUMMARY TELEMETRY
// ============================================================================

func HandleCampusSummary(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	cacheKey := ""
	if db.GlobalRedis != nil {
		cacheKey = db.GlobalRedis.BuildKey("school_"+tenantID, "summary", "kpis")
		if cached, ok := db.GlobalRedis.Get(r.Context(), cacheKey); ok && cached != "" {
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("X-Cache", "HIT")
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(cached))
			return
		}
	}

	seedTenantOperationalDataIfEmpty(tenantID)

	var studentsCount, teachersCount, parentsCount, classesCount, armsCount, subjectsCount, tutorsCount, inquiriesCount int
	var booksCount, activeLoansCount, inventoryCount, routesCount, hostelCount, noticesCount, mobileCount int
	var clinicCount, securityVisitorsCount, disciplineIncidentsCount, cafeteriaWalletsCount, clubsCount, facilitiesCount, alumniCount, branchesCount int
	var activeSessionName string
	var feeCollected, feeOutstanding float64

	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_class_students WHERE tenant_id = ?", tenantID).Scan(&studentsCount)
	if studentsCount == 0 {
		_ = db.DB.QueryRow("SELECT COUNT(*) FROM user_tenant_roles WHERE tenant_id = ? AND role = 'student'", tenantID).Scan(&studentsCount)
	}
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_staff WHERE tenant_id = ?", tenantID).Scan(&teachersCount)
	if teachersCount == 0 {
		_ = db.DB.QueryRow("SELECT COUNT(*) FROM user_tenant_roles WHERE tenant_id = ? AND role = 'teacher'", tenantID).Scan(&teachersCount)
	}
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_parents WHERE tenant_id = ?", tenantID).Scan(&parentsCount)
	if parentsCount == 0 {
		_ = db.DB.QueryRow("SELECT COUNT(*) FROM user_tenant_roles WHERE tenant_id = ? AND role = 'parent'", tenantID).Scan(&parentsCount)
	}
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_classes WHERE tenant_id = ?", tenantID).Scan(&classesCount)
	if classesCount == 0 {
		_ = db.DB.QueryRow("SELECT COUNT(*) FROM classes WHERE tenant_id = ?", tenantID).Scan(&classesCount)
	}
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_class_arms WHERE tenant_id = ?", tenantID).Scan(&armsCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_subjects WHERE tenant_id = ?", tenantID).Scan(&subjectsCount)
	_ = db.DB.QueryRow("SELECT COUNT(DISTINCT teacher_id) FROM campus_subject_teachers WHERE tenant_id = ?", tenantID).Scan(&tutorsCount)
	_ = db.DB.QueryRow("SELECT COALESCE(session_name, '2026/2027') FROM campus_academic_sessions WHERE tenant_id = ? AND is_current = true LIMIT 1", tenantID).Scan(&activeSessionName)
	if activeSessionName == "" {
		activeSessionName = "2026/2027"
	}
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_admissions_inquiries WHERE tenant_id = ?", tenantID).Scan(&inquiriesCount)
	_ = db.DB.QueryRow("SELECT COALESCE(SUM(amount_paid), 0), COALESCE(SUM(balance_due), 0) FROM campus_student_invoices WHERE tenant_id = ?", tenantID).Scan(&feeCollected, &feeOutstanding)
	_ = db.DB.QueryRow("SELECT COALESCE(SUM(total_copies), 0) FROM campus_library_books WHERE tenant_id = ?", tenantID).Scan(&booksCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_library_loans WHERE tenant_id = ? AND status != 'RETURNED'", tenantID).Scan(&activeLoansCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_inventory_items WHERE tenant_id = ?", tenantID).Scan(&inventoryCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_transport_routes WHERE tenant_id = ?", tenantID).Scan(&routesCount)
	_ = db.DB.QueryRow("SELECT COALESCE(SUM(occupants_count), 0) FROM campus_hostel_allocations WHERE tenant_id = ?", tenantID).Scan(&hostelCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_notices_and_events WHERE tenant_id = ?", tenantID).Scan(&noticesCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_mobile_app_accounts WHERE tenant_id = ?", tenantID).Scan(&mobileCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_clinic_health_records WHERE tenant_id = ?", tenantID).Scan(&clinicCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_security_visitors WHERE tenant_id = ?", tenantID).Scan(&securityVisitorsCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_discipline_incidents WHERE tenant_id = ?", tenantID).Scan(&disciplineIncidentsCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_cafeteria_wallets WHERE tenant_id = ?", tenantID).Scan(&cafeteriaWalletsCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_clubs WHERE tenant_id = ?", tenantID).Scan(&clubsCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_facilities WHERE tenant_id = ?", tenantID).Scan(&facilitiesCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_alumni_directory WHERE tenant_id = ?", tenantID).Scan(&alumniCount)
	_ = db.DB.QueryRow("SELECT COUNT(*) FROM campus_branches WHERE tenant_id = ?", tenantID).Scan(&branchesCount)

	var schoolName string
	_ = db.DB.QueryRow("SELECT name FROM tenants WHERE id = ?", tenantID).Scan(&schoolName)
	if schoolName == "" {
		schoolName = "Greenwood High Academy"
	}

	respData := map[string]interface{}{
		"tenant_id":            tenantID,
		"school_name":          schoolName,
		"active_session":       activeSessionName,
		"branches":             branchesCount,
		"students":             studentsCount,
		"teachers":             teachersCount,
		"parents":              parentsCount,
		"classes":              classesCount,
		"class_arms":           armsCount,
		"subjects":             subjectsCount,
		"assigned_tutors":      tutorsCount,
		"inquiries":            inquiriesCount,
		"fee_collected":        feeCollected,
		"fee_outstanding":      feeOutstanding,
		"library_books":        booksCount,
		"active_loans":         activeLoansCount,
		"inventory_items":      inventoryCount,
		"transport_routes":     routesCount,
		"hostel_occupants":     hostelCount,
		"notices":              noticesCount,
		"mobile_accounts":      mobileCount,
		"clinic_records":       clinicCount,
		"security_visitors":    securityVisitorsCount,
		"discipline_incidents": disciplineIncidentsCount,
		"cafeteria_wallets":    cafeteriaWalletsCount,
		"clubs":                clubsCount,
		"facilities":           facilitiesCount,
		"alumni":               alumniCount,
	}

	if db.GlobalRedis != nil && cacheKey != "" {
		_ = db.GlobalRedis.SetJSON(r.Context(), cacheKey, respData, 900) // 15 mins TTL
	}

	JSONResponse(w, http.StatusOK, respData)
}

// ============================================================================
// 3. TIMETABLE ENGINE -> Moved to handlers/timetable.go for full persistence
// ============================================================================

// ============================================================================
// 4. ADMISSIONS CRM & INQUIRIES -> see admissions.go for full implementation
// ============================================================================

// ============================================================================
// 5. FEES & STUDENT INVOICES -> see financials.go for full implementation
// ============================================================================

// ============================================================================
// 6. LIBRARY CATALOG & LOANS (campus_library_books & campus_library_loans)
// ============================================================================

func HandleCampusLibrary(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	seedTenantOperationalDataIfEmpty(tenantID)

	today := time.Now().UTC().Format("2006-01-02")

	switch r.Method {
	case http.MethodGet:
		searchQuery := strings.TrimSpace(r.URL.Query().Get("search"))
		categoryFilter := strings.TrimSpace(r.URL.Query().Get("category"))
		statusFilter := strings.TrimSpace(r.URL.Query().Get("status"))

		bookQuery := `
			SELECT id, tenant_id, COALESCE(isbn, ''), title, author, COALESCE(category, 'General'),
			       COALESCE(shelf_location, ''), total_copies, available_copies, COALESCE(status, 'AVAILABLE')
			FROM campus_library_books
			WHERE tenant_id = ?`
		bookArgs := []interface{}{tenantID}

		if categoryFilter != "" && categoryFilter != "ALL" && categoryFilter != "All Categories" {
			bookQuery += " AND category = ?"
			bookArgs = append(bookArgs, categoryFilter)
		}
		if statusFilter != "" && statusFilter != "ALL" {
			bookQuery += " AND status = ?"
			bookArgs = append(bookArgs, statusFilter)
		}
		if searchQuery != "" {
			bookQuery += " AND (LOWER(title) LIKE ? OR LOWER(author) LIKE ? OR LOWER(isbn) LIKE ? OR LOWER(shelf_location) LIKE ?)"
			likePattern := "%" + strings.ToLower(searchQuery) + "%"
			bookArgs = append(bookArgs, likePattern, likePattern, likePattern, likePattern)
		}
		bookQuery += " ORDER BY title ASC"

		bRows, err := db.DB.Query(bookQuery, bookArgs...)
		books := []map[string]interface{}{}
		if err == nil && bRows != nil {
			defer bRows.Close()
			for bRows.Next() {
				var id, tID, isbn, title, author, cat, shelf, status string
				var total, avail int
				if err := bRows.Scan(&id, &tID, &isbn, &title, &author, &cat, &shelf, &total, &avail, &status); err == nil {
					books = append(books, map[string]interface{}{
						"id":               id,
						"tenant_id":        tID,
						"isbn":             isbn,
						"title":            title,
						"author":           author,
						"category":         cat,
						"shelf_location":   shelf,
						"total_copies":     total,
						"available_copies": avail,
						"status":           status,
					})
				}
			}
		}

		// Fetch loans
		lRows, err := db.DB.Query(`
			SELECT id, tenant_id, book_id, COALESCE(book_title, ''), borrower_name,
			       COALESCE(borrower_id, ''), COALESCE(borrower_role, 'student'), COALESCE(class_name, ''),
			       COALESCE(issued_date, ''), COALESCE(due_date, ''), COALESCE(returned_date, ''),
			       COALESCE(fine_amount, 0), COALESCE(status, 'BORROWED')
			FROM campus_library_loans
			WHERE tenant_id = ?
			ORDER BY created_at DESC`, tenantID)
		loans := []map[string]interface{}{}
		if err == nil && lRows != nil {
			defer lRows.Close()
			for lRows.Next() {
				var id, tID, bookID, bookTitle, borrower, bID, role, cls, issued, due, ret, status string
				var fine float64
				if err := lRows.Scan(&id, &tID, &bookID, &bookTitle, &borrower, &bID, &role, &cls, &issued, &due, &ret, &fine, &status); err == nil {
					// Mark as overdue dynamically if past due date and still active
					if status == "BORROWED" && due != "" && due < today {
						status = "OVERDUE"
						if fine == 0 {
							fine = 500 // ₦500 default late return fine
						}
					}
					loans = append(loans, map[string]interface{}{
						"id":            id,
						"tenant_id":     tID,
						"book_id":       bookID,
						"book_title":    bookTitle,
						"borrower_name": borrower,
						"borrower_id":   bID,
						"borrower_role": role,
						"class_name":    cls,
						"issued_date":   issued,
						"due_date":      due,
						"returned_date": ret,
						"fine_amount":   fine,
						"status":        status,
					})
				}
			}
		}

		JSONResponse(w, http.StatusOK, map[string]interface{}{
			"tenant_id": tenantID,
			"books":     books,
			"loans":     loans,
		})

	case http.MethodPost:
		var input map[string]interface{}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}
		recordType, _ := input["record_type"].(string)
		id := uuid.New().String()

		if recordType == "loan" {
			bookID, _ := input["book_id"].(string)
			bookTitle, _ := input["book_title"].(string)
			borrower, _ := input["borrower_name"].(string)
			borrowerID, _ := input["borrower_id"].(string)
			borrowerRole, _ := input["borrower_role"].(string)
			if borrowerRole == "" {
				borrowerRole = "student"
			}
			cls, _ := input["class_name"].(string)
			due, _ := input["due_date"].(string)
			issued := time.Now().UTC().Format("2006-01-02")
			if due == "" {
				due = time.Now().UTC().AddDate(0, 0, 14).Format("2006-01-02")
			}

			// If bookTitle wasn't provided, lookup from bookID
			if bookTitle == "" && bookID != "" {
				_ = db.DB.QueryRow("SELECT title FROM campus_library_books WHERE id = ? AND tenant_id = ?", bookID, tenantID).Scan(&bookTitle)
			}

			_, err := db.DB.Exec(`
				INSERT INTO campus_library_loans (
					id, tenant_id, book_id, book_title, borrower_name, borrower_id, borrower_role,
					class_name, issued_date, due_date, status
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'BORROWED')`,
				id, tenantID, bookID, bookTitle, strings.TrimSpace(borrower), strings.TrimSpace(borrowerID),
				borrowerRole, strings.TrimSpace(cls), issued, due,
			)
			if err != nil {
				JSONError(w, http.StatusInternalServerError, "Failed to issue book loan in database")
				return
			}
			if bookID != "" {
				_, _ = db.DB.Exec("UPDATE campus_library_books SET available_copies = GREATEST(available_copies - 1, 0), updated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?", bookID, tenantID)
			}
			JSONResponse(w, http.StatusCreated, map[string]interface{}{"id": id, "message": "Book loan issued successfully"})
			return
		}

		// Catalog a new book
		title, _ := input["title"].(string)
		author, _ := input["author"].(string)
		isbn, _ := input["isbn"].(string)
		cat, _ := input["category"].(string)
		if cat == "" {
			cat = "General Reference"
		}
		shelf, _ := input["shelf_location"].(string)
		copies := 1
		if c, ok := input["total_copies"].(float64); ok && c > 0 {
			copies = int(c)
		}

		if strings.TrimSpace(title) == "" || strings.TrimSpace(author) == "" {
			JSONError(w, http.StatusBadRequest, "Book title and author are required")
			return
		}

		_, err := db.DB.Exec(`
			INSERT INTO campus_library_books (id, tenant_id, isbn, title, author, category, shelf_location, total_copies, available_copies, status)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE')`,
			id, tenantID, strings.TrimSpace(isbn), strings.TrimSpace(title), strings.TrimSpace(author),
			strings.TrimSpace(cat), strings.TrimSpace(shelf), copies, copies,
		)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to catalog book into database")
			return
		}
		JSONResponse(w, http.StatusCreated, map[string]interface{}{"id": id, "message": "Book cataloged successfully"})

	case http.MethodPatch, http.MethodPut:
		var input map[string]interface{}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid JSON payload")
			return
		}

		recordType, _ := input["record_type"].(string)

		// Updating Book Catalog Record
		if recordType == "book" || input["title"] != nil {
			bookID, _ := input["id"].(string)
			if bookID == "" {
				bookID, _ = input["book_id"].(string)
			}
			if bookID == "" {
				JSONError(w, http.StatusBadRequest, "Book ID is required")
				return
			}

			title, _ := input["title"].(string)
			author, _ := input["author"].(string)
			isbn, _ := input["isbn"].(string)
			cat, _ := input["category"].(string)
			shelf, _ := input["shelf_location"].(string)
			status, _ := input["status"].(string)
			if status == "" {
				status = "AVAILABLE"
			}

			var totalCopies, availCopies int
			if tc, ok := input["total_copies"].(float64); ok {
				totalCopies = int(tc)
			}
			if ac, ok := input["available_copies"].(float64); ok {
				availCopies = int(ac)
			} else {
				availCopies = totalCopies
			}

			_, err := db.DB.Exec(`
				UPDATE campus_library_books
				SET title = ?, author = ?, isbn = ?, category = ?, shelf_location = ?,
				    total_copies = ?, available_copies = ?, status = ?, updated_at = CURRENT_TIMESTAMP
				WHERE id = ? AND tenant_id = ?`,
				strings.TrimSpace(title), strings.TrimSpace(author), strings.TrimSpace(isbn),
				strings.TrimSpace(cat), strings.TrimSpace(shelf), totalCopies, availCopies, status,
				bookID, tenantID,
			)
			if err != nil {
				JSONError(w, http.StatusInternalServerError, "Failed to update book in catalog")
				return
			}
			JSONResponse(w, http.StatusOK, map[string]string{"message": "Book updated successfully"})
			return
		}

		// Updating Loan Status (e.g. Return, Overdue, Extend)
		loanID, _ := input["loan_id"].(string)
		if loanID == "" {
			loanID, _ = input["id"].(string)
		}
		status, _ := input["status"].(string)
		if loanID == "" {
			JSONError(w, http.StatusBadRequest, "loan_id is required")
			return
		}
		if status == "" {
			status = "RETURNED"
		}

		var bookID string
		_ = db.DB.QueryRow("SELECT book_id FROM campus_library_loans WHERE id = ? AND tenant_id = ?", loanID, tenantID).Scan(&bookID)

		retDate := today
		if status != "RETURNED" {
			retDate = ""
		}

		_, err := db.DB.Exec(`
			UPDATE campus_library_loans
			SET status = ?, returned_date = ?, updated_at = CURRENT_TIMESTAMP
			WHERE id = ? AND tenant_id = ?`,
			status, retDate, loanID, tenantID,
		)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to update loan status")
			return
		}

		if status == "RETURNED" && bookID != "" {
			_, _ = db.DB.Exec(`
				UPDATE campus_library_books
				SET available_copies = LEAST(available_copies + 1, total_copies), updated_at = CURRENT_TIMESTAMP
				WHERE id = ? AND tenant_id = ?`, bookID, tenantID)
		}

		JSONResponse(w, http.StatusOK, map[string]string{"message": "Loan record updated successfully"})

	case http.MethodDelete:
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		itemType := strings.TrimSpace(r.URL.Query().Get("type"))

		if id == "" {
			JSONError(w, http.StatusBadRequest, "ID is required")
			return
		}

		if itemType == "loan" {
			_, err := db.DB.Exec("DELETE FROM campus_library_loans WHERE id = ? AND tenant_id = ?", id, tenantID)
			if err != nil {
				JSONError(w, http.StatusInternalServerError, "Failed to delete loan record")
				return
			}
			JSONResponse(w, http.StatusOK, map[string]string{"message": "Loan record removed"})
			return
		}

		_, err := db.DB.Exec("DELETE FROM campus_library_books WHERE id = ? AND tenant_id = ?", id, tenantID)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to delete book from catalog")
			return
		}
		// Also clean up any loans referencing this book
		_, _ = db.DB.Exec("DELETE FROM campus_library_loans WHERE book_id = ? AND tenant_id = ?", id, tenantID)

		JSONResponse(w, http.StatusOK, map[string]string{"message": "Library book and associated loans removed"})

	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// ============================================================================
// 7. INVENTORY & PROCUREMENT -> see inventory.go for full implementation
// ============================================================================

// ============================================================================
// 9. HOSTEL & BOARDING ALLOCATIONS (campus_hostel_allocations)
// ============================================================================

// Note: HandleCampusHostel is implemented in hostel.go with full digital exeat workflows and dormitory rollcalls.

// ============================================================================
// 10. NOTICES, EVENTS & BROADCAST MESSAGING
// ============================================================================

func HandleCampusNotices(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	switch r.Method {
	case http.MethodGet:
		seedTenantOperationalDataIfEmpty(tenantID)
		rows, err := db.DB.Query(`
			SELECT id, tenant_id, title, COALESCE(category, 'NOTICE'), COALESCE(audience, 'ALL'), COALESCE(event_date, ''), COALESCE(event_time, ''), COALESCE(location, ''), COALESCE(NULLIF(content, ''), COALESCE(body, '')), COALESCE(author_name, 'Administration'), is_pinned, COALESCE(created_at, CURRENT_TIMESTAMP)
			FROM campus_notices_and_events WHERE tenant_id = ? ORDER BY is_pinned DESC, created_at DESC`, tenantID)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to load notices")
			return
		}
		defer rows.Close()

		items := []map[string]interface{}{}
		for rows.Next() {
			var id, tID, title, cat, aud, date, tm, loc, content, author string
			var pinned bool
			var createdAt time.Time
			if err := rows.Scan(&id, &tID, &title, &cat, &aud, &date, &tm, &loc, &content, &author, &pinned, &createdAt); err == nil {
				items = append(items, map[string]interface{}{
					"id":          id,
					"tenant_id":   tID,
					"title":       title,
					"category":    cat,
					"audience":    aud,
					"event_date":  date,
					"event_time":  tm,
					"location":    loc,
					"content":     content,
					"author_name": author,
					"is_pinned":   pinned,
					"created_at":  createdAt.UTC().Format(time.RFC3339),
				})
			}
		}
		JSONResponse(w, http.StatusOK, items)

	case http.MethodPost:
		if !middleware.IsCampusStaffOrAdminRole(middleware.GetUserRoles(r)) {
			JSONError(w, http.StatusForbidden, "Forbidden: staff or admin role required to publish notices")
			return
		}
		var input struct {
			Title      string `json:"title"`
			Category   string `json:"category"`
			Audience   string `json:"audience"`
			EventDate  string `json:"event_date"`
			EventTime  string `json:"event_time"`
			Location   string `json:"location"`
			Content    string `json:"content"`
			AuthorName string `json:"author_name"`
			IsPinned   bool   `json:"is_pinned"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil || strings.TrimSpace(input.Title) == "" {
			JSONError(w, http.StatusBadRequest, "title is required")
			return
		}
		seedTenantOperationalDataIfEmpty(tenantID)
		id := uuid.New().String()
		authorName := strings.TrimSpace(input.AuthorName)
		if authorName == "" {
			authorName, _, _ = resolveAuthorIdentity(r, tenantID, middleware.GetUserID(r), middleware.GetUserRoles(r))
		}
		cat := strings.TrimSpace(input.Category)
		if cat == "" {
			cat = "NOTICE"
		}
		aud := normalizeFeedAudience(input.Audience, true)
		_, err := db.DB.Exec(`
			INSERT INTO campus_notices_and_events (id, tenant_id, title, category, audience, event_date, event_time, location, content, author_name, is_pinned)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			id, tenantID, strings.TrimSpace(input.Title), cat, aud, strings.TrimSpace(input.EventDate), strings.TrimSpace(input.EventTime), strings.TrimSpace(input.Location), strings.TrimSpace(input.Content), authorName, input.IsPinned,
		)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to publish notice")
			return
		}
		// Mirror official notice into Campus Social Feed
		feedType := "NOTICE"
		rsvpEnabled := false
		if strings.EqualFold(cat, "EVENT") {
			feedType = "EVENT"
			rsvpEnabled = true
		}
		_, _ = db.DB.Exec(`
			INSERT INTO campus_feed_posts (
				id, tenant_id, author_user_id, author_name, author_role,
				post_type, audience, is_official, is_pinned, is_public_website,
				title, body, media_json, event_date, event_time, location, rsvp_enabled, comments_enabled, status
			) VALUES (?, ?, ?, ?, ?, ?, ?, TRUE, ?, FALSE, ?, ?, '[]', ?, ?, ?, ?, TRUE, 'PUBLISHED')
		`, id, tenantID, middleware.GetUserID(r), authorName, middleware.CanonicalFeedRole(middleware.GetUserRoles(r)),
			feedType, aud, input.IsPinned, strings.TrimSpace(input.Title), strings.TrimSpace(input.Content),
			strings.TrimSpace(input.EventDate), strings.TrimSpace(input.EventTime), strings.TrimSpace(input.Location), rsvpEnabled)

		noticeBody := strings.TrimSpace(input.Content)
		if noticeBody == "" {
			noticeBody = strings.TrimSpace(input.Title)
		}
		dispatchCampusPushAsync(tenantID, CampusPushRequest{
			Roles:         rolesForNoticeAudience(aud),
			Title:         strings.TrimSpace(input.Title),
			Body:          noticeBody,
			Route:         "community",
			Type:          "campus_notice",
			ReferenceID:   id,
			ExcludeUserID: middleware.GetUserID(r),
		})
		JSONResponse(w, http.StatusCreated, map[string]interface{}{"id": id, "message": "Notice published"})

	case http.MethodDelete:
		if !middleware.IsCampusStaffOrAdminRole(middleware.GetUserRoles(r)) {
			JSONError(w, http.StatusForbidden, "Forbidden: staff or admin role required to delete notices")
			return
		}
		id := r.URL.Query().Get("id")
		_, _ = db.DB.Exec("DELETE FROM campus_notices_and_events WHERE id = ? AND tenant_id = ?", id, tenantID)
		_, _ = db.DB.Exec("UPDATE campus_feed_posts SET status = 'REMOVED', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?", id, tenantID)
		invalidatePublicFeedCache(r.Context(), tenantID)
		JSONResponse(w, http.StatusOK, map[string]string{"message": "Notice deleted"})

	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func HandleCampusMessages(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	ensureCampusMessagesSchema()
	seedTenantOperationalDataIfEmpty(tenantID)

	authUserID := middleware.GetUserID(r)
	authEmail := middleware.GetUserEmail(r)
	authRoles := middleware.GetUserRoles(r)
	callerStaffID, callerStaffName := resolveCallerStaffIdentity(tenantID, authEmail)

	switch r.Method {
	case http.MethodGet:
		channelFilter := strings.TrimSpace(r.URL.Query().Get("channel"))
		groupFilter := strings.TrimSpace(r.URL.Query().Get("recipient_group"))
		search := strings.TrimSpace(r.URL.Query().Get("search"))
		scope := strings.TrimSpace(r.URL.Query().Get("scope"))
		peerID := strings.TrimSpace(r.URL.Query().Get("peer_id"))
		peerEmail := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("peer_email")))
		order := strings.TrimSpace(r.URL.Query().Get("order"))

		if peerID != "" && peerEmail == "" {
			resolvedEmail, _ := resolveStaffContactByID(tenantID, peerID)
			if resolvedEmail != "" {
				peerEmail = resolvedEmail
			}
		}

		myIDs := make([]string, 0, 2)
		if authUserID != "" {
			myIDs = append(myIDs, authUserID)
		}
		if callerStaffID != "" && callerStaffID != authUserID {
			myIDs = append(myIDs, callerStaffID)
		}
		peerIDs := make([]string, 0, 1)
		if peerID != "" {
			peerIDs = append(peerIDs, peerID)
		}
		hasPeerFilter := peerID != "" || peerEmail != ""

		query := `
			SELECT id, tenant_id, COALESCE(sender_id, ''), COALESCE(sender_email, ''), sender_name, COALESCE(sender_role, 'admin'),
			       COALESCE(recipient_group, 'ALL_PARENTS'), COALESCE(recipient_id, ''), COALESCE(recipient_email, ''), COALESCE(recipient_name, ''),
			       COALESCE(channel, 'IN_APP'), subject, COALESCE(body, message, ''),
			       COALESCE(attachment_url, ''), COALESCE(attachment_type, ''), COALESCE(attachment_name, ''), COALESCE(class_arm_name, ''),
			       COALESCE(delivery_status, 'DELIVERED'), read_count, COALESCE(created_at, sent_at, CURRENT_TIMESTAMP)
			FROM campus_messages WHERE tenant_id = ?`
		args := []interface{}{tenantID}

		if channelFilter != "" && !strings.EqualFold(channelFilter, "all") {
			query += ` AND UPPER(channel) = ?`
			args = append(args, strings.ToUpper(channelFilter))
		}
		if groupFilter != "" && !strings.EqualFold(groupFilter, "all") {
			query += ` AND UPPER(recipient_group) = ?`
			args = append(args, strings.ToUpper(groupFilter))
		}
		if search != "" {
			query += ` AND (subject ILIKE ? OR body ILIKE ? OR sender_name ILIKE ? OR recipient_name ILIKE ?)`
			searchPattern := "%" + search + "%"
			args = append(args, searchPattern, searchPattern, searchPattern, searchPattern)
		}

		if strings.EqualFold(order, "asc") {
			query += ` ORDER BY created_at ASC`
		} else {
			query += ` ORDER BY created_at DESC`
		}

		rows, err := db.DB.Query(query, args...)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to load messages")
			return
		}
		defer rows.Close()

		list := []map[string]interface{}{}
		for rows.Next() {
			var id, tID, senderID, senderEmail, sender, role, group, recipientID, recipientEmail, recipientName, chanType, subj, body, attURL, attType, attName, classArmName, status string
			var reads int
			var created time.Time
			if err := rows.Scan(&id, &tID, &senderID, &senderEmail, &sender, &role, &group, &recipientID, &recipientEmail, &recipientName, &chanType, &subj, &body, &attURL, &attType, &attName, &classArmName, &status, &reads, &created); err == nil {
				direct := isDirectMessage(group, recipientID, recipientEmail)
				senderMatches := matchesMessageIdentity(senderID, senderEmail, myIDs, authEmail)
				recipientMatches := matchesMessageIdentity(recipientID, recipientEmail, myIDs, authEmail)
				matchesPeer := false
				if hasPeerFilter {
					matchesPeer = matchesMessageIdentity(senderID, senderEmail, peerIDs, peerEmail) ||
						matchesMessageIdentity(recipientID, recipientEmail, peerIDs, peerEmail)
				}
				if !shouldIncludeMessageForCaller(scope, direct, senderMatches, recipientMatches, matchesPeer, hasPeerFilter) {
					continue
				}
				list = append(list, map[string]interface{}{
					"id":              id,
					"tenant_id":       tID,
					"sender_id":       senderID,
					"sender_email":    senderEmail,
					"sender_name":     sender,
					"sender_role":     role,
					"recipient_group": group,
					"recipient_id":    recipientID,
					"recipient_email": recipientEmail,
					"recipient_name":  recipientName,
					"channel":         chanType,
					"subject":         subj,
					"body":            body,
					"attachment_url":  attURL,
					"attachment_type": attType,
					"attachment_name": attName,
					"class_arm_name":  classArmName,
					"delivery_status": status,
					"is_read":         senderMatches || strings.EqualFold(status, "READ"),
					"read_count":      reads,
					"is_me":           senderMatches,
					"created_at":      created.Format(time.RFC3339),
				})
			}
		}
		JSONResponse(w, http.StatusOK, list)

	case http.MethodPost:
		var input struct {
			SenderID       string `json:"sender_id"`
			SenderEmail    string `json:"sender_email"`
			SenderName     string `json:"sender_name"`
			SenderRole     string `json:"sender_role"`
			RecipientGroup string `json:"recipient_group"`
			RecipientID    string `json:"recipient_id"`
			RecipientEmail string `json:"recipient_email"`
			RecipientName  string `json:"recipient_name"`
			Channel        string `json:"channel"`
			Subject        string `json:"subject"`
			Body           string `json:"body"`
			AttachmentURL  string `json:"attachment_url"`
			AttachmentType string `json:"attachment_type"`
			AttachmentName string `json:"attachment_name"`
			ClassArmName   string `json:"class_arm_name"`
			DeliveryStatus string `json:"delivery_status"`
			ReadCount      int    `json:"read_count"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid request body")
			return
		}
		input.Body = strings.TrimSpace(input.Body)
		attType, attURL, attErr := validateMessageAttachment(input.AttachmentType, input.AttachmentURL)
		if attErr != nil {
			JSONError(w, http.StatusBadRequest, attErr.Error())
			return
		}
		if input.Body == "" && attURL == "" {
			JSONError(w, http.StatusBadRequest, "body or attachment_url is required")
			return
		}
		if input.Body == "" && attURL != "" {
			if attType == "pdf" {
				input.Body = "Sent a PDF document"
			} else {
				input.Body = "Sent a photo"
			}
		}
		if authUserID != "" {
			input.SenderID = authUserID
		}
		if authEmail != "" {
			input.SenderEmail = authEmail
		}
		if strings.TrimSpace(input.SenderName) == "" {
			if callerStaffName != "" {
				input.SenderName = callerStaffName
			} else if authEmail != "" {
				input.SenderEmail = authEmail
				input.SenderName = authEmail
			} else {
				input.SenderName = "School Administration"
			}
		}
		if strings.TrimSpace(input.SenderRole) == "" {
			if len(authRoles) > 0 {
				input.SenderRole = authRoles[0]
			} else {
				input.SenderRole = "admin"
			}
		}

		direct := isDirectMessage(input.RecipientGroup, input.RecipientID, input.RecipientEmail)
		if direct {
			input.RecipientGroup = "DIRECT"
			if strings.TrimSpace(input.Subject) == "" {
				input.Subject = "Direct Message"
			}
			if strings.TrimSpace(input.RecipientEmail) == "" && strings.TrimSpace(input.RecipientID) != "" {
				resolvedEmail, resolvedName := resolveStaffContactByID(tenantID, input.RecipientID)
				if resolvedEmail != "" {
					input.RecipientEmail = resolvedEmail
				}
				if strings.TrimSpace(input.RecipientName) == "" && resolvedName != "" {
					input.RecipientName = resolvedName
				}
			}
		} else {
			if strings.TrimSpace(input.Subject) == "" {
				input.Subject = "Campus Notice"
			}
			if strings.TrimSpace(input.RecipientGroup) == "" {
				input.RecipientGroup = "ALL_PARENTS"
			}
		}

		if input.Channel == "" {
			input.Channel = "IN_APP"
		}
		if input.DeliveryStatus == "" {
			input.DeliveryStatus = "DELIVERED"
		}
		if input.ReadCount == 0 {
			input.ReadCount = 1
		}
		id := uuid.New().String()
		_, err := db.DB.Exec(`
			INSERT INTO campus_messages (id, tenant_id, sender_id, sender_email, sender_name, sender_role, recipient_group, recipient_id, recipient_email, recipient_name, channel, subject, body, message, attachment_url, attachment_type, attachment_name, class_arm_name, delivery_status, read_count, created_at, sent_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
			id, tenantID, input.SenderID, strings.ToLower(strings.TrimSpace(input.SenderEmail)), input.SenderName, input.SenderRole, input.RecipientGroup, input.RecipientID, strings.ToLower(strings.TrimSpace(input.RecipientEmail)), input.RecipientName, input.Channel, input.Subject, input.Body, input.Body, attURL, attType, strings.TrimSpace(input.AttachmentName), strings.TrimSpace(input.ClassArmName), input.DeliveryStatus, input.ReadCount,
		)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to dispatch message")
			return
		}
		if direct {
			var targetIDs, targetEmails []string
			if strings.TrimSpace(input.RecipientID) != "" {
				targetIDs = []string{strings.TrimSpace(input.RecipientID)}
			}
			if strings.TrimSpace(input.RecipientEmail) != "" {
				targetEmails = []string{strings.ToLower(strings.TrimSpace(input.RecipientEmail))}
			}
			dispatchCampusPushAsync(tenantID, CampusPushRequest{
				UserIDs:       targetIDs,
				Emails:        targetEmails,
				Title:         "New message from " + input.SenderName,
				Body:          input.Body,
				Route:         "messaging",
				Type:          "direct_message",
				ReferenceID:   id,
				ExcludeUserID: authUserID,
			})
		} else {
			classEmails, classUserIDs := resolveClassParentContacts(tenantID, input.ClassArmName)
			pushReq := CampusPushRequest{
				Title:         input.Subject,
				Body:          input.Body,
				Route:         "notifications",
				Type:          "campus_broadcast",
				ReferenceID:   id,
				ExcludeUserID: authUserID,
			}
			if len(classEmails) > 0 || len(classUserIDs) > 0 {
				pushReq.Emails = classEmails
				pushReq.UserIDs = classUserIDs
			} else {
				pushReq.Roles = rolesForMessageGroup(input.RecipientGroup)
			}
			dispatchCampusPushAsync(tenantID, pushReq)
		}
		JSONResponse(w, http.StatusCreated, map[string]interface{}{
			"id":              id,
			"sender_id":       input.SenderID,
			"sender_email":    strings.ToLower(strings.TrimSpace(input.SenderEmail)),
			"sender_name":     input.SenderName,
			"recipient_id":    input.RecipientID,
			"recipient_email": strings.ToLower(strings.TrimSpace(input.RecipientEmail)),
			"recipient_group": input.RecipientGroup,
			"attachment_url":  attURL,
			"attachment_type": attType,
			"attachment_name": strings.TrimSpace(input.AttachmentName),
			"class_arm_name":  strings.TrimSpace(input.ClassArmName),
			"created_at":      time.Now().UTC().Format(time.RFC3339),
			"message":         "Broadcast message dispatched",
		})

	case http.MethodPatch, http.MethodPut:
		var input struct {
			ID             string `json:"id"`
			DeliveryStatus string `json:"delivery_status"`
			ReadIncrement  bool   `json:"read_increment"`
			MarkThreadRead bool   `json:"mark_thread_read"`
			PeerID         string `json:"peer_id"`
			PeerEmail      string `json:"peer_email"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid request body")
			return
		}
		if input.MarkThreadRead {
			cleanPeerEmail := strings.ToLower(strings.TrimSpace(input.PeerEmail))
			cleanPeerID := strings.TrimSpace(input.PeerID)
			if cleanPeerEmail != "" || cleanPeerID != "" {
				_, _ = db.DB.Exec(`
					UPDATE campus_messages
					SET delivery_status = 'READ', read_count = GREATEST(read_count, 1)
					WHERE tenant_id = ?
					  AND (recipient_id = ? OR LOWER(recipient_email) = LOWER(?))
					  AND ((? != '' AND sender_id = ?) OR (? != '' AND LOWER(sender_email) = ?))
				`, tenantID, authUserID, authEmail, cleanPeerID, cleanPeerID, cleanPeerEmail, cleanPeerEmail)
			}
			JSONResponse(w, http.StatusOK, map[string]string{"message": "Thread marked read"})
			return
		}
		if input.ID == "" {
			JSONError(w, http.StatusBadRequest, "id is required")
			return
		}
		if input.ReadIncrement {
			_, _ = db.DB.Exec("UPDATE campus_messages SET read_count = read_count + 1 WHERE id = ? AND tenant_id = ?", input.ID, tenantID)
		}
		if input.DeliveryStatus != "" {
			_, _ = db.DB.Exec("UPDATE campus_messages SET delivery_status = ? WHERE id = ? AND tenant_id = ?", input.DeliveryStatus, input.ID, tenantID)
		}
		JSONResponse(w, http.StatusOK, map[string]string{"message": "Message updated"})

	case http.MethodDelete:
		id := r.URL.Query().Get("id")
		if id == "" {
			JSONError(w, http.StatusBadRequest, "id is required")
			return
		}
		_, err := db.DB.Exec("DELETE FROM campus_messages WHERE id = ? AND tenant_id = ?", id, tenantID)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to delete message")
			return
		}
		JSONResponse(w, http.StatusOK, map[string]string{"message": "Message deleted"})

	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// ============================================================================
// 11. MOBILE APP ACCOUNTS (campus_mobile_app_accounts)
// ============================================================================

func HandleCampusMobileAccounts(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	seedTenantOperationalDataIfEmpty(tenantID)

	switch r.Method {
	case http.MethodGet:
		roleFilter := r.URL.Query().Get("role")
		query := `
			SELECT id, tenant_id, COALESCE(user_id, ''), full_name, COALESCE(email, ''), COALESCE(phone, ''), role, COALESCE(linked_ward_or_class, ''), COALESCE(app_version, 'v2.5.1'), COALESCE(device_platform, 'iOS / Android'), push_enabled, COALESCE(invite_code, ''), COALESCE(account_status, 'ACTIVE'), last_active_at
			FROM campus_mobile_app_accounts WHERE tenant_id = ?`
		args := []interface{}{tenantID}
		if roleFilter != "" && roleFilter != "all" {
			query += " AND LOWER(role) = ?"
			args = append(args, strings.ToLower(roleFilter))
		}
		query += " ORDER BY created_at DESC"

		rows, err := db.DB.Query(query, args...)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to load mobile app accounts")
			return
		}
		defer rows.Close()

		accounts := []map[string]interface{}{}
		for rows.Next() {
			var id, tID, uID, name, email, phone, role, linked, ver, dev, code, status string
			var push bool
			var lastActive time.Time
			if err := rows.Scan(&id, &tID, &uID, &name, &email, &phone, &role, &linked, &ver, &dev, &push, &code, &status, &lastActive); err == nil {
				accounts = append(accounts, map[string]interface{}{
					"id":                   id,
					"tenant_id":            tID,
					"user_id":              uID,
					"full_name":            name,
					"email":                email,
					"phone":                phone,
					"role":                 role,
					"linked_ward_or_class": linked,
					"app_version":          ver,
					"device_platform":      dev,
					"push_enabled":         push,
					"invite_code":          code,
					"account_status":       status,
					"last_active_at":       lastActive.Format("2006-01-02 15:04"),
				})
			}
		}
		JSONResponse(w, http.StatusOK, accounts)

	case http.MethodPost:
		var input struct {
			FullName          string `json:"full_name"`
			Email             string `json:"email"`
			Phone             string `json:"phone"`
			Role              string `json:"role"`
			LinkedWardOrClass string `json:"linked_ward_or_class"`
			DevicePlatform    string `json:"device_platform"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil || input.FullName == "" || input.Role == "" {
			JSONError(w, http.StatusBadRequest, "full_name and role are required")
			return
		}
		id := uuid.New().String()
		inviteCode := fmt.Sprintf("SCH-%s-%s", strings.ToUpper(input.Role[:2]), strings.ToUpper(id[:4]))
		if input.DevicePlatform == "" {
			input.DevicePlatform = "Android / iOS"
		}
		_, err := db.DB.Exec(`
			INSERT INTO campus_mobile_app_accounts (id, tenant_id, full_name, email, phone, role, linked_ward_or_class, app_version, device_platform, push_enabled, invite_code, account_status)
			VALUES (?, ?, ?, ?, ?, ?, ?, 'v2.5.1', ?, true, ?, 'ACTIVE')`,
			id, tenantID, input.FullName, input.Email, input.Phone, strings.ToLower(input.Role), input.LinkedWardOrClass, input.DevicePlatform, inviteCode,
		)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to provision mobile app account")
			return
		}
		JSONResponse(w, http.StatusCreated, map[string]interface{}{
			"id":          id,
			"invite_code": inviteCode,
			"message":     "Mobile app account provisioned",
		})

	case http.MethodPatch, http.MethodPut:
		var input struct {
			ID            string `json:"id"`
			AccountStatus string `json:"account_status"`
			PushEnabled   *bool  `json:"push_enabled"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil || input.ID == "" {
			JSONError(w, http.StatusBadRequest, "id is required")
			return
		}
		if input.AccountStatus != "" {
			_, _ = db.DB.Exec("UPDATE campus_mobile_app_accounts SET account_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?", input.AccountStatus, input.ID, tenantID)
		}
		if input.PushEnabled != nil {
			_, _ = db.DB.Exec("UPDATE campus_mobile_app_accounts SET push_enabled = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?", *input.PushEnabled, input.ID, tenantID)
		}
		JSONResponse(w, http.StatusOK, map[string]string{"message": "Mobile account updated"})

	case http.MethodDelete:
		id := r.URL.Query().Get("id")
		_, _ = db.DB.Exec("DELETE FROM campus_mobile_app_accounts WHERE id = ? AND tenant_id = ?", id, tenantID)
		JSONResponse(w, http.StatusOK, map[string]string{"message": "Mobile account revoked"})

	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// ============================================================================
// 12. HOMEWORK & ASSESSMENTS (campus_homework_and_assessments)
// ============================================================================

func HandleCampusHomework(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	seedTenantOperationalDataIfEmpty(tenantID)

	switch r.Method {
	case http.MethodGet:
		rows, err := db.DB.Query(`
			SELECT id, tenant_id, title, subject_name, class_name, COALESCE(teacher_name, ''), COALESCE(assessment_type, 'HOMEWORK'), COALESCE(due_date, ''), max_score, COALESCE(instructions, ''), submissions_count, total_students, COALESCE(status, 'PUBLISHED')
			FROM campus_homework_and_assessments WHERE tenant_id = ? ORDER BY created_at DESC`, tenantID)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to load homework & assessments")
			return
		}
		defer rows.Close()

		items := []map[string]interface{}{}
		for rows.Next() {
			var id, tID, title, subj, cls, teacher, aType, due, instr, status string
			var maxScore, subs, total int
			if err := rows.Scan(&id, &tID, &title, &subj, &cls, &teacher, &aType, &due, &maxScore, &instr, &subs, &total, &status); err == nil {
				items = append(items, map[string]interface{}{
					"id":                id,
					"tenant_id":         tID,
					"title":             title,
					"subject_name":      subj,
					"class_name":        cls,
					"teacher_name":      teacher,
					"assessment_type":   aType,
					"due_date":          due,
					"max_score":         maxScore,
					"instructions":      instr,
					"submissions_count": subs,
					"total_students":    total,
					"status":            status,
				})
			}
		}
		JSONResponse(w, http.StatusOK, items)

	case http.MethodPost:
		var input struct {
			Title          string `json:"title"`
			SubjectName    string `json:"subject_name"`
			ClassName      string `json:"class_name"`
			TeacherName    string `json:"teacher_name"`
			AssessmentType string `json:"assessment_type"`
			DueDate        string `json:"due_date"`
			MaxScore       int    `json:"max_score"`
			Instructions   string `json:"instructions"`
			TotalStudents  int    `json:"total_students"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil || input.Title == "" {
			JSONError(w, http.StatusBadRequest, "title is required")
			return
		}
		if input.MaxScore == 0 {
			input.MaxScore = 100
		}
		if input.TotalStudents == 0 {
			input.TotalStudents = 30
		}
		if input.AssessmentType == "" {
			input.AssessmentType = "HOMEWORK"
		}
		id := uuid.New().String()
		_, err := db.DB.Exec(`
			INSERT INTO campus_homework_and_assessments (id, tenant_id, title, subject_name, class_name, teacher_name, assessment_type, due_date, max_score, instructions, submissions_count, total_students, status)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'PUBLISHED')`,
			id, tenantID, input.Title, input.SubjectName, input.ClassName, input.TeacherName, input.AssessmentType, input.DueDate, input.MaxScore, input.Instructions, input.TotalStudents,
		)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to create homework")
			return
		}
		JSONResponse(w, http.StatusCreated, map[string]interface{}{"id": id, "message": "Assessment published"})

	case http.MethodDelete:
		id := r.URL.Query().Get("id")
		_, _ = db.DB.Exec("DELETE FROM campus_homework_and_assessments WHERE id = ? AND tenant_id = ?", id, tenantID)
		JSONResponse(w, http.StatusOK, map[string]string{"message": "Assessment deleted"})

	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// ============================================================================
// 14. ACADEMIC SESSIONS & TERM CALENDAR (TENANT-ISOLATED & PERSISTENT)
// ============================================================================

func HandleCampusAcademicSessions(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	seedTenantOperationalDataIfEmpty(tenantID)

	switch r.Method {
	case http.MethodGet:
		requestedSessID := strings.TrimSpace(r.URL.Query().Get("session_id"))

		// 1. Fetch all sessions for this tenant
		sessRows, err := db.DB.Query(`
			SELECT id, tenant_id, session_name, academic_year, start_date, end_date, is_current, status, terms_count, COALESCE(description, '')
			FROM campus_academic_sessions
			WHERE tenant_id = ?
			ORDER BY is_current DESC, start_date DESC`, tenantID)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to fetch academic sessions")
			return
		}
		defer sessRows.Close()

		sessions := []map[string]interface{}{}
		var activeSessionID string
		var selectedSession map[string]interface{}

		for sessRows.Next() {
			var id, tID, sName, aYear, sDate, eDate, status, desc string
			var isCurrent bool
			var tCount int
			if err := sessRows.Scan(&id, &tID, &sName, &aYear, &sDate, &eDate, &isCurrent, &status, &tCount, &desc); err == nil {
				sessMap := map[string]interface{}{
					"id":            id,
					"tenant_id":     tID,
					"session_name":  sName,
					"academic_year": aYear,
					"start_date":    sDate,
					"end_date":      eDate,
					"is_current":    isCurrent,
					"status":        status,
					"terms_count":   tCount,
					"description":   desc,
				}
				sessions = append(sessions, sessMap)
				if isCurrent && activeSessionID == "" {
					activeSessionID = id
				}
				if requestedSessID != "" && id == requestedSessID {
					selectedSession = sessMap
				}
			}
		}

		targetSessID := requestedSessID
		if targetSessID == "" {
			targetSessID = activeSessionID
		}
		if targetSessID == "" && len(sessions) > 0 {
			targetSessID = sessions[0]["id"].(string)
		}
		if selectedSession == nil && len(sessions) > 0 {
			for _, s := range sessions {
				if s["id"] == targetSessID {
					selectedSession = s
					break
				}
			}
		}

		// 2. Fetch terms for target session
		terms := []map[string]interface{}{}
		var activeTerm map[string]interface{}

		if targetSessID != "" {
			tRows, err := db.DB.Query(`
				SELECT id, tenant_id, session_id, term_name, COALESCE(term_alias, ''), term_order, is_current, status,
				       COALESCE(resumption_date, ''), COALESCE(mid_term_break_start, ''), COALESCE(mid_term_break_end, ''),
				       COALESCE(exams_start_date, ''), COALESCE(exams_end_date, ''), COALESCE(vacation_date, ''),
				       teaching_days, weeks_count,
				       COALESCE(ca1_start_date, ''), COALESCE(ca1_end_date, ''), COALESCE(ca1_submission_deadline, ''),
				       COALESCE(ca2_start_date, ''), COALESCE(ca2_end_date, ''), COALESCE(ca2_submission_deadline, ''),
				       COALESCE(terminal_exam_submission_deadline, ''), COALESCE(broadsheet_approval_date, ''),
				       COALESCE(results_release_date, ''), COALESCE(notes, '')
				FROM campus_academic_terms
				WHERE tenant_id = ? AND session_id = ?
				ORDER BY term_order ASC`, tenantID, targetSessID)
			if err == nil && tRows != nil {
				defer tRows.Close()
				for tRows.Next() {
					var id, tID, sID, tName, tAlias, status, resDate, mtStart, mtEnd, exStart, exEnd, vacDate string
					var ca1Start, ca1End, ca1Sub, ca2Start, ca2End, ca2Sub, examSub, broadApp, resRel, notes string
					var isCur bool
					var order, teachDays, weeks int
					if err := tRows.Scan(
						&id, &tID, &sID, &tName, &tAlias, &order, &isCur, &status,
						&resDate, &mtStart, &mtEnd, &exStart, &exEnd, &vacDate,
						&teachDays, &weeks,
						&ca1Start, &ca1End, &ca1Sub, &ca2Start, &ca2End, &ca2Sub, &examSub, &broadApp, &resRel, &notes,
					); err == nil {
						termMap := map[string]interface{}{
							"id":                                id,
							"tenant_id":                         tID,
							"session_id":                        sID,
							"term_name":                         tName,
							"term_alias":                        tAlias,
							"term_order":                        order,
							"is_current":                        isCur,
							"status":                            status,
							"resumption_date":                   resDate,
							"mid_term_break_start":              mtStart,
							"mid_term_break_end":                mtEnd,
							"exams_start_date":                  exStart,
							"exams_end_date":                    exEnd,
							"vacation_date":                     vacDate,
							"teaching_days":                     teachDays,
							"weeks_count":                       weeks,
							"ca1_start_date":                    ca1Start,
							"ca1_end_date":                      ca1End,
							"ca1_submission_deadline":           ca1Sub,
							"ca2_start_date":                    ca2Start,
							"ca2_end_date":                      ca2End,
							"ca2_submission_deadline":           ca2Sub,
							"terminal_exam_submission_deadline": examSub,
							"broadsheet_approval_date":          broadApp,
							"results_release_date":              resRel,
							"notes":                             notes,
						}
						terms = append(terms, termMap)
						if isCur && activeTerm == nil {
							activeTerm = termMap
						}
					}
				}
			}
		}

		// 3. Fetch events
		events := []map[string]interface{}{}
		if targetSessID != "" {
			eRows, err := db.DB.Query(`
				SELECT id, tenant_id, session_id, COALESCE(term_id, ''), title, category, start_date, COALESCE(end_date, ''), is_statutory_holiday, COALESCE(description, '')
				FROM campus_calendar_events
				WHERE tenant_id = ? AND session_id = ?
				ORDER BY start_date ASC`, tenantID, targetSessID)
			if err == nil && eRows != nil {
				defer eRows.Close()
				for eRows.Next() {
					var id, tID, sID, termID, title, cat, sDate, eDate, desc string
					var isStat bool
					if err := eRows.Scan(&id, &tID, &sID, &termID, &title, &cat, &sDate, &eDate, &isStat, &desc); err == nil {
						events = append(events, map[string]interface{}{
							"id":                   id,
							"tenant_id":            tID,
							"session_id":           sID,
							"term_id":              termID,
							"title":                title,
							"category":             cat,
							"start_date":           sDate,
							"end_date":             eDate,
							"is_statutory_holiday": isStat,
							"description":          desc,
						})
					}
				}
			}
		}

		JSONResponse(w, http.StatusOK, map[string]interface{}{
			"status":         "success",
			"sessions":       sessions,
			"active_session": selectedSession,
			"active_term":    activeTerm,
			"terms":          terms,
			"events":         events,
		})

	case http.MethodPost:
		var input struct {
			SessionName  string `json:"session_name"`
			AcademicYear string `json:"academic_year"`
			StartDate    string `json:"start_date"`
			EndDate      string `json:"end_date"`
			Description  string `json:"description"`
			MakeActive   bool   `json:"make_active"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}
		if strings.TrimSpace(input.SessionName) == "" {
			JSONError(w, http.StatusBadRequest, "Session name is required")
			return
		}
		if input.AcademicYear == "" {
			input.AcademicYear = input.SessionName
		}
		if input.StartDate == "" {
			input.StartDate = time.Now().Format("2006-01-02")
		}
		if input.EndDate == "" {
			input.EndDate = time.Now().AddDate(1, 0, 0).Format("2006-01-02")
		}

		newID := uuid.New().String()
		if input.MakeActive {
			_, _ = db.DB.Exec("UPDATE campus_academic_sessions SET is_current = false WHERE tenant_id = ?", tenantID)
		}

		_, err := db.DB.Exec(`
			INSERT INTO campus_academic_sessions (id, tenant_id, session_name, academic_year, start_date, end_date, is_current, status, terms_count, description)
			VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 3, ?)`,
			newID, tenantID, input.SessionName, input.AcademicYear, input.StartDate, input.EndDate, input.MakeActive, input.Description,
		)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to create academic session")
			return
		}

		// Auto seed 3 terms for the new session
		_, _ = db.DB.Exec(`
			INSERT INTO campus_academic_terms (id, tenant_id, session_id, term_name, term_alias, term_order, is_current, status, resumption_date, mid_term_break_start, mid_term_break_end, exams_start_date, exams_end_date, vacation_date, teaching_days, weeks_count)
			VALUES
			(?, ?, ?, 'First Term', 'Harmattan', 1, true, 'ACTIVE', ?, '', '', '', '', '', 68, 14),
			(?, ?, ?, 'Second Term', 'Rain', 2, false, 'UPCOMING', '', '', '', '', '', '', 63, 13),
			(?, ?, ?, 'Third Term', 'Promotional', 3, false, 'PLANNED', '', '', '', '', '', '', 62, 13)
		`, uuid.New().String(), tenantID, newID, input.StartDate,
			uuid.New().String(), tenantID, newID,
			uuid.New().String(), tenantID, newID)

		JSONResponse(w, http.StatusCreated, map[string]interface{}{
			"id":      newID,
			"message": "Academic session created successfully",
		})

	case http.MethodPut:
		var input struct {
			Action    string `json:"action"`
			SessionID string `json:"session_id"`
			Status    string `json:"status"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid payload")
			return
		}

		if input.Action == "set_active_session" {
			_, _ = db.DB.Exec("UPDATE campus_academic_sessions SET is_current = false WHERE tenant_id = ?", tenantID)
			_, err := db.DB.Exec("UPDATE campus_academic_sessions SET is_current = true, status = 'ACTIVE' WHERE id = ? AND tenant_id = ?", input.SessionID, tenantID)
			if err != nil {
				JSONError(w, http.StatusInternalServerError, "Failed to activate session")
				return
			}
			JSONResponse(w, http.StatusOK, map[string]string{"message": "Active academic session updated"})
			return
		}

		if input.Action == "archive_session" {
			_, err := db.DB.Exec("UPDATE campus_academic_sessions SET status = 'ARCHIVED', is_current = false WHERE id = ? AND tenant_id = ?", input.SessionID, tenantID)
			if err != nil {
				JSONError(w, http.StatusInternalServerError, "Failed to archive session")
				return
			}
			JSONResponse(w, http.StatusOK, map[string]string{"message": "Academic session archived"})
			return
		}

		JSONError(w, http.StatusBadRequest, "Unknown action")

	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func HandleCampusAcademicTerms(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	switch r.Method {
	case http.MethodPut, http.MethodPatch, http.MethodPost:
		var input struct {
			Action                         string `json:"action"`
			TermID                         string `json:"term_id"`
			SessionID                      string `json:"session_id"`
			ResumptionDate                 string `json:"resumption_date"`
			MidTermBreakStart              string `json:"mid_term_break_start"`
			MidTermBreakEnd                string `json:"mid_term_break_end"`
			ExamsStartDate                 string `json:"exams_start_date"`
			ExamsEndDate                   string `json:"exams_end_date"`
			VacationDate                   string `json:"vacation_date"`
			TeachingDays                   int    `json:"teaching_days"`
			WeeksCount                     int    `json:"weeks_count"`
			CA1StartDate                   string `json:"ca1_start_date"`
			CA1EndDate                     string `json:"ca1_end_date"`
			CA1SubmissionDeadline          string `json:"ca1_submission_deadline"`
			CA2StartDate                   string `json:"ca2_start_date"`
			CA2EndDate                     string `json:"ca2_end_date"`
			CA2SubmissionDeadline          string `json:"ca2_submission_deadline"`
			TerminalExamSubmissionDeadline string `json:"terminal_exam_submission_deadline"`
			BroadsheetApprovalDate         string `json:"broadsheet_approval_date"`
			ResultsReleaseDate             string `json:"results_release_date"`
			Status                         string `json:"status"`
			Notes                          string `json:"notes"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		if input.Action == "set_active_term" {
			if input.SessionID == "" {
				_ = db.DB.QueryRow("SELECT session_id FROM campus_academic_terms WHERE id = ? AND tenant_id = ?", input.TermID, tenantID).Scan(&input.SessionID)
			}
			_, _ = db.DB.Exec("UPDATE campus_academic_terms SET is_current = false, status = 'UPCOMING' WHERE tenant_id = ? AND session_id = ?", tenantID, input.SessionID)
			_, err := db.DB.Exec("UPDATE campus_academic_terms SET is_current = true, status = 'ACTIVE' WHERE id = ? AND tenant_id = ?", input.TermID, tenantID)
			if err != nil {
				JSONError(w, http.StatusInternalServerError, "Failed to set active term")
				return
			}
			JSONResponse(w, http.StatusOK, map[string]string{"message": "Active term updated successfully"})
			return
		}

		// Update term dates and assessment windows
		_, err := db.DB.Exec(`
			UPDATE campus_academic_terms
			SET resumption_date = ?, mid_term_break_start = ?, mid_term_break_end = ?,
			    exams_start_date = ?, exams_end_date = ?, vacation_date = ?,
			    teaching_days = COALESCE(NULLIF(?, 0), teaching_days),
			    weeks_count = COALESCE(NULLIF(?, 0), weeks_count),
			    ca1_start_date = ?, ca1_end_date = ?, ca1_submission_deadline = ?,
			    ca2_start_date = ?, ca2_end_date = ?, ca2_submission_deadline = ?,
			    terminal_exam_submission_deadline = ?, broadsheet_approval_date = ?,
			    results_release_date = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
			WHERE id = ? AND tenant_id = ?`,
			input.ResumptionDate, input.MidTermBreakStart, input.MidTermBreakEnd,
			input.ExamsStartDate, input.ExamsEndDate, input.VacationDate,
			input.TeachingDays, input.WeeksCount,
			input.CA1StartDate, input.CA1EndDate, input.CA1SubmissionDeadline,
			input.CA2StartDate, input.CA2EndDate, input.CA2SubmissionDeadline,
			input.TerminalExamSubmissionDeadline, input.BroadsheetApprovalDate,
			input.ResultsReleaseDate, input.Notes,
			input.TermID, tenantID,
		)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to update term configuration")
			return
		}

		JSONResponse(w, http.StatusOK, map[string]string{"message": "Term dates and assessment windows saved successfully"})

	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

func HandleCampusAcademicEvents(w http.ResponseWriter, r *http.Request) {
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	switch r.Method {
	case http.MethodPost:
		var input struct {
			SessionID          string `json:"session_id"`
			TermID             string `json:"term_id"`
			Title              string `json:"title"`
			Category           string `json:"category"`
			StartDate          string `json:"start_date"`
			EndDate            string `json:"end_date"`
			IsStatutoryHoliday bool   `json:"is_statutory_holiday"`
			Description        string `json:"description"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			JSONError(w, http.StatusBadRequest, "Invalid payload")
			return
		}
		if strings.TrimSpace(input.Title) == "" {
			JSONError(w, http.StatusBadRequest, "Event title is required")
			return
		}
		if input.Category == "" {
			input.Category = "ACADEMIC"
		}

		newID := uuid.New().String()
		_, err := db.DB.Exec(`
			INSERT INTO campus_calendar_events (id, tenant_id, session_id, term_id, title, category, start_date, end_date, is_statutory_holiday, description)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			newID, tenantID, input.SessionID, input.TermID, input.Title, input.Category, input.StartDate, input.EndDate, input.IsStatutoryHoliday, input.Description,
		)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to create calendar event")
			return
		}
		JSONResponse(w, http.StatusCreated, map[string]interface{}{"id": newID, "message": "Event created"})

	case http.MethodDelete:
		eventID := r.URL.Query().Get("id")
		_, err := db.DB.Exec("DELETE FROM campus_calendar_events WHERE id = ? AND tenant_id = ?", eventID, tenantID)
		if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to delete event")
			return
		}
		JSONResponse(w, http.StatusOK, map[string]string{"message": "Event deleted"})

	default:
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

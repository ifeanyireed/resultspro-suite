package main

import (
	"bytes"
	"context"
	"io"
	"log"
	"net/http"
	"os"
	"strings"

	"github.com/joho/godotenv"
	"service_users.resultspro.ng/config"
	"service_users.resultspro.ng/db"
	"service_users.resultspro.ng/handlers"
	"service_users.resultspro.ng/middleware"
	"service_users.resultspro.ng/models"
	"service_users.resultspro.ng/services"
	"service_users.resultspro.ng/utils"
)

func main() {
	// 1. Load environment variables
	err := godotenv.Load()
	if err != nil {
		log.Println("Note: .env file not found, loading environment from system")
	}

	config.InitConfig()
	utils.InitRedis()

	// 2. Initialize database
	if config.DatabaseURL == "" {
		log.Println("⚠️ [service_users] DATABASE_URL environment variable is required but not set")
	} else {
		log.Printf("Connecting to database...")
		db.InitDB(config.DatabaseURL)
		go func() {
			db.InitPuzzleSchema()
			db.InitTenantIsolationSchema()
			handlers.BackfillAllTenantStudentsToPuzzlePro()
			if db.GormDB != nil {
				_ = db.GormDB.AutoMigrate(
					&models.Plan{},
					&models.TenantAICredit{},
					&models.SuitePackEntitlement{},
					&models.PaymentIntent{},
					&models.PaymentOutboxEvent{},
					&models.PaymentLedgerEntry{},
				)
				services.EnsureDefaultPlansSeeded(db.GormDB)
				go services.StartPaymentOutboxWorker(context.Background())
			}
			handlers.EnsureBlogSchema()
			handlers.EnsureDemoSchema()
			handlers.EnsureNotificationsSchema()
		}()
	}

	mux := http.NewServeMux()

	// --- Health Check ---
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
			"status":  "healthy",
			"service": "service_users (Identity, Academics & Subscriptions Engine)",
			"version": "2.0.1",
		})
	})
	mux.HandleFunc("/api/health", func(w http.ResponseWriter, r *http.Request) {
		utils.JSONResponse(w, http.StatusOK, map[string]interface{}{
			"status":  "healthy",
			"service": "service_users",
		})
	})

	// --- 1. Identity & Central Authentication ---
	mux.HandleFunc("/auth/signup", handlers.HandleSignup)
	mux.HandleFunc("/api/v1/auth/signup", handlers.HandleSignup)

	mux.HandleFunc("/auth/login", handlers.HandleLogin)
	mux.HandleFunc("/api/v1/auth/login", handlers.HandleLogin)

	mux.HandleFunc("/auth/admin-login", handlers.HandleAdminLogin)
	mux.HandleFunc("/api/v1/auth/admin-login", handlers.HandleAdminLogin)

	mux.HandleFunc("/auth/google", handlers.HandleGoogleLogin)
	mux.HandleFunc("/callback", handlers.HandleGoogleCallback)
	mux.HandleFunc("/api/v1/auth/google", handlers.HandleGoogleLogin)
	mux.HandleFunc("/api/v1/auth/callback/google", handlers.HandleGoogleCallback)

	mux.HandleFunc("/auth/microsoft", handlers.HandleMicrosoftLogin)
	mux.HandleFunc("/callback/microsoft", handlers.HandleMicrosoftCallback)
	mux.HandleFunc("/api/v1/auth/microsoft", handlers.HandleMicrosoftLogin)
	mux.HandleFunc("/api/v1/auth/callback/microsoft", handlers.HandleMicrosoftCallback)

	mux.HandleFunc("/auth/refresh", handlers.HandleTokenRefresh)
	mux.HandleFunc("/api/v1/auth/refresh", handlers.HandleTokenRefresh)

	mux.HandleFunc("/auth/logout", handlers.HandleLogout)
	mux.HandleFunc("/api/v1/auth/logout", handlers.HandleLogout)

	mux.HandleFunc("/auth/logout-all", handlers.HandleLogoutAll)
	mux.HandleFunc("/api/v1/auth/logout-all", handlers.HandleLogoutAll)

	mux.HandleFunc("/auth/introspect", handlers.HandleIntrospect)
	mux.HandleFunc("/api/v1/auth/introspect", handlers.HandleIntrospect)

	mux.HandleFunc("/auth/me", handlers.HandleMe)
	mux.HandleFunc("/api/v1/auth/me", handlers.HandleMe)

	// Account Management
	mux.HandleFunc("/auth/test-email", handlers.HandleTestEmail)
	mux.HandleFunc("/api/v1/auth/test-email", handlers.HandleTestEmail)
	mux.HandleFunc("/auth/send-phone-otp", handlers.HandleSendPhoneOTP)
	mux.HandleFunc("/api/v1/auth/send-phone-otp", handlers.HandleSendPhoneOTP)
	mux.HandleFunc("/auth/verify-phone-otp", handlers.HandleVerifyPhoneOTP)
	mux.HandleFunc("/api/v1/auth/verify-phone-otp", handlers.HandleVerifyPhoneOTP)
	mux.HandleFunc("/auth/verify-email", handlers.HandleVerifyEmail)
	mux.HandleFunc("/auth/resend-verification", handlers.HandleResendVerification)
	mux.HandleFunc("/api/v1/auth/resend-verification", handlers.HandleResendVerification)
	mux.HandleFunc("/api/v1/auth/send-verification", handlers.HandlePlayerSendVerification)

	mux.HandleFunc("/api/v1/auth/verify-email", func(w http.ResponseWriter, r *http.Request) {
		bodyBytes, err := io.ReadAll(r.Body)
		if err == nil {
			r.Body = io.NopCloser(bytes.NewReader(bodyBytes))
			if strings.Contains(string(bodyBytes), `"code"`) {
				handlers.HandlePlayerVerifyEmail(w, r)
				return
			}
		}
		handlers.HandleVerifyEmail(w, r)
	})

	mux.HandleFunc("/auth/forgot-password", handlers.HandleForgotPassword)
	mux.HandleFunc("/api/v1/auth/forgot-password", func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if strings.Contains(origin, "puzzle") || r.URL.Query().Get("puzzle") != "" {
			handlers.HandlePlayerForgotPassword(w, r)
			return
		}
		handlers.HandleForgotPassword(w, r)
	})

	mux.HandleFunc("/auth/reset-password", handlers.HandleResetPassword)
	mux.HandleFunc("/api/v1/auth/reset-password", func(w http.ResponseWriter, r *http.Request) {
		bodyBytes, err := io.ReadAll(r.Body)
		if err == nil {
			r.Body = io.NopCloser(bytes.NewReader(bodyBytes))
			if strings.Contains(string(bodyBytes), `"code"`) {
				handlers.HandlePlayerResetPassword(w, r)
				return
			}
		}
		handlers.HandleResetPassword(w, r)
	})

	mux.HandleFunc("/auth/update-profile", handlers.HandleUpdateProfile)
	mux.HandleFunc("/api/v1/auth/update-profile", handlers.HandleUpdateProfile)
	mux.HandleFunc("/auth/avatar", handlers.HandleUploadAvatar)
	mux.HandleFunc("/api/v1/auth/avatar", handlers.HandleUploadAvatar)
	mux.HandleFunc("/api/v1/upload", handlers.HandleUploadFile)

	mux.HandleFunc("/auth/change-password", handlers.HandleChangePassword)
	mux.HandleFunc("/api/v1/auth/change-password", handlers.HandleChangePassword)

	mux.HandleFunc("/auth/change-email", handlers.HandleChangeEmail)
	mux.HandleFunc("/api/v1/auth/change-email", handlers.HandleChangeEmail)

	// MFA Management
	mux.HandleFunc("/auth/mfa/setup", handlers.HandleMFASetup)
	mux.HandleFunc("/api/v1/auth/mfa/setup", handlers.HandleMFASetup)

	mux.HandleFunc("/auth/mfa/verify", handlers.HandleMFAVerify)
	mux.HandleFunc("/api/v1/auth/mfa/verify", handlers.HandleMFAVerify)

	mux.HandleFunc("/auth/mfa/disable", handlers.HandleMFADisable)
	mux.HandleFunc("/api/v1/auth/mfa/disable", handlers.HandleMFADisable)

	mux.HandleFunc("/auth/mfa/challenge", handlers.HandleMFAChallenge)
	mux.HandleFunc("/api/v1/auth/mfa/challenge", handlers.HandleMFAChallenge)

	// Central Account Portal & Cross-Domain Single-Use SSO Handoff
	mux.HandleFunc("POST /api/v1/auth/sso-code", handlers.HandleCreateSSOCode)
	mux.HandleFunc("POST /api/v1/auth/sso-exchange", handlers.HandleExchangeSSOCode)
	mux.HandleFunc("GET /api/v1/account/overview", handlers.HandleAccountOverview)
	mux.HandleFunc("POST /api/v1/account/subscriptions/cancel", handlers.HandleCancelAccountSubscription)

	// --- 2. Universal Handshake, Discovery & Profiles ---
	mux.HandleFunc("/intelligence/profile/", handlers.HandleGetProfile)
	mux.HandleFunc("/user/profiles", handlers.HandleGetBulkProfiles)
	mux.HandleFunc("/api/v1/users", func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if q.Get("organisation_id") != "" || q.Get("group_id") != "" || q.Get("centre_id") != "" || q.Get("puzzle") != "" || r.Method == http.MethodPost || r.Method == http.MethodPut || (r.Method == http.MethodDelete && q.Get("id") != "") {
			handlers.HandlePlayerUsersAdmin(w, r)
			return
		}
		handlers.HandleListAllUsers(w, r)
	})
	mux.HandleFunc("/api/v1/users/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodDelete {
			middleware.RequireRole("admin")(handlers.HandleDeleteUser).ServeHTTP(w, r)
			return
		}
		if strings.HasSuffix(r.URL.Path, "/profile") {
			handlers.HandleGetProfile(w, r)
		} else if strings.HasSuffix(r.URL.Path, "/status") {
			handlers.HandleUpdateUserStatus(w, r)
		} else {
			handlers.HandleGetUserDetail(w, r)
		}
	})

	mux.HandleFunc("/intelligence/profiles/bulk", handlers.HandleGetBulkProfiles)
	mux.HandleFunc("/api/v1/users/profiles/bulk", handlers.HandleGetBulkProfiles)

	// --- 3. Institutional Relationships & Tenants ---
	mux.HandleFunc("/intelligence/tenant/", func(w http.ResponseWriter, r *http.Request) {
		parts := strings.Split(r.URL.Path, "/")
		if len(parts) < 4 {
			utils.JSONError(w, http.StatusNotFound, "Resource not found")
			return
		}

		if parts[3] == "create" {
			handlers.HandleCreateTenant(w, r)
			return
		}

		if len(parts) == 4 {
			// e.g. /intelligence/tenant/{id}
			handlers.HandleGetTenant(w, r)
			return
		}

		subAction := parts[4]
		switch subAction {
		case "verify":
			handlers.HandleVerifyTenant(w, r)
		case "hierarchy":
			handlers.HandleGetTenantHierarchy(w, r)
		case "branding":
			if r.Method == http.MethodGet {
				handlers.HandleGetTenantBranding(w, r)
			} else {
				handlers.HandleUpdateTenantBranding(w, r)
			}
		default:
			utils.JSONError(w, http.StatusNotFound, "Action not found")
		}
	})

	// Direct REST Tenant endpoints
	mux.HandleFunc("/api/public/tenant/resolve", handlers.HandleResolveTenant)

	// Admin Global Telemetry
	mux.HandleFunc("/api/v1/admin/stats", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleGetSuiteStats))
	mux.HandleFunc("/api/v1/admin/payouts", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleGetAdminPayouts))
	mux.HandleFunc("/api/v1/admin/plans", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleListPlans))
	mux.HandleFunc("/api/v1/admin/invoices", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleListInvoices))
	mux.HandleFunc("/api/v1/admin/agents", middleware.RequireRole("super-admin", "platform-admin")(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			handlers.HandleCreateAgent(w, r)
		} else {
			handlers.HandleListAgents(w, r)
		}
	}))
	mux.HandleFunc("/api/v1/admin/agents/referrals", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleListReferrals))
	mux.HandleFunc("/api/v1/admin/agents/assignments", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleListAssignments))

	mux.HandleFunc("/api/v1/tenants", middleware.RequireRole("super-admin", "platform-admin")(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			handlers.HandleCreateTenant(w, r)
		} else {
			handlers.HandleListTenants(w, r)
		}
	}))
	mux.HandleFunc("/api/v1/tenants/", middleware.RequireRole("super-admin", "platform-admin", "tenant-admin")(func(w http.ResponseWriter, r *http.Request) {
		parts := strings.Split(r.URL.Path, "/")
		if len(parts) >= 5 {
			action := parts[4]
			switch action {
			case "hierarchy":
				handlers.HandleGetTenantHierarchy(w, r)
			case "update":
				handlers.HandleUpdateTenant(w, r)
			case "provision-dva":
				handlers.HandleProvisionTenantDVA(w, r)
			case "branding":
				if r.Method == http.MethodGet {
					handlers.HandleGetTenantBranding(w, r)
				} else {
					handlers.HandleUpdateTenantBranding(w, r)
				}
			case "custom-domain":
				handlers.HandleUpdateTenantCustomDomain(w, r)
			case "verify":
				handlers.HandleVerifyTenant(w, r)
			case "roles":
				if r.Method == http.MethodPost {
					handlers.HandleAssignTenantRole(w, r)
				} else if r.Method == http.MethodDelete {
					handlers.HandleRemoveTenantRole(w, r)
				} else {
					handlers.HandleGetTenantRoles(w, r)
				}
			case "sessions":
				if r.Method == http.MethodPost {
					handlers.HandleCreateSession(w, r)
				} else {
					handlers.HandleGetSessions(w, r)
				}
			case "classes":
				if r.Method == http.MethodPost {
					handlers.HandleCreateClass(w, r)
				} else {
					handlers.HandleGetClasses(w, r)
				}
			case "subjects":
				if r.Method == http.MethodPost {
					handlers.HandleCreateSubject(w, r)
				} else {
					handlers.HandleGetSubjects(w, r)
				}
			default:
				utils.JSONError(w, http.StatusNotFound, "Tenant endpoint not found")
			}
			return
		}
		handlers.HandleGetTenant(w, r)
	}))

	// --- 4. Family Relationships & Relation Verification ---
	mux.HandleFunc("/intelligence/verify-relation", handlers.HandleVerifyRelation)
	mux.HandleFunc("/api/v1/family/verify-relation", handlers.HandleVerifyRelation)
	mux.HandleFunc("/api/v1/family/relationships", handlers.HandleCreateFamilyRelationship)
	mux.HandleFunc("/api/v1/family/parents/", handlers.HandleGetParentChildren)
	mux.HandleFunc("/intelligence/class/parents", handlers.HandleGetClassParents)
	mux.HandleFunc("/api/v1/classes/parents", handlers.HandleGetClassParents)

	// --- 5. Academics Graph Engine ---
	// Sessions & Terms
	mux.HandleFunc("/api/v1/sessions", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			handlers.HandleCreateSession(w, r)
		} else {
			handlers.HandleGetSessions(w, r)
		}
	})
	mux.HandleFunc("/api/v1/terms", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			handlers.HandleCreateTerm(w, r)
		} else {
			handlers.HandleGetTerms(w, r)
		}
	})

	// Classes & Sections
	mux.HandleFunc("/api/v1/classes", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			handlers.HandleCreateClass(w, r)
		} else {
			handlers.HandleGetClasses(w, r)
		}
	})
	mux.HandleFunc("/api/v1/sections", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			handlers.HandleCreateSection(w, r)
		} else {
			handlers.HandleGetSections(w, r)
		}
	})
	mux.HandleFunc("/api/v1/sections/", func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "/students") {
			handlers.HandleGetSectionEnrollments(w, r)
		} else {
			handlers.HandleGetSections(w, r)
		}
	})

	// Subjects & Students
	mux.HandleFunc("/intelligence/student/", handlers.HandleGetStudentSubjects)
	mux.HandleFunc("/api/v1/students/", func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "/subjects") {
			handlers.HandleGetStudentSubjects(w, r)
		} else if strings.HasSuffix(r.URL.Path, "/progress") {
			handlers.HandleGetProgress(w, r)
		} else {
			utils.JSONError(w, http.StatusNotFound, "Endpoint not found")
		}
	})
	mux.HandleFunc("/api/v1/subjects", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			handlers.HandleCreateSubject(w, r)
		} else {
			handlers.HandleGetSubjects(w, r)
		}
	})

	// Curriculums & Syllabus
	mux.HandleFunc("/intelligence/curriculum", handlers.HandleGetCurriculums)
	mux.HandleFunc("/api/v1/curriculums", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			handlers.HandleCreateCurriculum(w, r)
		} else {
			handlers.HandleGetCurriculums(w, r)
		}
	})
	mux.HandleFunc("/intelligence/syllabus/tenant/", handlers.HandleGetTenantSyllabus)
	mux.HandleFunc("/api/v1/syllabus/tenant/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			handlers.HandleAddSyllabusWeek(w, r)
		} else {
			handlers.HandleGetTenantSyllabus(w, r)
		}
	})
	mux.HandleFunc("/intelligence/syllabus/exam/", handlers.HandleGetExamSyllabus)
	mux.HandleFunc("/api/v1/syllabus/exam/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			handlers.HandleSaveExamSyllabus(w, r)
		} else {
			handlers.HandleGetExamSyllabus(w, r)
		}
	})
	mux.HandleFunc("/api/v1/exam-bodies", handlers.HandleGetExamBodies)
	mux.HandleFunc("/api/v1/national-exams", handlers.HandleGetNationalExams)

	// Enrollments & Assignments
	mux.HandleFunc("/api/v1/enrollments", handlers.HandleEnrollStudent)
	mux.HandleFunc("/api/v1/assignments", handlers.HandleAssignTeacher)
	mux.HandleFunc("/api/v1/teachers/", handlers.HandleGetTeacherAssignments)

	// Progress & Resources
	mux.HandleFunc("/api/v1/progress/student", handlers.HandleUpdateProgress)
	mux.HandleFunc("/api/v1/resources/link", handlers.HandleLinkResource)
	mux.HandleFunc("/api/v1/resources/topic/", handlers.HandleGetTopicResources)

	// --- 6. Subscriptions & Billing Management ---
	mux.HandleFunc("/intelligence/subscription", handlers.HandleUpdateSubscription)
	mux.HandleFunc("/api/v1/subscriptions", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			handlers.HandlePlayerSubscriptions(w, r)
			return
		}
		if r.Method == http.MethodPost || r.Method == http.MethodPatch || r.Method == http.MethodPut {
			bodyBytes, err := io.ReadAll(r.Body)
			if err == nil {
				r.Body = io.NopCloser(bytes.NewReader(bodyBytes))
				bodyStr := string(bodyBytes)
				if strings.Contains(bodyStr, "target_type") || strings.Contains(bodyStr, "target_id") {
					handlers.HandleUpdateSubscription(w, r)
					return
				}
			}
			handlers.HandlePlayerSubscriptions(w, r)
			return
		}
		utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
	})
	mux.HandleFunc("/api/v1/subscriptions/tenant/", handlers.HandleGetTenantSubscription)
	mux.HandleFunc("/api/v1/subscriptions/user/", handlers.HandleGetUserSubscription)
	mux.HandleFunc("/api/v1/subscriptions/limits", handlers.HandleCheckSubscriptionLimits)
	mux.HandleFunc("POST /api/v1/subscriptions/ai-credits/consume", middleware.RequireTenantSubscription("", handlers.HandleConsumeAICredits))
	mux.HandleFunc("GET /api/v1/subscriptions/voice/wallet", handlers.HandleGetVoiceWallet)
	mux.HandleFunc("GET /api/v1/subscriptions/voice/check", handlers.HandleCheckVoiceQuota)
	mux.HandleFunc("POST /api/v1/subscriptions/voice/consume", handlers.HandleConsumeVoiceMinutes)
	mux.HandleFunc("POST /api/v1/subscriptions/voice/topup", handlers.HandleTopUpVoiceWallet)
	mux.HandleFunc("GET /api/v1/subscriptions/entitlements/check", handlers.HandleCheckPackOrWorldEntitlement)
	mux.HandleFunc("GET /api/v1/subscriptions/entitlements", middleware.RequireAuth(handlers.HandleListUserPackEntitlements))
	mux.HandleFunc("POST /api/v1/subscriptions/packs/checkout", middleware.RequireAuth(handlers.HandleCheckoutPackOrWorld))
	mux.HandleFunc("GET /api/v1/billing/plans", handlers.HandleGetPlans)
	mux.HandleFunc("POST /api/v1/admin/plans/seed", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleSeedCanonicalPlans))
	mux.HandleFunc("POST /api/v1/billing/initialize", handlers.HandleInitializePayment)
	mux.HandleFunc("POST /api/v1/billing/plans", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleCreatePlan))
	mux.HandleFunc("PUT /api/v1/billing/plans/{id}", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleUpdatePlan))
	mux.HandleFunc("DELETE /api/v1/billing/plans/{id}", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleDeletePlan))

	// Discount Links
	mux.HandleFunc("GET /api/v1/billing/discount-links", handlers.HandleGetDiscountLinks)
	mux.HandleFunc("POST /api/v1/billing/discount-links", handlers.HandleCreateDiscountLink)
	mux.HandleFunc("PUT /api/v1/billing/discount-links/{id}/toggle", handlers.HandleToggleDiscountLink)
	mux.HandleFunc("DELETE /api/v1/billing/discount-links/{id}", handlers.HandleDeleteDiscountLink)
	mux.HandleFunc("POST /api/v1/billing/discount-links/redeem", handlers.HandleRedeemDiscountLink)
	mux.HandleFunc("/api/v1/billing/invoices/tenant/", handlers.HandleGetTenantInvoices)
	mux.HandleFunc("/api/v1/billing/webhook", handlers.HandleProcessWebhook)

	// --- 7. Agents & Commissions ---
	mux.HandleFunc("GET /api/v1/public/referrals/resolve", handlers.HandleResolveReferralCode)
	mux.HandleFunc("POST /api/v1/public/agents/onboard", handlers.HandlePublicAgentOnboard)
	mux.HandleFunc("/intelligence/agent/", handlers.HandleGetAgentPortfolio)
	
	// Protected Agent Dashboard Endpoint
	mux.HandleFunc("/api/v1/agent/dashboard", middleware.RequireRole("agent")(handlers.HandleGetAgentDashboard))
	mux.HandleFunc("PUT /api/v1/agent/referral-code", middleware.RequireRole("agent")(handlers.HandleUpdateAgentReferralSlug))
	
	mux.HandleFunc("/api/v1/agents/", func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "/portfolio") {
			handlers.HandleGetAgentPortfolio(w, r)
		} else if strings.HasSuffix(r.URL.Path, "/commissions") {
			handlers.HandleGetAgentCommissions(w, r)
		} else if strings.HasSuffix(r.URL.Path, "/payout") {
			handlers.HandleRequestPayout(w, r)
		} else {
			utils.JSONError(w, http.StatusNotFound, "Agent endpoint not found")
		}
	})

	// --- 8. Blog CMS Management ---
	mux.HandleFunc("/api/v1/cms/blog/posts", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			handlers.HandleGetPosts(w, r)
		} else if r.Method == http.MethodPost {
			handlers.HandleCreatePost(w, r)
		} else if r.Method == http.MethodPut {
			handlers.HandleUpdatePost(w, r)
		} else if r.Method == http.MethodDelete {
			handlers.HandleDeletePost(w, r)
		} else {
			utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	})
	mux.HandleFunc("/api/v1/cms/blog/posts/bulk-delete", handlers.HandleBulkDeletePosts)
	mux.HandleFunc("/api/v1/cms/blog/posts/view", handlers.HandleIncrementPostView)
	
	mux.HandleFunc("/api/v1/cms/blog/categories", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			handlers.HandleGetCategories(w, r)
		} else if r.Method == http.MethodPost {
			handlers.HandleCreateCategory(w, r)
		} else if r.Method == http.MethodDelete {
			handlers.HandleDeleteCategory(w, r)
		} else {
			utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	})

	mux.HandleFunc("/api/v1/cms/blog/tags", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			handlers.HandleGetTags(w, r)
		} else if r.Method == http.MethodPost {
			handlers.HandleCreateTag(w, r)
		} else if r.Method == http.MethodDelete {
			handlers.HandleDeleteTag(w, r)
		} else {
			utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	})

	mux.HandleFunc("/api/v1/cms/blog/debug", handlers.HandleDebugTable)
	mux.HandleFunc("/api/v1/cms/blog/subscribe", handlers.HandleSubscribeNewsletter)
	mux.HandleFunc("/api/v1/cms/blog/subscribe/delete", handlers.HandleDeleteSubscriber)
	mux.HandleFunc("/api/v1/cms/blog/comments/status", handlers.HandleUpdateCommentStatus)
	mux.HandleFunc("/api/v1/cms/blog/comments/delete", handlers.HandleDeleteComment)
	mux.HandleFunc("/api/v1/cms/blog/debug2", handlers.HandleDebugTable2)
	mux.HandleFunc("/api/v1/cms/blog/comments", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			handlers.HandleGetComments(w, r)
		} else if r.Method == http.MethodPost {
			handlers.HandleCreateComment(w, r)
		} else {
			utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	})

	// Support Routes
	mux.HandleFunc("/api/v1/support/tickets", middleware.RequireAuth(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			handlers.HandleCreateTicket(w, r)
		} else if r.Method == http.MethodGet {
			handlers.HandleGetUserTickets(w, r)
		} else {
			utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	}))
	mux.HandleFunc("/api/v1/support/admin/tickets", middleware.RequireAuth(handlers.HandleGetAdminTickets))
	mux.HandleFunc("/api/v1/support/tickets/", middleware.RequireAuth(handlers.HandleTicketSubroutes))
	mux.HandleFunc("/api/v1/support/ws", handlers.HandleChatWebSocket)
	mux.HandleFunc("/api/v1/support/chat/history", handlers.GetChatHistory)
	mux.HandleFunc("/api/v1/support/chat/sessions", middleware.RequireAuth(handlers.GetChatSessions))
	
	// KB Endpoints
	mux.HandleFunc("GET /api/v1/support/kb/categories", handlers.GetKBCategories)
	mux.HandleFunc("POST /api/v1/support/kb/categories", middleware.RequireAuth(handlers.CreateKBCategory))
	mux.HandleFunc("GET /api/v1/support/kb/articles", handlers.GetKBArticles)
	mux.HandleFunc("POST /api/v1/support/kb/articles", middleware.RequireAuth(handlers.CreateKBArticle))
	mux.HandleFunc("GET /api/v1/support/kb/articles/{id}", handlers.GetKBArticle)
	mux.HandleFunc("PUT /api/v1/support/kb/articles/{id}", middleware.RequireAuth(handlers.UpdateKBArticle))
	mux.HandleFunc("DELETE /api/v1/support/kb/articles/{id}", middleware.RequireAuth(handlers.DeleteKBArticle))

	// Central Checkout Engine & Payments
	mux.HandleFunc("POST /api/v1/checkout/quote", handlers.HandleCheckoutQuote)
	mux.HandleFunc("POST /api/v1/checkout/sessions", handlers.HandleCreateCheckoutSession)
	mux.HandleFunc("GET /api/v1/checkout/sessions/{reference}", handlers.HandleGetOrVerifyCheckoutSession)
	mux.HandleFunc("POST /api/v1/checkout/sessions/{reference}/verify", handlers.HandleGetOrVerifyCheckoutSession)
	mux.HandleFunc("GET /api/v1/admin/payments/intents", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleAdminListPaymentIntents))
	mux.HandleFunc("POST /api/v1/admin/payments/{reference}/refund", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleAdminRefundPayment))
	mux.HandleFunc("POST /api/v1/admin/payments/{reference}/retry-fulfillment", middleware.RequireRole("super-admin", "platform-admin")(handlers.HandleAdminRetryFulfillment))

	// Legacy Payments (kept for backward compatibility)
	mux.HandleFunc("POST /api/v1/payments/initialize", handlers.HandleTenantPaymentInitialize)
	mux.HandleFunc("POST /api/v1/payments/verify", handlers.HandleTenantPaymentVerify)
	mux.HandleFunc("POST /api/internal/payments/charge-authorization", handlers.HandleChargeAuthorization)

	mux.HandleFunc("GET /api/v1/admin/payments/summary", middleware.RequireAuth(handlers.HandlePlatformPaymentSummary))
	mux.HandleFunc("GET /api/v1/admin/payments/transactions", middleware.RequireAuth(handlers.HandlePlatformTransactions))
	mux.HandleFunc("POST /api/webhooks/paystack", handlers.HandlePlatformPaystackWebhook)

	mux.HandleFunc("/api/v1/support/staff/status", middleware.RequireAuth(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			handlers.HandleGetStaffStatus(w, r)
		} else if r.Method == http.MethodPost {
			handlers.HandleSetStaffStatus(w, r)
		} else {
			utils.JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	}))

	// =========================================================
	// --- 7. PuzzlePro (Player Service, Tenancy & Sessions) ---
	// =========================================================
	// Player Authentication & Sessions
	mux.HandleFunc("/api/v1/player/handshake", handlers.HandlePlayerHandshake)
	mux.HandleFunc("/api/v1/player/code-login", handlers.HandlePlayerCodeLogin)
	mux.HandleFunc("/api/v1/player/verify-session", handlers.HandlePlayerVerifySession)

	// Engine aliases for handshake/code-login/verify-session
	mux.HandleFunc("/api/v1/engine/handshake", handlers.HandlePlayerHandshake)
	mux.HandleFunc("/api/v1/engine/code-login", handlers.HandlePlayerCodeLogin)
	mux.HandleFunc("/api/v1/engine/verify-session", handlers.HandlePlayerVerifySession)

	// Player Progression & Leaderboard (proxies to service_puzzlepro)
	mux.HandleFunc("/api/v1/player/events", handlers.HandlePlayerProgressionProxy)
	mux.HandleFunc("/api/v1/player/progress", handlers.HandlePlayerProgressionProxy)
	mux.HandleFunc("/api/v1/player/leaderboard", handlers.HandlePlayerProgressionProxy)
	mux.HandleFunc("/api/v1/engine/events", handlers.HandlePlayerProgressionProxy)
	mux.HandleFunc("/api/v1/engine/progress", handlers.HandlePlayerProgressionProxy)
	mux.HandleFunc("/api/v1/leaderboard", handlers.HandlePlayerProgressionProxy)

	requireAuthForWrites := func(next http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			if r.Method == http.MethodPost || r.Method == http.MethodPut || r.Method == http.MethodPatch || r.Method == http.MethodDelete {
				middleware.RequireAuth(next)(w, r)
				return
			}
			next(w, r)
		}
	}

	// Organisations / Schools & Families Portal
	mux.HandleFunc("/api/v1/organisations", requireAuthForWrites(handlers.HandlePlayerOrganisations))
	mux.HandleFunc("/api/v1/organisations/google-ads", requireAuthForWrites(handlers.HandlePlayerToggleGoogleAds))
	mux.HandleFunc("/api/v1/organisations/profile", requireAuthForWrites(handlers.HandlePlayerUpdateProfile))
	mux.HandleFunc("/api/v1/organisations/password", requireAuthForWrites(handlers.HandlePlayerUpdatePassword))
	mux.HandleFunc("/api/v1/player/organisations", requireAuthForWrites(handlers.HandlePlayerOrganisations))

	// Centres & Groups
	mux.HandleFunc("/api/v1/centres", requireAuthForWrites(handlers.HandlePlayerCentres))
	mux.HandleFunc("/api/v1/groups", requireAuthForWrites(handlers.HandlePlayerGroups))
	mux.HandleFunc("/api/v1/group/students", handlers.HandlePlayerGroupStudents)
	mux.HandleFunc("/api/v1/player/centres", requireAuthForWrites(handlers.HandlePlayerCentres))
	mux.HandleFunc("/api/v1/player/groups", requireAuthForWrites(handlers.HandlePlayerGroups))
	mux.HandleFunc("/api/v1/player/group/students", handlers.HandlePlayerGroupStudents)

	// Player Users & Admin
	mux.HandleFunc("/api/v1/player/users", requireAuthForWrites(handlers.HandlePlayerUsersAdmin))
	mux.HandleFunc("/api/v1/player/users/world", requireAuthForWrites(handlers.HandlePlayerAssignWorld))
	mux.HandleFunc("/api/v1/player/users/batch", requireAuthForWrites(handlers.HandlePlayerBatchSaveUsers))
	mux.HandleFunc("/api/v1/player/users/sync-tenant", requireAuthForWrites(handlers.HandlePlayerSyncTenantStudents))
	mux.HandleFunc("/api/v1/player/my-family-workspace", handlers.HandlePlayerMyFamilyWorkspace)
	mux.HandleFunc("/api/v1/users/world", requireAuthForWrites(handlers.HandlePlayerAssignWorld))
	mux.HandleFunc("/api/v1/users/batch", requireAuthForWrites(handlers.HandlePlayerBatchSaveUsers))
	mux.HandleFunc("/api/v1/users/sync-tenant", requireAuthForWrites(handlers.HandlePlayerSyncTenantStudents))

	// Subscriptions
	mux.HandleFunc("/api/v1/player/subscriptions", requireAuthForWrites(handlers.HandlePlayerSubscriptions))

	// Auth & Verification
	mux.HandleFunc("/api/v1/player/auth/send-verification", handlers.HandlePlayerSendVerification)
	mux.HandleFunc("/api/v1/player/auth/verify-email", handlers.HandlePlayerVerifyEmail)
	mux.HandleFunc("/api/v1/player/auth/forgot-password", handlers.HandlePlayerForgotPassword)
	mux.HandleFunc("/api/v1/player/auth/reset-password", handlers.HandlePlayerResetPassword)

	// Embed Tokens
	mux.HandleFunc("/api/v1/embed/verify", handlers.HandlePlayerVerifyEmbedToken)
	mux.HandleFunc("/api/v1/embed/handshake", handlers.HandlePlayerVerifyEmbedToken)
	mux.HandleFunc("/api/v1/embed/generate-token", requireAuthForWrites(handlers.HandlePlayerGenerateEmbedToken))
	mux.HandleFunc("/api/v1/player/embed/verify", handlers.HandlePlayerVerifyEmbedToken)
	mux.HandleFunc("/api/v1/player/embed/handshake", handlers.HandlePlayerVerifyEmbedToken)
	mux.HandleFunc("/api/v1/player/embed/generate-token", requireAuthForWrites(handlers.HandlePlayerGenerateEmbedToken))

	// Email & Contact
	mux.HandleFunc("/api/v1/email/send", handlers.HandlePlayerSendEmail)
	mux.HandleFunc("/api/v1/contact/send", handlers.HandlePlayerSendContactForm)
	mux.HandleFunc("/api/v1/player/email/send", handlers.HandlePlayerSendEmail)
	mux.HandleFunc("/api/v1/player/contact/send", handlers.HandlePlayerSendContactForm)

	// Enterprise Demo Bookings & Pipeline
	mux.HandleFunc("/api/v1/public/demo-booking", handlers.HandlePublicDemoBooking)
	mux.HandleFunc("/api/v1/demo/booking", handlers.HandlePublicDemoBooking)
	mux.HandleFunc("/api/v1/public/contact", handlers.HandlePublicContact)
	mux.HandleFunc("/api/public/contact", handlers.HandlePublicContact)
	mux.HandleFunc("/api/v1/admin/demo-bookings", middleware.RequireAuth(handlers.HandleAdminDemoBookings))
	mux.HandleFunc("/api/v1/admin/demo-bookings/", middleware.RequireAuth(handlers.HandleAdminDemoBookingSubroutes))

	// =========================================================
	// --- 9. CampusPRO & ScholarsNG Tenant-Isolated Endpoints ---
	// =========================================================
	mux.HandleFunc("/api/public/campus/website-config", middleware.RequireTenantScope(handlers.HandleCampusWebsiteConfig))
	mux.HandleFunc("/api/v1/campus/website-config", middleware.RequireTenantScope(handlers.HandleCampusWebsiteConfig))
	mux.HandleFunc("/api/v1/campus/summary", middleware.RequireTenantScope(handlers.HandleCampusSummary))
	mux.HandleFunc("/api/v1/campus/timetable", middleware.RequireTenantScope(handlers.HandleCampusTimetable))
	mux.HandleFunc("/api/v1/campus/admissions", middleware.RequireTenantScope(handlers.HandleCampusAdmissions))
	mux.HandleFunc("/api/public/campus/admissions/apply", middleware.RequireTenantScope(handlers.HandleCampusAdmissions))
	mux.HandleFunc("/api/v1/campus/fees", middleware.RequireTenantScope(handlers.HandleCampusFees))
	mux.HandleFunc("/api/v1/campus/library", middleware.RequireTenantScope(handlers.HandleCampusLibrary))
	mux.HandleFunc("/api/v1/campus/procurement", middleware.RequireTenantScope(handlers.HandleCampusProcurement))
	mux.HandleFunc("/api/v1/campus/inventory", middleware.RequireTenantScope(handlers.HandleCampusProcurement))
	mux.HandleFunc("/api/v1/campus/transport", middleware.RequireTenantScope(handlers.HandleCampusTransport))
	mux.HandleFunc("/api/v1/campus/hostel", middleware.RequireTenantScope(handlers.HandleCampusHostel))
	mux.HandleFunc("/api/v1/campus/clinic", middleware.RequireTenantScope(handlers.HandleCampusClinic))
	mux.HandleFunc("/api/v1/campus/security", middleware.RequireTenantScope(handlers.HandleCampusSecurity))
	mux.HandleFunc("/api/v1/campus/discipline", middleware.RequireTenantScope(handlers.HandleCampusDiscipline))
	mux.HandleFunc("/api/v1/campus/cafeteria", middleware.RequireTenantScope(handlers.HandleCampusCafeteria))
	mux.HandleFunc("/api/v1/campus/co-curricular", middleware.RequireTenantScope(handlers.HandleCampusCoCurricular))
	mux.HandleFunc("/api/v1/campus/facilities", middleware.RequireTenantScope(handlers.HandleCampusFacilities))
	mux.HandleFunc("/api/v1/campus/alumni", middleware.RequireTenantScope(handlers.HandleCampusAlumni))
	mux.HandleFunc("/api/v1/campus/notices", middleware.RequireTenantScope(handlers.HandleCampusNotices))
	mux.HandleFunc("/api/v1/campus/messages", middleware.RequireTenantScope(handlers.HandleCampusMessages))
	mux.HandleFunc("/api/v1/campus/mobile-accounts", middleware.RequireTenantScope(handlers.HandleCampusMobileAccounts))
	mux.HandleFunc("/api/v1/mobile-accounts", middleware.RequireTenantScope(middleware.RequireRole("admin", "school_admin", "tenant-admin", "principal", "owner", "super-admin", "platform-admin")(handlers.HandleMobileAccounts)))
	mux.HandleFunc("/api/mobile-accounts", middleware.RequireTenantScope(middleware.RequireRole("admin", "school_admin", "tenant-admin", "principal", "owner", "super-admin", "platform-admin")(handlers.HandleMobileAccounts)))
	mux.HandleFunc("/api/v1/public/mobile-invites/preview", handlers.HandleMobileInvitePreview)
	mux.HandleFunc("/api/public/mobile-invites/preview", handlers.HandleMobileInvitePreview)
	mux.HandleFunc("/api/v1/public/mobile-invites/redeem", handlers.HandleMobileInviteRedeem)
	mux.HandleFunc("/api/public/mobile-invites/redeem", handlers.HandleMobileInviteRedeem)
	mux.HandleFunc("/api/v1/mobile-accounts/push-token", middleware.RequireAuth(handlers.HandleMobilePushToken))
	mux.HandleFunc("/api/mobile-accounts/push-token", middleware.RequireAuth(handlers.HandleMobilePushToken))
	mux.HandleFunc("/api/v1/push/send", handlers.HandleDispatchPush)
	mux.HandleFunc("/api/push/send", handlers.HandleDispatchPush)
	mux.HandleFunc("/api/v1/campus/homework", middleware.RequireTenantScope(handlers.HandleCampusHomework))
	mux.HandleFunc("/api/v1/campus/academic-sessions", middleware.RequireTenantScope(handlers.HandleCampusAcademicSessions))
	mux.HandleFunc("/api/v1/campus/academic-terms", middleware.RequireTenantScope(handlers.HandleCampusAcademicTerms))
	mux.HandleFunc("/api/v1/campus/academic-events", middleware.RequireTenantScope(handlers.HandleCampusAcademicEvents))
	mux.HandleFunc("/api/v1/campus/tutors", middleware.RequireTenantScope(handlers.HandleCampusTutors))
	mux.HandleFunc("/api/v1/campus/parent/dashboard", middleware.RequireTenantScope(handlers.HandleParentDashboard))
	mux.HandleFunc("/api/campus/parent/dashboard", middleware.RequireTenantScope(handlers.HandleParentDashboard))
	mux.HandleFunc("/api/parent/dashboard", middleware.RequireTenantScope(handlers.HandleParentDashboard))

	// Mirror routes with /api prefix when NEXT_PUBLIC_API_URL ends with /api
	mux.HandleFunc("/api/campus/website-config", middleware.RequireTenantScope(handlers.HandleCampusWebsiteConfig))
	mux.HandleFunc("/api/campus/summary", middleware.RequireTenantScope(handlers.HandleCampusSummary))
	mux.HandleFunc("/api/campus/timetable", middleware.RequireTenantScope(handlers.HandleCampusTimetable))
	mux.HandleFunc("/api/campus/admissions", middleware.RequireTenantScope(handlers.HandleCampusAdmissions))
	mux.HandleFunc("/api/campus/fees", middleware.RequireTenantScope(handlers.HandleCampusFees))
	mux.HandleFunc("/api/campus/library", middleware.RequireTenantScope(handlers.HandleCampusLibrary))
	mux.HandleFunc("/api/campus/procurement", middleware.RequireTenantScope(handlers.HandleCampusProcurement))
	mux.HandleFunc("/api/campus/inventory", middleware.RequireTenantScope(handlers.HandleCampusProcurement))
	mux.HandleFunc("/api/campus/transport", middleware.RequireTenantScope(handlers.HandleCampusTransport))
	mux.HandleFunc("/api/campus/hostel", middleware.RequireTenantScope(handlers.HandleCampusHostel))
	mux.HandleFunc("/api/campus/clinic", middleware.RequireTenantScope(handlers.HandleCampusClinic))
	mux.HandleFunc("/api/campus/security", middleware.RequireTenantScope(handlers.HandleCampusSecurity))
	mux.HandleFunc("/api/campus/discipline", middleware.RequireTenantScope(handlers.HandleCampusDiscipline))
	mux.HandleFunc("/api/campus/cafeteria", middleware.RequireTenantScope(handlers.HandleCampusCafeteria))
	mux.HandleFunc("/api/campus/co-curricular", middleware.RequireTenantScope(handlers.HandleCampusCoCurricular))
	mux.HandleFunc("/api/campus/facilities", middleware.RequireTenantScope(handlers.HandleCampusFacilities))
	mux.HandleFunc("/api/campus/alumni", middleware.RequireTenantScope(handlers.HandleCampusAlumni))
	mux.HandleFunc("/api/campus/notices", middleware.RequireTenantScope(handlers.HandleCampusNotices))
	mux.HandleFunc("/api/campus/messages", middleware.RequireTenantScope(handlers.HandleCampusMessages))
	mux.HandleFunc("/api/campus/mobile-accounts", middleware.RequireTenantScope(handlers.HandleCampusMobileAccounts))
	mux.HandleFunc("/api/campus/homework", middleware.RequireTenantScope(handlers.HandleCampusHomework))
	mux.HandleFunc("/api/campus/academic-sessions", middleware.RequireTenantScope(handlers.HandleCampusAcademicSessions))
	mux.HandleFunc("/api/campus/academic-terms", middleware.RequireTenantScope(handlers.HandleCampusAcademicTerms))
	mux.HandleFunc("/api/campus/academic-events", middleware.RequireTenantScope(handlers.HandleCampusAcademicEvents))
	mux.HandleFunc("/api/campus/tutors", middleware.RequireTenantScope(handlers.HandleCampusTutors))
	mux.HandleFunc("/api/v1/parent/dashboard", middleware.RequireTenantScope(handlers.HandleParentDashboard))

	// --- 10. User Notifications & Popups ---
	mux.HandleFunc("/api/notifs/unread", middleware.RequireAuth(handlers.HandleGetUnreadNotificationsCount))
	mux.HandleFunc("/api/v1/notifs/unread", middleware.RequireAuth(handlers.HandleGetUnreadNotificationsCount))
	mux.HandleFunc("/api/notifs/popups", middleware.RequireAuth(handlers.HandleGetActivePopupNotifications))
	mux.HandleFunc("/api/v1/notifs/popups", middleware.RequireAuth(handlers.HandleGetActivePopupNotifications))
	mux.HandleFunc("/api/notifications", middleware.RequireAuth(handlers.HandleGetNotifications))
	mux.HandleFunc("/api/v1/notifications", middleware.RequireAuth(handlers.HandleGetNotifications))
	mux.HandleFunc("/api/notifications/read-all", middleware.RequireAuth(handlers.HandleMarkAllNotificationsRead))
	mux.HandleFunc("/api/v1/notifications/read-all", middleware.RequireAuth(handlers.HandleMarkAllNotificationsRead))
	mux.HandleFunc("/api/notifications/", middleware.RequireAuth(handlers.HandleNotificationSubroutes))
	mux.HandleFunc("/api/v1/notifications/", middleware.RequireAuth(handlers.HandleNotificationSubroutes))
	mux.HandleFunc("/api/reminders", middleware.RequireAuth(handlers.HandleUserReminders))
	mux.HandleFunc("/api/v1/reminders", middleware.RequireAuth(handlers.HandleUserReminders))
	mux.HandleFunc("/api/reminders/", middleware.RequireAuth(handlers.HandleUserReminderByID))
	mux.HandleFunc("/api/v1/reminders/", middleware.RequireAuth(handlers.HandleUserReminderByID))
	mux.HandleFunc("/api/internal/reminders/dispatch", handlers.HandleInternalRemindersDispatch)

	// Admin Notifications, Campaigns & Popups
	adminNotifAuth := middleware.RequireRole("admin", "ADMIN")
	mux.HandleFunc("/api/admin/notifications/logs", adminNotifAuth(handlers.HandleAdminNotificationLogs))
	mux.HandleFunc("/api/v1/admin/notifications/logs", adminNotifAuth(handlers.HandleAdminNotificationLogs))
	mux.HandleFunc("/api/admin/notifications/campaigns", adminNotifAuth(handlers.HandleAdminNotificationCampaigns))
	mux.HandleFunc("/api/v1/admin/notifications/campaigns", adminNotifAuth(handlers.HandleAdminNotificationCampaigns))
	mux.HandleFunc("/api/admin/notifications/popups", adminNotifAuth(handlers.HandleAdminNotificationPopups))
	mux.HandleFunc("/api/v1/admin/notifications/popups", adminNotifAuth(handlers.HandleAdminNotificationPopups))
	mux.HandleFunc("/api/admin/notifications/popups/", adminNotifAuth(handlers.HandleAdminNotificationPopupByID))
	mux.HandleFunc("/api/v1/admin/notifications/popups/", adminNotifAuth(handlers.HandleAdminNotificationPopupByID))

	// Wrap entire handler tree with CORS middleware
	handler := middleware.EnableCORS(mux)

	port := config.Port
	if p := os.Getenv("PORT"); p != "" {
		port = p
	}

	log.Printf("=========================================================")
	log.Printf("🚀 service_users (Identity, Academics & Subscriptions) starting on port %s...", port)
	log.Printf("🔒 Central Auth Routes active on /auth/* & /api/v1/auth/*")
	log.Printf("🧠 Academic Intelligence & Profiles active on /intelligence/* & /api/v1/*")
	log.Printf("💳 Central Subscription & Tier Enforcement active")
	log.Printf("=========================================================")

	handlers.StartUserRemindersWorker()

	if err := http.ListenAndServe(":"+port, handler); err != nil {
		log.Fatalf("Server startup failed: %v", err)
	}
}

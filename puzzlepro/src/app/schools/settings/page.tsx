"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getStoredAccessToken,
  hydrateClientSession,
  clearClientSession,
} from "@/lib/auth/clientSession";
import {
  fetchOrganisations,
  fetchUsers,
  fetchSubscriptions,
  fetchBillingPlans,
  generateEmbedToken,
  updateOrgProfile,
  initializePlanCheckout,
  type BillingPlan,
} from "@/services/api";
import type { Organisation, PlatformUser, Subscription } from "@/app/controls/page";
import {
  IconLayoutDashboard,
  IconKey,
  IconSettings,
  IconCode,
  IconCopy,
  IconCheck,
  IconRefresh,
  IconShieldCheck,
  IconCreditCard,
  IconEye,
  IconEyeOff,
  IconAlertCircle,
  IconBuildingSkyscraper,
  IconSparkles,
} from "@tabler/icons-react";
import {
  PuzzleProDashboardLayout,
  DashboardMenuItem,
} from "@/components/layout/ModernDashboardLayout";
import { MotionRise } from "@/components/ScrollRiseProvider";

const FALLBACK_PLANS: BillingPlan[] = [
  {
    id: "SCHOOL_PRO",
    name: "SCHOOL PRO",
    monthly_price: 65000,
    annual_price: 156000,
    currency: "₦",
    max_students: 2000,
    features: [
      "Up to 2,000 Students (1 Campus)",
      "Educator Portal & Passwordless Access Codes",
      "White-Label iFrame Embed for School Portal",
      "Ad-Free Student Coding Studio",
      "Full 21-Module CampusPRO & ResultsPRO AI",
    ],
  },
  {
    id: "ENTERPRISE",
    name: "ENTERPRISE",
    monthly_price: 180000,
    annual_price: 432000,
    currency: "₦",
    max_students: 0,
    features: [
      "Unlimited Students & Multi-Campus Branches",
      "Inter-House & Inter-School Coding Leagues",
      "White-Label iFrame Embed for School Portal",
      "Ad-Free Student Coding Studio",
      "Voice AI Command Center & Priority SLA",
    ],
  },
];

function resolveActiveOrgId(): string {
  if (typeof window === "undefined") return "";
  const urlOrg = new URLSearchParams(window.location.search).get("orgId");
  if (urlOrg) return urlOrg;
  const activeOrg = localStorage.getItem("puzzlepro_active_org_id");
  if (activeOrg) return activeOrg;
  try {
    const raw = localStorage.getItem("puzzlepro_school_session");
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed?.orgId || parsed?.organisationId || parsed?.id || "";
    }
  } catch {}
  return "";
}

function normalizeFeatures(raw: string[] | string | undefined): string[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {}
    return raw.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export default function SchoolSettingsAndBillingPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [orgId, setOrgId] = useState("");
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [plans, setPlans] = useState<BillingPlan[]>(FALLBACK_PLANS);
  const [isLoading, setIsLoading] = useState(true);

  const [domainInput, setDomainInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isRotatingToken, setIsRotatingToken] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [checkingOutPlanId, setCheckingOutPlanId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      const localAuthed = Boolean(
        getStoredAccessToken() ||
          localStorage.getItem("puzzlepro_school_session") ||
          localStorage.getItem("puzzlepro_admin_session") ||
          sessionStorage.getItem("puzzlepro_student_user")
      );
      if (localAuthed) {
        if (active) setAuthChecked(true);
        return;
      }
      const session = await hydrateClientSession();
      if (!active) return;
      if (session?.authenticated) {
        setAuthChecked(true);
      } else {
        router.replace("/controls");
      }
    };
    verify();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!authChecked) return;
    let active = true;
    const resolvedOrgId = resolveActiveOrgId();
    setOrgId(resolvedOrgId);

    if (!resolvedOrgId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    Promise.all([
      fetchOrganisations(undefined, resolvedOrgId),
      fetchUsers(resolvedOrgId),
      fetchSubscriptions(),
      fetchBillingPlans("PuzzlePRO"),
    ])
      .then(([orgs, fetchedUsers, subs, fetchedPlans]) => {
        if (!active) return;
        if (orgs && orgs.length > 0) {
          const org = orgs[0];
          setOrganisation(org);
          setDomainInput(org.domain || "");
          setNameInput(org.name || "");
          setEmailInput(org.contactEmail || org.contact_email || "");
          setPhoneInput(org.contactPhone || org.contact_phone || "");
        }
        setUsers(fetchedUsers || []);
        const matchedSub = (subs || []).find((s) => s.organisationId === resolvedOrgId) || null;
        setSubscription(matchedSub);
        if (fetchedPlans && fetchedPlans.length > 0) {
          setPlans(fetchedPlans);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authChecked]);

  const handleLogout = async () => {
    await clearClientSession();
    localStorage.removeItem("puzzlepro_school_session");
    localStorage.removeItem("puzzlepro_admin_session");
    localStorage.removeItem("puzzlepro_family_session");
    sessionStorage.removeItem("puzzlepro_student_user");
    router.replace("/controls");
  };

  const orgDisplayName = organisation?.name || "School Workspace";
  const embedOrigin =
    typeof window !== "undefined" ? window.location.origin : "https://games.resultspro.ng";
  const activeToken = organisation?.token || "";
  const isSignedToken = activeToken.startsWith("EMB.");
  const iframeSnippet = `<iframe src="https://games.resultspro.ng/embed?org_token=${activeToken}" width="100%" height="750px" frameborder="0" allowfullscreen></iframe>`;

  const seatLimit = subscription?.seats || 500;
  const seatPct = seatLimit > 0 ? Math.min(100, Math.round((users.length / seatLimit) * 100)) : 0;

  const schoolMenuItems: DashboardMenuItem[] = useMemo(
    () => [
      {
        key: "schools",
        label: "Dashboard",
        icon: <IconLayoutDashboard className="w-6 h-6" />,
        href: orgId ? `/schools?orgId=${orgId}` : "/schools",
      },
      {
        key: "codes",
        label: "Students & Codes",
        icon: <IconKey className="w-6 h-6" />,
        href: orgId ? `/schools/students?orgId=${orgId}` : "/schools/students",
      },
      {
        key: "settings",
        label: "Settings & Billing",
        icon: <IconSettings className="w-6 h-6" />,
        href: orgId ? `/schools/settings?orgId=${orgId}` : "/schools/settings",
      },
    ],
    [orgId]
  );

  const handleSaveDomainOrProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organisation) return;
    setIsSavingProfile(true);
    setNotice(null);
    try {
      const ok = await updateOrgProfile({
        id: organisation.id,
        name: nameInput.trim() || organisation.name,
        domain: domainInput.trim(),
        contactEmail: emailInput.trim(),
        contactPhone: phoneInput.trim(),
        logoUrl: organisation.logoUrl || "/logo.png",
      });
      if (ok) {
        setOrganisation({
          ...organisation,
          name: nameInput.trim() || organisation.name,
          domain: domainInput.trim(),
          contactEmail: emailInput.trim(),
          contactPhone: phoneInput.trim(),
        });
        setNotice({ type: "success", text: "School settings and authorized embed domain saved." });
      } else {
        setNotice({ type: "error", text: "Could not save school settings. Please try again." });
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleRotateEmbedToken = async () => {
    if (!organisation) return;
    setIsRotatingToken(true);
    setNotice(null);
    try {
      const nextToken = await generateEmbedToken(organisation.id, 365);
      if (nextToken) {
        setOrganisation({ ...organisation, token: nextToken });
        setNotice({
          type: "success",
          text: "Generated new signed EMB token. Update your school portal iframe snippet.",
        });
      } else {
        setNotice({ type: "error", text: "Failed to generate signed embed token." });
      }
    } finally {
      setIsRotatingToken(false);
    }
  };

  const handleCopySnippet = () => {
    navigator.clipboard.writeText(iframeSnippet);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 2500);
  };

  const handleSubscribe = async (plan: BillingPlan) => {
    const accessToken = getStoredAccessToken();
    if (!accessToken) {
      router.push("/onboard/school");
      return;
    }
    setCheckingOutPlanId(plan.id);
    setNotice(null);
    try {
      const callbackUrl = `${embedOrigin}/schools/settings${orgId ? `?orgId=${encodeURIComponent(orgId)}` : ""}`;
      const res = await initializePlanCheckout(plan.id, callbackUrl, accessToken);
      if (res.authorizationUrl) {
        window.location.href = res.authorizationUrl;
        return;
      }
      setNotice({
        type: "error",
        text: res.error || "Live Paystack checkout unavailable for this plan ID. Contact sales or use /onboard/school.",
      });
    } finally {
      setCheckingOutPlanId(null);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Redirecting to login...
      </div>
    );
  }

  return (
    <PuzzleProDashboardLayout
      portalName="School"
      portalSubtitle={orgDisplayName}
      userName="School Coordinator"
      userEmail={orgDisplayName}
      userAvatar="/images/character2.jpg"
      orgId={orgId}
      menuItems={schoolMenuItems}
      activeMenuKey="settings"
      onLogout={handleLogout}
    >
      <MotionRise>
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
              Settings &amp; Billing
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Manage your white-label iFrame embed, authorised school domain, seat limits, and PuzzlePRO plan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start">
            <button
              type="button"
              onClick={async () => {
                const accountBase = (process.env.NEXT_PUBLIC_LANDING_URL || "https://www.resultspro.ng").replace(/\/+$/, "");
                const usersApi = (process.env.NEXT_PUBLIC_USERS_API || process.env.NEXT_PUBLIC_PLAYER_SERVICE_URL || "https://resultspro-service-users.onrender.com").replace(/\/+$/, "");
                const returnTo = encodeURIComponent(window.location.href);
                try {
                  const accessToken = getStoredAccessToken();
                  if (accessToken) {
                    const res = await fetch(`${usersApi}/api/v1/auth/sso-code`, {
                      method: "POST",
                      headers: { Authorization: `Bearer ${accessToken}` },
                    });
                    const data = await res.json().catch(() => ({}));
                    if (res.ok && data.code) {
                      window.location.href = `${accountBase}/account?sso_code=${encodeURIComponent(data.code)}&return_to=${returnTo}`;
                      return;
                    }
                  }
                } catch {}
                window.location.href = `${accountBase}/account?return_to=${returnTo}`;
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors cursor-pointer"
            >
              Manage Account &amp; MFA
            </button>
            <Link
              href={orgId ? `/schools?orgId=${orgId}` : "/schools"}
              className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>

        {notice && (
          <div
            className={`mb-6 px-4 py-3 rounded-2xl border text-xs font-medium flex items-center gap-2 ${
              notice.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            {notice.type === "success" ? (
              <IconCheck className="w-4 h-4 shrink-0" />
            ) : (
              <IconAlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        {isLoading ? (
          <div className="bg-white rounded-[1.5rem] p-10 border border-gray-100 text-center text-sm text-gray-400">
            Loading school workspace configuration...
          </div>
        ) : !organisation ? (
          <div className="bg-white rounded-[1.5rem] p-10 border border-gray-100 text-center text-sm text-gray-500">
            No school organisation selected. Sign in via <Link href="/controls" className="text-blue-600 underline">/controls</Link> to open your workspace.
          </div>
        ) : (
          <div className="space-y-6">
            {/* CARD 1: WHITE-LABEL IFRAME EMBED */}
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <IconCode className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">
                      White-Label iFrame Embed
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Embed PuzzlePRO Code Studio directly inside your school website or LMS portal.
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[11px] font-bold px-3 py-1 rounded-full self-start ${
                    isSignedToken
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  {isSignedToken ? "Signed EMB Token Active" : "Legacy Token — Rotate Recommended"}
                </span>
              </div>

              <form onSubmit={handleSaveDomainOrProfile} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-8">
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Authorised School Domain (Origin Whitelist)
                  </label>
                  <input
                    type="text"
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                    placeholder="portal.yourschool.edu.ng"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">
                    Only this domain (and its subdomains) can host your embedded studio. Leave blank to allow any origin during setup.
                  </p>
                </div>
                <div className="md:col-span-4">
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="w-full px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {isSavingProfile ? "Saving..." : "Save Authorised Domain"}
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-700">
                    Embed HTML Snippet
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRotateEmbedToken}
                      disabled={isRotatingToken}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <IconRefresh className={`w-3.5 h-3.5 ${isRotatingToken ? "animate-spin" : ""}`} />
                      <span>{isRotatingToken ? "Generating..." : "Generate / Rotate Token"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPreview((p) => !p)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {showPreview ? <IconEyeOff className="w-3.5 h-3.5" /> : <IconEye className="w-3.5 h-3.5" />}
                      <span>{showPreview ? "Hide Preview" : "Live Preview"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopySnippet}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedSnippet ? <IconCheck className="w-3.5 h-3.5" /> : <IconCopy className="w-3.5 h-3.5" />}
                      <span>{copiedSnippet ? "Copied!" : "Copy Snippet"}</span>
                    </button>
                  </div>
                </div>
                <div className="bg-slate-900 text-slate-100 p-4 rounded-2xl font-mono text-xs overflow-x-auto border border-slate-800">
                  <code>{iframeSnippet}</code>
                </div>
              </div>

              {showPreview && (
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-950">
                  <div className="px-4 py-2 bg-slate-900 text-slate-300 text-[11px] flex items-center justify-between">
                    <span>Live Embed Preview ({embedOrigin}/embed?org_token=...)</span>
                    <span className="text-emerald-400 font-semibold">Student 8-digit code gated</span>
                  </div>
                  <iframe
                    src={`/embed?org_token=${encodeURIComponent(activeToken)}`}
                    className="w-full h-[520px] border-0"
                    title="PuzzlePRO Embed Preview"
                  />
                </div>
              )}
            </div>

            {/* CARD 2: PLAN, SEATS & AD-FREE STATUS */}
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <IconCreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">
                      Subscription Plan &amp; Seat Usage
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Active PuzzlePRO tier, enrolled student seats, and white-label ad status.
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl self-start">
                  <button
                    type="button"
                    onClick={() => setBillingCycle("monthly")}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      billingCycle === "monthly" ? "bg-white text-gray-900 shadow-xs" : "text-gray-500"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle("annual")}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      billingCycle === "annual" ? "bg-white text-gray-900 shadow-xs" : "text-gray-500"
                    }`}
                  >
                    Annual
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Current Plan
                  </span>
                  <div className="text-lg font-bold text-slate-900 mt-1">
                    {subscription?.planName || "SCHOOL STARTER"}
                  </div>
                  <div className="text-xs text-emerald-700 font-semibold mt-1">
                    {subscription?.status ? subscription.status.toUpperCase() : "ACTIVE"}{" "}
                    {subscription?.renewalDate ? `• Renews ${subscription.renewalDate}` : ""}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Student Seats
                  </span>
                  <div className="text-lg font-bold text-slate-900 mt-1">
                    {users.length} / {seatLimit > 0 ? seatLimit : "Unlimited"}
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full mt-2 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${seatPct}%` }}
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Embed Experience
                  </span>
                  <div className="text-lg font-bold text-slate-900 mt-1 flex items-center gap-1.5">
                    <IconShieldCheck className="w-5 h-5 text-emerald-600" />
                    <span>
                      {organisation.googleAdsEnabled ? "Ad-Supported Tier" : "Ad-Free White-Label"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Paid school plans run completely ad-free inside your portal.
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {plans.map((plan) => {
                  const price = billingCycle === "annual" ? plan.annual_price : plan.monthly_price;
                  const currency = plan.currency || "₦";
                  const feats = normalizeFeatures(plan.features);
                  return (
                    <div
                      key={plan.id}
                      className="p-5 rounded-2xl border border-gray-200 flex flex-col justify-between gap-4 hover:border-blue-300 transition-colors"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="text-base font-bold text-gray-900">{plan.name}</h3>
                          <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
                            {currency}
                            {Number(price || 0).toLocaleString()} / {billingCycle === "annual" ? "yr" : "mo"}
                          </span>
                        </div>
                        <ul className="mt-3 space-y-1.5">
                          {feats.map((f) => (
                            <li key={f} className="text-xs text-gray-600 flex items-center gap-2">
                              <IconCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSubscribe(plan)}
                        disabled={checkingOutPlanId === plan.id}
                        className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <IconSparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          {checkingOutPlanId === plan.id ? "Redirecting to Paystack..." : `Choose ${plan.name}`}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* CARD 3: SCHOOL WORKSPACE PROFILE */}
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                  <IconBuildingSkyscraper className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">School Workspace Profile</h2>
                  <p className="text-xs text-gray-500">
                    Update primary school name and administrative contact details.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveDomainOrProfile} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">School Name</label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm text-gray-900"
                  />
                </div>
                <div className="md:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isSavingProfile ? "Saving..." : "Save Workspace Profile"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </MotionRise>
    </PuzzleProDashboardLayout>
  );
}

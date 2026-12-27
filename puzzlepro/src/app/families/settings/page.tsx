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
  updateOrgProfile,
  initializePlanCheckout,
  type BillingPlan,
} from "@/services/api";
import type { Organisation, PlatformUser, Subscription } from "@/app/controls/page";
import {
  IconLayoutDashboard,
  IconKey,
  IconSettings,
  IconCheck,
  IconAlertCircle,
  IconCreditCard,
  IconUsers,
  IconSparkles,
} from "@tabler/icons-react";
import {
  PuzzleProDashboardLayout,
  DashboardMenuItem,
} from "@/components/layout/ModernDashboardLayout";
import { MotionRise } from "@/components/ScrollRiseProvider";

const FAMILY_FALLBACK_PLANS: BillingPlan[] = [
  {
    id: "puzzlepro-solo",
    name: "SOLO",
    monthly_price: 1500,
    annual_price: 16500,
    currency: "₦",
    max_students: 1,
    features: [
      "1 Child Account",
      "636 Progressive Coding Quests",
      "Blockly, HTML, CSS, JavaScript & Python",
      "Basic XP & Milestone Tracking",
    ],
  },
  {
    id: "puzzlepro-family",
    name: "FAMILY",
    monthly_price: 3000,
    annual_price: 33000,
    currency: "₦",
    max_students: 5,
    features: [
      "Up to 5 Children",
      "All 636 Coding Adventure Quests",
      "Detailed Cognitive Progress Reports",
      "Priority Support",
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
    const raw = localStorage.getItem("puzzlepro_family_session");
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

export default function FamilySettingsAndBillingPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [orgId, setOrgId] = useState("");
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [wards, setWards] = useState<PlatformUser[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [plans, setPlans] = useState<BillingPlan[]>(FAMILY_FALLBACK_PLANS);
  const [isLoading, setIsLoading] = useState(true);

  const [nameInput, setNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [checkingOutPlanId, setCheckingOutPlanId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      const localAuthed = Boolean(
        getStoredAccessToken() ||
          localStorage.getItem("puzzlepro_family_session") ||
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
          setNameInput(org.name || "");
          setEmailInput(org.contactEmail || org.contact_email || "");
          setPhoneInput(org.contactPhone || org.contact_phone || "");
        }
        setWards(fetchedUsers || []);
        const matchedSub = (subs || []).find((s) => s.organisationId === resolvedOrgId) || null;
        setSubscription(matchedSub);
        const familyPlans = (fetchedPlans || []).filter((p) => {
          const n = String(p.name || "").toUpperCase();
          return n.includes("SOLO") || n.includes("FAMILY");
        });
        if (familyPlans.length > 0) {
          setPlans(familyPlans);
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
    localStorage.removeItem("puzzlepro_family_session");
    localStorage.removeItem("puzzlepro_admin_session");
    localStorage.removeItem("puzzlepro_school_session");
    sessionStorage.removeItem("puzzlepro_student_user");
    router.replace("/controls");
  };

  const familyName = organisation?.name || "Family Workspace";
  const seatLimit = subscription?.seats || 5;
  const seatPct = seatLimit > 0 ? Math.min(100, Math.round((wards.length / seatLimit) * 100)) : 0;

  const menuItems: DashboardMenuItem[] = useMemo(
    () => [
      {
        key: "families",
        label: "Dashboard",
        icon: <IconLayoutDashboard className="w-6 h-6" />,
        href: orgId ? `/families?orgId=${orgId}` : "/families",
      },
      {
        key: "codes",
        label: "Children & Codes",
        icon: <IconKey className="w-6 h-6" />,
        href: orgId ? `/families/children?orgId=${orgId}` : "/families/children",
      },
      {
        key: "settings",
        label: "Settings & Billing",
        icon: <IconSettings className="w-6 h-6" />,
        href: orgId ? `/families/settings?orgId=${orgId}` : "/families/settings",
      },
    ],
    [orgId]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organisation) return;
    setIsSaving(true);
    setNotice(null);
    try {
      const ok = await updateOrgProfile({
        id: organisation.id,
        name: nameInput.trim() || organisation.name,
        domain: organisation.domain || "",
        contactEmail: emailInput.trim(),
        contactPhone: phoneInput.trim(),
        logoUrl: organisation.logoUrl || "/logo.png",
      });
      if (ok) {
        setOrganisation({
          ...organisation,
          name: nameInput.trim() || organisation.name,
          contactEmail: emailInput.trim(),
          contactPhone: phoneInput.trim(),
        });
        setNotice({ type: "success", text: "Family workspace profile saved." });
      } else {
        setNotice({ type: "error", text: "Failed to save family profile." });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubscribe = async (plan: BillingPlan) => {
    const accessToken = getStoredAccessToken();
    if (!accessToken) {
      router.push("/onboard/parent");
      return;
    }
    setCheckingOutPlanId(plan.id);
    setNotice(null);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "https://games.resultspro.ng";
      const callbackUrl = `${origin}/families/settings${orgId ? `?orgId=${encodeURIComponent(orgId)}` : ""}`;
      const res = await initializePlanCheckout(plan.id, callbackUrl, accessToken);
      if (res.authorizationUrl) {
        window.location.href = res.authorizationUrl;
        return;
      }
      setNotice({
        type: "error",
        text: res.error || "Live Paystack checkout unavailable for this plan ID. Use /onboard/parent.",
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
      portalName="Guardian"
      portalSubtitle={familyName}
      userName={familyName}
      userEmail={`${wards.length} Linked ${wards.length === 1 ? "Child" : "Children"}`}
      userAvatar="/images/character5.jpg"
      orgId={orgId}
      menuItems={menuItems}
      activeMenuKey="settings"
      onLogout={handleLogout}
    >
      <MotionRise>
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Settings &amp; Billing</h1>
            <p className="text-sm text-gray-500 mt-1">
              Manage your family coding plan, child seats, and guardian contact details.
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
              href={orgId ? `/families?orgId=${orgId}` : "/families"}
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
            {notice.type === "success" ? <IconCheck className="w-4 h-4" /> : <IconAlertCircle className="w-4 h-4" />}
            <span>{notice.text}</span>
          </div>
        )}

        {isLoading ? (
          <div className="bg-white rounded-[1.5rem] p-10 border border-gray-100 text-center text-sm text-gray-400">
            Loading family settings...
          </div>
        ) : !organisation ? (
          <div className="bg-white rounded-[1.5rem] p-10 border border-gray-100 text-center text-sm text-gray-500">
            No family workspace selected. Sign in via <Link href="/controls" className="text-blue-600 underline">/controls</Link>.
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <IconCreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">Family Plan &amp; Child Seats</h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Current tier, linked children quota, and plan upgrades.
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Active Plan</span>
                  <div className="text-lg font-bold text-slate-900 mt-1">{subscription?.planName || "FAMILY"}</div>
                  <div className="text-xs text-emerald-700 font-semibold mt-1">
                    {subscription?.status ? subscription.status.toUpperCase() : "ACTIVE"}
                    {subscription?.renewalDate ? ` • Renews ${subscription.renewalDate}` : ""}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Child Seats Used</span>
                  <div className="text-lg font-bold text-slate-900 mt-1">
                    {wards.length} / {seatLimit}
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full mt-2 overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${seatPct}%` }} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {plans.map((plan) => {
                  const price = billingCycle === "annual" ? plan.annual_price : plan.monthly_price;
                  const currency = plan.currency || "₦";
                  const feats = normalizeFeatures(plan.features);
                  return (
                    <div key={plan.id} className="p-5 rounded-2xl border border-gray-200 flex flex-col justify-between gap-4">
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
                        <span>{checkingOutPlanId === plan.id ? "Redirecting..." : `Choose ${plan.name}`}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                  <IconUsers className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Guardian Profile</h2>
                  <p className="text-xs text-gray-500">Update family name and contact details.</p>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Family Name</label>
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
                    disabled={isSaving}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? "Saving..." : "Save Family Profile"}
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

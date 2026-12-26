"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { fetchBillingPlans, type BillingPlan } from "@/services/api";
import { IconCheck, IconSparkles, IconArrowRight } from "@tabler/icons-react";

const CANONICAL_PLANS: Array<BillingPlan & { cta: string; href: string; highlight?: boolean }> = [
  {
    id: "puzzlepro-solo",
    name: "SOLO",
    monthly_price: 1500,
    annual_price: 16500,
    currency: "₦",
    features: [
      "1 Student Account",
      "636 Progressive Coding Quests",
      "Blockly, HTML, CSS, JavaScript & Python",
      "Basic XP & Milestone Tracking",
    ],
    cta: "Start Solo",
    href: "/onboard/parent",
  },
  {
    id: "puzzlepro-family",
    name: "FAMILY",
    monthly_price: 3000,
    annual_price: 33000,
    currency: "₦",
    features: [
      "Up to 5 Children",
      "All 636 Coding Adventure Quests",
      "Detailed Cognitive Progress Reports",
      "Priority Support",
    ],
    cta: "Get Family Plan",
    href: "/onboard/parent",
    highlight: true,
  },
  {
    id: "puzzlepro-school-starter",
    name: "SCHOOL STARTER",
    monthly_price: 10000,
    annual_price: 110000,
    currency: "₦",
    features: [
      "Up to 500 Students",
      "Educator Portal & Class Rosters",
      "Passwordless 8-Digit Student Access Codes",
      "White-Label iFrame Embed for School Portal",
      "Ad-Free Student Coding Studio",
    ],
    cta: "Start with Starter",
    href: "/onboard/school",
  },
  {
    id: "puzzlepro-school-pro",
    name: "SCHOOL PRO",
    monthly_price: 25000,
    annual_price: 275000,
    currency: "₦",
    features: [
      "Unlimited Students",
      "Inter-House & Inter-School Coding Leagues",
      "White-Label iFrame Embed for School Portal",
      "Ad-Free Student Coding Studio",
      "Dedicated Support",
    ],
    cta: "Get School PRO",
    href: "/onboard/school",
  },
];

function parseFeatures(raw: string[] | string | undefined): string[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      if (Array.isArray(p)) return p.map(String);
    } catch {}
    return raw.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export default function PuzzleProPricingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [plans, setPlans] = useState(CANONICAL_PLANS);

  useEffect(() => {
    fetchBillingPlans("PuzzlePRO").then((live) => {
      if (!live || live.length === 0) return;
      setPlans((prev) =>
        prev.map((card) => {
          const match = live.find((l) => l.name?.toUpperCase() === card.name.toUpperCase());
          if (!match) return card;
          const liveFeats = parseFeatures(match.features);
          return {
            ...card,
            id: match.id || card.id,
            monthly_price: Number(match.monthly_price || card.monthly_price),
            annual_price: Number(match.annual_price || card.annual_price),
            features: liveFeats.length > 0 ? liveFeats : card.features,
          };
        })
      );
    });
  }, []);

  return (
    <main className="public-page min-h-screen bg-light flex flex-col" style={{ background: "var(--color-nets-light)" }}>
      <SiteHeader />

      <section
        className="bg-navy text-white relative overflow-hidden"
        style={{ background: "var(--color-nets-navy-dark)", paddingTop: "8.5rem", paddingBottom: "4.5rem", marginTop: "-72px" }}
      >
        <div className="container-nets text-center max-w-3xl mx-auto space-y-4">
          <div className="overline-dark justify-center">Simple, Transparent Plans</div>
          <h1 className="text-4xl sm:text-5xl fw-300 text-white">
            PuzzlePRO <strong className="fw-700" style={{ color: "var(--color-nets-red)" }}>Pricing</strong>
          </h1>
          <p className="text-body-lg text-white/75">
            For solo learners, families, and schools embedding ad-free gamified coding directly into their portal.
          </p>

          <div className="inline-flex items-center bg-white/10 border border-white/15 p-1 rounded-full mt-4">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`px-5 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                billingCycle === "monthly" ? "bg-white text-slate-950" : "text-white/80"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("annual")}
              className={`px-5 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                billingCycle === "annual" ? "bg-white text-slate-950" : "text-white/80"
              }`}
            >
              Annual (Save 1 Month)
            </button>
          </div>
        </div>
      </section>

      <section className="section-py bg-white flex-1">
        <div className="container-nets">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {plans.map((plan) => {
              const price = billingCycle === "annual" ? plan.annual_price : plan.monthly_price;
              const feats = parseFeatures(plan.features);
              return (
                <div
                  key={plan.id}
                  className={`nets-card p-6 sm:p-7 flex flex-col justify-between gap-6 ${
                    plan.highlight ? "border-2 border-[#1A1FA8] shadow-lg" : ""
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-navy">{plan.name}</span>
                      {plan.highlight && (
                        <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 inline-flex items-center gap-1">
                          <IconSparkles className="w-3 h-3" /> Popular
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-3xl font-bold text-gray-900">
                        {plan.currency || "₦"}
                        {Number(price).toLocaleString()}
                      </span>
                      <span className="text-xs text-muted ml-1">
                        / {billingCycle === "annual" ? "year" : "month"}
                      </span>
                    </div>
                    <ul className="space-y-2.5 pt-3 border-t border-gray-100">
                      {feats.map((f) => (
                        <li key={f} className="text-xs text-gray-700 flex items-start gap-2">
                          <IconCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={plan.href}
                    className={`btn w-full justify-center ${plan.highlight ? "btn-red" : "btn-navy"}`}
                  >
                    <span>{plan.cta}</span>
                    <IconArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

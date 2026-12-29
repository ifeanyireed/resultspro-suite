"use client";

import { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  IconCheck as Check,
  IconShieldCheck as ShieldCheck,
  IconBolt as Zap,
  IconSchool as School,
  IconBuildingSkyscraper as Building2,
  IconTicket as Ticket,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";

export default function PricingPage() {
  const [isAnnual, setIsAnnual] = useState(false);

  const tiers = [
    {
      name: "Free 500 (Single Campus)",
      price: "₦0",
      period: "up to 500 students · 1 campus",
      description: "Free forever for single-campus schools up to 500 active students.",
      features: [
        "Up to 500 active student result records",
        "Single campus (1 branch)",
        "Deterministic broadsheet computation",
        "Standard Nigerian report card templates",
        "100 monthly AI credits per tenant",
        "Scratch cards purchased separately (0 free PINs)",
      ],
      buttonText: "Get Started Free",
      buttonHref: "/onboard/school",
      highlight: false,
      icon: <Zap className="w-6 h-6 text-[#146ef5]" />,
      bg: "bg-blue-50",
    },
    {
      name: "Scratch Card Pass",
      price: "₦500",
      period: "per student PIN / term",
      description: "Always paid separately — parent PIN purchases can fund 100% of your school's portal.",
      features: [
        "No free PINs included in any tier",
        "Printable & SMS scratch card batches",
        "Configurable school markup per card",
        "Up to 5 parent verifications per PIN",
        "AI Parent Result Interpreter included",
        "Real-time batch usage telemetry",
      ],
      buttonText: "Order Scratch Cards",
      buttonHref: "/dashboard/scratch-cards",
      highlight: false,
      icon: <Ticket className="w-6 h-6 text-rose-500" />,
      bg: "bg-rose-50",
    },
    {
      name: "Scale Campus (>500 Students)",
      price: isAnnual ? "₦150,000" : "₦60,000",
      period: isAnnual ? "501–2,000 students / yr" : "501–2,000 students / term",
      description: "For growing single-campus K-12 schools exceeding 500 active students.",
      features: [
        "501–2,000 active students (1 campus)",
        "1,000 monthly AI credits per tenant",
        "AI Marksheet OCR & Voice Score Entry",
        "Pre-Publication AI Result Auditor",
        "AI Teacher & Principal Remarks Studio",
        "Custom school crest & digital signatures",
        "Scratch cards purchased separately",
      ],
      buttonText: "Upgrade Student Capacity",
      buttonHref: "/onboard/school",
      highlight: true,
      icon: <School className="w-6 h-6 text-emerald-600" />,
      bg: "bg-emerald-50",
    },
    {
      name: "Multi-Campus Network",
      price: isAnnual ? "₦420,000" : "₦165,000",
      period: isAnnual ? "multi-campus / yr" : "multi-campus / term",
      description: "Premium tier for multi-branch school groups and state educational institutions.",
      features: [
        "Unlimited students & multiple campuses",
        "5,000 monthly AI credits per tenant",
        "Multi-Campus Performance Intelligence",
        "Cross-branch subject & cohort rollup",
        "Custom subdomain (school.resultspro.ng)",
        "Dedicated onboarding account manager",
      ],
      buttonText: "Contact Sales",
      buttonHref: "/contact",
      highlight: false,
      icon: <Building2 className="w-6 h-6 text-amber-600" />,
      bg: "bg-amber-50",
    },
  ];

  return (
    <main className="min-h-screen bg-light flex flex-col" style={{ background: "var(--color-nets-light)" }}>
      <Navbar />

      {/* Navy Hero Section */}
      <section
        className="bg-navy text-white relative overflow-hidden"
        style={{
          background: "var(--color-nets-navy-dark)",
          paddingTop: "10rem",
          paddingBottom: "6rem",
          marginTop: "-72px",
        }}
      >
        <div aria-hidden className="absolute inset-0 z-0 opacity-20">
          <img src="/photo07.jpeg" alt="" className="w-full h-full object-cover" />
        </div>
        <div
          aria-hidden
          className="absolute inset-0 z-0"
          style={{
            background:
              "linear-gradient(105deg, rgba(13,16,96,0.96) 0%, rgba(13,16,96,0.82) 55%, rgba(13,16,96,0.65) 100%)",
          }}
        />
        <div className="container-nets relative z-10 text-center">
          <MotionRise className="max-w-3xl mx-auto">
            <div className="overline-dark justify-center" style={{ marginBottom: "1.25rem" }}>
              Transparent Pricing
            </div>
            <h1 className="text-4xl md:text-6xl font-bold font-display text-white mb-6">
              Invest in <span style={{ color: "var(--color-nets-red)" }}>Academic Excellence</span>
            </h1>
            <p className="text-lg text-white/75 max-w-2xl mx-auto mb-10">
              Choose the plan that fits your school&apos;s result cycle. From single-campus schools and self-funding
              scratch card batches to multi-campus networks.
            </p>

            {/* Billing Toggle */}
            <div className="flex items-center justify-center gap-4">
              <span className={cn("text-sm font-bold transition-colors", !isAnnual ? "text-white" : "text-white/60")}>
                Termly
              </span>
              <button
                type="button"
                onClick={() => setIsAnnual(!isAnnual)}
                className="w-16 h-8 rounded-full bg-white/10 border border-white/20 p-1 relative transition-all cursor-pointer"
              >
                <div
                  className={cn(
                    "w-6 h-6 rounded-full bg-[#FBBC04] shadow-lg transition-all duration-300",
                    isAnnual ? "translate-x-8" : "translate-x-0"
                  )}
                />
              </button>
              <div className="flex items-center gap-2">
                <span className={cn("text-sm font-bold transition-colors", isAnnual ? "text-white" : "text-white/60")}>
                  Annual
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FBBC04] text-[#0D1060] text-[10px] font-black uppercase tracking-widest">
                  Save 20%
                </span>
              </div>
            </div>
          </MotionRise>
        </div>
      </section>

      {/* White Section: Tiers Grid */}
      <section className="section-py bg-white border-b border-gray-200 flex-1">
        <div className="container-nets">
          <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {tiers.map((tier, i) => (
              <MotionRise
                key={i}
                delay={i * 0.08}
                className={cn(
                  "relative p-8 rounded-2xl border flex flex-col transition-all duration-300 bg-white",
                  tier.highlight
                    ? "border-2 border-[#0D1060] shadow-xl lg:scale-105 z-10"
                    : "border-gray-200 shadow-sm hover:shadow-md"
                )}
              >
                {tier.highlight && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#FBBC04] text-[#0D1060] text-[10px] font-black px-4 py-1 rounded-full uppercase tracking-widest shadow-sm">
                    Most Popular
                  </div>
                )}

                <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-6", tier.bg)}>
                  {tier.icon}
                </div>

                <h3 className="text-xl font-bold text-gray-900 mb-2 font-display">{tier.name}</h3>
                <p className="text-xs text-gray-500 mb-8 min-h-[40px] leading-relaxed">{tier.description}</p>

                <div className="mb-8">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-bold text-gray-900">{tier.price}</span>
                    <span className="text-[10px] text-gray-500 font-black uppercase tracking-widest">
                      {tier.period}
                    </span>
                  </div>
                </div>

                <div className="space-y-4 mb-10 flex-1 border-t border-gray-100 pt-6">
                  {tier.features.map((feature, fIndex) => (
                    <div key={fIndex} className="flex items-start gap-3 text-xs text-gray-600">
                      <div className="w-5 h-5 rounded-full bg-emerald-50 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3 h-3 text-emerald-600" />
                      </div>
                      <span className="leading-relaxed font-medium">{feature}</span>
                    </div>
                  ))}
                </div>

                <Link href={tier.buttonHref} className="block no-underline">
                  <Button
                    className={cn(
                      "w-full h-12 rounded-xl font-bold text-sm transition-all cursor-pointer",
                      tier.highlight
                        ? "bg-[#FBBC04] hover:bg-[#E5A800] text-[#0D1060] shadow-md"
                        : "bg-[#0D1060] hover:bg-[#1A1FA8] text-white"
                    )}
                  >
                    {tier.buttonText}
                  </Button>
                </Link>
              </MotionRise>
            ))}
          </MotionStagger>

          {/* Guarantee Section on Light Surface (Identical to ClassroomPRO) */}
          <MotionRise className="mt-20 bg-light border border-gray-200 rounded-2xl p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="flex items-center gap-6">
              <div className="w-16 h-16 rounded-2xl bg-white border border-gray-200 shadow-sm flex items-center justify-center text-[#146ef5] shrink-0">
                <ShieldCheck className="w-9 h-9" />
              </div>
              <div>
                <h4 className="text-2xl font-bold text-gray-900 font-display mb-1">Safe and Secure Payments</h4>
                <p className="text-gray-600 text-sm">
                  All school subscriptions and scratch card batch transactions are encrypted and processed securely via
                  our secure payment gateway.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <img
                src="/photo02.jpeg"
                alt="ResultsPRO Partner Schools"
                className="w-28 h-16 object-cover rounded-lg border border-gray-200 shadow-sm"
              />
              <div className="text-xs text-gray-500 font-semibold">
                Trusted by 140+
                <br />
                Partner Schools
              </div>
            </div>
          </MotionRise>
        </div>
      </section>

      <Footer />
    </main>
  );
}

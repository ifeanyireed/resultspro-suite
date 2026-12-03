"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  IconArrowRight,
  IconCheck,
  IconFileSpreadsheet,
  IconPhoto,
  IconPresentationAnalytics,
  IconScan,
  IconShieldCheck,
} from "@tabler/icons-react";

export interface DemoScreenshotFrameProps {
  label: string;
  caption: string;
  routeHint: string;
  fileHint: string;
  src?: string;
  aspectClass?: string;
  liveHref?: string;
  liveLabel?: string;
  compact?: boolean;
}

/**
 * Reusable browser-framed screenshot/demo slot.
 * Pass `src="/demos/your-screenshot.png"` once screenshots are captured to swap the placeholder cleanly.
 */
export function DemoScreenshotFrame({
  label,
  caption,
  routeHint,
  fileHint,
  src,
  aspectClass = "aspect-[16/10]",
  liveHref,
  liveLabel = "Open Live Module",
  compact = false,
}: DemoScreenshotFrameProps) {
  return (
    <div
      className="rounded-md border border-gray-200 bg-white overflow-hidden"
      style={{ boxShadow: "var(--shadow-card-lg)" }}
    >
      {/* Browser chrome */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-slate-50 border-b border-gray-200">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
        </div>
        <div className="flex-1 max-w-sm mx-auto px-3 py-1 rounded bg-white border border-gray-200 text-[11px] font-medium text-gray-500 truncate text-center">
          {routeHint}
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 shrink-0 hidden sm:inline">
          Demo Preview
        </span>
      </div>

      {/* Screenshot / Demo Placeholder Canvas */}
      <div className={`relative w-full ${aspectClass} bg-slate-50 overflow-hidden`}>
        {src ? (
          <img
            src={src}
            alt={label}
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center text-center p-6"
            style={{
              backgroundImage:
                "radial-gradient(rgba(26, 31, 168, 0.08) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          >
            <div
              className={`w-full h-full rounded border-2 border-dashed border-slate-300/90 bg-white/80 backdrop-blur-[2px] flex flex-col items-center justify-center ${
                compact ? "p-4 gap-2" : "p-6 md:p-10 gap-3.5"
              }`}
            >
              <div
                className={`${
                  compact ? "w-10 h-10" : "w-14 h-14"
                } rounded-lg flex items-center justify-center`}
                style={{
                  background: "var(--color-nets-navy-10)",
                  color: "var(--color-nets-navy)",
                }}
              >
                <IconPhoto className={compact ? "w-5 h-5" : "w-7 h-7"} />
              </div>

              <div className="space-y-1 max-w-md">
                <div className="text-[11px] font-bold uppercase tracking-widest text-amber-600">
                  Screenshot / Interactive Demo Slot
                </div>
                <h4
                  className={`${
                    compact ? "text-sm" : "text-base md:text-lg"
                  } font-semibold text-gray-900`}
                >
                  {label}
                </h4>
                <p
                  className={`${
                    compact ? "text-xs line-clamp-2" : "text-xs md:text-sm"
                  } text-gray-500 leading-relaxed`}
                >
                  {caption}
                </p>
              </div>

              {!compact && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <span className="text-[11px] font-mono text-gray-500 bg-slate-100 border border-gray-200 px-2.5 py-1 rounded">
                    {fileHint}
                  </span>
                  {liveHref && (
                    <Link
                      href={liveHref}
                      className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                      style={{ color: "var(--color-nets-navy)" }}
                    >
                      {liveLabel} <IconArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const DEMO_TABS = [
  {
    id: "ocr",
    shortLabel: "Marksheet OCR",
    icon: IconScan,
    eyebrow: "Score Entry Without the Bottleneck",
    title: "Snap Handwritten Marksheets. Reconcile in Seconds.",
    description:
      "Teachers photograph multi-page handwritten score sheets or upload Excel/CSV registers. ResultsPRO extracts CA1, CA2, and Exam scores, fuzzy-matches every student name to your official class roster, and requires explicit teacher sign-off before saving.",
    bullets: [
      "Supports handwritten paper registers, spreadsheets, and voice entry",
      "Confidence scoring highlights uncertain rows for quick human review",
      "Eliminates manual re-typing and transcription errors at term end",
    ],
    href: "/dashboard/teacher",
    ctaLabel: "Try Marksheet OCR",
    demo: {
      label: "AI Handwritten Marksheet OCR & Roster Matching Console",
      caption:
        "Place screenshot showing an uploaded handwritten score sheet side-by-side with extracted CA/Exam columns and matched student roster rows.",
      routeHint: "app.resultspro.ng/dashboard/teacher",
      fileHint: "public/demos/marksheet-ocr.png",
    },
  },
  {
    id: "auditor",
    shortLabel: "AI Result Auditor",
    icon: IconShieldCheck,
    eyebrow: "Zero Embarrassing Report-Card Mistakes",
    title: "Catch Grading Anomalies Before Parents Ever See Them.",
    description:
      "Before a single report card is printed or published online, the Pre-Publication AI Auditor scans every class arm for missing CA scores, duplicate students, over-maximum entries, attendance conflicts, and sudden >25% score swings.",
    bullets: [
      "Flags incomplete teacher submissions by subject and class arm",
      "Cross-checks historical term trends to spot unexpected drops or spikes",
      "100% deterministic calculation of totals, averages, grades, and positions",
    ],
    href: "/dashboard/admin/audit",
    ctaLabel: "Explore Result Auditor",
    demo: {
      label: "Pre-Publication AI Result Auditor & Anomaly Queue",
      caption:
        "Place screenshot showing flagged score anomalies, missing CA alerts, severity badges, and one-click teacher resolution controls.",
      routeHint: "app.resultspro.ng/dashboard/admin/audit",
      fileHint: "public/demos/result-auditor.png",
    },
  },
  {
    id: "broadsheet",
    shortLabel: "Broadsheets & Remarks",
    icon: IconFileSpreadsheet,
    eyebrow: "White-Label Nigerian Report Cards",
    title: "Branded Broadsheets & Personalized AI Remarks in Minutes.",
    description:
      "Generate print-ready A4 report cards with your school crest, A1–F9 or custom grading scales, affective & psychomotor ratings, and digital Principal/Form-Teacher signatures—paired with individualized remarks written in 4 configurable tones.",
    bullets: [
      "Master class broadsheets & 3rd-term cumulative promotion tables",
      "AI Teacher & Principal Remarks in Encouraging, Corrective, Developmental, or Celebratory tones",
      "One-click batch export to PDF, Excel, or CSV",
    ],
    href: "/dashboard/broadsheet",
    ctaLabel: "Preview Broadsheet & Remarks",
    demo: {
      label: "Official Broadsheet & Branded A4 Student Report Card",
      caption:
        "Place screenshot showing the official school report card with crest, subject breakdown, affective/psychomotor domains, signatures, and AI remarks.",
      routeHint: "app.resultspro.ng/dashboard/broadsheet",
      fileHint: "public/demos/branded-report-card.png",
    },
  },
  {
    id: "intelligence",
    shortLabel: "Multi-Campus & Parent AI",
    icon: IconPresentationAnalytics,
    eyebrow: "From Static Grades to Actionable Growth",
    title: "Executive Campus Analytics & Plain-Language Parent Insights.",
    description:
      "Give proprietors a real-time view across every campus branch while delivering every parent a clear, jargon-free AI breakdown of their child’s strengths, weak topics, and recommended ClassroomPRO revision packs.",
    bullets: [
      "Benchmark subject averages and submission readiness across branches",
      "Ask natural-language executive questions backed by verified school data",
      "Turn termly dips into targeted home study plans parents can act on",
    ],
    href: "/dashboard/admin",
    ctaLabel: "View Executive Intelligence",
    demo: {
      label: "Multi-Campus Performance Intelligence & Parent AI Interpreter",
      caption:
        "Place screenshot showing cross-campus performance charts, AI executive Q&A, or the Parent Result Interpretation view.",
      routeHint: "app.resultspro.ng/dashboard/admin",
      fileHint: "public/demos/campus-intelligence.png",
    },
  },
];

export default function ProductShowcase() {
  const [activeId, setActiveId] = useState(DEMO_TABS[0].id);
  const activeTab = DEMO_TABS.find((t) => t.id === activeId) || DEMO_TABS[0];

  return (
    <section id="product-tour" className="section-py bg-white border-b border-gray-200">
      <div className="container-nets">
        <div className="max-w-3xl mb-10">
          <div className="overline mb-4">Product Tour &amp; Live Demos</div>
          <h2 className="text-d3 fw-300 text-gray-900 mb-4">
            See How ResultsPRO Runs Your Entire Result Cycle.
          </h2>
          <p className="text-body-lg text-muted">
            Walk through the four stages every school completes each term—from digitizing paper marksheets to publishing parent-ready report cards.
          </p>
        </div>

        {/* Interactive Tab Selector */}
        <div
          role="tablist"
          aria-label="ResultsPRO workflow demonstrations"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-10"
        >
          {DEMO_TABS.map((tab, index) => {
            const TabIcon = tab.icon;
            const isActive = tab.id === activeId;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveId(tab.id)}
                className={`flex items-center gap-3 p-4 rounded-sm border text-left transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#0D1060] text-white border-[#0D1060] shadow-md"
                    : "bg-slate-50 text-gray-700 border-gray-200 hover:bg-white hover:border-gray-300"
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-sm flex items-center justify-center shrink-0 ${
                    isActive ? "bg-white/10 text-[#FBBC04]" : "bg-white text-[#1A1FA8] border border-gray-200"
                  }`}
                >
                  <TabIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div
                    className={`text-[10px] font-bold uppercase tracking-widest ${
                      isActive ? "text-[#FBBC04]" : "text-gray-400"
                    }`}
                  >
                    Step 0{index + 1}
                  </div>
                  <div className="text-sm font-semibold truncate">{tab.shortLabel}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Tab Content + Screenshot Slot */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-6">
            <div className="text-xs font-bold uppercase tracking-widest text-[#1A1FA8]">
              {activeTab.eyebrow}
            </div>
            <h3 className="text-d4 fw-400 text-gray-900">{activeTab.title}</h3>
            <p className="text-body-md text-muted">{activeTab.description}</p>

            <ul className="space-y-3 pt-1">
              {activeTab.bullets.map((bullet, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-gray-700">
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                    style={{
                      background: "var(--color-nets-red-10)",
                      color: "#B45309",
                    }}
                  >
                    <IconCheck className="w-3.5 h-3.5" />
                  </span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div className="pt-2 flex flex-wrap gap-3">
              <Link href={activeTab.href} className="btn btn-navy">
                {activeTab.ctaLabel} <IconArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/onboard/school"
                className="btn bg-slate-100 text-gray-900 hover:bg-slate-200"
              >
                Onboard Your School
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <DemoScreenshotFrame
              label={activeTab.demo.label}
              caption={activeTab.demo.caption}
              routeHint={activeTab.demo.routeHint}
              fileHint={activeTab.demo.fileHint}
              liveHref={activeTab.href}
              liveLabel={activeTab.ctaLabel}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

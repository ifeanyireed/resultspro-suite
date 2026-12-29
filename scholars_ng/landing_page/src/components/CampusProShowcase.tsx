"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  IconArrowRight,
  IconBuildingCommunity,
  IconCash,
  IconCheck,
  IconMessage2,
  IconMicrophone,
  IconPhoto,
  IconUsers,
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

const CAMPUSPRO_SCREENS = [
  {
    id: "command",
    shortLabel: "Command Center",
    icon: IconBuildingCommunity,
    eyebrow: "21-Module System of Record ERP",
    title: "Multi-Campus Governance & Academic Setup in One View.",
    description:
      "Configure campuses, academic sessions, terms, and class arms from a single institutional command center—keeping Ikeja, Lekki, and Abuja branches isolated yet centrally visible.",
    bullets: [
      "Multi-campus isolation with unified executive KPIs and readiness telemetry",
      "Session, term, class arm, and subject allocation synced across all 5 apps",
      "Real-time oversight of Admissions, Hostel, Clinic, Library & Security",
    ],
    href: "/admin/campus-os",
    ctaLabel: "Open Command Center",
    demo: {
      label: "CampusPRO Multi-Campus OS & Module Directory",
      caption:
        "Place screenshot of /admin/campus-os showing the 21-module CampusPRO grid, active session/term controls, and campus switcher.",
      routeHint: "portal.scholars.ng/admin/campus-os",
      fileHint: "public/demos/campuspro-command.png",
    },
  },
  {
    id: "rosters",
    shortLabel: "Rosters & Attendance",
    icon: IconUsers,
    eyebrow: "Unified Student, Staff & Parent Identity",
    title: "One Roster. Biometric Gates & Daily Roll-Call Synced.",
    description:
      "Manage students, parents, and teaching staff in one canonical directory—automatically provisioning credentials across ResultsPRO, ClassroomPRO, TutorsPRO, and PuzzlePRO.",
    bullets: [
      "Bulk CSV/Excel student & parent onboarding with instant family linking",
      "Daily class roll-call and biometric gate check-in/out parent alerts",
      "Staff HR profiles, teaching assignments, and role-based permissions",
    ],
    href: "/admin/campus-os/students",
    ctaLabel: "Explore Rosters & Attendance",
    demo: {
      label: "Student Roster, Parent Linking & Attendance Console",
      caption:
        "Place screenshot of /admin/campus-os/students or /attendance showing class arm filters, student profiles, and daily attendance status.",
      routeHint: "portal.scholars.ng/admin/campus-os/students",
      fileHint: "public/demos/campuspro-rosters.png",
    },
  },
  {
    id: "bursary",
    shortLabel: "Bursary & Payroll",
    icon: IconCash,
    eyebrow: "Automated Fee Collection & Settlement",
    title: "Termly Invoicing, Instant Settlement & Staff Payroll.",
    description:
      "Eliminate manual ledger reconciliation. Issue itemized termly fee invoices per class or campus, collect online and bank-transfer payments seamlessly, and run monthly staff payroll.",
    bullets: [
      "Automated tuition, bus, hostel & excursion invoicing with receipt PDFs",
      "Direct automated settlement into your school’s bank account",
      "Fee defaulter tracking, installment plans, and staff salary schedules",
    ],
    href: "/admin/campus-os/financials",
    ctaLabel: "Preview Bursary & Financials",
    demo: {
      label: "CampusPRO Bursary Ledger & Payment Reconciliation",
      caption:
        "Place screenshot of /admin/campus-os/financials showing termly fee collection progress, outstanding balances, and online payment transactions.",
      routeHint: "portal.scholars.ng/admin/campus-os/financials",
      fileHint: "public/demos/campuspro-bursary.png",
    },
  },
  {
    id: "messaging",
    shortLabel: "Unified Messaging",
    icon: IconMessage2,
    eyebrow: "Zero-Noise School Communication",
    title: "Notices, Circulars & Parent Broadcasts That Actually Land.",
    description:
      "Replace scattered WhatsApp groups with structured, auditable school communication—delivering termly circulars, fee reminders, and attendance alerts by campus, class, or individual family.",
    bullets: [
      "Targeted broadcasts by campus, class arm, or parent/staff group",
      "Multi-channel delivery across In-App, Email, and SMS/WhatsApp",
      "Read receipts and archived school notices for compliance",
    ],
    href: "/admin/campus-os/messaging",
    ctaLabel: "View Messaging Hub",
    demo: {
      label: "CampusPRO Unified Messaging & Circulars Console",
      caption:
        "Place screenshot of /admin/campus-os/messaging showing targeted parent circulars, delivery status, and notice history.",
      routeHint: "portal.scholars.ng/admin/campus-os/messaging",
      fileHint: "public/demos/campuspro-messaging.png",
    },
  },
  {
    id: "voice-ai",
    shortLabel: "Voice AI Assistants",
    icon: IconMicrophone,
    eyebrow: "24/7 AI Admissions, Parent & Fees Voice Staff",
    title: "Never Miss an Admission Call or Fee Follow-Up Again.",
    description:
      "Deploy AI Admissions, Parent Engagement, Fees & Receivables, and Internal Staff Voice Assistants—connected to live CampusPRO records with NDPC compliance and WAT quiet-hour guardrails.",
    bullets: [
      "Captures admission inquiries and books campus tours via PSTN or WebRTC widget",
      "Verifies parents via 4-digit Pickup PIN before sharing live fee balances & promises",
      "Enforces 08:00–19:00 WAT quiet hours, opt-out registry, and minute wallet caps",
    ],
    href: "/admin/campus-os/voice-ai",
    ctaLabel: "Open Voice AI Console",
    demo: {
      label: "CampusPRO Voice AI Command Center & Live Simulator",
      caption:
        "Place screenshot of /admin/campus-os/voice-ai showing school voice agents, live call simulator, campaigns, and minute wallet.",
      routeHint: "portal.scholars.ng/admin/campus-os/voice-ai",
      fileHint: "public/demos/campuspro-voice-ai.png",
    },
  },
];

export default function CampusProShowcase() {
  const [activeId, setActiveId] = useState(CAMPUSPRO_SCREENS[0].id);
  const activeTab =
    CAMPUSPRO_SCREENS.find((t) => t.id === activeId) || CAMPUSPRO_SCREENS[0];

  return (
    <section
      id="campuspro-tour"
      className="section-py bg-white border-b border-gray-200"
    >
      <div className="container-nets">
        <div className="max-w-3xl mb-10">
          <div className="overline mb-4">CampusPRO Screen Tour &amp; Live Demos</div>
          <h2 className="text-d3 fw-300 text-gray-900 mb-4">
            See How CampusPRO Runs Your Entire School Operations.
          </h2>
          <p className="text-body-lg text-muted">
            Walk through the core institutional screens powering your digital
            campus—from multi-campus governance and student rosters to bursary
            financials and unified messaging.
          </p>
        </div>

        {/* Interactive Tab Selector */}
        <div
          role="tablist"
          aria-label="CampusPRO screen demonstrations"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-10"
        >
          {CAMPUSPRO_SCREENS.map((tab, index) => {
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
                    isActive
                      ? "bg-white/10 text-[#FBBC04]"
                      : "bg-white text-[#1A1FA8] border border-gray-200"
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
                    Screen 0{index + 1}
                  </div>
                  <div className="text-sm font-semibold truncate">
                    {tab.shortLabel}
                  </div>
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
                <li
                  key={idx}
                  className="flex items-start gap-3 text-sm text-gray-700"
                >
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
                href="#pricing"
                className="btn bg-slate-100 text-gray-900 hover:bg-slate-200"
              >
                Deploy Your School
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

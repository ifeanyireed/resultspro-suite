"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  IconArrowRight,
  IconCalendarEvent,
  IconChartBar,
  IconCheck,
  IconPhoto,
  IconSearch,
  IconVideo,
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
    id: "discovery",
    shortLabel: "Tutor Discovery",
    icon: IconSearch,
    eyebrow: "Verified Educators You Can Trust",
    title: "Find Vetted Subject & Exam Specialists in Minutes.",
    description:
      "Filter verified tutors by subject, grade level (Primary, JSS, SSS, University, or Coding), hourly rate, student ratings, and availability. Every tutor completes credential checks and onboarding verification before appearing live.",
    bullets: [
      "Transparent hourly rates, verified badges, and real parent/student reviews",
      "Specialists for Maths, Sciences, English, WAEC, NECO, JAMB, SAT & Coding",
      "Instant booking for single 60-minute sessions or discounted 10-session bundles",
    ],
    href: "/tutors",
    ctaLabel: "Browse Vetted Tutors",
    demo: {
      label: "Vetted Tutor Directory, Filters & Verified Profiles",
      caption:
        "Place screenshot of /tutors showing subject search, verified tutor cards, hourly rates, and star ratings.",
      routeHint: "tutors.resultspro.ng/tutors",
      fileHint: "public/demos/tutor-marketplace.png",
    },
  },
  {
    id: "classroom",
    shortLabel: "Live Classroom",
    icon: IconVideo,
    eyebrow: "Built Specifically for Teaching — Not Generic Video Calls",
    title: "HD Live Video Classroom With Collaborative Whiteboard.",
    description:
      "Teach and learn inside a dedicated virtual classroom featuring crisp video/audio, a real-time interactive whiteboard for equations and diagrams, shared lesson resources, and automatic session recordings for exam revision.",
    bullets: [
      "Real-time collaborative whiteboard for maths workings, graphs, and sketches",
      "Shared resource drawer for past questions, worksheets, and notes",
      "Session recordings students and parents can replay anytime before exams",
    ],
    href: "/tutor/classroom",
    ctaLabel: "Preview Live Classroom",
    demo: {
      label: "Interactive Live Video Classroom & Shared Whiteboard",
      caption:
        "Place screenshot showing the live video room alongside the collaborative whiteboard and resource tools.",
      routeHint: "tutors.resultspro.ng/tutor/classroom",
      fileHint: "public/demos/live-classroom-whiteboard.png",
    },
  },
  {
    id: "scheduling",
    shortLabel: "Bookings & Planner",
    icon: IconCalendarEvent,
    eyebrow: "Effortless Session Coordination",
    title: "Live Calendars, Structured Lesson Plans & Homework.",
    description:
      "Pick open slots directly from your tutor’s live calendar without endless WhatsApp back-and-forth. Tutors organize weekly lesson plans, post follow-up assignments, and manage student booking requests from one clean workspace.",
    bullets: [
      "Automated booking confirmations, calendar sync, and session reminders",
      "Structured lesson planner and post-class homework assignment tracking",
      "Flexible rescheduling built around busy school and family timetables",
    ],
    href: "/tutor/calendar",
    ctaLabel: "Explore Booking Calendar",
    demo: {
      label: "Tutor Live Calendar, Booking Requests & Lesson Planner",
      caption:
        "Place screenshot showing weekly tutor availability slots, confirmed bookings, and lesson plan cards.",
      routeHint: "tutors.resultspro.ng/tutor/calendar",
      fileHint: "public/demos/calendar-lesson-planner.png",
    },
  },
  {
    id: "progress",
    shortLabel: "Progress & Payouts",
    icon: IconChartBar,
    eyebrow: "Measurable Results & Transparent Payments",
    title: "Parent Progress Reports, Secure Wallet & Fast Payouts.",
    description:
      "Parents receive detailed post-session feedback, attendance history, and mastery trends across every booked subject, while tutors track earnings and withdraw directly from their verified payout wallet.",
    bullets: [
      "Parent dashboard with session history, tutor notes, and mastery milestones",
      "Escrow-protected session wallet with transparent Naira pricing",
      "Automated tutor earnings ledger, reviews, and scheduled bank payouts",
    ],
    href: "/parent/progress",
    ctaLabel: "View Parent Progress Hub",
    demo: {
      label: "Parent Progress Tracking, Session Feedback & Earnings Wallet",
      caption:
        "Place screenshot showing the parent progress timeline, tutor feedback reports, or tutor payout wallet.",
      routeHint: "tutors.resultspro.ng/parent/progress",
      fileHint: "public/demos/parent-progress-payouts.png",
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
            See How TutorsPRO Turns 1-on-1 Sessions Into Measurable Gains.
          </h2>
          <p className="text-body-lg text-muted">
            Walk through the complete experience—from finding a vetted specialist to teaching on the live whiteboard and tracking every milestone.
          </p>
        </div>

        {/* Interactive Tab Selector */}
        <div
          role="tablist"
          aria-label="TutorsPRO workflow demonstrations"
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
                href="/signup"
                className="btn bg-slate-100 text-gray-900 hover:bg-slate-200"
              >
                Create Free Account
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

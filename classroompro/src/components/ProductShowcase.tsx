"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  IconArrowRight,
  IconBook2,
  IconCards,
  IconCheck,
  IconClipboardCheck,
  IconPackage,
  IconPhoto,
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
    id: "notes",
    shortLabel: "Notes & Videos",
    icon: IconBook2,
    eyebrow: "Structured Around Every Term's Scheme of Work",
    title: "NERDC Lesson Notes, AI Storybooks & Curated Videos.",
    description:
      "Every subject from Primary 1 to SSS 3 is mapped week-by-week to official Nigerian schemes of work—combining rich illustrated Markdown notes, AI storybooks for younger learners, and topic-linked educational videos in one distraction-free reader.",
    bullets: [
      "Organized cleanly by Level, Class, Subject, Term & Scheme Week (Weeks 1–12)",
      "Offline-cached diagrams and portable illustrations for zero-data reading",
      "Curated topic video lessons with concise transcripts and revision summaries",
    ],
    href: "/dashboard/notes",
    ctaLabel: "Explore Lesson Reader",
    demo: {
      label: "NERDC Weekly Lesson Reader, AI Storybook & Video Hub",
      caption:
        "Place screenshot showing the weekly topic hub with rich Markdown notes, diagrams, and linked educational video panel.",
      routeHint: "classroom.resultspro.ng/dashboard/notes",
      fileHint: "public/demos/nerdc-notes-videos.png",
    },
  },
  {
    id: "flashcards",
    shortLabel: "SRS Flashcards & Quizzes",
    icon: IconCards,
    eyebrow: "Science-Backed Active Recall",
    title: "Spaced-Repetition Flashcards & Weekly Formative Quizzes.",
    description:
      "Move students beyond passive cramming. Leitner/SuperMemo-2 flashcards resurface tough formulas and definitions right before students forget them, while weekly topic quizzes expose learning gaps immediately.",
    bullets: [
      "Adaptive Leitner box scheduling tailored to every learner’s recall speed",
      "Topic-level mastery tracking flags weak concepts long before exam week",
      "XP streaks, pack mastery badges, and class leaderboards keep learners engaged",
    ],
    href: "/dashboard/flashcards",
    ctaLabel: "Try SRS Flashcards",
    demo: {
      label: "Leitner SRS Flashcard Deck & Weekly Topic Quiz Interface",
      caption:
        "Place screenshot showing an active flashcard flip deck alongside Leitner mastery boxes or instant quiz feedback.",
      routeHint: "classroom.resultspro.ng/dashboard/flashcards",
      fileHint: "public/demos/flashcards-quizzes.png",
    },
  },
  {
    id: "studio",
    shortLabel: "Study Pack Studio",
    icon: IconPackage,
    eyebrow: "Built for Teachers, HODs & School Publishers",
    title: "Bundle Complete Schemes of Work Into Offline Study Packs.",
    description:
      "Teachers and school admins assemble Weeks 1–12 notes, videos, flashcard decks, weekly quizzes, timed mock exams, and completion badges inside the Study Pack Creator Studio—offered Free to enrolled classes or Paid for parent purchase.",
    bullets: [
      "Supports NERDC, WAEC, NECO, JAMB, BECE, and British-Nigerian curricula",
      "Creator-controlled Free (₦0) or Paid pricing with perpetual student licenses",
      "One-tap offline download bundles with automatic version updates",
    ],
    href: "/dashboard/teacher/study-packs",
    ctaLabel: "Open Creator Studio",
    demo: {
      label: "Scheme-of-Work Study Pack Creator Studio",
      caption:
        "Place screenshot of StudyPackCreatorStudio showing Weeks 1–12 curriculum spine, 5 modalities, pricing toggle, and badge builder.",
      routeHint: "classroom.resultspro.ng/dashboard/teacher/study-packs",
      fileHint: "public/demos/study-pack-studio.png",
    },
  },
  {
    id: "cbt",
    shortLabel: "CBT & CA Score Sync",
    icon: IconClipboardCheck,
    eyebrow: "From Classroom Practice to Official Broadsheets",
    title: "Timed CBT Assessments With Teacher-Approved Score Sync.",
    description:
      "Run mid-term Continuous Assessments and terminal mock CBT exams online or offline. ClassroomPRO auto-marks objective questions, records multi-year attempt telemetry, and pushes teacher-approved CA1/CA2 scores directly into CampusPRO & ResultsPRO.",
    bullets: [
      "Automated objective marking with teacher review before official publishing",
      "Zero manual copying of CA scores onto paper registers or spreadsheets",
      "Retains multi-year question-level learning-gap history for remedial packs",
    ],
    href: "/dashboard/exams",
    ctaLabel: "Preview CBT Exam Engine",
    demo: {
      label: "Timed CBT Examination & Teacher CA Score Approval Console",
      caption:
        "Place screenshot showing a timed CBT test screen or the teacher score-review & CampusPRO sync confirmation table.",
      routeHint: "classroom.resultspro.ng/dashboard/exams",
      fileHint: "public/demos/cbt-score-sync.png",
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
            See How ClassroomPRO Powers Every Week of the Term.
          </h2>
          <p className="text-body-lg text-muted">
            Explore how students, teachers, and parents move from weekly NERDC lessons to offline study packs, active recall, and synced continuous assessments.
          </p>
        </div>

        {/* Interactive Tab Selector */}
        <div
          role="tablist"
          aria-label="ClassroomPRO workflow demonstrations"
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

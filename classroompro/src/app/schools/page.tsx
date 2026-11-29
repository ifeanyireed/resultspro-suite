"use client";

import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import {
  IconBook,
  IconBrain,
  IconStack2,
  IconVideo,
  IconCertificate,
  IconCloudDownload,
  IconShieldCheck,
  IconCheck,
  IconArrowRight,
} from "@tabler/icons-react";

const SCHOOL_CAPABILITIES = [
  {
    badge: "Curriculum Studio",
    title: "NERDC & WAEC Study Pack Creator",
    desc: "Teachers and HODs bundle weekly scheme-of-work notes, AI storybooks, YouTube video lectures, SRS flashcards, and CBT quizzes into Free or Paid Study Packs.",
    icon: IconStack2,
    href: "/dashboard/teacher/study-packs",
  },
  {
    badge: "Offline-First PWA",
    title: "IndexedDB Offline Learning Sync",
    desc: "Students download complete term Study Packs onto tablets or laptops at school and study offline at home—automatically syncing quiz attempts when back online.",
    icon: IconCloudDownload,
    href: "/dashboard/downloads",
  },
  {
    badge: "AI Assessment",
    title: "AI Quiz & Timed CBT Exam Engine",
    desc: "Generate curriculum-aligned formative quizzes and timed terminal CBT mock exams with automated grading and anti-tab-switch integrity checks.",
    icon: IconCertificate,
    href: "/dashboard/exams",
  },
  {
    badge: "Spaced Repetition",
    title: "Leitner SRS Flashcard Decks",
    desc: "Reinforce formulas, vocabulary, and scientific definitions with smart flashcard decks that adapt to each learner's recall accuracy.",
    icon: IconBrain,
    href: "/dashboard/flashcards",
  },
  {
    badge: "Multimedia Library",
    title: "Structured Notes & Video Lectures",
    desc: "Deliver distraction-free reading and curated video lessons organized by class arm, subject, and academic week.",
    icon: IconVideo,
    href: "/dashboard/videos",
  },
  {
    badge: "Official Score Sync",
    title: "Traceable Continuous Assessment Push",
    desc: "Teachers review and approve continuous assessment (CA 1 & CA 2) scores from ClassroomPRO directly into the school's official academic record.",
    icon: IconShieldCheck,
    href: "/dashboard/admin",
  },
];

export default function ClassroomProSchoolsPage() {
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
              "linear-gradient(105deg, rgba(13,16,96,0.96) 0%, rgba(13,16,96,0.84) 55%, rgba(13,16,96,0.65) 100%)",
          }}
        />

        <div className="container-nets relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <MotionRise className="lg:col-span-7 space-y-6">
              <div className="overline-dark">For Primary &amp; Secondary Schools</div>
              <h1
                className="fw-300 text-white"
                style={{ fontSize: "clamp(2.5rem, 4.2vw, 3.75rem)", lineHeight: 1.1 }}
              >
                Your School&apos;s Complete <br />
                <span className="text-green" style={{ fontWeight: 700 }}>
                  Digital Learning Hub.
                </span>
              </h1>
              <p className="text-body-lg" style={{ color: "rgba(255,255,255,0.78)", maxWidth: "600px" }}>
                Equip your teachers and students with offline-capable NERDC Study Packs, interactive CBT quizzes,
                spaced-repetition flashcards, and automated Continuous Assessment tracking.
              </p>

              <div className="flex flex-wrap gap-4 pt-2">
                <Link href="/onboard/school" className="btn btn-red btn-lg">
                  Register Your School
                </Link>
                <Link href="/dashboard/admin" className="btn btn-outline-white btn-lg">
                  Explore Principal Console
                </Link>
              </div>
            </MotionRise>

            <MotionRise delay={0.12} className="lg:col-span-5">
              <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-6 md:p-8 space-y-4">
                <div className="text-xs font-black uppercase tracking-widest text-green">
                  Included in Every School Tenant
                </div>
                <div className="space-y-3">
                  {[
                    "Isolated school workspace with custom branding",
                    "Principal, Teacher, Parent & Student role portals",
                    "Free & Paid Study Pack Creator Studio for teachers",
                    "Offline PWA player with IndexedDB lesson caching",
                    "Topic-gap analytics & remedial pack assignments",
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm text-white/90 font-medium">
                      <div className="w-5 h-5 rounded-full bg-green/20 text-green flex items-center justify-center shrink-0">
                        <IconCheck className="w-3.5 h-3.5" />
                      </div>
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </MotionRise>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="section-py bg-white border-b border-gray-200 flex-1">
        <div className="container-nets">
          <MotionRise className="max-w-3xl mb-14">
            <div className="overline mb-3">School Capabilities</div>
            <h2 className="text-d3 fw-300 text-gray-900 mb-4">
              Built for Nigerian Classrooms — Online and Offline.
            </h2>
            <p className="text-body-lg text-muted">
              Every module is designed to save teachers preparation time while keeping students engaged across every
              week of the term.
            </p>
          </MotionRise>

          <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {SCHOOL_CAPABILITIES.map((cap, i) => (
              <MotionRise
                key={i}
                delay={i * 0.06}
                className="card p-8 bg-white border border-gray-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#146ef5] flex items-center justify-center">
                      <cap.icon className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] font-black uppercase tracking-widest text-[#146ef5] bg-blue-50 px-3 py-1 rounded-full">
                      {cap.badge}
                    </span>
                  </div>
                  <h3 className="text-xl fw-600 text-gray-900 mb-3">{cap.title}</h3>
                  <p className="text-sm text-muted leading-relaxed mb-6">{cap.desc}</p>
                </div>

                <Link
                  href={cap.href}
                  className="text-xs font-extrabold text-[#146ef5] hover:underline inline-flex items-center gap-1.5"
                >
                  Open Module <IconArrowRight className="w-4 h-4" />
                </Link>
              </MotionRise>
            ))}
          </MotionStagger>
        </div>
      </section>

      {/* Bottom CTA */}
      <section
        className="section-py bg-navy text-white text-center"
        style={{ background: "var(--color-nets-navy-dark)" }}
      >
        <MotionRise className="container-nets max-w-3xl">
          <h2 className="text-d3 fw-300 mb-6 text-white">Ready to Deploy ClassroomPRO at Your School?</h2>
          <p className="text-body-lg text-muted-light mb-10">
            Start with a free school onboarding or compare termly and annual school plans.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/onboard/school" className="btn btn-red btn-lg">
              Onboard Your School
            </Link>
            <Link href="/pricing" className="btn btn-outline-white btn-lg">
              View School Pricing
            </Link>
          </div>
        </MotionRise>
      </section>

      <Footer />
    </main>
  );
}

"use client";

import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import {
  IconChalkboard,
  IconWallet,
  IconCalendarEvent,
  IconShieldCheck,
  IconArrowRight,
  IconCircleCheck,
} from "@tabler/icons-react";

export default function ApplyPage() {
  const benefits = [
    {
      title: "Set Your Own Schedule & Rates",
      desc: "Teach when it suits you. Publish your live availability and set competitive hourly rates for 1-on-1 or exam-prep sessions.",
      icon: IconCalendarEvent,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "Built-In HD Classroom & Whiteboard",
      desc: "No third-party meeting links needed. Teach inside our interactive virtual classroom with shared whiteboards, resources, and session replays.",
      icon: IconChalkboard,
      color: "text-purple-600",
      bg: "bg-purple-50",
    },
    {
      title: "Guaranteed Escrow Payouts",
      desc: "Every booked session is funded upfront into escrow. Track your earnings transparently and receive reliable payouts directly to your bank.",
      icon: IconWallet,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      title: "Verified Educator Badge",
      desc: "Stand out to parents and partner schools across Nigeria with our 5-step credential verification and verified student review system.",
      icon: IconShieldCheck,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
  ];

  const steps = [
    "Create your educator profile & select your subjects",
    "Upload academic credentials & identity verification",
    "Complete a short subject & pedagogy review",
    "Go live on the TutorsPRO directory and start teaching",
  ];

  return (
    <main className="min-h-screen bg-light flex flex-col" style={{ background: "var(--color-nets-light)" }}>
      <Navbar />

      {/* Navy Hero Section */}
      <section
        className="bg-navy text-white text-center relative overflow-hidden"
        style={{ background: "var(--color-nets-navy-dark)", paddingTop: "10rem", paddingBottom: "6rem", marginTop: "-72px" }}
      >
        <div aria-hidden className="absolute inset-0 z-0 opacity-20">
          <img src="/photo12.jpeg" alt="" className="w-full h-full object-cover" />
        </div>
        <div
          aria-hidden
          className="absolute inset-0 z-0"
          style={{
            background: "linear-gradient(105deg, rgba(13,16,96,0.96) 0%, rgba(13,16,96,0.82) 55%, rgba(13,16,96,0.65) 100%)",
          }}
        />
        <div className="container-nets relative z-10">
          <MotionRise className="max-w-3xl mx-auto">
            <div className="overline-dark justify-center" style={{ marginBottom: "1.25rem" }}>
              Become a Tutor
            </div>
            <h1
              className="fw-300 text-white"
              style={{ fontSize: "clamp(2.5rem, 4vw, 3.5rem)", lineHeight: 1.1, marginBottom: "1.5rem" }}
            >
              Teach on <span style={{ fontWeight: 700, color: "var(--color-nets-red)" }}>TutorsPRO</span>
            </h1>
            <p className="text-body-lg text-white/75 mb-8">
              Join a vetted network of subject specialists helping students master WAEC, JAMB, IGCSE, SAT, and core school subjects—with zero admin headaches.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/onboard/teacher"
                className="inline-flex items-center justify-center gap-2 px-8 py-4 text-base font-bold text-[#0D1060] bg-[var(--color-nets-red)] hover:bg-[#E5A800] rounded-full shadow-lg shadow-[#FBBC04]/20 transition-transform hover:scale-105"
              >
                Start Tutor Application <IconArrowRight className="w-5 h-5" />
              </Link>
              <Link
                href="/how-it-works"
                className="btn btn-outline-white"
                style={{ padding: "0.95rem 1.75rem", borderRadius: "9999px" }}
              >
                See How It Works
              </Link>
            </div>
          </MotionRise>
        </div>
      </section>

      {/* Benefits Grid */}
      <section className="section-py bg-white border-b border-gray-200 flex-1">
        <div className="container-nets">
          <MotionRise className="text-center max-w-2xl mx-auto mb-16">
            <div className="overline justify-center" style={{ marginBottom: "1rem" }}>
              Why Teach With Us
            </div>
            <h2 className="text-d4 fw-400 text-navy">
              Everything you need to <span style={{ fontWeight: 700 }}>teach and earn.</span>
            </h2>
          </MotionRise>

          <MotionStagger className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-20">
            {benefits.map((b, i) => {
              const Icon = b.icon;
              return (
                <MotionRise
                  key={i}
                  delay={i * 0.08}
                  className="p-8 rounded-2xl bg-light border border-gray-200 hover:shadow-card-lg transition-all"
                >
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-6 ${b.bg} ${b.color}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl fw-700 text-navy mb-3">{b.title}</h3>
                  <p className="text-muted text-sm leading-relaxed">{b.desc}</p>
                </MotionRise>
              );
            })}
          </MotionStagger>

          {/* Onboarding Steps Card */}
          <MotionRise className="max-w-4xl mx-auto p-8 md:p-12 rounded-2xl bg-light border border-gray-200 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
              <div>
                <div className="overline" style={{ marginBottom: "0.75rem" }}>
                  Simple Onboarding
                </div>
                <h3 className="text-2xl fw-700 text-navy mb-4">From Application to First Lesson</h3>
                <p className="text-muted text-sm leading-relaxed mb-6">
                  Our onboarding wizard guides you through profile setup, credential verification, and payout configuration in minutes.
                </p>
                <Link
                  href="/onboard/teacher"
                  className="btn btn-red inline-flex items-center gap-2"
                  style={{ background: "var(--primary)", borderColor: "var(--primary)" }}
                >
                  Apply Now <IconArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <ul className="space-y-4">
                {steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-navy fw-500">
                    <IconCircleCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--primary)" }} />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </MotionRise>
        </div>
      </section>

      <Footer />
    </main>
  );
}

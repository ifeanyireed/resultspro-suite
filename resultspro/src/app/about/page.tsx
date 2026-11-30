"use client";

import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import {
  IconShieldCheck,
  IconTarget,
  IconUsers,
  IconBook,
  IconBrain,
  IconTrophy,
} from "@tabler/icons-react";

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-light" style={{ background: "var(--color-nets-light)" }}>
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
              "linear-gradient(105deg, rgba(13,16,96,0.96) 0%, rgba(13,16,96,0.82) 55%, rgba(13,16,96,0.6) 100%)",
          }}
        />
        <div className="container-nets relative z-10">
          <MotionRise className="max-w-3xl">
            <div className="overline-dark" style={{ marginBottom: "1.25rem" }}>
              Our Mission &amp; Architecture
            </div>
            <h1
              className="fw-300 text-white"
              style={{ fontSize: "clamp(2.5rem, 4.5vw, 4rem)", lineHeight: 1.1, marginBottom: "1.5rem" }}
            >
              Transforming Academic <br />
              <span style={{ fontWeight: 700, color: "var(--color-nets-red)" }}>
                Assessment in Africa.
              </span>
            </h1>
            <p className="text-body-lg" style={{ color: "rgba(255,255,255,0.78)" }}>
              ResultsPRO is Nigeria&apos;s AI-powered terminal result processing, scratch card verification, and academic
              performance intelligence engine—built as part of the Connected Trio alongside CampusPRO and ClassroomPRO.
            </p>
          </MotionRise>
        </div>
      </section>

      {/* Vision & Story Split */}
      <section className="section-py bg-white border-b border-gray-200">
        <div className="container-nets">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <MotionRise>
              <div className="overline" style={{ marginBottom: "1rem" }}>
                Built for Academic Integrity
              </div>
              <h2 className="text-d3 fw-300 text-navy mb-6">
                Deterministic Arithmetic Meets <strong className="fw-700">AI Copilots.</strong>
              </h2>
              <p className="text-body-lg text-muted mb-8 leading-relaxed">
                For decades, Nigerian teachers spent the final two weeks of every term manually copying scores from paper
                registers onto broadsheets, calculating class positions by hand, and writing ratusan of repetitive
                report card comments. ResultsPRO eliminates the drudgery while guaranteeing 100% mathematical accuracy.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
                {[
                  {
                    title: "AI Marksheet OCR",
                    desc: "Digitize handwritten score sheets with roster fuzzy-matching",
                    icon: IconBrain,
                  },
                  {
                    title: "Zero Calculation Errors",
                    desc: "100% deterministic totals, grades, and class rankings",
                    icon: IconShieldCheck,
                  },
                  {
                    title: "Multi-Campus Ready",
                    desc: "Built-in branch isolation and executive group benchmarking",
                    icon: IconTrophy,
                  },
                  {
                    title: "Closed-Loop Learning",
                    desc: "Links report card dips directly to ClassroomPRO study packs",
                    icon: IconBook,
                  },
                ].map((item, i) => (
                  <div key={i} className="flex gap-4">
                    <div className="w-12 h-12 rounded-sm bg-nets-light border border-gray-200 flex items-center justify-center shrink-0">
                      <item.icon className="w-6 h-6" style={{ color: "var(--color-nets-red)" }} />
                    </div>
                    <div>
                      <h4 className="fw-600 text-gray-900 mb-1">{item.title}</h4>
                      <p className="text-sm text-muted">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-4">
                <Link href="/dashboard" className="btn btn-navy">
                  Launch AI Console
                </Link>
                <Link href="/contact" className="btn btn-red">
                  Book a School Demo
                </Link>
              </div>
            </MotionRise>

            <MotionRise delay={0.12} className="relative">
              <img
                src="/photo13.jpeg"
                alt="Students and educators using ResultsPRO"
                className="rounded-sm shadow-card-lg w-full h-auto object-cover"
              />
            </MotionRise>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <MotionRise className="text-center max-w-2xl mx-auto mb-16">
            <div className="overline justify-center" style={{ marginBottom: "0.75rem" }}>
              Core Principles
            </div>
            <h2 className="text-d4 fw-400 text-gray-900 mb-4">Why Schools Trust ResultsPRO</h2>
            <p className="text-muted text-body-lg">
              Designed alongside Nigerian proprietors, principals, examination officers, and parents.
            </p>
          </MotionRise>

          <MotionStagger className="grid md:grid-cols-3 gap-8">
            {[
              {
                title: "Single System of Record",
                desc: "CampusPRO owns the student roster and official score ledger; ResultsPRO never duplicates or desynchronizes your school's foundational records.",
                icon: IconTarget,
                badge: "Zero Duplication",
                iconBg: "bg-blue-50 text-[#146ef5] border border-blue-100/60",
                badgeBg: "bg-blue-50 text-[#146ef5] border border-blue-100/60",
                hoverBorder: "hover:border-[#146ef5]/40",
                titleHover: "group-hover:text-[#146ef5]",
              },
              {
                title: "Human-in-the-Loop AI",
                desc: "Every AI OCR extraction, anomaly audit recommendation, and report card remark requires explicit teacher or principal approval before publication.",
                icon: IconShieldCheck,
                badge: "Teacher Approved",
                iconBg: "bg-emerald-50 text-emerald-600 border border-emerald-100/60",
                badgeBg: "bg-emerald-50 text-emerald-700 border border-emerald-100/60",
                hoverBorder: "hover:border-emerald-500/40",
                titleHover: "group-hover:text-emerald-600",
              },
              {
                title: "Actionable for Families",
                desc: "Parents don't just see a grade—they get plain-language AI interpretation and 1-click ClassroomPRO remediation packs for the holidays.",
                icon: IconUsers,
                badge: "Parent Empowerment",
                iconBg: "bg-purple-50 text-purple-600 border border-purple-100/60",
                badgeBg: "bg-purple-50 text-purple-700 border border-purple-100/60",
                hoverBorder: "hover:border-purple-500/40",
                titleHover: "group-hover:text-purple-600",
              },
            ].map((card, idx) => (
              <MotionRise
                key={idx}
                delay={idx * 0.08}
                className={`card bg-white p-8 flex flex-col justify-between group transition-all duration-200 ${card.hoverBorder}`}
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 shadow-xs ${card.iconBg}`}
                    >
                      <card.icon className="w-6 h-6" strokeWidth={1.75} />
                    </div>
                    <span
                      className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${card.badgeBg}`}
                    >
                      {card.badge}
                    </span>
                  </div>
                  <h3 className={`text-xl fw-600 text-gray-900 mb-3 transition-colors ${card.titleHover}`}>
                    {card.title}
                  </h3>
                  <p className="text-muted text-sm leading-relaxed">{card.desc}</p>
                </div>
              </MotionRise>
            ))}
          </MotionStagger>
        </div>
      </section>

      <Footer />
    </main>
  );
}

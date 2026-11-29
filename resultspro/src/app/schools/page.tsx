"use client";

import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import {
  IconShieldCheck,
  IconLayout,
  IconUsers,
  IconTicket,
  IconBuildingSkyscraper,
  IconPrinter,
  IconCheck,
  IconArrowRight,
} from "@tabler/icons-react";

const ENTERPRISE_PILLARS = [
  {
    badge: "Tenant Isolation",
    title: "Dedicated School Subdomain & Ledger",
    desc: "Every school operates in an isolated tenant environment (e.g. laurel.resultspro.ng) with encrypted student records, class arms, and academic sessions.",
    icon: IconShieldCheck,
    href: "/onboard/school",
  },
  {
    badge: "Custom Broadsheets",
    title: "White-Label Report Cards & Signatures",
    desc: "Upload your school crest, configure A1–F9 or custom grading scales, and embed principal and form-teacher digital signatures on print-ready A4 PDFs.",
    icon: IconLayout,
    href: "/dashboard/broadsheet",
  },
  {
    badge: "Role Governance",
    title: "Exam Officer & Teacher Workflows",
    desc: "Assign granular permissions across Subject Teachers, Form Teachers, HODs, Exams Officers, and Principals with mandatory human-in-the-loop score approval.",
    icon: IconUsers,
    href: "/dashboard/teacher",
  },
  {
    badge: "Revenue Recovery",
    title: "Self-Funding Scratch Card Batches",
    desc: "Generate physical or SMS scratch card PINs at ₦500/PIN and distribute to parents at your school's chosen fee—turning result publishing into a net surplus center.",
    icon: IconTicket,
    href: "/dashboard/scratch-cards",
  },
  {
    badge: "Group Rollup",
    title: "Multi-Campus Executive Benchmarking",
    desc: "Compare subject averages, teacher submission readiness, and promotion forecasts across all your school branches in a single executive view.",
    icon: IconBuildingSkyscraper,
    href: "/dashboard/admin",
  },
  {
    badge: "Batch Publishing",
    title: "One-Click Term Broadsheet Export",
    desc: "Export master class broadsheets, cumulative third-term promotion tables, and transcript archives in PDF, Excel, or CSV formats.",
    icon: IconPrinter,
    href: "/dashboard/broadsheet",
  },
];

export default function ForSchoolsPage() {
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
          <img src="/photo13.jpeg" alt="" className="w-full h-full object-cover" />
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
              <div className="overline-dark">Enterprise Multi-Tenant School Deployment</div>
              <h1
                className="fw-300 text-white"
                style={{ fontSize: "clamp(2.5rem, 4.2vw, 3.75rem)", lineHeight: 1.1 }}
              >
                Built for Proprietors, <br />
                <span style={{ fontWeight: 700, color: "var(--color-nets-red)" }}>
                  Principals &amp; Exam Officers.
                </span>
              </h1>
              <p className="text-body-lg" style={{ color: "rgba(255,255,255,0.78)", maxWidth: "600px" }}>
                Deploy a white-labeled terminal result portal for your school in under 30 minutes—complete with custom
                report card templates, teacher approval workflows, and self-funding scratch card batches.
              </p>

              <div className="flex flex-wrap gap-4 pt-2">
                <Link href="/onboard/school" className="btn btn-red btn-lg">
                  Onboard Your School
                </Link>
                <Link href="/dashboard/admin" className="btn btn-outline-white btn-lg">
                  Open Principal Console
                </Link>
              </div>
            </MotionRise>

            <MotionRise delay={0.12} className="lg:col-span-5">
              <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-6 md:p-8 space-y-4">
                <div className="text-xs font-black uppercase tracking-widest text-[#FBBC04]">
                  3-Step School Rollout
                </div>
                <div className="space-y-3">
                  {[
                    "1. Sync or import your class arms, subjects & student roster",
                    "2. Select your Nigerian broadsheet template & grading scale",
                    "3. Scan marksheets, run AI audit & publish with Scratch Cards",
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm text-white/90 font-medium">
                      <div className="w-5 h-5 rounded-full bg-[#FBBC04]/20 text-[#FBBC04] flex items-center justify-center shrink-0">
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

      {/* Enterprise School Capabilities */}
      <section className="section-py bg-white border-b border-gray-200 flex-1">
        <div className="container-nets">
          <MotionRise className="max-w-3xl mb-14">
            <div className="overline mb-3">School Administration &amp; Governance</div>
            <h2 className="text-d3 fw-300 text-gray-900 mb-4">
              Complete Control Over Every Term&apos;s Result Cycle.
            </h2>
            <p className="text-body-lg text-muted">
              From single-campus private schools to multi-branch networks, ResultsPRO adapts to your school&apos;s exact
              grading structure and financial model.
            </p>
          </MotionRise>

          <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {ENTERPRISE_PILLARS.map((pillar, i) => (
              <MotionRise
                key={i}
                delay={i * 0.06}
                className="card p-8 bg-white border border-gray-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#146ef5] flex items-center justify-center">
                      <pillar.icon className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] font-black uppercase tracking-widest text-[#146ef5] bg-blue-50 px-3 py-1 rounded-full">
                      {pillar.badge}
                    </span>
                  </div>
                  <h3 className="text-xl fw-600 text-gray-900 mb-3">{pillar.title}</h3>
                  <p className="text-sm text-muted leading-relaxed mb-6">{pillar.desc}</p>
                </div>

                <Link
                  href={pillar.href}
                  className="text-xs font-extrabold text-[#146ef5] hover:underline inline-flex items-center gap-1.5"
                >
                  Open in Console <IconArrowRight className="w-4 h-4" />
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
          <h2 className="text-d3 fw-300 mb-6 text-white">Ready to Modernize Your School&apos;s Result Cycle?</h2>
          <p className="text-body-lg text-muted-light mb-10">
            Register your school in minutes or compare termly, annual, and scratch card pricing plans.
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

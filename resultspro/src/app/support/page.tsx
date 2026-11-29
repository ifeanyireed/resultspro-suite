"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  IconSearch as Search,
  IconTicket,
  IconCamera,
  IconShieldCheck,
  IconBuildingSkyscraper,
  IconChevronRight as ChevronRight,
  IconLifebuoy as LifeBuoy,
} from "@tabler/icons-react";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";

const categories = [
  {
    icon: <IconTicket className="w-6 h-6 text-[#146ef5]" />,
    title: "Scratch Cards & PIN Lookup",
    count: "10 guides",
    desc: "How parents validate PINs, check card usage quotas, and print official report cards.",
    href: "/check",
  },
  {
    icon: <IconCamera className="w-6 h-6 text-emerald-600" />,
    title: "AI Marksheet OCR & Voice Entry",
    count: "14 guides",
    desc: "Scanning handwritten marksheets, fuzzy-matching rosters, and approving scores.",
    href: "/dashboard",
  },
  {
    icon: <IconShieldCheck className="w-6 h-6 text-purple-600" />,
    title: "Pre-Publication Result Audits",
    count: "8 guides",
    desc: "Resolving missing CA flags, overflow alerts, and historical variance checks.",
    href: "/dashboard",
  },
  {
    icon: <IconBuildingSkyscraper className="w-6 h-6 text-amber-600" />,
    title: "CampusPRO & ClassroomPRO Sync",
    count: "12 guides",
    desc: "Connecting multi-campus rosters, official CA scores, and remedial study packs.",
    href: "/schools",
  },
];

const FAQS = [
  {
    q: "What should I do if my Scratch Card PIN says 'Maximum Usage Reached'?",
    a: "Each ResultsPRO scratch card supports up to 5 terminal result verifications for the same student and term. Contact your school's Exams Officer or bursary to request a fresh PIN from their active batch.",
  },
  {
    q: "Can AI modify student scores or class positions automatically?",
    a: "No. All totals, percentages, grades, and class positions in ResultsPRO are 100% deterministic. AI is strictly used for OCR extraction, anomaly detection, remark drafting, and parent explanation—with mandatory human approval.",
  },
  {
    q: "How do ClassroomPRO Continuous Assessment (CA) scores appear in ResultsPRO?",
    a: "Teachers finalize CA 1 and CA 2 in ClassroomPRO and sync approved scores to CampusPRO's official examination ledger. ResultsPRO reads those approved CA scores and combines them with end-of-term exam scores.",
  },
];

export default function SupportPage() {
  const [searchQuery, setSearchQuery] = useState("");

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
        <div className="container-nets relative z-10 text-center">
          <MotionRise className="max-w-3xl mx-auto space-y-6">
            <div className="overline-dark justify-center">
              <LifeBuoy className="w-4 h-4 mr-1" /> ResultsPRO Help Center
            </div>
            <h1 className="text-4xl md:text-6xl font-black text-white tracking-tight">
              Support &amp; <span style={{ color: "var(--color-nets-red)" }}>Knowledge Base</span>
            </h1>
            <p className="text-white/75 text-lg max-w-xl mx-auto leading-relaxed">
              Guides for parents checking terminal results, teachers scanning marksheets, and principals managing
              multi-campus broadsheets.
            </p>
            <div className="relative max-w-2xl mx-auto pt-2">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search help articles (e.g. scratch card PIN, OCR scanner, CampusPRO sync)..."
                className="w-full pl-12 pr-4 h-14 bg-white border border-gray-200 text-gray-900 rounded-2xl shadow-xl text-sm font-medium focus:outline-none"
              />
            </div>
          </MotionRise>
        </div>
      </section>

      {/* Categories & FAQ */}
      <section className="section-py bg-white border-b border-gray-200 flex-1">
        <div className="container-nets space-y-16">
          <MotionRise className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">Browse by Topic</h2>
            <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {categories.map((cat, i) => (
                <Link
                  key={i}
                  href={cat.href}
                  className="p-7 rounded-2xl bg-white border border-gray-200 shadow-sm hover:shadow-md transition-all group block no-underline"
                >
                  <div className="w-12 h-12 rounded-xl bg-light border border-gray-200 flex items-center justify-center mb-5">
                    {cat.icon}
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 mb-2">{cat.title}</h3>
                  <p className="text-xs text-gray-500 leading-relaxed mb-6">{cat.desc}</p>
                  <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                    <span className="text-[10px] font-bold text-[#0D1060] uppercase tracking-widest">{cat.count}</span>
                    <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#0D1060]" />
                  </div>
                </Link>
              ))}
            </MotionStagger>
          </MotionRise>

          <MotionRise className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">Frequently Asked Questions</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {FAQS.map((faq, i) => (
                <div key={i} className="p-6 rounded-2xl bg-light border border-gray-200 space-y-2">
                  <h3 className="text-sm font-extrabold text-gray-900">{faq.q}</h3>
                  <p className="text-xs text-gray-600 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </MotionRise>
        </div>
      </section>

      <Footer />
    </main>
  );
}

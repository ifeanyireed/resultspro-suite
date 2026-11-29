"use client";

import React from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { IconShieldCheck } from "@tabler/icons-react";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-light flex flex-col" style={{ background: "var(--color-nets-light)" }}>
      <Navbar />

      <section
        className="bg-navy text-white relative overflow-hidden"
        style={{
          background: "var(--color-nets-navy-dark)",
          paddingTop: "10rem",
          paddingBottom: "5rem",
          marginTop: "-72px",
        }}
      >
        <div className="container-nets relative z-10">
          <MotionRise className="max-w-3xl">
            <div className="overline-dark mb-3">
              <IconShieldCheck className="w-4 h-4 mr-1" /> NDPR &amp; Child Data Protection
            </div>
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">Privacy Policy</h1>
            <p className="text-white/75 text-base">
              Last Updated: November 2026 · How ResultsPRO protects student academic records, OCR marksheets, and
              multi-campus school data under the Nigeria Data Protection Act (NDPA).
            </p>
          </MotionRise>
        </div>
      </section>

      <section className="section-py bg-white border-b border-gray-200 flex-1">
        <div className="container-nets max-w-4xl space-y-8 text-sm text-gray-700 leading-relaxed">
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">1. Tenant Isolation &amp; Data Ownership</h2>
            <p>
              Every school onboarded onto ResultsPRO and CampusPRO operates within a logically isolated tenant boundary.
              Student rosters, continuous assessment scores, terminal broadsheets, and scratch card verification logs
              remain the exclusive property of the respective academic institution.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">2. AI Processing &amp; Zero Public Model Training</h2>
            <p>
              Uploaded marksheet images, voice score recordings, and student performance records processed by ResultsPRO
              AI workflows (OCR, Result Auditor, Narrative Studio, and Parent Result Interpreter) are never used to
              train public AI models or shared across school tenants.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">3. Scratch Card Verification Security</h2>
            <p>
              Parent result lookups require both the student&apos;s official admission number and a valid 12-digit
              scratch card PIN with strict usage limits and audit logging.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">4. Contact Our Data Protection Officer</h2>
            <p>
              For data export, correction, or privacy inquiries, email <strong>privacy@resultspro.ng</strong> or{" "}
              <strong>hello@resultspro.ng</strong>.
            </p>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}

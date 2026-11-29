"use client";

import React from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { IconScale } from "@tabler/icons-react";

export default function TermsPage() {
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
              <IconScale className="w-4 h-4 mr-1" /> Legal Agreement
            </div>
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">Terms of Service</h1>
            <p className="text-white/75 text-base">
              Last Updated: November 2026 · Governing school subscriptions, scratch card batches, and academic result
              publication on ResultsPRO.ng.
            </p>
          </MotionRise>
        </div>
      </section>

      <section className="section-py bg-white border-b border-gray-200 flex-1">
        <div className="container-nets max-w-4xl space-y-8 text-sm text-gray-700 leading-relaxed">
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">1. Acceptance of Terms</h2>
            <p>
              By accessing ResultsPRO.ng, launching the AI Results Console, or verifying terminal results with a scratch
              card PIN, you agree to these Terms of Service and our Privacy Policy.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">2. Teacher &amp; Principal Approval Responsibility</h2>
            <p>
              ResultsPRO provides AI-assisted OCR score extraction, anomaly detection, and remark generation. Schools
              and authorized educators are responsible for reviewing and approving extracted scores and remarks before
              publishing official terminal results.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">3. Scratch Card Batches &amp; Subscriptions</h2>
            <p>
              Scratch card PINs are generated per school tenant and academic term. Each PIN is subject to the configured
              verification limit (default 5 lookups per card).
            </p>
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">4. Contact Information</h2>
            <p>
              Questions regarding these Terms should be directed to <strong>hello@resultspro.ng</strong>.
            </p>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}

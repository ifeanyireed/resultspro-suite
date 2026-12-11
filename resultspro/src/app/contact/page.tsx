"use client";

import React, { useState } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  IconMail as Mail,
  IconPhone as Phone,
  IconMapPin as MapPin,
  IconMessage as MessageSquare,
  IconSend as Send,
  IconCheck,
} from "@tabler/icons-react";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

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
              "linear-gradient(105deg, rgba(13,16,96,0.96) 0%, rgba(13,16,96,0.82) 55%, rgba(13,16,96,0.65) 100%)",
          }}
        />
        <div className="container-nets relative z-10 text-center">
          <MotionRise className="max-w-3xl mx-auto space-y-6">
            <div className="overline-dark justify-center">
              <MessageSquare className="w-4 h-4 mr-1" /> Contact ResultsPRO
            </div>
            <h1 className="text-4xl md:text-6xl font-black text-white tracking-tight leading-tight">
              Let&apos;s Transform Your <span style={{ color: "var(--color-nets-red)" }}>Result Cycle</span>
            </h1>
            <p className="text-white/75 text-lg leading-relaxed">
              Need a live walkthrough for your school management team, custom scratch card batches, or multi-campus
              onboarding? Reach out to our Abuja implementation specialists.
            </p>
          </MotionRise>
        </div>
      </section>

      {/* Contact Form & Info */}
      <section className="section-py bg-white border-b border-gray-200 flex-1">
        <div className="container-nets">
          <MotionStagger className="grid lg:grid-cols-2 gap-16 items-start">
            <MotionRise className="bg-white border border-gray-200 shadow-lg rounded-2xl p-8 md:p-12">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Send Us a Message</h2>
              {submitted ? (
                <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-3">
                  <div className="flex items-center gap-2 font-extrabold text-base">
                    <IconCheck className="w-5 h-5 text-emerald-600" />
                    <span>Inquiry Received</span>
                  </div>
                  <p className="text-xs text-emerald-800 leading-relaxed">
                    Thank you for contacting ResultsPRO! Our school onboarding team will respond within 2 business hours.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="text-xs font-extrabold text-[#0D1060] underline cursor-pointer bg-transparent border-none p-0"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                        First Name
                      </label>
                      <input
                        required
                        type="text"
                        placeholder="Adebayo"
                        className="w-full bg-gray-50 border border-gray-200 text-gray-900 h-12 rounded-xl px-4 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                        Last Name
                      </label>
                      <input
                        required
                        type="text"
                        placeholder="Okafor"
                        className="w-full bg-gray-50 border border-gray-200 text-gray-900 h-12 rounded-xl px-4 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                      Work / School Email
                    </label>
                    <input
                      required
                      type="email"
                      placeholder="principal@laurelacademy.sch.ng"
                      className="w-full bg-gray-50 border border-gray-200 text-gray-900 h-12 rounded-xl px-4 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                      Topic
                    </label>
                    <select className="w-full bg-gray-50 border border-gray-200 rounded-xl h-12 px-4 text-sm text-gray-900">
                      <option>Multi-Campus School Onboarding</option>
                      <option>Scratch Card Batch Ordering</option>
                      <option>AI Marksheet OCR &amp; Broadsheet Demo</option>
                      <option>Parent / Student PIN Support</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                      Message
                    </label>
                    <textarea
                      required
                      rows={4}
                      placeholder="Tell us about your school campuses and student population..."
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl p-4 text-sm text-gray-900 resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full btn btn-red justify-center h-13 rounded-xl font-black text-sm cursor-pointer border-none"
                  >
                    Send Message <Send className="w-4 h-4 ml-2" />
                  </button>
                </form>
              )}
            </MotionRise>

            <MotionRise delay={0.12} className="space-y-6">
              <div className="grid sm:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-light border border-gray-200 space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-[#146ef5]">
                    <Mail className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900">Email Us</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Support: support@resultspro.ng
                    <br />
                    School Sales: hello@resultspro.ng
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-light border border-gray-200 space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                    <Phone className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900">Call Us</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Mon–Fri, 8:00 AM – 6:00 PM WAT
                    <br />
                    +234 (0) 800 RESULTSPRO
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-light border border-gray-200 space-y-3 sm:col-span-2">
                  <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
                    <MapPin className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900">Abuja Office</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    4th Floor, Tower C, Churchgate Plaza, Constitution Avenue, Central Business District, Abuja, Nigeria.
                  </p>
                </div>
              </div>
            </MotionRise>
          </MotionStagger>
        </div>
      </section>

      <Footer />
    </main>
  );
}

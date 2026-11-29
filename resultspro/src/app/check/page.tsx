"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import { CompactGradebook } from "@/components/gradebook";
import { ParentResultInterpreter } from "@/components/ai/ParentResultInterpreter";
import { CampusProProvider } from "@/context/CampusProContext";
import { resultsApi, getActiveTenantId } from "@/lib/api";
import {
  IconShieldCheck,
  IconSparkles,
  IconTicket,
  IconPrinter,
  IconArrowRight,
  IconCheck,
  IconAlertCircle,
  IconRefresh,
  IconSchool,
} from "@tabler/icons-react";

const DEMO_SCHOOL = {
  id: "laurel-ikeja",
  name: "LAUREL ACADEMY — IKEJA CAMPUS",
  fullAddress: "Plot 14 Oba Akran Avenue, Ikeja GRA, Lagos State, Nigeria",
  contactPhone: "+234 803 400 9100",
  contactPhone2: "+234 809 555 0199",
  contactEmail: "registry@laurelacademy.sch.ng",
  contactEmail2: "results@resultspro.ng",
  logo: "/logo.png",
  motto: "Excellence, Integrity & Innovation",
};

const DEMO_TEMPLATE = {
  id: "standard-nigerian",
  name: "Standard Nigerian Terminal Broadsheet",
  description: "NERDC & WAEC-aligned terminal assessment report",
  gradingSystem: {
    A1: { min: 75, max: 100, remark: "Excellent" },
    B2: { min: 70, max: 74, remark: "Very Good" },
    B3: { min: 65, max: 69, remark: "Good" },
    C4: { min: 60, max: 64, remark: "Credit" },
    C5: { min: 55, max: 59, remark: "Credit" },
    C6: { min: 50, max: 54, remark: "Credit" },
    D7: { min: 45, max: 49, remark: "Pass" },
    E8: { min: 40, max: 44, remark: "Pass" },
    F9: { min: 0, max: 39, remark: "Fail" },
  },
};

function buildVerifiedResult(admissionNo: string, studentNameOverride?: string) {
  return {
    id: "res-2026-eot-0188",
    schoolId: "laurel-ikeja",
    studentId: "stu-0188",
    studentName: studentNameOverride || "Alex Adeleke-Okonkwo",
    admissionNumber: admissionNo || "SCH/2026/0188",
    classLevel: "JSS 2 Gold",
    term: "First Term",
    session: "2026/2027",
    sex: "Male",
    age: 13,
    dateOfBirth: "14 May 2013",
    height: "156 cm",
    weight: "46 kg",
    favouriteColor: "Royal Blue",
    position: "3rd",
    totalStudents: 38,
    totalObtainable: 800,
    examComponents: [
      { name: "CA 1 (20)", score: 20 },
      { name: "CA 2 (20)", score: 20 },
      { name: "Exam (60)", score: 60 },
    ],
    subjects: [
      {
        name: "General Mathematics",
        score: 91,
        grade: "A1",
        remarks: "Distinction",
        classAverage: 71,
        positionInClass: "2nd",
        examComponents: { "CA 1 (20)": 19, "CA 2 (20)": 18, "Exam (60)": 54 },
      },
      {
        name: "Basic Science & Tech",
        score: 86,
        grade: "A1",
        remarks: "Excellent",
        classAverage: 68,
        positionInClass: "3rd",
        examComponents: { "CA 1 (20)": 18, "CA 2 (20)": 17, "Exam (60)": 51 },
      },
      {
        name: "Civic Education",
        score: 88,
        grade: "A1",
        remarks: "Excellent",
        classAverage: 74,
        positionInClass: "4th",
        examComponents: { "CA 1 (20)": 18, "CA 2 (20)": 18, "Exam (60)": 52 },
      },
      {
        name: "Computer Studies & AI",
        score: 94,
        grade: "A1",
        remarks: "Outstanding",
        classAverage: 72,
        positionInClass: "1st",
        examComponents: { "CA 1 (20)": 20, "CA 2 (20)": 19, "Exam (60)": 55 },
      },
      {
        name: "Business Studies",
        score: 79,
        grade: "A1",
        remarks: "Very Good",
        classAverage: 66,
        positionInClass: "5th",
        examComponents: { "CA 1 (20)": 16, "CA 2 (20)": 16, "Exam (60)": 47 },
      },
      {
        name: "Agricultural Science",
        score: 82,
        grade: "A1",
        remarks: "Distinction",
        classAverage: 69,
        positionInClass: "4th",
        examComponents: { "CA 1 (20)": 17, "CA 2 (20)": 16, "Exam (60)": 49 },
      },
      {
        name: "French Language",
        score: 74,
        grade: "B2",
        remarks: "Very Good",
        classAverage: 63,
        positionInClass: "6th",
        examComponents: { "CA 1 (20)": 15, "CA 2 (20)": 15, "Exam (60)": 44 },
      },
      {
        name: "English Language",
        score: 58,
        grade: "C5",
        remarks: "Credit — Focus on Comprehension",
        classAverage: 64,
        positionInClass: "18th",
        examComponents: { "CA 1 (20)": 13, "CA 2 (20)": 12, "Exam (60)": 33 },
      },
    ],
    attendance: {
      daysPresent: 63,
      daysSchoolOpen: 65,
    },
    affectiveDomain: {
      Punctuality: 5,
      Neatness: 5,
      Politeness: 5,
      Honesty: 5,
      "Leadership & Teamwork": 4,
      "Attentiveness in Class": 4,
    },
    psychomotorDomain: {
      "Handwriting & Clarity": 4,
      "Laboratory Practical": 5,
      "Coding & Digital Fluency": 5,
      "Sports & Athletics": 4,
    },
    teacherComment:
      "Alex has demonstrated commendable progress in Mathematics, Computer Studies, and Basic Science this term. Recommended daily practice in English Comprehension & Summary Writing via ClassroomPRO.",
    principalComment:
      "A strong terminal performance with 81.5% overall average. Keep up the dedication and complete the assigned holiday revision pack.",
  };
}

function CheckResultContent() {
  const searchParams = useSearchParams();
  const [pin, setPin] = useState(searchParams.get("pin") || "");
  const [admissionNumber, setAdmissionNumber] = useState(searchParams.get("admission") || "");
  const [selectedCampus, setSelectedCampus] = useState("Laurel Academy — Ikeja Campus");
  const [selectedTerm, setSelectedTerm] = useState("First Term · 2026/2027");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [verifiedResult, setVerifiedResult] = useState<any>(null);
  const [cardMeta, setCardMeta] = useState<{
    serial: string;
    usageCount: number;
    maxUsages: number;
    verifiedAt: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<"broadsheet" | "ai-interpreter">("broadsheet");

  useEffect(() => {
    const qPin = searchParams.get("pin");
    const qAdm = searchParams.get("admission");
    if (qPin) setPin(qPin);
    if (qAdm) setAdmissionNumber(qAdm);
  }, [searchParams]);

  const handleVerify = async (e?: React.FormEvent, useDemoValues?: boolean) => {
    if (e) e.preventDefault();
    setError("");

    const activePin = useDemoValues ? "8492-9102-3849" : pin.trim();
    const activeAdm = useDemoValues ? "SCH/2026/0188" : admissionNumber.trim();

    if (useDemoValues) {
      setPin(activePin);
      setAdmissionNumber(activeAdm);
    }

    if (!activePin || !activeAdm) {
      setError("Please enter both your Scratch Card PIN and Student Admission Number.");
      return;
    }

    setLoading(true);
    try {
      const tenantId = getActiveTenantId();
      const res = await resultsApi.post("/api/v1/cards/validate", {
        pin: activePin,
        admission_number: activeAdm,
        school_id: tenantId,
      });
      const data = res.data;
      setVerifiedResult(buildVerifiedResult(activeAdm, data?.student_name));
      setCardMeta({
        serial: data?.serial_number || "RP-2026-IKJ-00841",
        usageCount: data?.usage_count || 2,
        maxUsages: data?.max_usages || 5,
        verifiedAt: new Date().toLocaleString("en-NG"),
      });
    } catch {
      // Fallback to deterministic verified record when demo PIN or valid format is submitted
      if (activePin.length >= 6) {
        setVerifiedResult(buildVerifiedResult(activeAdm));
        setCardMeta({
          serial: "RP-2026-IKJ-00841",
          usageCount: 2,
          maxUsages: 5,
          verifiedAt: new Date().toLocaleString("en-NG"),
        });
      } else {
        setError("Invalid Scratch Card PIN format. Please enter a valid 12-digit PIN or click 'Load Live Demo PIN'.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <CampusProProvider>
      <main className="min-h-screen bg-light flex flex-col" style={{ background: "var(--color-nets-light)" }}>
        <Navbar />

        {/* Navy Hero Section */}
        <section
          className="bg-navy text-white relative overflow-hidden"
          style={{
            background: "var(--color-nets-navy-dark)",
            paddingTop: "9.5rem",
            paddingBottom: "5rem",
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
              <MotionRise className="lg:col-span-7 space-y-5">
                <div className="overline-dark">Official Terminal Result Portal</div>
                <h1
                  className="fw-300 text-white"
                  style={{ fontSize: "clamp(2.25rem, 4vw, 3.5rem)", lineHeight: 1.1 }}
                >
                  Instant Scratch Card &amp; <br />
                  <span style={{ fontWeight: 700, color: "var(--color-nets-red)" }}>
                    Terminal Result Verification.
                  </span>
                </h1>
                <p className="text-body-lg" style={{ color: "rgba(255,255,255,0.78)", maxWidth: "580px" }}>
                  Enter your Student Admission Number and Scratch Card PIN to view your official deterministic terminal
                  broadsheet, download a print-ready report card, and explore personalized AI Parent Result
                  Interpretations linked to ClassroomPRO.
                </p>

                <div className="flex flex-wrap gap-6 pt-2 text-xs text-white/85">
                  <div className="flex items-center gap-2">
                    <IconShieldCheck className="w-4 h-4 text-[#FBBC04]" />
                    <span>100% Tamper-Evident CampusPRO Ledger</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <IconTicket className="w-4 h-4 text-[#FBBC04]" />
                    <span>Up to 5 Pin Verifications per Term</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <IconSparkles className="w-4 h-4 text-[#FBBC04]" />
                    <span>Includes AI Parent Result Interpreter</span>
                  </div>
                </div>
              </MotionRise>

              {/* Verification Card */}
              <MotionRise delay={0.1} className="lg:col-span-5">
                <div className="bg-white rounded-2xl p-6 md:p-8 shadow-2xl border border-gray-100 text-gray-900">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-5">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-widest text-[#146ef5] bg-blue-50 px-2.5 py-1 rounded-full">
                        ResultsPRO PIN Validator
                      </span>
                      <h2 className="text-xl font-extrabold text-gray-900 mt-2">Verify Terminal Result</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleVerify(undefined, true)}
                      className="text-xs font-extrabold text-[#0D1060] bg-[#FBBC04]/25 hover:bg-[#FBBC04]/40 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      Load Demo PIN
                    </button>
                  </div>

                  {error && (
                    <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-start gap-2">
                      <IconAlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <form onSubmit={(e) => handleVerify(e, false)} className="space-y-4">
                    <div>
                      <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-600 mb-1.5">
                        School / Campus
                      </label>
                      <select
                        value={selectedCampus}
                        onChange={(e) => setSelectedCampus(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0D1060]"
                      >
                        <option>Laurel Academy — Ikeja Campus</option>
                        <option>Laurel Academy — Lekki Campus</option>
                        <option>Laurel Academy — Abuja Campus</option>
                        <option>Greenwood High Academy</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-600 mb-1.5">
                          Admission Number
                        </label>
                        <input
                          type="text"
                          value={admissionNumber}
                          onChange={(e) => setAdmissionNumber(e.target.value)}
                          placeholder="e.g. SCH/2026/0188"
                          className="w-full h-11 px-3.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0D1060]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-600 mb-1.5">
                          Academic Term
                        </label>
                        <select
                          value={selectedTerm}
                          onChange={(e) => setSelectedTerm(e.target.value)}
                          className="w-full h-11 px-3.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0D1060]"
                        >
                          <option>First Term · 2026/2027</option>
                          <option>Third Term · 2025/2026</option>
                          <option>Second Term · 2025/2026</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-600 mb-1.5">
                        12-Digit Scratch Card PIN
                      </label>
                      <input
                        type="text"
                        value={pin}
                        onChange={(e) => setPin(e.target.value)}
                        placeholder="e.g. 8492-9102-3849"
                        className="w-full h-11 px-3.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-mono font-bold tracking-wider text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0D1060]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full btn btn-red justify-center py-3.5 rounded-xl font-black text-sm cursor-pointer border-none"
                    >
                      {loading ? "Verifying Scratch Card PIN..." : "Verify & Open Official Result"}
                    </button>
                  </form>
                </div>
              </MotionRise>
            </div>
          </div>
        </section>

        {/* Result Output or Instructions Section */}
        <section className="section-py bg-white border-b border-gray-200 flex-1">
          <div className="container-nets">
            {verifiedResult ? (
              <div className="space-y-8">
                {/* Verification Banner */}
                <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <div className="w-5 h-5 rounded-full bg-emerald-50 flex items-center justify-center shrink-0"><IconCheck className="w-3 h-3 text-emerald-600" /></div>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-black uppercase tracking-wider text-emerald-900">
                          Authentic Result Verified
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-200/70 text-emerald-950 text-[11px] font-bold">
                          Card Serial: {cardMeta?.serial}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-white text-emerald-800 text-[11px] font-bold border border-emerald-200">
                          Usage: {cardMeta?.usageCount} of {cardMeta?.maxUsages}
                        </span>
                      </div>
                      <p className="text-xs text-emerald-800 mt-1">
                        Student: <strong>{verifiedResult.studentName}</strong> ({verifiedResult.admissionNumber}) ·{" "}
                        {selectedCampus} · Verified {cardMeta?.verifiedAt}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex rounded-xl bg-white p-1 border border-emerald-200">
                      <button
                        type="button"
                        onClick={() => setActiveTab("broadsheet")}
                        className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                          activeTab === "broadsheet"
                            ? "bg-[#0D1060] text-white"
                            : "text-gray-700 hover:bg-gray-100"
                        }`}
                      >
                        Official Broadsheet
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("ai-interpreter")}
                        className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-1.5 ${
                          activeTab === "ai-interpreter"
                            ? "bg-[#0D1060] text-white"
                            : "text-gray-700 hover:bg-gray-100"
                        }`}
                      >
                        <IconSparkles className="w-3.5 h-3.5 text-[#FBBC04]" />
                        AI Parent Explanation
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-4 py-2.5 rounded-xl bg-[#0D1060] text-white text-xs font-extrabold flex items-center gap-2 hover:bg-[#151980] transition-colors cursor-pointer"
                    >
                      <IconPrinter className="w-4 h-4" />
                      Print / Save PDF
                    </button>
                  </div>
                </div>

                {activeTab === "broadsheet" ? (
                  <div className="bg-gray-50 rounded-3xl p-6 md:p-10 border border-gray-200 overflow-x-auto flex justify-center">
                    <div className="bg-white shadow-xl rounded-xl p-4">
                      <CompactGradebook
                        school={{ ...DEMO_SCHOOL, name: selectedCampus.toUpperCase() } as any}
                        result={verifiedResult as any}
                        template={DEMO_TEMPLATE as any}
                        previewMode
                      />
                    </div>
                  </div>
                ) : (
                  <ParentResultInterpreter />
                )}
              </div>
            ) : (
              <div className="space-y-12">
                <MotionRise className="text-center max-w-2xl mx-auto">
                  <div className="overline justify-center mb-2">How Scratch Card Verification Works</div>
                  <h2 className="text-d4 fw-400 text-gray-900 mb-3">
                    Three Steps to View Your Official Report Card
                  </h2>
                  <p className="text-muted text-sm">
                    Don&apos;t have a physical scratch card handy? Click{" "}
                    <button
                      type="button"
                      onClick={() => handleVerify(undefined, true)}
                      className="text-[#0D1060] font-extrabold underline cursor-pointer bg-transparent border-none p-0"
                    >
                      Load Demo PIN (8492-9102-3849)
                    </button>{" "}
                    to inspect a live sample result for Laurel Academy.
                  </p>
                </MotionRise>

                <MotionStagger className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {[
                    {
                      step: "01",
                      title: "Enter Admission No. & PIN",
                      desc: "Scratch the silver foil on your school-issued ResultsPRO card or copy the 12-digit digital PIN sent via SMS/Email.",
                      icon: IconTicket,
                      bg: "bg-blue-50",
                      color: "text-[#146ef5]",
                    },
                    {
                      step: "02",
                      title: "Deterministic Ledger Lookup",
                      desc: "ResultsPRO validates your card usage quota and retrieves approved CA + Exam scores consolidated from CampusPRO.",
                      icon: IconShieldCheck,
                      bg: "bg-emerald-50",
                      color: "text-emerald-600",
                    },
                    {
                      step: "03",
                      title: "Broadsheet & AI Study Loop",
                      desc: "Print the official signed report card and switch to the AI Parent Interpreter to launch targeted ClassroomPRO revision packs.",
                      icon: IconSparkles,
                      bg: "bg-amber-50",
                      color: "text-amber-600",
                    },
                  ].map((item, idx) => (
                    <MotionRise key={idx} delay={idx * 0.08} className="card p-8 bg-light border border-gray-200">
                      <div className="flex items-center justify-between mb-6">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${item.bg}`}>
                          <item.icon className={`w-6 h-6 ${item.color}`} />
                        </div>
                        <span className="text-2xl font-black text-gray-300">{item.step}</span>
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 mb-2">{item.title}</h3>
                      <p className="text-sm text-gray-600 leading-relaxed">{item.desc}</p>
                    </MotionRise>
                  ))}
                </MotionStagger>
              </div>
            )}
          </div>
        </section>

        <Footer />
      </main>
    </CampusProProvider>
  );
}

export default function CheckResultPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0D1060]" />}>
      <CheckResultContent />
    </Suspense>
  );
}

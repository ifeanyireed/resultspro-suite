"use client";

import React from "react";
import {
  CheckBadgeIcon,
  SparklesIcon,
  UserCircleIcon,
  ArrowTrendingUpIcon,
} from "@heroicons/react/24/outline";
import { useCampusProContext } from "../../context/CampusProContext";

export const ParentResultsStreamView: React.FC = () => {
  const {
    schoolName,
    activeSession,
    activeTerm,
    parentProfile,
    activeWardId,
    setActiveWardId,
  } = useCampusProContext();

  const wards = parentProfile.wards;
  const activeWard = parentProfile.activeWard ||
    wards[0] || {
      id: "ward-1",
      student_id: "ward-1",
      name: "Alex Adeleke-Okonkwo",
      first_name: "Alex",
      admission_number: "SCH/2026/0188",
      class_name: "JSS 2",
      arm_name: "Gold",
      gender: "M",
      avatar: "/photo03.jpeg",
      attendance_rate: 96.8,
      average_score: 84.5,
      average_gpa: 3.85,
      outstanding_fees: 0,
      wallet_balance: 25000,
      status: "ACTIVE",
    };

  const recentAssessments = [
    {
      subject: "General Mathematics",
      assessment: "CA 2 + Terminal Exam Consolidated",
      score: "91%",
      grade: "A1",
      source: "ClassroomPRO CA + ResultsPRO OCR",
    },
    {
      subject: "Computer Studies & AI",
      assessment: "CA 2 + Terminal Exam Consolidated",
      score: "94%",
      grade: "A1",
      source: "ClassroomPRO CA + ResultsPRO OCR",
    },
    {
      subject: "Basic Science & Tech",
      assessment: "CA 2 + Terminal Exam Consolidated",
      score: "86%",
      grade: "A1",
      source: "ClassroomPRO CA + ResultsPRO OCR",
    },
    {
      subject: "English Language",
      assessment: "CA 2 + Terminal Exam Consolidated",
      score: "58%",
      grade: "C5",
      source: "Remedial Pack Assigned in ClassroomPRO",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Ward Selector Bar */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900">
            Ward Standing
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {activeWard.name} · {activeTerm} ({activeSession})
          </p>
        </div>

        {wards.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            {wards.map((w) => {
              const wId = w.student_id || w.id;
              const isSelected = wId === (activeWardId || activeWard.student_id || activeWard.id);
              return (
                <button
                  key={wId}
                  type="button"
                  onClick={() => setActiveWardId(wId)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#146ef5] text-white shadow-sm"
                      : "bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200"
                  }`}
                >
                  <UserCircleIcon className="w-4 h-4" />
                  {w.name} ({w.class_name})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
          <h3 className="text-lg font-extrabold text-gray-900 mb-4">
            Consolidated Subject Standing ({activeWard.class_name} {activeWard.arm_name})
          </h3>
          <div className="space-y-3">
            {recentAssessments.map((r, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-4 rounded-2xl border border-gray-100 hover:border-[#0D1060]/30 transition-colors"
              >
                <div>
                  <h4 className="font-extrabold text-gray-900 text-sm">{r.subject}</h4>
                  <p className="text-[11px] text-gray-500 font-medium">{r.source}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-black text-base text-gray-900">{r.score}</span>
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#146ef5] flex items-center justify-center font-black text-xs">
                    {r.grade}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gradient-to-br from-[#146ef5] to-[#0D1060] rounded-3xl p-8 shadow-sm text-white flex flex-col justify-between">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest bg-white/15 px-3 py-1 rounded-full text-[#FBBC04]">
              <SparklesIcon className="w-3.5 h-3.5" />
              Cumulative Cohort Standing
            </span>
            <h3 className="text-3xl font-black leading-tight">
              Top 8% in {activeWard.class_name} {activeWard.arm_name}
            </h3>
            <p className="text-sm text-white/85 leading-relaxed">
              {activeWard.name} achieved an overall terminal average of{" "}
              <strong>{activeWard.average_score || 84.5}%</strong> with a{" "}
              <strong>{activeWard.attendance_rate || 96.8}%</strong> CampusPRO biometric attendance record. STEM and
              Computer Studies performance is in the distinction tier, while a targeted ClassroomPRO revision pack has
              been queued for English Comprehension.
            </p>
          </div>

          <div className="mt-8 pt-5 border-t border-white/15 flex flex-wrap justify-between items-center gap-2 text-xs text-white/80 font-bold">
            <span>Admission No: {activeWard.admission_number}</span>
            <span className="inline-flex items-center gap-1 text-[#FBBC04]">
              <ArrowTrendingUpIcon className="w-4 h-4" /> +4.2% Term-on-Term Growth
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

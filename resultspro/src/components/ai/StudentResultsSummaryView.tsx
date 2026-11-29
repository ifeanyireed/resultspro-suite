"use client";

import React, { useMemo } from "react";
import {
  AcademicCapIcon,
  ChartBarIcon,
  CheckBadgeIcon,
  CalendarDaysIcon,
  ArrowDownTrayIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import { useCampusProContext } from "../../context/CampusProContext";

export const StudentResultsSummaryView: React.FC = () => {
  const {
    schoolName,
    activeSession,
    activeTerm,
    parentProfile,
    subjects,
    officialScores,
  } = useCampusProContext();

  const activeWard = parentProfile.activeWard ||
    parentProfile.wards[0] || {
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

  const subjectRows = useMemo(() => {
    const baseList =
      subjects.length >= 5
        ? subjects.slice(0, 7).map((s) => s.title)
        : [
            "General Mathematics",
            "Computer Studies & AI",
            "Basic Science & Tech",
            "Civic Education",
            "Agricultural Science",
            "Business Studies",
            "English Language",
          ];

    const preset = [
      { ca: 37, exam: 54, grade: "A1", remarks: "Distinction · Synced from ClassroomPRO" },
      { ca: 39, exam: 55, grade: "A1", remarks: "Outstanding · Top in Class Cohort" },
      { ca: 35, exam: 51, grade: "A1", remarks: "Excellent · Practical Mastery" },
      { ca: 36, exam: 52, grade: "A1", remarks: "Excellent · Strong Civic Reasoning" },
      { ca: 33, exam: 49, grade: "A1", remarks: "Distinction · Consistent Growth" },
      { ca: 32, exam: 47, grade: "A1", remarks: "Very Good · Steady Improvement" },
      { ca: 25, exam: 33, grade: "C5", remarks: "Credit · ClassroomPRO Comprehension Pack Assigned" },
    ];

    return baseList.map((name, i) => {
      const p = preset[i % preset.length];
      return {
        name,
        ca: p.ca,
        exam: p.exam,
        total: p.ca + p.exam,
        grade: p.grade,
        remarks: p.remarks,
      };
    });
  }, [subjects]);

  const computedAverage = useMemo(() => {
    if (subjectRows.length === 0) return activeWard.average_score || 84.5;
    const sum = subjectRows.reduce((acc, r) => acc + r.total, 0);
    return Number((sum / subjectRows.length).toFixed(1));
  }, [subjectRows, activeWard.average_score]);

  const kpis = [
    {
      label: "Terminal Average",
      value: `${computedAverage}%`,
      sub: "+4.2% vs Previous Term",
      icon: ChartBarIcon,
      tone: "bg-blue-50 text-[#146ef5]",
    },
    {
      label: "Class Cohort Position",
      value: "3rd / 38",
      sub: `${activeWard.class_name} ${activeWard.arm_name}`,
      icon: AcademicCapIcon,
      tone: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Distinctions (A1–B2)",
      value: `${subjectRows.filter((s) => s.total >= 70).length} of ${subjectRows.length}`,
      sub: "NERDC Core Subjects",
      icon: CheckBadgeIcon,
      tone: "bg-purple-50 text-purple-700",
    },
    {
      label: "CampusPRO Attendance",
      value: `${activeWard.attendance_rate || 96.8}%`,
      sub: "63 / 65 Days Present",
      icon: CalendarDaysIcon,
      tone: "bg-amber-50 text-amber-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900">
            Welcome back, {activeWard.first_name || activeWard.name.split(" ")[0]}
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {activeWard.class_name} {activeWard.arm_name} · {activeTerm} ({activeSession})
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2.5 rounded-xl bg-[#146ef5] text-white text-xs font-extrabold flex items-center gap-2 hover:bg-[#105bd1] transition-colors cursor-pointer self-start md:self-auto"
        >
          <ArrowDownTrayIcon className="w-4 h-4" />
          Download PDF
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={idx}
              className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-center gap-4"
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${kpi.tone}`}>
                <Icon className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-black text-gray-900">{kpi.value}</div>
                <div className="text-xs font-bold text-gray-600">{kpi.label}</div>
                <div className="text-[11px] font-semibold text-gray-400 mt-0.5">{kpi.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Subject Breakdown Table */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold text-gray-900">
            Subject Results
          </h3>
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-extrabold">
            Verified
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">
                <th className="py-3.5 px-6">Subject</th>
                <th className="py-3.5 px-6">Continuous Assessment (40)</th>
                <th className="py-3.5 px-6">Terminal Exam (60)</th>
                <th className="py-3.5 px-6">Total (100)</th>
                <th className="py-3.5 px-6">Grade</th>
                <th className="py-3.5 px-6">Provenance &amp; Teacher Remark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {subjectRows.map((sub, idx) => (
                <tr key={idx} className="hover:bg-gray-50/70 transition-colors">
                  <td className="py-4 px-6 font-extrabold text-gray-900">{sub.name}</td>
                  <td className="py-4 px-6 font-semibold text-gray-600">{sub.ca} / 40</td>
                  <td className="py-4 px-6 font-semibold text-gray-600">{sub.exam} / 60</td>
                  <td className="py-4 px-6 font-black text-[#146ef5]">{sub.total}%</td>
                  <td className="py-4 px-6">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black ${
                        sub.total >= 75
                          ? "bg-emerald-50 text-emerald-700"
                          : sub.total >= 65
                          ? "bg-blue-50 text-[#146ef5]"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {sub.grade}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-xs font-semibold text-gray-600">{sub.remarks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

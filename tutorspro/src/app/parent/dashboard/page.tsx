"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { useAuthStore } from "@/store/useAuthStore";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import {
  ChartBarIcon,
  ClockIcon,
  ChatBubbleLeftRightIcon,
  BellIcon,
  AcademicCapIcon,
} from "@heroicons/react/24/outline";

interface AssessmentItem {
  id: string;
  subject: string;
  learning_objective: string;
  understanding: number;
  application: number;
  engagement: number;
  independence: number;
  improvement: number;
  weighted_score: number;
  performance_level: string;
  tutor_observation?: string;
  homework_assigned?: string;
  attendance_status?: string;
  created_at: string;
}

export default function ParentDashboard() {
  const user = useAuthStore((s) => s.user);
  const [mounted, setMounted] = useState(false);
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);

  useEffect(() => {
    setMounted(true);
    const loadParentReport = async () => {
      if (!getStoredAccessToken()) return;
      try {
        const res = await api.get("/lessons/assessments");
        setAssessments(res.data?.assessments || []);
      } catch {
        // graceful empty state
      }
    };
    loadParentReport();
  }, []);

  const firstName = mounted ? (user?.full_name || user?.name || "Guardian").split(" ")[0] : "Guardian";
  const overallPerformance =
    assessments.length > 0
      ? Math.round((assessments.reduce((s, a) => s + a.weighted_score, 0) / assessments.length) * 10) / 10
      : 0;
  const attendedCount = assessments.filter((a) => !a.attendance_status || a.attendance_status === "ATTENDED").length;
  const rescheduledCount = assessments.filter((a) => a.attendance_status === "RESCHEDULED").length;
  const missedCount = assessments.filter((a) => a.attendance_status === "MISSED").length;
  const latestReport = assessments[0];

  return (
    <MotionRise>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Welcome back, {firstName}.</h1>
          <p className="text-sm text-gray-500 mt-1">
            Guardian Learning Report • {assessments.length} completed lessons &amp; weekly mastery tracking
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/parent/feedback"
            className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2"
          >
            <ChatBubbleLeftRightIcon className="w-4 h-4 text-blue-600" strokeWidth={2} />
            Share Feedback
          </Link>
          <Link
            href="/parent/progress"
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2"
          >
            <ChartBarIcon className="w-4 h-4" strokeWidth={2} />
            Detailed Progress
          </Link>
        </div>
      </div>

      {/* Top Metric Cards */}
      <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="bg-gradient-to-br from-[#146ef5] to-[#0a2e70] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
          <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-white/10 rounded-full filter blur-[3rem] opacity-60" />
          <div className="flex justify-between items-start z-10">
            <h3 className="text-xl font-medium text-white/90">Learning Score</h3>
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">
              <AcademicCapIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div className="z-10">
            <div className="flex items-baseline gap-2">
              <h2 className="text-5xl font-bold tracking-tight text-white">{overallPerformance}%</h2>
            </div>
            <p className="text-sm text-white/75 mt-2 font-medium">Across {assessments.length} assessed lessons</p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
          <div className="flex justify-between items-start">
            <h3 className="text-lg font-medium text-gray-500">Attendance</h3>
            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <ClockIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div>
            <h2 className="text-4xl font-bold tracking-tight text-gray-900">{attendedCount}</h2>
            <p className="text-xs text-gray-500 font-medium mt-3">
              {rescheduledCount} rescheduled · {missedCount} missed
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
          <div className="flex justify-between items-start">
            <h3 className="text-lg font-medium text-gray-500">Tutor Notes</h3>
            <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-colors">
              <ChatBubbleLeftRightIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div>
            <h2 className="text-4xl font-bold tracking-tight text-gray-900">
              {assessments.filter((a) => Boolean(a.tutor_observation?.trim())).length}
            </h2>
            <p className="text-xs text-gray-500 font-medium mt-3">Published session observations</p>
          </div>
        </div>

        <div className="bg-[#0B1021] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
          <div className="flex justify-between items-start z-10">
            <h3 className="text-lg font-medium text-blue-200">Latest Focus</h3>
            <div className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center">
              <BellIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div className="z-10">
            <h4 className="text-xl font-bold text-white mb-1 truncate">
              {latestReport ? latestReport.subject : "No Reports Yet"}
            </h4>
            <p className="text-sm text-slate-400 mb-4 truncate">
              {latestReport ? latestReport.learning_objective : "Updates appear after lessons."}
            </p>
            <div className="inline-flex items-center gap-2 bg-blue-500/20 border border-blue-500/30 text-blue-300 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider">
              {latestReport ? latestReport.performance_level : "ACTIVE DIGEST"}
            </div>
          </div>
        </div>
      </MotionStagger>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                Recent Lesson Reports
              </span>
              <Link href="/parent/history" className="text-xs font-semibold text-blue-600 hover:underline">
                Session History
              </Link>
            </div>
            {assessments.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">
                No lesson reports yet. Completed tutoring sessions will appear here with 5-dimension scores and tutor comments.
              </p>
            ) : (
              <div className="space-y-4">
                {assessments.slice(0, 5).map((a) => (
                  <div key={a.id} className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-bold text-gray-900">{a.subject}</span>
                        <span className="text-xs text-gray-500 ml-2">— {a.learning_objective}</span>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-xs font-bold">
                        {a.weighted_score}% · {a.performance_level}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] text-gray-600">
                      <div>Understanding: <strong>{a.understanding}/4</strong></div>
                      <div>Application: <strong>{a.application}/4</strong></div>
                      <div>Engagement: <strong>{a.engagement}/4</strong></div>
                      <div>Independence: <strong>{a.independence}/4</strong></div>
                      <div>Improvement: <strong>{a.improvement}/4</strong></div>
                    </div>
                    {a.tutor_observation && (
                      <p className="text-xs text-gray-700">
                        <strong>Tutor comment:</strong> {a.tutor_observation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-3 flex flex-col gap-6">
          <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <span className="bg-amber-50 text-amber-700 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                Recommended at Home
              </span>
              <Link href="/parent/notifications" className="text-xs font-semibold text-blue-600 hover:underline">
                Alerts
              </Link>
            </div>
            {assessments.filter((a) => Boolean(a.homework_assigned?.trim())).length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">
                Recommended home practice and revision tasks from tutors will appear here.
              </p>
            ) : (
              <div className="space-y-3">
                {assessments
                  .filter((a) => Boolean(a.homework_assigned?.trim()))
                  .slice(0, 5)
                  .map((a) => (
                    <div key={a.id} className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
                      <div className="text-xs font-bold text-gray-900 mb-1">{a.subject}</div>
                      <p className="text-xs text-gray-600">{a.homework_assigned}</p>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

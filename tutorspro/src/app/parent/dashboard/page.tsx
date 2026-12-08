"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import {
  ChartBarIcon,
  ClockIcon,
  ChatBubbleLeftRightIcon,
  BellIcon,
  ArrowUpRightIcon,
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
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);

  useEffect(() => {
    const loadParentReport = async () => {
      try {
        const res = await api.get("/lessons/assessments");
        setAssessments(res.data?.assessments || []);
      } catch {
        // graceful empty state
      }
    };
    loadParentReport();
  }, []);

  const overallPerformance =
    assessments.length > 0
      ? Math.round((assessments.reduce((s, a) => s + a.weighted_score, 0) / assessments.length) * 10) / 10
      : 0;
  const attendedCount = assessments.filter((a) => !a.attendance_status || a.attendance_status === "ATTENDED").length;
  const rescheduledCount = assessments.filter((a) => a.attendance_status === "RESCHEDULED").length;
  const missedCount = assessments.filter((a) => a.attendance_status === "MISSED").length;

  return (
    <>
      <MotionRise className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 mt-2">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Parent Learning Report</h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor lesson attendance, 5-dimension learning progress, tutor observations, and home practice.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/parent/progress"
            className="bg-[#146ef5] hover:bg-[#105bd1] text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-[#146ef5]/20 transition-all flex items-center gap-2"
          >
            <ChartBarIcon className="w-4 h-4" />
            Detailed Progress
          </Link>
          <Link
            href="/parent/feedback"
            className="bg-white border border-[#146ef5] text-[#146ef5] hover:bg-[#f6f9f8] text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2"
          >
            <ChatBubbleLeftRightIcon className="w-4 h-4" />
            Share Feedback
          </Link>
        </div>
      </MotionRise>

      <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-gradient-to-br from-[#146ef5] to-[#0a2e70] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between min-h-[180px] text-white">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-white/90">Overall Learning Score</h3>
            <Link href="/parent/progress" className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center hover:bg-white hover:text-[#146ef5] transition-colors">
              <ArrowUpRightIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight mb-1">{overallPerformance}%</div>
            <p className="text-xs text-white/75">Across {assessments.length} completed lessons</p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between min-h-[180px]">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Lessons Attended</h3>
            <Link href="/parent/history" className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900">
              <ClockIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight text-gray-900 mb-1">{attendedCount}</div>
            <p className="text-xs text-gray-500">
              {rescheduledCount} rescheduled · {missedCount} missed
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between min-h-[180px]">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Tutor Observations</h3>
            <Link href="/parent/feedback" className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900">
              <ChatBubbleLeftRightIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight text-gray-900 mb-1">
              {assessments.filter((a) => Boolean(a.tutor_observation?.trim())).length}
            </div>
            <p className="text-xs text-gray-500">Published session reports</p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between min-h-[180px]">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Session Alerts</h3>
            <Link href="/parent/notifications" className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900">
              <BellIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight text-gray-900 mb-1">Active</div>
            <p className="text-xs text-gray-500">Post-lesson &amp; weekly digests</p>
          </div>
        </div>
      </MotionStagger>

      <div className="bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">Recent Lesson Reports &amp; Home Practice</h2>
          <Link href="/parent/history" className="text-xs font-semibold text-[#146ef5] hover:underline">
            Session History
          </Link>
        </div>
        {assessments.length === 0 ? (
          <p className="text-sm text-gray-500 py-8 text-center">
            No lesson reports yet. Completed tutoring sessions will appear here with dimension scores, tutor comments, and recommended home activities.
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
                  <span className="px-3 py-1 rounded-full bg-blue-50 text-[#146ef5] text-xs font-bold">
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
                {a.homework_assigned && (
                  <p className="text-xs text-gray-600">
                    <strong>Recommended at home:</strong> {a.homework_assigned}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

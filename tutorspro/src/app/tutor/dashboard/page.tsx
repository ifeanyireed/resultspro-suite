"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import LessonAssessmentForm from "@/components/LessonAssessmentForm";
import {
  CalendarIcon,
  VideoCameraIcon,
  ClipboardDocumentCheckIcon,
  BanknotesIcon,
  ArrowUpRightIcon,
  StarIcon,
} from "@heroicons/react/24/outline";

interface BookingItem {
  id: string;
  student_id: string;
  subject: string;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  total_amount: number;
  status: string;
  meeting_url?: string;
}

interface AssessmentItem {
  id: string;
  subject: string;
  learning_objective: string;
  weighted_score: number;
  performance_level: string;
  created_at: string;
}

export default function TutorDashboard() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [showRubric, setShowRubric] = useState(false);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [bRes, aRes] = await Promise.allSettled([
          api.get("/bookings"),
          api.get("/lessons/assessments"),
        ]);
        if (bRes.status === "fulfilled") {
          setBookings(bRes.value.data?.bookings || []);
        }
        if (aRes.status === "fulfilled") {
          setAssessments(aRes.value.data?.assessments || []);
        }
      } catch {
        // graceful empty state
      }
    };
    loadDashboard();
  }, []);

  const upcomingCount = bookings.filter((b) => b.status === "CONFIRMED" || b.status === "PENDING").length;
  const completedCount = bookings.filter((b) => b.status === "COMPLETED").length;
  const totalEarned = bookings
    .filter((b) => b.status === "COMPLETED")
    .reduce((sum, b) => sum + (b.total_amount || 0), 0);
  const avgStudentScore =
    assessments.length > 0
      ? Math.round((assessments.reduce((s, a) => s + a.weighted_score, 0) / assessments.length) * 10) / 10
      : 0;

  return (
    <>
      <MotionRise className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 mt-2">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Tutor Lesson Workspace</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage upcoming classes, launch the live whiteboard, and submit 5-dimension lesson reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/tutor/classroom"
            className="bg-[#146ef5] hover:bg-[#105bd1] text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-[#146ef5]/20 transition-all flex items-center gap-2"
          >
            <VideoCameraIcon className="w-4 h-4" />
            Launch Classroom
          </Link>
          <button
            type="button"
            onClick={() => setShowRubric((prev) => !prev)}
            className="bg-white border border-[#146ef5] text-[#146ef5] hover:bg-[#f6f9f8] text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2"
          >
            <ClipboardDocumentCheckIcon className="w-4 h-4" />
            {showRubric ? "Close Lesson Rubric" : "Record Lesson Assessment"}
          </button>
        </div>
      </MotionRise>

      {showRubric && (
        <div className="mb-8">
          <LessonAssessmentForm onSubmitted={() => setShowRubric(false)} />
        </div>
      )}

      {/* Top Metric Cards */}
      <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-gradient-to-br from-[#146ef5] to-[#0a2e70] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between min-h-[180px] text-white">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-white/90">Upcoming Sessions</h3>
            <Link href="/tutor/calendar" className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center hover:bg-white hover:text-[#146ef5] transition-colors">
              <ArrowUpRightIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight mb-1">{upcomingCount}</div>
            <p className="text-xs text-white/75 flex items-center gap-1">
              <CalendarIcon className="w-3.5 h-3.5" /> Scheduled &amp; pending requests
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between min-h-[180px]">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Completed Lessons</h3>
            <Link href="/tutor/student-progress" className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900">
              <ArrowUpRightIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight text-gray-900 mb-1">{completedCount}</div>
            <p className="text-xs text-gray-500">{assessments.length} lesson reports submitted</p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between min-h-[180px]">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Avg Student Mastery</h3>
            <Link href="/tutor/student-progress" className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900">
              <StarIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight text-gray-900 mb-1">{avgStudentScore}%</div>
            <p className="text-xs text-gray-500">5-dimension rubric average</p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between min-h-[180px]">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Lesson Earnings</h3>
            <Link href="/tutor/payouts" className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900">
              <BanknotesIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight text-gray-900 mb-1">₦{totalEarned.toLocaleString()}</div>
            <p className="text-xs text-gray-500">Escrow-protected tutoring income</p>
          </div>
        </div>
      </MotionStagger>

      {/* Upcoming Sessions & Recent Assessments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">Upcoming &amp; Recent Classes</h2>
            <Link href="/tutor/requests" className="text-xs font-semibold text-[#146ef5] hover:underline">
              View All
            </Link>
          </div>
          {bookings.length === 0 ? (
            <p className="text-sm text-gray-500 py-6 text-center">No scheduled sessions yet. Set your availability in Calendar.</p>
          ) : (
            <div className="space-y-3">
              {bookings.slice(0, 5).map((b) => (
                <div key={b.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div>
                    <div className="text-sm font-bold text-gray-900">{b.subject}</div>
                    <div className="text-xs text-gray-500">
                      {new Date(b.scheduled_date).toLocaleDateString()} · {b.start_time} – {b.end_time}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-[#146ef5]">
                    {b.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">Recent Lesson Reports</h2>
            <Link href="/tutor/student-progress" className="text-xs font-semibold text-[#146ef5] hover:underline">
              Student Analytics
            </Link>
          </div>
          {assessments.length === 0 ? (
            <p className="text-sm text-gray-500 py-6 text-center">
              No lesson assessments recorded yet. Click &ldquo;Record Lesson Assessment&rdquo; after your next session.
            </p>
          ) : (
            <div className="space-y-3">
              {assessments.slice(0, 5).map((a) => (
                <div key={a.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div>
                    <div className="text-sm font-bold text-gray-900">{a.subject}</div>
                    <div className="text-xs text-gray-500 line-clamp-1">{a.learning_objective}</div>
                  </div>
                  <div className="text-right shrink-0 ml-4">
                    <div className="text-sm font-bold text-gray-900">{a.weighted_score}%</div>
                    <div className="text-[11px] text-gray-500">{a.performance_level}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

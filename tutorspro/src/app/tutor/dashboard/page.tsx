"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { useAuthStore } from "@/store/useAuthStore";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import LessonAssessmentForm from "../../../components/LessonAssessmentForm";
import {
  CalendarIcon,
  VideoCameraIcon,
  ClipboardDocumentCheckIcon,
  BanknotesIcon,
  ClockIcon,
  TrophyIcon,
  BookOpenIcon,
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
  const user = useAuthStore((s) => s.user);
  const [mounted, setMounted] = useState(false);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [showRubric, setShowRubric] = useState(false);

  useEffect(() => {
    setMounted(true);
    const loadDashboard = async () => {
      if (!getStoredAccessToken()) return;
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

  const firstName = mounted ? (user?.full_name || user?.name || "Tutor").split(" ")[0] : "Tutor";
  const upcomingBookings = bookings.filter((b) => b.status === "CONFIRMED" || b.status === "PENDING");
  const nextSession = upcomingBookings[0];
  const completedCount = bookings.filter((b) => b.status === "COMPLETED").length;
  const totalEarned = bookings
    .filter((b) => b.status === "COMPLETED")
    .reduce((sum, b) => sum + (b.total_amount || 0), 0);
  const avgStudentScore =
    assessments.length > 0
      ? Math.round((assessments.reduce((s, a) => s + a.weighted_score, 0) / assessments.length) * 10) / 10
      : 0;

  return (
    <MotionRise>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Welcome back, {firstName}.</h1>
          <p className="text-sm text-gray-500 mt-1">
            Instructor Workspace • {upcomingBookings.length} upcoming {upcomingBookings.length === 1 ? "session" : "sessions"} &amp; {assessments.length} submitted reports
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowRubric((prev) => !prev)}
            className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
          >
            <ClipboardDocumentCheckIcon className="w-4 h-4 text-blue-600" strokeWidth={2} />
            {showRubric ? "Close Lesson Rubric" : "Record Lesson Assessment"}
          </button>
          <Link
            href="/tutor/classroom"
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2"
          >
            <VideoCameraIcon className="w-4 h-4" strokeWidth={2} />
            Launch Classroom
          </Link>
        </div>
      </div>

      {showRubric && (
        <div className="mb-6">
          <LessonAssessmentForm onSubmitted={() => setShowRubric(false)} />
        </div>
      )}

      {/* Top Metric Cards (coursespro 4-card aspect-square grid) */}
      <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {/* Card 1: Hero Accent */}
        <div className="bg-gradient-to-br from-[#146ef5] to-[#0a2e70] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
          <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-white/10 rounded-full filter blur-[3rem] opacity-60" />
          <div className="flex justify-between items-start z-10">
            <h3 className="text-xl font-medium text-white/90">Upcoming</h3>
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">
              <CalendarIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div className="z-10">
            <div className="flex items-baseline gap-2">
              <h2 className="text-5xl font-bold tracking-tight text-white">{upcomingBookings.length}</h2>
              <span className="text-white/80 font-medium">Classes</span>
            </div>
            <p className="text-sm text-white/75 mt-2 font-medium">{completedCount} completed sessions</p>
          </div>
        </div>

        {/* Card 2: Student Mastery */}
        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
          <div className="flex justify-between items-start">
            <h3 className="text-lg font-medium text-gray-500">Student Mastery</h3>
            <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <TrophyIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div>
            <h2 className="text-4xl font-bold tracking-tight text-gray-900">{avgStudentScore}%</h2>
            <div className="w-full bg-gray-100 rounded-full h-2 mt-4 mb-2">
              <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${Math.min(avgStudentScore, 100)}%` }} />
            </div>
            <p className="text-xs text-gray-500 font-medium">{assessments.length} 5-dimension reports</p>
          </div>
        </div>

        {/* Card 3: Escrow Earnings */}
        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
          <div className="flex justify-between items-start">
            <h3 className="text-lg font-medium text-gray-500">Earnings</h3>
            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <BanknotesIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div>
            <h2 className="text-4xl font-bold tracking-tight text-gray-900">₦{totalEarned.toLocaleString()}</h2>
            <p className="text-xs text-gray-500 font-medium mt-3">Escrow-protected tutoring payouts</p>
          </div>
        </div>

        {/* Card 4: Dark Feature Card */}
        <div className="bg-[#0B1021] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
          <div className="flex justify-between items-start z-10">
            <h3 className="text-lg font-medium text-blue-200">Next Session</h3>
            <div className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center">
              <BookOpenIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div className="z-10">
            <h4 className="text-xl font-bold text-white mb-1 truncate">
              {nextSession ? nextSession.subject : "No Upcoming Session"}
            </h4>
            <p className="text-sm text-slate-400 mb-4 truncate">
              {nextSession ? `Status: ${nextSession.status}` : "Set availability in Calendar."}
            </p>
            <div className="inline-flex items-center gap-2 bg-blue-500/20 border border-blue-500/30 text-blue-300 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider">
              <ClockIcon className="w-4 h-4" strokeWidth={2} />
              {nextSession ? `${nextSession.start_time} – ${nextSession.end_time}` : "TBD"}
            </div>
          </div>
        </div>
      </MotionStagger>

      {/* Main Content Grid (coursespro 7-column layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                Schedule &amp; Requests
              </span>
              <Link href="/tutor/requests" className="text-xs font-semibold text-blue-600 hover:underline">
                View All
              </Link>
            </div>
            {bookings.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">No scheduled sessions yet. Update your availability in Calendar.</p>
            ) : (
              <div className="space-y-3">
                {bookings.slice(0, 5).map((b) => (
                  <div key={b.id} className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
                    <div>
                      <div className="text-sm font-bold text-gray-900">{b.subject}</div>
                      <div className="text-xs text-gray-500">
                        {new Date(b.scheduled_date).toLocaleDateString()} · {b.start_time} – {b.end_time}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-600">
                      {b.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-3 flex flex-col gap-6">
          <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <span className="bg-purple-50 text-purple-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                Lesson Reports
              </span>
              <Link href="/tutor/student-progress" className="text-xs font-semibold text-blue-600 hover:underline">
                Student Analytics
              </Link>
            </div>
            {assessments.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">
                No lesson reports submitted yet. Use &ldquo;Record Lesson Assessment&rdquo; after a session.
              </p>
            ) : (
              <div className="space-y-3">
                {assessments.slice(0, 5).map((a) => (
                  <div key={a.id} className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-gray-900 truncate">{a.subject}</div>
                      <div className="text-xs text-gray-500 truncate">{a.learning_objective}</div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <div className="text-sm font-bold text-gray-900">{a.weighted_score}%</div>
                      <div className="text-[11px] text-gray-500">{a.performance_level}</div>
                    </div>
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

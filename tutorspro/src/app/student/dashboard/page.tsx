"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import StudentExperienceForm from "@/components/StudentExperienceModal";
import {
  MagnifyingGlassCircleIcon,
  VideoCameraIcon,
  CalendarIcon,
  TrophyIcon,
  WalletIcon,
  ArrowUpRightIcon,
} from "@heroicons/react/24/outline";

interface BookingItem {
  id: string;
  tutor_id: string;
  subject: string;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  status: string;
  meeting_url?: string;
}

interface AssessmentItem {
  id: string;
  subject: string;
  learning_objective: string;
  weighted_score: number;
  performance_level: string;
  homework_assigned?: string;
  next_lesson_plan?: string;
}

export default function StudentDashboard() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [feedbackBooking, setFeedbackBooking] = useState<BookingItem | null>(null);

  useEffect(() => {
    const loadStudentData = async () => {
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
    loadStudentData();
  }, []);

  const upcomingCount = bookings.filter((b) => b.status === "CONFIRMED" || b.status === "PENDING").length;
  const pendingHomework = assessments.filter((a) => Boolean(a.homework_assigned?.trim())).length;
  const avgMastery =
    assessments.length > 0
      ? Math.round((assessments.reduce((s, a) => s + a.weighted_score, 0) / assessments.length) * 10) / 10
      : 0;

  return (
    <>
      <MotionRise className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 mt-2">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Student Learning Hub</h1>
          <p className="text-sm text-gray-500 mt-1">
            Join live tutoring sessions, review homework &amp; lesson feedback, and track your skill mastery.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/student/find-tutor"
            className="bg-[#146ef5] hover:bg-[#105bd1] text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-[#146ef5]/20 transition-all flex items-center gap-2"
          >
            <MagnifyingGlassCircleIcon className="w-4 h-4" />
            Find a Tutor
          </Link>
          <Link
            href="/student/classroom"
            className="bg-white border border-[#146ef5] text-[#146ef5] hover:bg-[#f6f9f8] text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2"
          >
            <VideoCameraIcon className="w-4 h-4" />
            Join Live Class
          </Link>
        </div>
      </MotionRise>

      <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-gradient-to-br from-[#146ef5] to-[#0a2e70] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between min-h-[180px] text-white">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-white/90">Upcoming Classes</h3>
            <Link href="/student/classes" className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center hover:bg-white hover:text-[#146ef5] transition-colors">
              <ArrowUpRightIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight mb-1">{upcomingCount}</div>
            <p className="text-xs text-white/75 flex items-center gap-1">
              <CalendarIcon className="w-3.5 h-3.5" /> Scheduled 1-on-1 sessions
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between min-h-[180px]">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Overall Mastery</h3>
            <Link href="/student/progress" className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900">
              <TrophyIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight text-gray-900 mb-1">{avgMastery}%</div>
            <p className="text-xs text-gray-500">Across {assessments.length} assessed lessons</p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between min-h-[180px]">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Practice &amp; Homework</h3>
            <Link href="/student/assignments" className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900">
              <ArrowUpRightIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight text-gray-900 mb-1">{pendingHomework}</div>
            <p className="text-xs text-gray-500">Assigned follow-up tasks</p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between min-h-[180px]">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Session Wallet</h3>
            <Link href="/student/wallet" className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900">
              <WalletIcon className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <div className="text-4xl font-bold tracking-tight text-gray-900 mb-1">Active</div>
            <p className="text-xs text-gray-500">Manage credits &amp; session packs</p>
          </div>
        </div>
      </MotionStagger>

      {feedbackBooking && (
        <div className="mb-6">
          <StudentExperienceForm
            bookingId={feedbackBooking.id}
            tutorId={feedbackBooking.tutor_id}
            onSubmitted={() => setFeedbackBooking(null)}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">Your Scheduled Lessons</h2>
            <Link href="/student/bookings" className="text-xs font-semibold text-[#146ef5] hover:underline">
              Book Session
            </Link>
          </div>
          {bookings.length === 0 ? (
            <p className="text-sm text-gray-500 py-6 text-center">No lessons booked yet. Browse verified tutors to get started.</p>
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
                  <button
                    type="button"
                    onClick={() => setFeedbackBooking(b)}
                    className="text-xs font-semibold text-[#146ef5] hover:underline"
                  >
                    Rate Lesson
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">Recent Lesson Feedback &amp; Homework</h2>
            <Link href="/student/progress" className="text-xs font-semibold text-[#146ef5] hover:underline">
              Full Progress
            </Link>
          </div>
          {assessments.length === 0 ? (
            <p className="text-sm text-gray-500 py-6 text-center">Your post-lesson assessments and homework will appear here.</p>
          ) : (
            <div className="space-y-3">
              {assessments.slice(0, 5).map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-gray-50 border border-gray-100 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-gray-900">{a.subject}</span>
                    <span className="text-xs font-bold text-[#146ef5]">{a.weighted_score}% · {a.performance_level}</span>
                  </div>
                  <p className="text-xs text-gray-600">{a.learning_objective}</p>
                  {a.homework_assigned && (
                    <p className="text-xs text-gray-500">Homework: {a.homework_assigned}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

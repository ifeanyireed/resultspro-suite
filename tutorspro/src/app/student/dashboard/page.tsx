"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { useAuthStore } from "@/store/useAuthStore";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import StudentExperienceForm from "@/components/StudentExperienceModal";
import {
  MagnifyingGlassCircleIcon,
  VideoCameraIcon,
  CalendarIcon,
  TrophyIcon,
  ClipboardDocumentCheckIcon,
  ClockIcon,
  BookOpenIcon,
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
  const user = useAuthStore((s) => s.user);
  const [mounted, setMounted] = useState(false);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [feedbackBooking, setFeedbackBooking] = useState<BookingItem | null>(null);

  useEffect(() => {
    setMounted(true);
    const loadStudentData = async () => {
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
    loadStudentData();
  }, []);

  const firstName = mounted ? (user?.full_name || user?.name || "Student").split(" ")[0] : "Student";
  const upcomingBookings = bookings.filter((b) => b.status === "CONFIRMED" || b.status === "PENDING");
  const nextClass = upcomingBookings[0];
  const pendingHomework = assessments.filter((a) => Boolean(a.homework_assigned?.trim())).length;
  const avgMastery =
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
            Learner Hub • {upcomingBookings.length} upcoming {upcomingBookings.length === 1 ? "class" : "classes"} &amp; {assessments.length} assessed lessons
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/student/classroom"
            className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2"
          >
            <VideoCameraIcon className="w-4 h-4 text-emerald-500" strokeWidth={2} />
            Join Live Class
          </Link>
          <Link
            href="/student/find-tutor"
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2"
          >
            <MagnifyingGlassCircleIcon className="w-4 h-4" strokeWidth={2} />
            Find a Tutor
          </Link>
        </div>
      </div>

      {/* Top Metric Cards */}
      <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
          <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-white/10 rounded-full filter blur-[3rem] opacity-60" />
          <div className="flex justify-between items-start z-10">
            <h3 className="text-xl font-medium text-white/90">Scheduled</h3>
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">
              <CalendarIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div className="z-10">
            <div className="flex items-baseline gap-2">
              <h2 className="text-5xl font-bold tracking-tight text-white">{upcomingBookings.length}</h2>
              <span className="text-white/80 font-medium">Sessions</span>
            </div>
            <p className="text-sm text-white/75 mt-2 font-medium">1-on-1 live tutoring</p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
          <div className="flex justify-between items-start">
            <h3 className="text-lg font-medium text-gray-500">Mastery</h3>
            <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <TrophyIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div>
            <h2 className="text-4xl font-bold tracking-tight text-gray-900">{avgMastery}%</h2>
            <div className="w-full bg-gray-100 rounded-full h-2 mt-4 mb-2">
              <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${Math.min(avgMastery, 100)}%` }} />
            </div>
            <p className="text-xs text-gray-500 font-medium">{assessments.length} assessed lessons</p>
          </div>
        </div>

        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
          <div className="flex justify-between items-start">
            <h3 className="text-lg font-medium text-gray-500">Session Tasks</h3>
            <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-colors">
              <ClipboardDocumentCheckIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div>
            <h2 className="text-4xl font-bold tracking-tight text-gray-900">{pendingHomework}</h2>
            <p className="text-xs text-gray-500 font-medium mt-3">Assigned homework &amp; practice</p>
          </div>
        </div>

        <div className="bg-[#0B1021] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
          <div className="flex justify-between items-start z-10">
            <h3 className="text-lg font-medium text-blue-200">Next Class</h3>
            <div className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center">
              <BookOpenIcon className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>
          <div className="z-10">
            <h4 className="text-xl font-bold text-white mb-1 truncate">
              {nextClass ? nextClass.subject : "No Upcoming Class"}
            </h4>
            <p className="text-sm text-slate-400 mb-4 truncate">
              {nextClass ? new Date(nextClass.scheduled_date).toLocaleDateString() : "Book a verified tutor."}
            </p>
            <div className="inline-flex items-center gap-2 bg-blue-500/20 border border-blue-500/30 text-blue-300 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider">
              <ClockIcon className="w-4 h-4" strokeWidth={2} />
              {nextClass ? `${nextClass.start_time} – ${nextClass.end_time}` : "TBD"}
            </div>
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

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                Your Lessons
              </span>
              <Link href="/student/bookings" className="text-xs font-semibold text-blue-600 hover:underline">
                Book Session
              </Link>
            </div>
            {bookings.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">No lessons booked yet. Browse verified tutors to get started.</p>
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
                    <button
                      type="button"
                      onClick={() => setFeedbackBooking(b)}
                      className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      Rate Lesson
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-3 flex flex-col gap-6">
          <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                Feedback &amp; Homework
              </span>
              <Link href="/student/progress" className="text-xs font-semibold text-blue-600 hover:underline">
                Full Progress
              </Link>
            </div>
            {assessments.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">Your post-lesson assessments and homework will appear here.</p>
            ) : (
              <div className="space-y-3">
                {assessments.slice(0, 5).map((a) => (
                  <div key={a.id} className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-gray-900">{a.subject}</span>
                      <span className="text-xs font-bold text-blue-600">{a.weighted_score}% · {a.performance_level}</span>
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
      </div>
    </MotionRise>
  );
}

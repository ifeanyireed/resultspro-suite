"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { RoleGate } from "@/components/RoleGate";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { toast } from "react-hot-toast";
import {
  CalendarIcon,
  ClockIcon,
  UserIcon,
  WalletIcon,
  PlusIcon,
  XMarkIcon,
  VideoCameraIcon,
} from "@heroicons/react/24/outline";

interface BookingItem {
  id: string;
  tutor_id?: string;
  tutor?: string;
  subject: string;
  scheduled_date?: string;
  date?: string;
  start_time?: string;
  end_time?: string;
  time?: string;
  total_amount?: number;
  price?: string;
  status: string;
  meeting_url?: string;
}

interface TutorOption {
  id: string;
  name: string;
  subjects?: string[];
  hourlyRate?: number;
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [tutors, setTutors] = useState<TutorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewBooking, setShowNewBooking] = useState(false);

  const [selectedTutorId, setSelectedTutorId] = useState("");
  const [subject, setSubject] = useState("Mathematics");
  const [scheduledDate, setScheduledDate] = useState("");
  const [startTime, setStartTime] = useState("15:00");
  const [endTime, setEndTime] = useState("16:00");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchBookingsAndTutors = async () => {
    try {
      setLoading(true);
      const [bRes, tRes] = await Promise.allSettled([
        getStoredAccessToken() ? api.get("/bookings") : Promise.resolve({ data: { bookings: [] } }),
        api.get("/public/tutors"),
      ]);

      if (bRes.status === "fulfilled") {
        const raw = bRes.value.data;
        const list = Array.isArray(raw) ? raw : raw?.bookings;
        setBookings(Array.isArray(list) ? list : []);
      } else {
        setBookings([]);
      }

      if (tRes.status === "fulfilled") {
        const rawT = tRes.value.data;
        const tList = Array.isArray(rawT) ? rawT : rawT?.tutors;
        const cleanTutors = Array.isArray(tList) ? tList : [];
        setTutors(cleanTutors);
        if (cleanTutors.length > 0 && !selectedTutorId) {
          setSelectedTutorId(cleanTutors[0].id);
        }
      }
    } catch {
      console.warn("Unable to load bookings");
      setBookings([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookingsAndTutors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTutorId || !scheduledDate) {
      toast.error("Please choose a tutor and date.");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/bookings", {
        tutor_id: selectedTutorId,
        student_id: "self",
        subject,
        scheduled_date: new Date(`${scheduledDate}T${startTime}:00Z`).toISOString(),
        start_time: startTime,
        end_time: endTime,
        hours: 1,
        notes,
      });
      toast.success("Session booked!");
      setShowNewBooking(false);
      setNotes("");
      fetchBookingsAndTutors();
    } catch {
      toast.error("Could not complete booking. Please sign in or check slot availability.");
    } finally {
      setSubmitting(false);
    }
  };

  const safeBookings = Array.isArray(bookings) ? bookings : [];
  const completedCount = safeBookings.filter((b) => String(b.status).toUpperCase() === "COMPLETED").length;
  const pendingCount = safeBookings.filter((b) => String(b.status).toUpperCase() === "PENDING").length;
  const confirmedCount = safeBookings.filter((b) => String(b.status).toUpperCase() === "CONFIRMED").length;

  return (
    <RoleGate allowedRoles={["STUDENT", "PARENT", "SUPERADMIN"]}>
      <MotionRise>
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">My Bookings</h1>
            <p className="text-sm text-gray-500 mt-1">
              Schedule 1-on-1 tutoring sessions, track confirmations, and join live classrooms.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/student/find-tutor"
              className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors"
            >
              Browse Tutors
            </Link>
            <button
              type="button"
              onClick={() => setShowNewBooking((prev) => !prev)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2 cursor-pointer"
            >
              {showNewBooking ? <XMarkIcon className="w-4 h-4" /> : <PlusIcon className="w-4 h-4" />}
              {showNewBooking ? "Close Form" : "Book New Session"}
            </button>
          </div>
        </div>

        {/* Inline New Booking Form */}
        {showNewBooking && (
          <form
            onSubmit={handleCreateBooking}
            className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm mb-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-gray-900">Schedule a 1-on-1 Session</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Tutor</label>
                <select
                  value={selectedTutorId}
                  onChange={(e) => setSelectedTutorId(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 bg-white"
                  required
                >
                  {tutors.length === 0 ? (
                    <option value="">No tutors available</option>
                  ) : (
                    tutors.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} {t.hourlyRate ? `(₦${t.hourlyRate.toLocaleString()}/hr)` : ""}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Date</label>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Start</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-2 py-2.5 text-sm text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">End</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-2 py-2.5 text-sm text-gray-900"
                  />
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Learning Goal / Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Topics you want to cover..."
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || tutors.length === 0}
                className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? "Booking..." : "Confirm Booking"}
              </button>
            </div>
          </form>
        )}

        {/* 7-column coursespro layout */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
          <div className="lg:col-span-4 space-y-4">
            {loading ? (
              <div className="bg-white rounded-[1.5rem] p-12 border border-gray-100 shadow-sm flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
              </div>
            ) : safeBookings.length > 0 ? (
              safeBookings.map((booking) => {
                const statusUpper = String(booking.status || "PENDING").toUpperCase();
                const displayDate = booking.scheduled_date
                  ? new Date(booking.scheduled_date).toLocaleDateString()
                  : booking.date || "TBD";
                const displayTime =
                  booking.start_time && booking.end_time
                    ? `${booking.start_time} – ${booking.end_time}`
                    : booking.time || "TBD";
                const displayPrice =
                  typeof booking.total_amount === "number"
                    ? `₦${booking.total_amount.toLocaleString()}`
                    : booking.price || "Session Pack";

                return (
                  <div
                    key={booking.id}
                    className="p-6 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm hover:shadow-md transition-all"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                          <UserIcon className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-gray-900">{booking.subject}</h3>
                          <p className="text-xs text-gray-500">{booking.tutor || "Assigned Tutor"}</p>
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                          statusUpper === "CONFIRMED" || statusUpper === "COMPLETED"
                            ? "bg-emerald-50 text-emerald-700"
                            : statusUpper === "CANCELLED"
                            ? "bg-red-50 text-red-600"
                            : "bg-blue-50 text-blue-600"
                        }`}
                      >
                        {statusUpper}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-4 text-sm text-gray-600">
                      <div className="flex items-center gap-2">
                        <CalendarIcon className="w-4 h-4 text-gray-400" />
                        <span>{displayDate}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <ClockIcon className="w-4 h-4 text-gray-400" />
                        <span>{displayTime}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                      <span className="text-sm font-bold text-gray-900">{displayPrice}</span>
                      <Link
                        href="/student/classroom"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white text-xs font-semibold transition-colors"
                      >
                        <VideoCameraIcon className="w-4 h-4" />
                        Open Classroom
                      </Link>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-12 rounded-[1.5rem] bg-white border border-dashed border-gray-200 text-center space-y-3">
                <p className="text-gray-900 font-bold">No bookings yet</p>
                <p className="text-sm text-gray-500">
                  Book a 1-on-1 session with a verified tutor to start your learning plan.
                </p>
                <button
                  type="button"
                  onClick={() => setShowNewBooking(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                >
                  <PlusIcon className="w-4 h-4" />
                  Schedule Your First Lesson
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-3 space-y-6">
            <section className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white mb-5 relative z-10">
                <WalletIcon className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-white mb-1 relative z-10">Session Wallet</h3>
              <p className="text-xs text-slate-400 mb-5 relative z-10">
                Manage prepaid hour credits, bundle packs, and escrow payments.
              </p>
              <Link
                href="/student/wallet"
                className="block w-full text-center py-3 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors relative z-10"
              >
                Manage Wallet
              </Link>
            </section>

            <section className="p-6 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm">
              <h4 className="text-sm font-bold text-gray-900 mb-4">Booking Summary</h4>
              <div className="space-y-3">
                {[
                  { label: "Confirmed", value: confirmedCount },
                  { label: "Pending", value: pendingCount },
                  { label: "Completed", value: completedCount },
                ].map((s) => (
                  <div key={s.label} className="flex justify-between items-center text-sm">
                    <span className="text-gray-500">{s.label}</span>
                    <span className="font-bold text-gray-900">{s.value}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </MotionRise>
    </RoleGate>
  );
}

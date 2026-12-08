"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { toast } from "react-hot-toast";
import {
  CalendarIcon,
  ClockIcon,
  PlusIcon,
  VideoCameraIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline";

interface BookingSlot {
  id: string;
  subject: string;
  scheduled_date?: string;
  start_time?: string;
  end_time?: string;
  status: string;
}

export default function TutorCalendar() {
  const [bookings, setBookings] = useState<BookingSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState("Monday");

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const timeSlots = ["09:00", "11:00", "13:00", "15:00", "17:00", "19:00"];
  const [availableSlots, setAvailableSlots] = useState<Record<string, string[]>>({
    Monday: ["09:00", "15:00", "17:00"],
    Tuesday: ["11:00", "15:00"],
    Wednesday: ["09:00", "13:00", "17:00"],
    Thursday: ["11:00", "17:00"],
    Friday: ["09:00", "15:00"],
    Saturday: ["11:00", "13:00"],
  });

  useEffect(() => {
    const fetchBookings = async () => {
      if (!getStoredAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get("/bookings");
        const list = Array.isArray(res.data?.bookings) ? res.data.bookings : [];
        setBookings(list);
      } catch {
        console.warn("Unable to load tutor bookings");
        setBookings([]);
      } finally {
        setLoading(false);
      }
    };
    fetchBookings();
  }, []);

  const toggleSlot = (day: string, slot: string) => {
    setAvailableSlots((prev) => {
      const current = prev[day] || [];
      const updated = current.includes(slot) ? current.filter((s) => s !== slot) : [...current, slot];
      return { ...prev, [day]: updated };
    });
    toast.success(`Updated ${day} ${slot} availability`);
  };

  return (
    <MotionRise>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Calendar &amp; Availability</h1>
          <p className="text-sm text-gray-500 mt-1">
            Configure weekly teaching slots and review upcoming confirmed sessions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/tutor/requests"
            className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors"
          >
            Class Requests
          </Link>
          <Link
            href="/tutor/classroom"
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all inline-flex items-center gap-2"
          >
            <VideoCameraIcon className="w-4 h-4" />
            Launch Classroom
          </Link>
        </div>
      </div>

      {/* Day Pills */}
      <div className="flex gap-2 overflow-x-auto pb-4 mb-6">
        {days.map((day) => (
          <button
            key={day}
            type="button"
            onClick={() => setSelectedDay(day)}
            className={`px-5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${
              selectedDay === day
                ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
            }`}
          >
            {day}
          </button>
        ))}
      </div>

      {/* 7-column coursespro grid */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
              {selectedDay} Teaching Slots
            </span>
            <span className="text-xs text-gray-500">Click to toggle availability</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {timeSlots.map((slot) => {
              const active = (availableSlots[selectedDay] || []).includes(slot);
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => toggleSlot(selectedDay, slot)}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    active
                      ? "bg-blue-50 border-blue-200 text-blue-700"
                      : "bg-gray-50 border-gray-100 text-gray-500 hover:bg-gray-100"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <ClockIcon className="w-4 h-4" />
                    {active ? <CheckCircleIcon className="w-4 h-4 text-blue-600" /> : <PlusIcon className="w-4 h-4" />}
                  </div>
                  <div className="text-sm font-bold">{slot}</div>
                  <div className="text-[11px]">{active ? "Open for booking" : "Unavailable"}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-3 space-y-6">
          <div className="bg-[#0B1021] text-white rounded-[1.5rem] p-6 md:p-8 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center mb-4 relative z-10">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold mb-1 relative z-10">Booked Sessions</h3>
            <p className="text-xs text-slate-400 mb-4 relative z-10">
              {loading ? "Loading..." : `${bookings.length} total scheduled sessions`}
            </p>
            <div className="space-y-2.5 relative z-10">
              {bookings.slice(0, 4).map((b) => (
                <div key={b.id} className="p-3 rounded-xl bg-white/10 border border-white/10 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-white">{b.subject}</div>
                    <div className="text-[11px] text-slate-300">
                      {b.scheduled_date ? new Date(b.scheduled_date).toLocaleDateString() : "TBD"} · {b.start_time}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold uppercase text-blue-300">{b.status}</span>
                </div>
              ))}
              {!loading && bookings.length === 0 && (
                <p className="text-xs text-slate-400">No booked sessions yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

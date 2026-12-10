"use client";

import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { CalendarIcon, ClockIcon } from "@heroicons/react/24/outline";

interface SessionHistoryItem {
  id: string;
  subject: string;
  scheduled_date?: string;
  start_time?: string;
  end_time?: string;
  status: string;
  total_amount?: number;
}

export default function ParentHistory() {
  const [sessions, setSessions] = useState<SessionHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      if (!getStoredAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get("/bookings");
        const list = Array.isArray(res.data?.bookings) ? res.data.bookings : [];
        setSessions(list);
      } catch {
        console.warn("Unable to load session history");
        setSessions([]);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, []);

  const attended = sessions.filter((s) => s.status === "COMPLETED" || s.status === "CONFIRMED").length;
  const cancelled = sessions.filter((s) => s.status === "CANCELLED").length;

  return (
    <MotionRise>
      <div className="mb-8 mt-2">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Session History</h1>
        <p className="text-sm text-gray-500 mt-1">
          Complete log of attended, scheduled, and rescheduled tutoring sessions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 space-y-4">
          {loading ? (
            <div className="bg-white rounded-[1.5rem] p-12 border border-gray-100 shadow-sm flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="p-12 rounded-[1.5rem] bg-white border border-dashed border-gray-200 text-center space-y-2">
              <ClockIcon className="w-8 h-8 text-gray-300 mx-auto" />
              <p className="text-gray-900 font-bold">No session history yet</p>
              <p className="text-sm text-gray-500">Booked and completed sessions for your child will appear here.</p>
            </div>
          ) : (
            sessions.map((item) => (
              <div key={item.id} className="p-5 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-gray-900">{item.subject}</div>
                  <div className="text-xs text-gray-500 flex items-center gap-2 mt-1">
                    <CalendarIcon className="w-3.5 h-3.5" />
                    {item.scheduled_date ? new Date(item.scheduled_date).toLocaleDateString() : "TBD"} · {item.start_time} – {item.end_time}
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase ${
                    item.status === "CANCELLED" ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-3">
          <div className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm space-y-3">
            <h3 className="text-lg font-bold">Attendance Summary</h3>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-white/10">
                <div className="text-2xl font-bold">{attended}</div>
                <div className="text-xs text-slate-300">Active / Completed</div>
              </div>
              <div className="p-4 rounded-2xl bg-white/10">
                <div className="text-2xl font-bold">{cancelled}</div>
                <div className="text-xs text-slate-300">Cancelled</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

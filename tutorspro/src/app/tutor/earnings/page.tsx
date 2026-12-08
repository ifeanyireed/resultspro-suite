"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { MotionRise } from "@/components/ScrollRiseProvider";
import {
  BanknotesIcon,
  CalendarIcon,
  ArrowUpRightIcon,
} from "@heroicons/react/24/outline";

interface BookingEarning {
  id: string;
  subject: string;
  total_amount: number;
  status: string;
  scheduled_date?: string;
}

export default function TutorEarnings() {
  const [bookings, setBookings] = useState<BookingEarning[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEarnings = async () => {
      if (!getStoredAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get("/bookings");
        const list = Array.isArray(res.data?.bookings) ? res.data.bookings : [];
        setBookings(list);
      } catch {
        console.warn("Unable to load tutor earnings");
        setBookings([]);
      } finally {
        setLoading(false);
      }
    };
    fetchEarnings();
  }, []);

  const completed = bookings.filter((b) => b.status === "COMPLETED");
  const pendingEscrow = bookings.filter((b) => b.status === "CONFIRMED" || b.status === "PENDING");
  const totalCleared = completed.reduce((s, b) => s + (b.total_amount || 0), 0);
  const totalPending = pendingEscrow.reduce((s, b) => s + (b.total_amount || 0), 0);

  return (
    <MotionRise>
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Earnings Ledger</h1>
          <p className="text-sm text-gray-500 mt-1">
            Track escrow-protected tutoring revenue across completed and upcoming lessons.
          </p>
        </div>
        <Link
          href="/tutor/payouts"
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all inline-flex items-center gap-2"
        >
          <BanknotesIcon className="w-4 h-4" /> Request Payout
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 space-y-6">
          <div className="p-8 rounded-[1.5rem] bg-[#0B1021] text-white relative overflow-hidden shadow-sm">
            <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-blue-500/20 rounded-full filter blur-[3rem]" />
            <div className="relative z-10 flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-widest text-blue-300">Cleared Earnings</span>
              <BanknotesIcon className="w-6 h-6 text-white/80" />
            </div>
            <div className="text-4xl font-bold tracking-tight relative z-10 mb-1">
              ₦{totalCleared.toLocaleString()}
            </div>
            <p className="text-xs text-slate-400 relative z-10">
              ₦{totalPending.toLocaleString()} currently held in escrow for {pendingEscrow.length} scheduled sessions
            </p>
          </div>

          <div className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm">
            <h2 className="text-base font-bold text-gray-900 mb-4">Session Breakdown</h2>
            {loading ? (
              <div className="py-8 flex justify-center">
                <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-blue-600" />
              </div>
            ) : bookings.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">No tutoring earnings recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => (
                  <div key={b.id} className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                        <ArrowUpRightIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-gray-900">{b.subject}</div>
                        <div className="text-xs text-gray-500 flex items-center gap-1">
                          <CalendarIcon className="w-3.5 h-3.5" />
                          {b.scheduled_date ? new Date(b.scheduled_date).toLocaleDateString() : "Scheduled"}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-gray-900">₦{(b.total_amount || 0).toLocaleString()}</div>
                      <div className="text-[10px] font-bold uppercase text-blue-600">{b.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-3 space-y-6">
          <div className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-gray-900">Summary</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Completed Lessons</span>
                <span className="font-bold text-gray-900">{completed.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">In Escrow</span>
                <span className="font-bold text-gray-900">₦{totalPending.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Available for Payout</span>
                <span className="font-bold text-emerald-600">₦{totalCleared.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

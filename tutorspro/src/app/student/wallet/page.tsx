"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { RoleGate } from "@/components/RoleGate";
import { MotionRise } from "@/components/ScrollRiseProvider";
import {
  WalletIcon,
  ShieldCheckIcon,
  ClockIcon,
  ArrowUpRightIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";

interface BookingTx {
  id: string;
  subject: string;
  total_amount: number;
  status: string;
  scheduled_date?: string;
}

export default function StudentWallet() {
  const [bookings, setBookings] = useState<BookingTx[]>([]);
  const [entitled, setEntitled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchWallet = async () => {
      if (!getStoredAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const [bRes, eRes] = await Promise.allSettled([
          api.get("/bookings"),
          api.get("/entitlements/check"),
        ]);
        if (bRes.status === "fulfilled") {
          const list = Array.isArray(bRes.value.data?.bookings) ? bRes.value.data.bookings : [];
          setBookings(list);
        }
        if (eRes.status === "fulfilled") {
          setEntitled(Boolean(eRes.value.data?.allowed));
        }
      } catch {
        console.warn("Unable to load wallet activity");
      } finally {
        setLoading(false);
      }
    };
    fetchWallet();
  }, []);

  const totalSpent = bookings.reduce((sum, b) => sum + (b.total_amount || 0), 0);

  return (
    <RoleGate allowedRoles={["STUDENT", "PARENT", "SUPERADMIN"]}>
      <MotionRise>
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Session Wallet</h1>
            <p className="text-sm text-gray-500 mt-1">
              Manage prepaid session packs, escrow-protected lesson payments, and receipts.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/pricing"
              className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors"
            >
              View Bundles
            </Link>
            <Link
              href="/student/bookings"
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all inline-flex items-center gap-2"
            >
              <PlusIcon className="w-4 h-4" /> Book Session
            </Link>
          </div>
        </div>

        {/* 7-column coursespro layout */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
          <div className="lg:col-span-4 space-y-6">
            {/* Dark Hero Wallet Card */}
            <div className="p-8 rounded-[1.5rem] bg-[#0B1021] text-white relative overflow-hidden shadow-sm">
              <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-blue-500/20 rounded-full filter blur-[3rem]" />
              <div className="relative z-10 flex items-center justify-between mb-6">
                <span className="text-xs font-bold uppercase tracking-widest text-blue-300">
                  {entitled ? "Active Session Pack" : "Pay-Per-Session Escrow"}
                </span>
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                  <WalletIcon className="w-5 h-5 text-white" />
                </div>
              </div>
              <div className="relative z-10">
                <div className="text-4xl font-bold tracking-tight text-white mb-1">
                  ₦{totalSpent.toLocaleString()}
                </div>
                <p className="text-xs text-slate-400">
                  Total across {bookings.length} booked {bookings.length === 1 ? "session" : "sessions"}
                </p>
              </div>
            </div>

            {/* Transaction History */}
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Payment Activity
                </span>
              </div>

              {loading ? (
                <div className="py-10 flex justify-center">
                  <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-blue-600" />
                </div>
              ) : bookings.length === 0 ? (
                <p className="text-sm text-gray-500 py-8 text-center">
                  No session transactions yet. Book a lesson or select a bundle plan to get started.
                </p>
              ) : (
                <div className="space-y-3">
                  {bookings.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                          <ArrowUpRightIcon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-gray-900">{tx.subject}</div>
                          <div className="text-xs text-gray-500 flex items-center gap-1">
                            <ClockIcon className="w-3.5 h-3.5" />
                            {tx.scheduled_date ? new Date(tx.scheduled_date).toLocaleDateString() : "Scheduled"}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-gray-900">₦{(tx.total_amount || 0).toLocaleString()}</div>
                        <div className="text-[10px] font-bold uppercase text-blue-600">{tx.status}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-6">
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm space-y-4">
              <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <ShieldCheckIcon className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Escrow Session Protection</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Every TutorsPRO booking is held in escrow until your live lesson is completed, protecting both learners and verified tutors.
              </p>
              <Link
                href="/pricing"
                className="inline-flex items-center justify-center w-full py-2.5 rounded-full bg-gray-50 border border-gray-200 text-gray-700 hover:bg-gray-100 text-xs font-semibold transition-colors"
              >
                Explore 10-Session Bundles
              </Link>
            </div>
          </div>
        </div>
      </MotionRise>
    </RoleGate>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { toast } from "react-hot-toast";
import {
  InboxIcon,
  CalendarIcon,
  ClockIcon,
  CheckIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";

interface RequestItem {
  id: string;
  student_id: string;
  subject: string;
  scheduled_date?: string;
  start_time?: string;
  end_time?: string;
  total_amount?: number;
  status: string;
  notes?: string;
}

export default function TutorRequests() {
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRequests = async () => {
      if (!getStoredAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get("/bookings");
        const list = Array.isArray(res.data?.bookings) ? res.data.bookings : [];
        setRequests(list);
      } catch {
        console.warn("Unable to load booking requests");
        setRequests([]);
      } finally {
        setLoading(false);
      }
    };
    fetchRequests();
  }, []);

  const handleLocalStatus = (id: string, nextStatus: string) => {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)));
    toast.success(`Session marked ${nextStatus.toLowerCase()}`);
  };

  const pendingCount = requests.filter((r) => r.status === "PENDING").length;

  return (
    <MotionRise>
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Class Requests</h1>
          <p className="text-sm text-gray-500 mt-1">
            Review incoming student booking requests and manage confirmed lessons.
          </p>
        </div>
        <Link
          href="/tutor/calendar"
          className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors"
        >
          Manage Availability
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 space-y-4">
          {loading ? (
            <div className="bg-white rounded-[1.5rem] p-12 border border-gray-100 shadow-sm flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : requests.length > 0 ? (
            requests.map((req) => (
              <div key={req.id} className="p-6 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                      {req.subject[0] || "S"}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-gray-900">{req.subject}</h3>
                      <p className="text-xs text-gray-500">Student ID: {req.student_id}</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-[11px] font-bold uppercase">
                    {req.status}
                  </span>
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <CalendarIcon className="w-4 h-4 text-gray-400" />
                    {req.scheduled_date ? new Date(req.scheduled_date).toLocaleDateString() : "TBD"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <ClockIcon className="w-4 h-4 text-gray-400" />
                    {req.start_time} – {req.end_time}
                  </span>
                  {typeof req.total_amount === "number" && (
                    <span className="font-bold text-gray-900">₦{req.total_amount.toLocaleString()}</span>
                  )}
                </div>

                {req.notes && <p className="text-xs text-gray-600 bg-gray-50 p-3 rounded-xl">{req.notes}</p>}

                {req.status === "PENDING" && (
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleLocalStatus(req.id, "CONFIRMED")}
                      className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckIcon className="w-4 h-4" /> Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLocalStatus(req.id, "CANCELLED")}
                      className="px-4 py-2 rounded-full bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <XMarkIcon className="w-4 h-4" /> Decline
                    </button>
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="p-12 rounded-[1.5rem] bg-white border border-dashed border-gray-200 text-center space-y-2">
              <InboxIcon className="w-8 h-8 text-gray-300 mx-auto" />
              <p className="text-gray-900 font-bold">No booking requests</p>
              <p className="text-sm text-gray-500">New student requests will appear here as soon as they book a slot.</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-3">
          <div className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
            <h3 className="text-lg font-bold mb-2 relative z-10">Request Queue</h3>
            <p className="text-3xl font-bold mb-1 relative z-10">{pendingCount} Pending</p>
            <p className="text-xs text-slate-400 relative z-10">
              Confirming requests promptly improves your response score in the public tutor directory.
            </p>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

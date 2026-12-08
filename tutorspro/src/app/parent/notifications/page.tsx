"use client";

import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { BellIcon, CheckCircleIcon } from "@heroicons/react/24/outline";

interface AlertItem {
  id: string;
  title: string;
  message: string;
  type: "assessment" | "booking";
  date: string;
}

export default function ParentNotifications() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [filter, setFilter] = useState<"all" | "assessment" | "booking">("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAlerts = async () => {
      if (!getStoredAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const [aRes, bRes] = await Promise.allSettled([
          api.get("/lessons/assessments"),
          api.get("/bookings"),
        ]);
        const built: AlertItem[] = [];
        if (aRes.status === "fulfilled" && Array.isArray(aRes.value.data?.assessments)) {
          for (const a of aRes.value.data.assessments.slice(0, 5)) {
            built.push({
              id: `a-${a.id}`,
              title: `${a.subject} Lesson Report Published`,
              message: `${a.learning_objective} (${a.weighted_score}% · ${a.performance_level})`,
              type: "assessment",
              date: a.created_at ? new Date(a.created_at).toLocaleDateString() : "Recent",
            });
          }
        }
        if (bRes.status === "fulfilled" && Array.isArray(bRes.value.data?.bookings)) {
          for (const b of bRes.value.data.bookings.slice(0, 5)) {
            built.push({
              id: `b-${b.id}`,
              title: `${b.subject} Session ${b.status}`,
              message: `Scheduled for ${b.scheduled_date ? new Date(b.scheduled_date).toLocaleDateString() : "TBD"} at ${b.start_time}`,
              type: "booking",
              date: b.scheduled_date ? new Date(b.scheduled_date).toLocaleDateString() : "Upcoming",
            });
          }
        }
        setAlerts(built);
      } catch {
        console.warn("Unable to load session alerts");
      } finally {
        setLoading(false);
      }
    };
    fetchAlerts();
  }, []);

  const visible = filter === "all" ? alerts : alerts.filter((a) => a.type === filter);

  return (
    <MotionRise>
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 mt-2 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Session Alerts</h1>
          <p className="text-sm text-gray-500 mt-1">
            Post-lesson report notifications and booking schedule updates.
          </p>
        </div>
        <div className="flex gap-2">
          {(["all", "assessment", "booking"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-4 py-2 rounded-full text-xs font-semibold capitalize border cursor-pointer ${
                filter === tab
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 space-y-3">
          {loading ? (
            <div className="bg-white rounded-[1.5rem] p-12 border border-gray-100 shadow-sm flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : visible.length === 0 ? (
            <div className="p-12 rounded-[1.5rem] bg-white border border-dashed border-gray-200 text-center space-y-2">
              <BellIcon className="w-8 h-8 text-gray-300 mx-auto" />
              <p className="text-gray-900 font-bold">No notifications</p>
              <p className="text-sm text-gray-500">You&apos;re all caught up on lesson alerts.</p>
            </div>
          ) : (
            visible.map((alert) => (
              <div key={alert.id} className="p-5 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <CheckCircleIcon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-gray-900">{alert.title}</h3>
                    <span className="text-[11px] text-gray-400">{alert.date}</span>
                  </div>
                  <p className="text-xs text-gray-600 mt-1">{alert.message}</p>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-3">
          <div className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm space-y-3">
            <h3 className="text-lg font-bold">Automated Digests</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every completed lesson triggers a summary notification, plus a consolidated weekly learning report.
            </p>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

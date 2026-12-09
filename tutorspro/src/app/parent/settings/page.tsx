"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { toast } from "react-hot-toast";
import {
  Cog6ToothIcon,
  BellIcon,
  ChartBarIcon,
  ChatBubbleLeftRightIcon,
} from "@heroicons/react/24/outline";

export default function ParentSettings() {
  const [lessonAlerts, setLessonAlerts] = useState(true);
  const [weeklyReports, setWeeklyReports] = useState(true);
  const [attendanceAlerts, setAttendanceAlerts] = useState(true);

  const handleSave = () => {
    toast.success("Guardian preferences saved");
  };

  return (
    <MotionRise>
      <div className="mb-8 mt-2">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Guardian Settings</h1>
        <p className="text-sm text-gray-500 mt-1">
          Manage weekly learning report digests, attendance alerts, and notification preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm space-y-6">
          <div className="flex items-center gap-2">
            <BellIcon className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-gray-900">Notification Preferences</h2>
          </div>

          <div className="space-y-4">
            {[
              { label: "Post-lesson report notifications", state: lessonAlerts, setState: setLessonAlerts },
              { label: "Weekly consolidated learning report", state: weeklyReports, setState: setWeeklyReports },
              { label: "Session attendance & reschedule alerts", state: attendanceAlerts, setState: setAttendanceAlerts },
            ].map((item) => (
              <label key={item.label} className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-100 cursor-pointer">
                <span className="text-sm font-medium text-gray-800">{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.state}
                  onChange={(e) => item.setState(e.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
          >
            Save Preferences
          </button>
        </div>

        <div className="lg:col-span-3 space-y-4">
          <div className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm space-y-4">
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
              <Cog6ToothIcon className="w-5 h-5 text-blue-300" />
            </div>
            <h3 className="text-lg font-bold">Quick Links</h3>
            <div className="space-y-2">
              <Link
                href="/parent/progress"
                className="flex items-center gap-2.5 p-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold transition-colors"
              >
                <ChartBarIcon className="w-4 h-4 text-blue-300" />
                Mentorship Progress
              </Link>
              <Link
                href="/parent/feedback"
                className="flex items-center gap-2.5 p-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold transition-colors"
              >
                <ChatBubbleLeftRightIcon className="w-4 h-4 text-emerald-300" />
                Tutor Feedback
              </Link>
            </div>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

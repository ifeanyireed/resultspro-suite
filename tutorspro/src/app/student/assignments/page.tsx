"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { RoleGate } from "@/components/RoleGate";
import { MotionRise } from "@/components/ScrollRiseProvider";
import {
  DocumentTextIcon,
  ClockIcon,
  CheckCircleIcon,
  AcademicCapIcon,
} from "@heroicons/react/24/outline";

interface AssessmentTask {
  id: string;
  subject: string;
  learning_objective: string;
  homework_assigned?: string;
  tutor_observation?: string;
  weighted_score?: number;
  performance_level?: string;
  created_at?: string;
}

export default function AssignmentsPage() {
  const [tasks, setTasks] = useState<AssessmentTask[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTasks = async () => {
      if (!getStoredAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get("/lessons/assessments");
        const raw = res.data?.assessments;
        const list = Array.isArray(raw) ? raw : [];
        setTasks(list.filter((a: AssessmentTask) => Boolean(a.homework_assigned?.trim())));
      } catch {
        console.warn("Unable to load session tasks");
        setTasks([]);
      } finally {
        setLoading(false);
      }
    };
    fetchTasks();
  }, []);

  return (
    <RoleGate allowedRoles={["STUDENT", "PARENT", "SUPERADMIN"]}>
      <MotionRise>
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Session Tasks &amp; Homework</h1>
            <p className="text-sm text-gray-500 mt-1">
              Review tutor-assigned homework, next-lesson preparation, and post-lesson feedback.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/student/progress"
              className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors"
            >
              View Progress Reports
            </Link>
            <div className="px-5 py-2.5 rounded-full bg-blue-50 text-blue-600 text-sm font-semibold flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4" />
              {tasks.length} {tasks.length === 1 ? "Task" : "Tasks"}
            </div>
          </div>
        </div>

        {/* 7-column coursespro layout */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
          <div className="lg:col-span-4 space-y-4">
            {loading ? (
              <div className="bg-white rounded-[1.5rem] p-12 border border-gray-100 shadow-sm flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
              </div>
            ) : tasks.length > 0 ? (
              tasks.map((item) => (
                <div
                  key={item.id}
                  className="p-6 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm hover:shadow-md transition-all"
                >
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <DocumentTextIcon className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-gray-900">{item.subject}</h3>
                        <p className="text-xs text-gray-500">{item.learning_objective}</p>
                      </div>
                    </div>
                    {typeof item.weighted_score === "number" && (
                      <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-xs font-bold shrink-0">
                        {item.weighted_score}% · {item.performance_level}
                      </span>
                    )}
                  </div>

                  <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 text-sm text-gray-700 mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1">
                      Assigned Homework
                    </span>
                    {item.homework_assigned}
                  </div>

                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span className="flex items-center gap-1.5">
                      <ClockIcon className="w-4 h-4 text-gray-400" />
                      {item.created_at ? new Date(item.created_at).toLocaleDateString() : "Recent lesson"}
                    </span>
                    <Link href="/student/classroom" className="font-semibold text-blue-600 hover:underline">
                      Review in Classroom
                    </Link>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-12 rounded-[1.5rem] bg-white border border-dashed border-gray-200 text-center space-y-2">
                <p className="text-gray-900 font-bold">No homework tasks yet</p>
                <p className="text-sm text-gray-500">
                  Tasks assigned by your tutor after completed lessons will appear here.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-3 space-y-6">
            <section className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white mb-5 relative z-10">
                <AcademicCapIcon className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-white mb-1 relative z-10">Practice Guide</h3>
              <p className="text-xs text-slate-400 mb-4 relative z-10">
                Complete follow-up exercises before your next session so your tutor can confirm skill mastery.
              </p>
              <ul className="space-y-2 text-xs text-slate-300 relative z-10">
                <li className="flex items-center gap-2">
                  <CheckCircleIcon className="w-4 h-4 text-blue-400 shrink-0" />
                  Review shared lesson notes first
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircleIcon className="w-4 h-4 text-blue-400 shrink-0" />
                  Attempt problems independently before checking hints
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircleIcon className="w-4 h-4 text-blue-400 shrink-0" />
                  Flag tricky questions for your next 5-min diagnostic check
                </li>
              </ul>
            </section>
          </div>
        </div>
      </MotionRise>
    </RoleGate>
  );
}

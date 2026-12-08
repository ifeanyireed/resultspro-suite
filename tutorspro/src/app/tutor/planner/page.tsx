"use client";

import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { MotionRise } from "@/components/ScrollRiseProvider";
import LessonAssessmentForm from "@/components/LessonAssessmentForm";
import { BookOpenIcon, ClockIcon } from "@heroicons/react/24/outline";

interface PlanReport {
  id: string;
  subject: string;
  learning_objective: string;
  next_lesson_plan?: string;
  homework_assigned?: string;
  created_at?: string;
}

export default function TutorPlanner() {
  const [reports, setReports] = useState<PlanReport[]>([]);
  const [loading, setLoading] = useState(true);

  const loadPlans = async () => {
    if (!getStoredAccessToken()) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get("/lessons/assessments");
      const list = Array.isArray(res.data?.assessments) ? res.data.assessments : [];
      setReports(list);
    } catch {
      console.warn("Unable to load lesson plans");
      setReports([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  return (
    <MotionRise>
      <div className="mb-8 mt-2">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Lesson Planner &amp; Objectives</h1>
        <p className="text-sm text-gray-500 mt-1">
          Plan objectives, record 5-dimension assessments, and define next-lesson actions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4">
          <LessonAssessmentForm onSubmitted={loadPlans} />
        </div>

        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <BookOpenIcon className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-gray-900">Next-Lesson Queue</h2>
            </div>

            {loading ? (
              <div className="py-8 flex justify-center">
                <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-blue-600" />
              </div>
            ) : reports.length === 0 ? (
              <p className="text-sm text-gray-500 py-6 text-center">
                Submitted lesson plans and next-step objectives will appear here.
              </p>
            ) : (
              <div className="space-y-3">
                {reports.slice(0, 6).map((r) => (
                  <div key={r.id} className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                    <div className="text-sm font-bold text-gray-900">{r.subject}</div>
                    <div className="text-xs text-gray-600">{r.next_lesson_plan || r.learning_objective}</div>
                    <div className="text-[11px] text-gray-400 flex items-center gap-1 pt-1">
                      <ClockIcon className="w-3.5 h-3.5" />
                      {r.created_at ? new Date(r.created_at).toLocaleDateString() : "Recent"}
                    </div>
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

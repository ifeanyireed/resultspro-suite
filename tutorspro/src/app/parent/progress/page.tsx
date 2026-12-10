"use client";

import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { ChartBarIcon, AcademicCapIcon } from "@heroicons/react/24/outline";

interface AssessmentItem {
  id: string;
  subject: string;
  learning_objective: string;
  understanding: number;
  application: number;
  engagement: number;
  independence: number;
  improvement: number;
  weighted_score: number;
  performance_level: string;
  mastery_stage?: string;
  next_lesson_plan?: string;
}

export default function ParentProgress() {
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProgress = async () => {
      if (!getStoredAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get("/lessons/assessments");
        const list = Array.isArray(res.data?.assessments) ? res.data.assessments : [];
        setAssessments(list);
      } catch {
        console.warn("Unable to load mentorship progress");
        setAssessments([]);
      } finally {
        setLoading(false);
      }
    };
    fetchProgress();
  }, []);

  const overall =
    assessments.length > 0
      ? Math.round((assessments.reduce((s, a) => s + a.weighted_score, 0) / assessments.length) * 10) / 10
      : 0;

  return (
    <MotionRise>
      <div className="mb-8 mt-2">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Mentorship Progress</h1>
        <p className="text-sm text-gray-500 mt-1">
          5-dimension learning rubric breakdown and skill mastery progression across lessons.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 space-y-4">
          {loading ? (
            <div className="bg-white rounded-[1.5rem] p-12 border border-gray-100 shadow-sm flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : assessments.length === 0 ? (
            <div className="p-12 rounded-[1.5rem] bg-white border border-dashed border-gray-200 text-center space-y-2">
              <ChartBarIcon className="w-8 h-8 text-gray-300 mx-auto" />
              <p className="text-gray-900 font-bold">No progress data yet</p>
              <p className="text-sm text-gray-500">
                Detailed 5-dimension mastery reports will appear here after your child&apos;s first assessed lesson.
              </p>
            </div>
          ) : (
            assessments.map((a) => (
              <div key={a.id} className="p-6 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-gray-900">{a.subject}</h3>
                    <p className="text-xs text-gray-500">{a.learning_objective}</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-xs font-bold">
                    {a.weighted_score}% · {a.performance_level}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs text-gray-600 bg-gray-50 p-3 rounded-xl">
                  <div>Understanding: <strong>{a.understanding}/4</strong></div>
                  <div>Application: <strong>{a.application}/4</strong></div>
                  <div>Engagement: <strong>{a.engagement}/4</strong></div>
                  <div>Independence: <strong>{a.independence}/4</strong></div>
                  <div>Improvement: <strong>{a.improvement}/4</strong></div>
                </div>

                {a.next_lesson_plan && (
                  <p className="text-xs text-gray-600">
                    <strong>Next lesson focus:</strong> {a.next_lesson_plan}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-3">
          <div className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
              <AcademicCapIcon className="w-5 h-5 text-blue-300" />
            </div>
            <h3 className="text-lg font-bold">Cumulative Mastery</h3>
            <div className="text-4xl font-bold">{overall}%</div>
            <p className="text-xs text-slate-400">
              Individual dimension scores are always shown alongside the weighted score so strengths never mask learning gaps.
            </p>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

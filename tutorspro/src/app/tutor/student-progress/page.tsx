"use client";

import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { MotionRise } from "@/components/ScrollRiseProvider";
import LessonAssessmentForm from "@/components/LessonAssessmentForm";
import {
  UsersIcon,
  MagnifyingGlassIcon,
  AcademicCapIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/outline";

interface AssessmentSummary {
  id: string;
  student_id: string;
  subject: string;
  learning_objective: string;
  weighted_score: number;
  performance_level: string;
  created_at?: string;
}

export default function TutorStudentProgress() {
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [showAssessForm, setShowAssessForm] = useState(false);

  const fetchAssessments = async () => {
    if (!getStoredAccessToken()) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get("/lessons/assessments");
      const list = Array.isArray(res.data?.assessments) ? res.data.assessments : [];
      setAssessments(list);
    } catch {
      console.warn("Unable to load student progress assessments");
      setAssessments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssessments();
  }, []);

  const filtered = assessments.filter(
    (a) =>
      a.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.learning_objective.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.student_id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const avgScore =
    assessments.length > 0
      ? Math.round((assessments.reduce((s, a) => s + a.weighted_score, 0) / assessments.length) * 10) / 10
      : 0;

  return (
    <MotionRise>
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Student Analytics</h1>
          <p className="text-sm text-gray-500 mt-1">
            Track 5-dimension mastery scores, learning objectives, and intervention needs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full md:w-64">
            <MagnifyingGlassIcon className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter by subject or topic..."
              className="w-full bg-white border border-gray-200 rounded-full py-2.5 pl-10 pr-4 text-sm text-gray-900 focus:border-blue-500 outline-none shadow-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAssessForm((v) => !v)}
            className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {showAssessForm ? "Close Rubric" : "New Assessment"}
            <ChevronRightIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showAssessForm && (
        <div className="mb-6">
          <LessonAssessmentForm
            onSubmitted={() => {
              setShowAssessForm(false);
              fetchAssessments();
            }}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 space-y-4">
          {loading ? (
            <div className="bg-white rounded-[1.5rem] p-12 border border-gray-100 shadow-sm flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 rounded-[1.5rem] bg-white border border-dashed border-gray-200 text-center space-y-2">
              <UsersIcon className="w-8 h-8 text-gray-300 mx-auto" />
              <p className="text-gray-900 font-bold">No student assessments yet</p>
              <p className="text-sm text-gray-500">
                Click &ldquo;New Assessment&rdquo; to record a 5-dimension student progress report.
              </p>
            </div>
          ) : (
            filtered.map((a) => (
              <div key={a.id} className="p-5 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-gray-900">{a.subject}</div>
                  <div className="text-xs text-gray-500">{a.learning_objective}</div>
                  <div className="text-[11px] text-gray-400 mt-1">Student: {a.student_id}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-bold text-gray-900">{a.weighted_score}%</div>
                  <div className="text-[11px] font-semibold text-blue-600">{a.performance_level}</div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-3 space-y-6">
          <div className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
              <AcademicCapIcon className="w-5 h-5 text-blue-300" />
            </div>
            <h3 className="text-lg font-bold">Average Student Mastery</h3>
            <div className="text-4xl font-bold">{avgScore}%</div>
            <p className="text-xs text-slate-400">
              Calculated across {assessments.length} submitted 5-dimension lesson rubrics.
            </p>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

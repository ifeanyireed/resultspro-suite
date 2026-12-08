"use client";

import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { MotionRise } from "@/components/ScrollRiseProvider";
import StudentExperienceForm from "@/components/StudentExperienceModal";
import { ChatBubbleLeftRightIcon, ShieldCheckIcon } from "@heroicons/react/24/outline";

interface LessonFeedbackItem {
  id: string;
  booking_id: string;
  tutor_id: string;
  subject: string;
  learning_objective: string;
  tutor_observation?: string;
  weighted_score?: number;
  performance_level?: string;
  created_at?: string;
}

export default function ParentFeedback() {
  const [items, setItems] = useState<LessonFeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLesson, setSelectedLesson] = useState<LessonFeedbackItem | null>(null);

  useEffect(() => {
    const fetchFeedback = async () => {
      if (!getStoredAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get("/lessons/assessments");
        const list = Array.isArray(res.data?.assessments) ? res.data.assessments : [];
        setItems(list);
      } catch {
        console.warn("Unable to load tutor feedback");
        setItems([]);
      } finally {
        setLoading(false);
      }
    };
    fetchFeedback();
  }, []);

  return (
    <MotionRise>
      <div className="mb-8 mt-2">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Tutor Feedback &amp; Experience</h1>
        <p className="text-sm text-gray-500 mt-1">
          Review published tutor observations and submit guardian experience ratings for younger learners.
        </p>
      </div>

      {selectedLesson && (
        <div className="mb-6">
          <StudentExperienceForm
            bookingId={selectedLesson.booking_id}
            tutorId={selectedLesson.tutor_id}
            submittedByParent
            onSubmitted={() => setSelectedLesson(null)}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 space-y-4">
          {loading ? (
            <div className="bg-white rounded-[1.5rem] p-12 border border-gray-100 shadow-sm flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : items.length === 0 ? (
            <div className="p-12 rounded-[1.5rem] bg-white border border-dashed border-gray-200 text-center space-y-2">
              <ChatBubbleLeftRightIcon className="w-8 h-8 text-gray-300 mx-auto" />
              <p className="text-gray-900 font-bold">No tutor feedback yet</p>
              <p className="text-sm text-gray-500">
                Observations and next-step recommendations from your child&apos;s tutor will appear here.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="p-6 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-gray-900">{item.subject}</h3>
                    <p className="text-xs text-gray-500">{item.learning_objective}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedLesson(item)}
                    className="px-3.5 py-1.5 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Rate Lesson
                  </button>
                </div>
                {item.tutor_observation && (
                  <p className="text-xs text-gray-700 bg-gray-50 p-3.5 rounded-xl">{item.tutor_observation}</p>
                )}
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-3">
          <div className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
              <ShieldCheckIcon className="w-5 h-5 text-emerald-400" />
            </div>
            <h3 className="text-lg font-bold">Guardian Feedback Loop</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Your feedback helps TutorsPRO track clarity, comfort, and teaching quality independently of exam scores.
            </p>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { StarIcon } from "@heroicons/react/24/solid";
import { ChatBubbleLeftRightIcon } from "@heroicons/react/24/outline";

interface ReviewItem {
  id: string;
  subject?: string;
  tutor_observation?: string;
  weighted_score?: number;
  performance_level?: string;
  created_at?: string;
}

export default function TutorReviews() {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReviews = async () => {
      if (!getStoredAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get("/lessons/assessments");
        const list = Array.isArray(res.data?.assessments) ? res.data.assessments : [];
        setItems(list);
      } catch {
        console.warn("Unable to load tutor reviews");
        setItems([]);
      } finally {
        setLoading(false);
      }
    };
    fetchReviews();
  }, []);

  return (
    <MotionRise>
      <div className="mb-8 mt-2">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Reviews &amp; Lesson Quality</h1>
        <p className="text-sm text-gray-500 mt-1">
          Student experience feedback and independent lesson quality metrics.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 space-y-4">
          {loading ? (
            <div className="bg-white rounded-[1.5rem] p-12 border border-gray-100 shadow-sm flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : items.length === 0 ? (
            <div className="p-12 rounded-[1.5rem] bg-white border border-dashed border-gray-200 text-center space-y-2">
              <ChatBubbleLeftRightIcon className="w-8 h-8 text-gray-300 mx-auto" />
              <p className="text-gray-900 font-bold">No reviews yet</p>
              <p className="text-sm text-gray-500">
                Completed lesson feedback and ratings from students and parents will appear here.
              </p>
            </div>
          ) : (
            items.map((r) => (
              <div key={r.id} className="p-6 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-gray-900">{r.subject || "Lesson Review"}</span>
                  <span className="text-xs font-bold text-blue-600">{r.weighted_score}% · {r.performance_level}</span>
                </div>
                {r.tutor_observation && <p className="text-xs text-gray-600">{r.tutor_observation}</p>}
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-3">
          <div className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm space-y-3">
            <div className="flex items-center gap-1 text-amber-400">
              {[1, 2, 3, 4, 5].map((n) => (
                <StarIcon key={n} className="w-5 h-5" />
              ))}
            </div>
            <h3 className="text-lg font-bold">Decoupled Quality Standard</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              TutorsPRO evaluates your teaching clarity, preparation, and adaptability separately from student academic test scores.
            </p>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

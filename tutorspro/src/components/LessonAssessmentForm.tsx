"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "react-hot-toast";
import { IconCheck, IconAlertTriangle } from "@tabler/icons-react";

interface LessonAssessmentFormProps {
  bookingId?: string;
  studentId?: string;
  studentName?: string;
  subject?: string;
  onSubmitted?: () => void;
}

const RUBRIC_DIMENSIONS = [
  { key: "understanding", label: "1. Understanding of Lesson Objectives", weight: 30 },
  { key: "application", label: "2. Practical Application", weight: 25 },
  { key: "engagement", label: "3. Participation & Engagement", weight: 15 },
  { key: "independence", label: "4. Independent Problem-Solving", weight: 15 },
  { key: "improvement", label: "5. Improvement During Lesson", weight: 15 },
] as const;

type RubricKey = (typeof RUBRIC_DIMENSIONS)[number]["key"];

export default function LessonAssessmentForm({
  bookingId = "",
  studentId = "",
  studentName = "Student",
  subject: defaultSubject = "Mathematics",
  onSubmitted,
}: LessonAssessmentFormProps) {
  const [subject, setSubject] = useState(defaultSubject);
  const [objective, setObjective] = useState("");
  const [scores, setScores] = useState<Record<RubricKey, number>>({
    understanding: 3,
    application: 3,
    engagement: 3,
    independence: 3,
    improvement: 3,
  });
  const [observation, setObservation] = useState("");
  const [nextLessonPlan, setNextLessonPlan] = useState("");
  const [homework, setHomework] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const weightedScore =
    Math.round(
      ((30 * scores.understanding +
        25 * scores.application +
        15 * scores.engagement +
        15 * scores.independence +
        15 * scores.improvement) /
        4) *
        10
    ) / 10;

  const performanceLevel =
    weightedScore >= 90
      ? "Excellent mastery"
      : weightedScore >= 75
      ? "Good progress"
      : weightedScore >= 60
      ? "Developing"
      : "Needs additional support";

  const lowUnderstandingMaskWarning = scores.understanding <= 2 && scores.engagement >= 3;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!objective.trim()) {
      toast.error("Please enter the lesson objective.");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/lessons/assessment", {
        booking_id: bookingId || `bk_${Date.now()}`,
        student_id: studentId || "student_demo",
        subject,
        learning_objective: objective,
        understanding: scores.understanding,
        application: scores.application,
        engagement: scores.engagement,
        independence: scores.independence,
        improvement: scores.improvement,
        tutor_observation: observation,
        next_lesson_plan: nextLessonPlan,
        homework_assigned: homework,
      });
      toast.success("Lesson assessment saved");
      setObjective("");
      setObservation("");
      setNextLessonPlan("");
      setHomework("");
      onSubmitted?.();
    } catch {
      toast.error("Failed to submit lesson assessment");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 pb-4">
        <div>
          <h3 className="text-xl font-bold text-gray-900">5-Dimension Lesson Assessment — {studentName}</h3>
          <p className="text-xs text-gray-500 mt-1">
            Evaluates understanding, application, engagement, independence, and improvement separately from tutor quality.
          </p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-black text-navy">{weightedScore}%</div>
          <div className="text-xs font-semibold text-blue-600">{performanceLevel}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Subject</label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Lesson Objective</label>
          <input
            type="text"
            placeholder="e.g. Solve two-digit addition with carrying"
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900"
            required
          />
        </div>
      </div>

      <div className="space-y-3">
        {RUBRIC_DIMENSIONS.map((dim) => (
          <div key={dim.key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-gray-50 border border-gray-100">
            <div>
              <span className="text-sm font-semibold text-gray-900">{dim.label}</span>
              <span className="ml-2 text-xs text-gray-500">({dim.weight}%)</span>
            </div>
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setScores((prev) => ({ ...prev, [dim.key]: val }))}
                  className={`w-9 h-9 rounded-lg text-sm font-bold transition-colors ${
                    scores[dim.key] === val
                      ? "bg-[#0D1060] text-white"
                      : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {lowUnderstandingMaskWarning && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
          <IconAlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            High participation with low understanding detected — individual dimension scores will be shown alongside {weightedScore}% so learning gaps are not masked.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Tutor Observation</label>
          <textarea
            rows={2}
            value={observation}
            onChange={(e) => setObservation(e.target.value)}
            placeholder="Key strengths & difficulties observed..."
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Next Lesson Plan</label>
          <textarea
            rows={2}
            value={nextLessonPlan}
            onChange={(e) => setNextLessonPlan(e.target.value)}
            placeholder="What should happen before/in the next lesson..."
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Homework Assigned</label>
          <textarea
            rows={2}
            value={homework}
            onChange={(e) => setHomework(e.target.value)}
            placeholder="Practice exercises for home..."
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0D1060] text-white text-sm font-bold hover:opacity-90 disabled:opacity-50"
        >
          <IconCheck className="w-4 h-4" />
          {submitting ? "Saving..." : "Submit Lesson Report"}
        </button>
      </div>
    </form>
  );
}

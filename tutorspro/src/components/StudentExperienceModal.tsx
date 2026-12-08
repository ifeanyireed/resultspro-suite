"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "react-hot-toast";
import { IconStar } from "@tabler/icons-react";

interface StudentExperienceFormProps {
  bookingId: string;
  tutorId: string;
  submittedByParent?: boolean;
  onSubmitted?: () => void;
}

export default function StudentExperienceForm({
  bookingId,
  tutorId,
  submittedByParent = false,
  onSubmitted,
}: StudentExperienceFormProps) {
  const [explainedClearly, setExplainedClearly] = useState(5);
  const [learnedSomethingNew, setLearnedSomethingNew] = useState(5);
  const [comfortableQuestions, setComfortableQuestions] = useState(5);
  const [overallRating, setOverallRating] = useState(5);
  const [lowRatingReason, setLowRatingReason] = useState("");
  const [testimonial, setTestimonial] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/lessons/experience", {
        booking_id: bookingId,
        tutor_id: tutorId,
        submitted_by_parent: submittedByParent,
        explained_clearly: explainedClearly,
        learned_something_new: learnedSomethingNew,
        comfortable_asking_questions: comfortableQuestions,
        overall_rating: overallRating,
        low_rating_reason: overallRating <= 3 ? lowRatingReason : "",
        testimonial,
      });
      toast.success("Thank you for your lesson feedback!");
      onSubmitted?.();
    } catch {
      toast.error("Failed to submit lesson feedback");
    } finally {
      setSubmitting(false);
    }
  };

  const renderRatingRow = (label: string, value: number, onChange: (n: number) => void) => (
    <div className="flex items-center justify-between gap-4 py-2 border-b border-gray-100">
      <span className="text-sm font-medium text-gray-800">{label}</span>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`p-1 rounded ${n <= value ? "text-amber-400" : "text-gray-300"}`}
            aria-label={`${label} ${n} stars`}
          >
            <IconStar className="w-5 h-5 fill-current" />
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
      <h4 className="text-lg font-bold text-gray-900">How was your lesson?</h4>
      {renderRatingRow("1. Did your tutor explain things clearly?", explainedClearly, setExplainedClearly)}
      {renderRatingRow("2. Did you understand something new today?", learnedSomethingNew, setLearnedSomethingNew)}
      {renderRatingRow("3. Did you feel comfortable asking questions?", comfortableQuestions, setComfortableQuestions)}
      {renderRatingRow("Overall Experience", overallRating, setOverallRating)}

      {overallRating <= 3 && (
        <div>
          <label className="block text-xs font-bold uppercase text-gray-500 mb-1">What could be improved?</label>
          <textarea
            rows={2}
            value={lowRatingReason}
            onChange={(e) => setLowRatingReason(e.target.value)}
            placeholder="Let us know what didn't work well..."
            className="w-full border border-gray-200 rounded-xl p-3 text-sm text-gray-900"
          />
        </div>
      )}

      <div>
        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Optional Testimonial</label>
        <textarea
          rows={2}
          value={testimonial}
          onChange={(e) => setTestimonial(e.target.value)}
          placeholder="Share feedback for this tutor..."
          className="w-full border border-gray-200 rounded-xl p-3 text-sm text-gray-900"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-2.5 rounded-xl bg-[#0D1060] text-white text-sm font-bold hover:opacity-90 disabled:opacity-50"
      >
        {submitting ? "Submitting..." : "Submit Feedback"}
      </button>
    </form>
  );
}

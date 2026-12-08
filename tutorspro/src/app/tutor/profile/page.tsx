"use client";

import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { toast } from "react-hot-toast";
import {
  UserCircleIcon,
  PlusIcon,
  XMarkIcon,
  CheckIcon,
} from "@heroicons/react/24/outline";

export default function TutorProfileEditor() {
  const { user } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [saving, setSaving] = useState(false);

  const [headline, setHeadline] = useState("Verified Subject Specialist");
  const [hourlyRate, setHourlyRate] = useState("5000");
  const [bio, setBio] = useState("");
  const [subjects, setSubjects] = useState<string[]>(["Mathematics"]);
  const [newSubject, setNewSubject] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const handleAddSubject = () => {
    const trimmed = newSubject.trim();
    if (trimmed && !subjects.includes(trimmed)) {
      setSubjects((prev) => [...prev, trimmed]);
      setNewSubject("");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bio.trim() || subjects.length === 0) {
      toast.error("Please add a bio and at least one subject.");
      return;
    }
    setSaving(true);
    try {
      await api.post("/tutor/onboarding", {
        headline,
        bio,
        subjects,
        hourly_rate: Number(hourlyRate) || 5000,
      });
      toast.success("Tutor profile updated!");
    } catch {
      toast.error("Unable to save profile. Please ensure you are signed in.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <MotionRise>
      <div className="mb-8 mt-2">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Tutor Profile</h1>
        <p className="text-sm text-gray-500 mt-1">
          Configure your public marketplace headline, subjects, and hourly rate.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <form
          onSubmit={handleSave}
          className="lg:col-span-4 bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                Headline
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                Hourly Rate (₦)
              </label>
              <input
                type="number"
                min={1000}
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Teaching Bio
            </label>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Describe your teaching experience, exam prep focus, and methodology..."
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              Subjects Taught
            </label>
            <div className="flex flex-wrap gap-2 mb-3">
              {subjects.map((sub) => (
                <span
                  key={sub}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold"
                >
                  {sub}
                  <button
                    type="button"
                    onClick={() => setSubjects((prev) => prev.filter((s) => s !== sub))}
                    className="hover:text-red-600 cursor-pointer"
                  >
                    <XMarkIcon className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="Add subject (e.g. Physics)"
                className="flex-1 border border-gray-200 rounded-xl px-3.5 py-2 text-sm text-gray-900"
              />
              <button
                type="button"
                onClick={handleAddSubject}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <PlusIcon className="w-4 h-4" /> Add
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <CheckIcon className="w-4 h-4" />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>

        <div className="lg:col-span-3">
          <div className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm space-y-3">
            <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
              <UserCircleIcon className="w-7 h-7 text-blue-300" />
            </div>
            <h3 className="text-lg font-bold">{user?.full_name || user?.name || "Tutor Profile"}</h3>
            <p className="text-xs text-slate-400">
              {user?.email || "Your verified profile appears in the public TutorsPRO directory."}
            </p>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}

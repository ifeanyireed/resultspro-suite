"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  MagnifyingGlassIcon,
  StarIcon,
  MapPinIcon,
  CheckBadgeIcon,
} from "@heroicons/react/24/outline";
import { StarIcon as StarSolid } from "@heroicons/react/24/solid";
import { RoleGate } from "@/components/RoleGate";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import api from "@/lib/api";

interface TutorItem {
  id: string;
  name: string;
  bio?: string;
  subjects?: string[];
  rating?: number;
  reviewCount?: number;
  hourlyRate?: number;
  avatar?: string;
  location?: string;
  isVerified?: boolean;
}

export default function FindTutor() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [tutors, setTutors] = useState<TutorItem[]>([]);
  const [loading, setLoading] = useState(true);

  const categories = ["All", "Mathematics", "Science", "English", "Coding", "Arts"];

  useEffect(() => {
    const fetchTutors = async () => {
      try {
        setLoading(true);
        const res = await api.get("/public/tutors");
        const list = Array.isArray(res.data) ? res.data : res.data?.tutors;
        setTutors(Array.isArray(list) ? list : []);
      } catch (err) {
        console.warn("Failed to fetch tutors:", err);
        setTutors([]);
      } finally {
        setLoading(false);
      }
    };
    fetchTutors();
  }, []);

  const filteredTutors = (Array.isArray(tutors) ? tutors : []).filter((tutor) => {
    const name = (tutor.name || "").toLowerCase();
    const subjects = Array.isArray(tutor.subjects) ? tutor.subjects : [];
    const matchesSearch =
      name.includes(searchTerm.toLowerCase()) ||
      subjects.some((s) => String(s).toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCategory = activeCategory === "All" || subjects.includes(activeCategory);
    return matchesSearch && matchesCategory;
  });

  return (
    <RoleGate allowedRoles={["STUDENT", "PARENT", "SUPERADMIN"]}>
      <MotionRise>
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Discover Tutors</h1>
            <p className="text-sm text-gray-500 mt-1">
              Browse vetted subject specialists and book 1-on-1 live tutoring sessions.
            </p>
          </div>
          <div className="relative w-full md:w-80">
            <MagnifyingGlassIcon className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by subject or tutor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-gray-200 text-sm text-gray-900 focus:border-blue-500 outline-none shadow-sm"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex gap-2 overflow-x-auto pb-4 mb-6">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                activeCategory === cat
                  ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                  : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Tutor Grid */}
        {loading ? (
          <div className="bg-white rounded-[1.5rem] p-12 border border-gray-100 shadow-sm flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : filteredTutors.length > 0 ? (
          <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTutors.map((tutor) => {
              const subjects = Array.isArray(tutor.subjects) ? tutor.subjects : [];
              return (
                <div
                  key={tutor.id}
                  className="p-6 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-full bg-[#0B1021] text-white flex items-center justify-center text-lg font-bold shrink-0">
                          {(tutor.name || "T")[0]}
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-gray-900">{tutor.name || "Verified Tutor"}</h3>
                          <p className="text-xs text-gray-500">{subjects[0] || "Subject Specialist"}</p>
                        </div>
                      </div>
                      {tutor.isVerified && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase tracking-wider">
                          <CheckBadgeIcon className="w-3.5 h-3.5" /> Verified
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-sm mb-3">
                      <div className="flex items-center gap-1 text-amber-500 font-bold">
                        <StarSolid className="w-4 h-4" />
                        <span className="text-gray-900">{tutor.rating ?? 5.0}</span>
                        <span className="text-gray-400 font-normal text-xs">({tutor.reviewCount ?? 0})</span>
                      </div>
                      <div className="font-bold text-gray-900">
                        ₦{(tutor.hourlyRate ?? 5000).toLocaleString()}
                        <span className="text-xs font-normal text-gray-500">/hr</span>
                      </div>
                    </div>

                    <p className="text-xs text-gray-600 line-clamp-2 mb-4">
                      {tutor.bio || "Experienced educator offering structured 1-on-1 lessons."}
                    </p>

                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {subjects.slice(0, 3).map((s) => (
                        <span
                          key={s}
                          className="px-2.5 py-1 rounded-md bg-gray-100 text-[11px] font-medium text-gray-700"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                      <MapPinIcon className="w-3.5 h-3.5 text-gray-400" />
                      {tutor.location || "Online"}
                    </span>
                    <Link
                      href="/student/bookings"
                      className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                    >
                      Book Session
                    </Link>
                  </div>
                </div>
              );
            })}
          </MotionStagger>
        ) : (
          <div className="p-12 rounded-[1.5rem] bg-white border border-dashed border-gray-200 text-center space-y-2">
            <StarIcon className="w-8 h-8 text-gray-300 mx-auto" />
            <p className="text-gray-900 font-bold">No tutors found</p>
            <p className="text-sm text-gray-500">Try clearing your search or selecting another subject category.</p>
          </div>
        )}
      </MotionRise>
    </RoleGate>
  );
}

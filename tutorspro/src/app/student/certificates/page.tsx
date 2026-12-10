"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { RoleGate } from "@/components/RoleGate";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import {
  AcademicCapIcon,
  ShieldCheckIcon,
  CalendarIcon,
  TrophyIcon,
  MagnifyingGlassIcon,
  PrinterIcon,
} from "@heroicons/react/24/outline";

interface CertificateItem {
  id: string;
  title: string;
  subject: string;
  score: number;
  level: string;
  date: string;
}

export default function StudentCertificates() {
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const fetchCertificates = async () => {
      if (!getStoredAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get("/lessons/assessments");
        const list = Array.isArray(res.data?.assessments) ? res.data.assessments : [];
        const earned = list
          .filter((a: { weighted_score?: number }) => (a.weighted_score || 0) >= 75)
          .map((a: { id: string; subject: string; learning_objective: string; weighted_score: number; performance_level: string; created_at?: string }) => ({
            id: a.id,
            title: a.learning_objective || `${a.subject} Mastery`,
            subject: a.subject,
            score: a.weighted_score,
            level: a.performance_level,
            date: a.created_at ? new Date(a.created_at).toLocaleDateString() : "Completed",
          }));
        setCertificates(earned);
      } catch {
        console.warn("Unable to load certificates");
        setCertificates([]);
      } finally {
        setLoading(false);
      }
    };
    fetchCertificates();
  }, []);

  const filteredCerts = certificates.filter(
    (cert) =>
      cert.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cert.subject.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <RoleGate allowedRoles={["STUDENT", "PARENT", "SUPERADMIN"]}>
      <MotionRise>
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">My Certificates</h1>
            <p className="text-sm text-gray-500 mt-1">
              Verified mastery milestones earned from your assessed TutorsPRO lessons (75%+ mastery).
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <MagnifyingGlassIcon className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search certificates..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-gray-200 rounded-full py-2.5 pl-10 pr-4 text-sm text-gray-900 focus:outline-none focus:border-blue-500 shadow-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-[1.5rem] p-12 border border-gray-100 shadow-sm flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : (
          <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCerts.map((cert) => (
              <div
                key={cert.id}
                className="p-6 md:p-8 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start mb-6">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                      <AcademicCapIcon className="w-6 h-6" />
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                      <ShieldCheckIcon className="w-3.5 h-3.5" /> Verified
                    </span>
                  </div>

                  <div className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">{cert.subject}</div>
                  <h3 className="text-lg font-bold text-gray-900 mb-4 leading-snug">{cert.title}</h3>

                  <div className="space-y-2.5 text-sm text-gray-600 mb-6">
                    <div className="flex items-center gap-2">
                      <CalendarIcon className="w-4 h-4 text-gray-400" />
                      <span>Earned {cert.date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <TrophyIcon className="w-4 h-4 text-gray-400" />
                      <span>
                        Score: <strong className="text-gray-900">{cert.score}%</strong> ({cert.level})
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full py-2.5 rounded-full bg-gray-50 border border-gray-200 text-gray-700 hover:bg-gray-100 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <PrinterIcon className="w-4 h-4" /> Print Certificate
                </button>
              </div>
            ))}

            {/* Dark Next Milestone Card */}
            <div className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm relative overflow-hidden flex flex-col justify-between">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
              <div className="relative z-10">
                <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-white mb-6">
                  <AcademicCapIcon className="w-6 h-6" />
                </div>
                <h4 className="text-lg font-bold text-white mb-2">Next Mastery Milestone</h4>
                <p className="text-xs text-slate-400 mb-6">
                  Score 75% or higher on your 5-dimension lesson assessments to unlock verified subject mastery certificates.
                </p>
              </div>
              <Link
                href="/student/progress"
                className="relative z-10 inline-flex items-center justify-center py-2.5 px-5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
              >
                View Progress Reports
              </Link>
            </div>
          </MotionStagger>
        )}
      </MotionRise>
    </RoleGate>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  IconWorld,
  IconTrophy,
  IconUsers,
  IconBuildingSkyscraper,
  IconCheck,
  IconPlayerPlay,
  IconKey,
  IconBook,
  IconLayoutDashboard,
  IconShieldCheck,
} from "@tabler/icons-react";
import { PuzzleProDashboardLayout, DashboardMenuItem } from "@/components/layout/ModernDashboardLayout";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";

interface CodingCohort {
  id: string;
  campus: "Ikeja Campus" | "Lekki Campus" | "Abuja Campus";
  className: string;
  studentsCount: number;
  assignedWorldId: number;
  assignedWorldTitle: string;
  avgXp: number;
  completionRate: number;
}

const WORLDS = [
  { id: 1, title: "World 1: Jungle Logic (Sequences & Directions)", levels: 106 },
  { id: 2, title: "World 2: Cyber Canyon (Loops & Autonomous Sprites)", levels: 106 },
  { id: 3, title: "World 3: Deep Sea Rover (Conditionals & Sensors)", levels: 106 },
  { id: 4, title: "World 4: Orbital Station (Functions & Game Physics)", levels: 106 },
  { id: 5, title: "World 5: Neural Nexus (JavaScript & AI Agents)", levels: 106 },
  { id: 6, title: "World 6: Robotics Arena (Autonomous Capstone)", levels: 106 },
];

const INITIAL_COHORTS: CodingCohort[] = [
  {
    id: "coh-ikj-jss1",
    campus: "Ikeja Campus",
    className: "JSS 1 Gold",
    studentsCount: 44,
    assignedWorldId: 1,
    assignedWorldTitle: "World 1: Jungle Logic (Sequences & Directions)",
    avgXp: 1420,
    completionRate: 92,
  },
  {
    id: "coh-ikj-jss2",
    campus: "Ikeja Campus",
    className: "JSS 2 Gold",
    studentsCount: 42,
    assignedWorldId: 2,
    assignedWorldTitle: "World 2: Cyber Canyon (Loops & Autonomous Sprites)",
    avgXp: 2180,
    completionRate: 86,
  },
  {
    id: "coh-lek-jss3",
    campus: "Lekki Campus",
    className: "JSS 3 Diamond",
    studentsCount: 38,
    assignedWorldId: 3,
    assignedWorldTitle: "World 3: Deep Sea Rover (Conditionals & Sensors)",
    avgXp: 2890,
    completionRate: 81,
  },
  {
    id: "coh-abj-ss1",
    campus: "Abuja Campus",
    className: "SS 1 Science",
    studentsCount: 36,
    assignedWorldId: 4,
    assignedWorldTitle: "World 4: Orbital Station (Functions & Game Physics)",
    avgXp: 3450,
    completionRate: 78,
  },
];

export default function PuzzleProSchoolsConsole() {
  const [selectedCampus, setSelectedCampus] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [cohorts, setCohorts] = useState<CodingCohort[]>(INITIAL_COHORTS);

  const filteredCohorts = cohorts.filter((c) => {
    const matchesCampus = selectedCampus === "ALL" || c.campus === selectedCampus;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.campus.toLowerCase().includes(q) ||
      c.className.toLowerCase().includes(q) ||
      c.assignedWorldTitle.toLowerCase().includes(q);
    return matchesCampus && matchesSearch;
  });

  const handleAssignWorld = (cohortId: string, worldId: number) => {
    const world = WORLDS.find((w) => w.id === worldId);
    if (!world) return;
    setCohorts((prev) =>
      prev.map((c) =>
        c.id === cohortId
          ? { ...c, assignedWorldId: world.id, assignedWorldTitle: world.title }
          : c
      )
    );
  };

  const totalStudents = cohorts.reduce((sum, c) => sum + c.studentsCount, 0);
  const avgMastery =
    cohorts.length > 0
      ? Math.round((cohorts.reduce((sum, c) => sum + c.completionRate, 0) / cohorts.length) * 10) / 10
      : 0;
  const topCohort = [...cohorts].sort((a, b) => b.avgXp - a.avgXp)[0];

  const schoolMenuItems: DashboardMenuItem[] = [
    { key: "schools", label: "Dashboard", icon: <IconLayoutDashboard className="w-6 h-6" />, href: "/schools" },
    { key: "families", label: "Family Portal", icon: <IconUsers className="w-6 h-6" />, href: "/families" },
    { key: "controls", label: "Admin Controls", icon: <IconShieldCheck className="w-6 h-6" />, href: "/controls" },
  ];

  return (
    <PuzzleProDashboardLayout
      portalName="School"
      portalSubtitle="CampusPRO Synced"
      userName="School Coordinator"
      userEmail="Laurel Academy · Multi-Campus"
      userAvatar="/images/character2.jpg"
      menuItems={schoolMenuItems}
      activeMenuKey="schools"
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search campuses, class cohorts, or coding worlds..."
    >
      <MotionRise>
        {/* Header (matching tutorspro dashboard header) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
              Welcome back, Coordinator.
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              School Workspace • 3 synced campuses &amp; {totalStudents} active coders across {cohorts.length} cohorts
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/codes"
              className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2"
            >
              <IconKey className="w-4 h-4 text-blue-600" strokeWidth={2} />
              Student Codes
            </Link>
            <Link
              href="/studio"
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2"
            >
              <IconPlayerPlay className="w-4 h-4" strokeWidth={2} />
              Launch Code Studio
            </Link>
          </div>
        </div>

        {/* Top Metric Cards (tutorspro 4-card aspect-square grid) */}
        <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          {/* Card 1: Hero Accent */}
          <div className="bg-gradient-to-br from-[#146ef5] to-[#0a2e70] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
            <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-white/10 rounded-full filter blur-[3rem] opacity-60" />
            <div className="flex justify-between items-start z-10">
              <h3 className="text-xl font-medium text-white/90">Campuses</h3>
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">
                <IconBuildingSkyscraper className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div className="z-10">
              <div className="flex items-baseline gap-2">
                <h2 className="text-5xl font-bold tracking-tight text-white">3</h2>
                <span className="text-white/80 font-medium">Synced</span>
              </div>
              <p className="text-sm text-white/75 mt-2 font-medium">
                Ikeja · Lekki · Abuja (CampusPRO)
              </p>
            </div>
          </div>

          {/* Card 2: Cohort Mastery */}
          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
            <div className="flex justify-between items-start">
              <h3 className="text-lg font-medium text-gray-500">Cohort Mastery</h3>
              <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <IconTrophy className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-gray-900">{avgMastery}%</h2>
              <div className="w-full bg-gray-100 rounded-full h-2 mt-4 mb-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(avgMastery, 100)}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 font-medium">
                Average challenge completion across cohorts
              </p>
            </div>
          </div>

          {/* Card 3: Enrolled Coders */}
          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
            <div className="flex justify-between items-start">
              <h3 className="text-lg font-medium text-gray-500">Enrolled Coders</h3>
              <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <IconUsers className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-gray-900">{totalStudents}</h2>
              <p className="text-xs text-gray-500 font-medium mt-3">
                Active across {cohorts.length} synced class cohorts
              </p>
            </div>
          </div>

          {/* Card 4: Dark Feature Card */}
          <div className="bg-[#0B1021] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
            <div className="flex justify-between items-start z-10">
              <h3 className="text-lg font-medium text-blue-200">Top Cohort</h3>
              <div className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center">
                <IconBook className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div className="z-10">
              <h4 className="text-xl font-bold text-white mb-1 truncate">
                {topCohort ? topCohort.className : "JSS 1 Gold"}
              </h4>
              <p className="text-sm text-slate-400 mb-4 truncate">
                {topCohort ? `${topCohort.campus} · ${topCohort.avgXp.toLocaleString()} Avg XP` : "636 Coding Quests"}
              </p>
              <div className="inline-flex items-center gap-2 bg-blue-500/20 border border-blue-500/30 text-blue-300 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider">
                <IconWorld className="w-4 h-4" strokeWidth={2} />
                636 LEVELS
              </div>
            </div>
          </div>
        </MotionStagger>

        {/* Main Content Grid (tutorspro 7-column asymmetric layout) */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
          {/* Left 4 cols: Cohort World Assignments */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  CampusPRO Class Cohorts
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {["ALL", "Ikeja Campus", "Lekki Campus", "Abuja Campus"].map((camp) => (
                    <button
                      key={camp}
                      type="button"
                      onClick={() => setSelectedCampus(camp)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        selectedCampus === camp
                          ? "bg-blue-600 text-white"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      {camp === "ALL" ? "All" : camp.replace(" Campus", "")}
                    </button>
                  ))}
                </div>
              </div>

              {filteredCohorts.length === 0 ? (
                <p className="text-sm text-gray-500 py-8 text-center">
                  No class cohorts match your current filter.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredCohorts.map((cohort) => (
                    <div
                      key={cohort.id}
                      className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-gray-900">
                            {cohort.className}
                            <span className="text-xs font-medium text-gray-500 ml-2">
                              — {cohort.campus}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5">
                            {cohort.studentsCount} students · {cohort.avgXp.toLocaleString()} avg XP
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                          <IconCheck className="w-3.5 h-3.5" />
                          {cohort.completionRate}%
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                          Assigned World
                        </span>
                        <select
                          value={cohort.assignedWorldId}
                          onChange={(e) =>
                            handleAssignWorld(cohort.id, Number(e.target.value))
                          }
                          className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:outline-none focus:border-blue-600 cursor-pointer"
                        >
                          {WORLDS.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 3 cols: Coding Worlds Curriculum Overview */}
          <div className="lg:col-span-3 flex flex-col gap-6">
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <span className="bg-purple-50 text-purple-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Curriculum Worlds (1–6)
                </span>
                <Link href="/studio" className="text-xs font-semibold text-blue-600 hover:underline">
                  Open Studio
                </Link>
              </div>
              <div className="space-y-3">
                {WORLDS.map((world) => {
                  const assignedCount = cohorts.filter(
                    (c) => c.assignedWorldId === world.id
                  ).length;
                  return (
                    <div
                      key={world.id}
                      className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-100"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-gray-900 truncate">
                          {world.title}
                        </div>
                        <div className="text-xs text-gray-500">
                          {world.levels} progressive quests
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            assignedCount > 0
                              ? "bg-blue-50 text-blue-600"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {assignedCount} {assignedCount === 1 ? "cohort" : "cohorts"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </MotionRise>
    </PuzzleProDashboardLayout>
  );
}

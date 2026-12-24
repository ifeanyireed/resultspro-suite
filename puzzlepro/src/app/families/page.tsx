"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  IconTrophy,
  IconWorld,
  IconPlayerPlay,
  IconCheck,
  IconUsers,
  IconAward,
  IconKey,
  IconLayoutDashboard,
  IconSchool,
  IconShieldCheck,
} from "@tabler/icons-react";
import { PuzzleProDashboardLayout, DashboardMenuItem } from "@/components/layout/ModernDashboardLayout";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";

const SYNCED_WARDS = [
  {
    id: "ward-1",
    name: "Chidinma Adeleke",
    campus: "Laurel Academy — Ikeja Campus (JSS 2 Gold)",
    currentWorld: "World 2: Cyber Canyon (Loops & Autonomous Sprites)",
    currentLevel: "Level 48 of 106",
    totalXp: 3420,
    badges: ["Sequence Master", "Loop Architect", "Bug Squasher"],
    completion: 85,
  },
  {
    id: "ward-2",
    name: "Tobi Adeleke",
    campus: "Laurel Academy — Ikeja Campus (Primary 5)",
    currentWorld: "World 1: Jungle Logic (Sequences & Directions)",
    currentLevel: "Level 72 of 106",
    totalXp: 2150,
    badges: ["First Algorithm", "Jungle Explorer"],
    completion: 91,
  },
];

export default function PuzzleProFamiliesConsole() {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredWards = SYNCED_WARDS.filter((w) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      w.name.toLowerCase().includes(q) ||
      w.campus.toLowerCase().includes(q) ||
      w.currentWorld.toLowerCase().includes(q)
    );
  });

  const totalXp = SYNCED_WARDS.reduce((sum, w) => sum + w.totalXp, 0);
  const totalBadges = SYNCED_WARDS.reduce((sum, w) => sum + w.badges.length, 0);
  const avgMastery =
    SYNCED_WARDS.length > 0
      ? Math.round((SYNCED_WARDS.reduce((sum, w) => sum + w.completion, 0) / SYNCED_WARDS.length) * 10) / 10
      : 0;
  const leadWard = SYNCED_WARDS[0];

  const familyMenuItems: DashboardMenuItem[] = [
    { key: "families", label: "Dashboard", icon: <IconLayoutDashboard className="w-6 h-6" />, href: "/families" },
    { key: "schools", label: "School Console", icon: <IconSchool className="w-6 h-6" />, href: "/schools" },
    { key: "controls", label: "Admin Controls", icon: <IconShieldCheck className="w-6 h-6" />, href: "/controls" },
  ];

  return (
    <PuzzleProDashboardLayout
      portalName="Guardian"
      portalSubtitle="Parent Portfolio Tracker"
      userName="Mrs. Sarah Adeleke"
      userEmail="2 Linked Wards · Laurel Academy"
      userAvatar="/images/character5.jpg"
      menuItems={familyMenuItems}
      activeMenuKey="families"
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search wards, coding worlds, or earned badges..."
    >
      <MotionRise>
        {/* Header (matching tutorspro ParentDashboard header) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
              Welcome back, Sarah.
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Guardian Coding Report • {SYNCED_WARDS.length} linked wards &amp; weekly algorithmic mastery tracking
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/codes"
              className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2"
            >
              <IconKey className="w-4 h-4 text-blue-600" strokeWidth={2} />
              Student Access Codes
            </Link>
            <Link
              href="/studio"
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2"
            >
              <IconPlayerPlay className="w-4 h-4" strokeWidth={2} />
              Open Coding Studio
            </Link>
          </div>
        </div>

        {/* Top Metric Cards (tutorspro 4-card aspect-square grid) */}
        <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          {/* Card 1: Hero Accent */}
          <div className="bg-gradient-to-br from-[#146ef5] to-[#0a2e70] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
            <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-white/10 rounded-full filter blur-[3rem] opacity-60" />
            <div className="flex justify-between items-start z-10">
              <h3 className="text-xl font-medium text-white/90">Ward Mastery</h3>
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">
                <IconUsers className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div className="z-10">
              <div className="flex items-baseline gap-2">
                <h2 className="text-5xl font-bold tracking-tight text-white">{avgMastery}%</h2>
              </div>
              <p className="text-sm text-white/75 mt-2 font-medium">
                Across {SYNCED_WARDS.length} synced CampusPRO wards
              </p>
            </div>
          </div>

          {/* Card 2: Combined XP */}
          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
            <div className="flex justify-between items-start">
              <h3 className="text-lg font-medium text-gray-500">Combined XP</h3>
              <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <IconTrophy className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-gray-900">
                {totalXp.toLocaleString()}
              </h2>
              <div className="w-full bg-gray-100 rounded-full h-2 mt-4 mb-2">
                <div
                  className="bg-blue-600 h-2 rounded-full"
                  style={{ width: `${Math.min(avgMastery, 100)}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 font-medium">
                Across Blockly &amp; Code Studio quests
              </p>
            </div>
          </div>

          {/* Card 3: Earned Badges */}
          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
            <div className="flex justify-between items-start">
              <h3 className="text-lg font-medium text-gray-500">Earned Badges</h3>
              <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-colors">
                <IconAward className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-gray-900">{totalBadges}</h2>
              <p className="text-xs text-gray-500 font-medium mt-3">
                Verified algorithmic &amp; robotics milestones
              </p>
            </div>
          </div>

          {/* Card 4: Dark Feature Card */}
          <div className="bg-[#0B1021] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
            <div className="flex justify-between items-start z-10">
              <h3 className="text-lg font-medium text-blue-200">Latest Focus</h3>
              <div className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center">
                <IconWorld className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div className="z-10">
              <h4 className="text-xl font-bold text-white mb-1 truncate">
                {leadWard ? leadWard.name : "No Wards Linked"}
              </h4>
              <p className="text-sm text-slate-400 mb-4 truncate">
                {leadWard ? leadWard.currentWorld : "Ward updates appear automatically."}
              </p>
              <div className="inline-flex items-center gap-2 bg-blue-500/20 border border-blue-500/30 text-blue-300 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider">
                {leadWard ? leadWard.currentLevel : "ACTIVE DIGEST"}
              </div>
            </div>
          </div>
        </MotionStagger>

        {/* Main Content Grid (tutorspro 7-column asymmetric layout) */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
          {/* Left 4 cols: Synced Ward Adventure Progress */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Synced Ward Progress
                </span>
                <Link href="/studio" className="text-xs font-semibold text-blue-600 hover:underline">
                  Open Code Studio
                </Link>
              </div>

              {filteredWards.length === 0 ? (
                <p className="text-sm text-gray-500 py-8 text-center">
                  No ward profiles match your search query.
                </p>
              ) : (
                <div className="space-y-4">
                  {filteredWards.map((ward) => (
                    <div
                      key={ward.id}
                      className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-bold text-gray-900">{ward.name}</span>
                          <span className="text-xs text-gray-500 ml-2">— {ward.campus}</span>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-xs font-bold">
                          {ward.totalXp.toLocaleString()} XP · {ward.completion}%
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-gray-600">
                        <span className="font-medium truncate pr-2">{ward.currentWorld}</span>
                        <span className="font-bold text-emerald-700 shrink-0">
                          {ward.currentLevel}
                        </span>
                      </div>

                      <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all duration-500"
                          style={{ width: `${ward.completion}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 3 cols: Earned Coding & Robotics Badges */}
          <div className="lg:col-span-3 flex flex-col gap-6">
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <span className="bg-amber-50 text-amber-700 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Earned Badges &amp; Milestones
                </span>
                <Link href="/codes" className="text-xs font-semibold text-blue-600 hover:underline">
                  Student Codes
                </Link>
              </div>

              {filteredWards.length === 0 ? (
                <p className="text-sm text-gray-500 py-8 text-center">
                  Earned coding and robotics badges will appear here.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredWards.map((ward) => (
                    <div
                      key={ward.id}
                      className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-2.5"
                    >
                      <div className="text-xs font-bold text-gray-900">{ward.name}</div>
                      <div className="flex flex-wrap gap-2">
                        {ward.badges.map((b, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold flex items-center gap-1"
                          >
                            <IconCheck className="w-3.5 h-3.5" />
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </MotionRise>
    </PuzzleProDashboardLayout>
  );
}

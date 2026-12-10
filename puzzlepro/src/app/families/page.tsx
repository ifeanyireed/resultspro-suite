"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  IconTrophy,
  IconWorld,
  IconSparkles,
  IconPlayerPlay,
  IconCheck,
  IconUsers,
  IconAward,
} from "@tabler/icons-react";
import { PuzzleProDashboardLayout } from "@/components/layout/ModernDashboardLayout";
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

  return (
    <PuzzleProDashboardLayout
      portalName="Family Portal"
      portalSubtitle="Parent Portfolio Tracker"
      userName="Mrs. Sarah Adeleke"
      userEmail="2 Linked Wards · Laurel Academy"
      userAvatar="/images/character5.jpg"
      activeMenuKey="families"
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search wards, coding worlds, or earned badges..."
      headerRight={
        <Link
          href="/"
          className="px-4 py-2 rounded-xl bg-[#146ef5] hover:bg-[#105bd1] text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
        >
          <IconPlayerPlay className="w-3.5 h-3.5" />
          <span>Open Coding Studio</span>
        </Link>
      }
    >
      <div className="flex flex-col gap-5 py-2">
        {/* Header Banner */}
        <MotionRise className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#146ef5] text-white text-[10px] font-black uppercase tracking-wider">
              <IconSparkles className="w-3.5 h-3.5" />
              PuzzlePRO Family Coding Progress · Ward Profiles Synced from CampusPRO
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">
              Parent Coding Adventure &amp; Robotics Portfolio Tracker
            </h1>
            <p className="text-sm text-gray-500 leading-relaxed">
              Ward profiles, parent-student linking, and school billing are managed in{" "}
              <strong>CampusPRO</strong>. Track your children&apos;s visual coding adventures,
              earned algorithmic badges, and XP milestones below.
            </p>
          </div>

          <Link
            href="/"
            className="px-4 py-2.5 rounded-2xl bg-[#146ef5] hover:bg-[#105bd1] text-white text-xs font-extrabold flex items-center gap-2 transition-colors shrink-0 shadow-xs"
          >
            <IconPlayerPlay className="w-4 h-4" />
            <span>Open Coding Studio</span>
          </Link>
        </MotionRise>

        {/* Family Summary KPI Strip */}
        <MotionStagger className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <MotionRise className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#146ef5] flex items-center justify-center mb-4">
              <IconUsers className="w-5 h-5" />
            </div>
            <div className="text-2xl font-extrabold text-gray-900">
              {SYNCED_WARDS.length} Active Wards
            </div>
            <div className="text-xs font-bold text-gray-800 mt-1">Linked Student Profiles</div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              Synced automatically from CampusPRO
            </div>
          </MotionRise>

          <MotionRise delay={0.05} className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mb-4">
              <IconTrophy className="w-5 h-5" />
            </div>
            <div className="text-2xl font-extrabold text-gray-900">
              {totalXp.toLocaleString()} XP
            </div>
            <div className="text-xs font-bold text-gray-800 mt-1">Combined Family XP</div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              Across Blockly &amp; Code Studio quests
            </div>
          </MotionRise>

          <MotionRise delay={0.1} className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
              <IconAward className="w-5 h-5" />
            </div>
            <div className="text-2xl font-extrabold text-gray-900">
              {totalBadges} Badges
            </div>
            <div className="text-xs font-bold text-gray-800 mt-1">Algorithmic Milestones</div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              Verified challenge completions
            </div>
          </MotionRise>
        </MotionStagger>

        {/* Synced Ward Cards */}
        <MotionStagger className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredWards.map((ward, idx) => (
            <MotionRise
              key={ward.id}
              delay={idx * 0.06}
              className="bg-white rounded-3xl p-7 border border-gray-100 shadow-sm space-y-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-[11px] font-extrabold text-[#146ef5] uppercase tracking-wider">
                    {ward.campus}
                  </span>
                  <h2 className="text-xl font-extrabold text-gray-900 mt-0.5">{ward.name}</h2>
                </div>
                <span className="px-3 py-1.5 rounded-2xl bg-amber-50 text-amber-800 text-xs font-extrabold flex items-center gap-1 shrink-0">
                  <IconTrophy className="w-4 h-4" />
                  {ward.totalXp.toLocaleString()} XP
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/70 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <IconWorld className="w-4 h-4 text-[#146ef5]" />
                    Active Adventure World
                  </span>
                  <span className="text-emerald-700">{ward.currentLevel}</span>
                </div>
                <p className="text-sm font-extrabold text-gray-900">{ward.currentWorld}</p>
                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                    style={{ width: `${ward.completion}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-extrabold text-gray-500 uppercase tracking-wider">
                  Earned Coding &amp; Robotics Badges
                </p>
                <div className="flex flex-wrap gap-2">
                  {ward.badges.map((b, i) => (
                    <span
                      key={i}
                      className="px-3 py-1 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-extrabold flex items-center gap-1"
                    >
                      <IconCheck className="w-3.5 h-3.5" />
                      {b}
                    </span>
                  ))}
                </div>
              </div>
            </MotionRise>
          ))}
          {filteredWards.length === 0 && (
            <div className="md:col-span-2 bg-white rounded-3xl p-10 border border-gray-100 text-center text-xs text-gray-400">
              No ward profiles match your search query.
            </div>
          )}
        </MotionStagger>
      </div>
    </PuzzleProDashboardLayout>
  );
}

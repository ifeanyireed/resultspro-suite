'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  CodeBracketIcon,
  TrophyIcon,
  DocumentCheckIcon,
  UserGroupIcon,
  PuzzlePieceIcon,
  ChartBarIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import { ArrowTrendingUpIcon } from '@heroicons/react/24/solid';
import { SpecialistAppContainer, AppSubtab } from '@/components/SpecialistAppContainer';
import { CustomizerLeaderboard } from '@puzzlepro/modules';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import { useTenant } from '@/components/TenantProvider';
import PuzzlePROStudentManager from './PuzzlePROStudentManager';

const USERS_API_BASE = `${(
  process.env.NEXT_PUBLIC_USERS_API ||
  'https://resultspro-service-users.vercel.app'
).replace(/\/+$/, '')}/api/v1`;

interface LivePuzzleUser {
  id: number | string;
  username?: string;
  group_name?: string;
  assigned_world_id?: number;
  total_xp?: number;
  avatar?: string;
}

const WORLD_LABELS: Record<number, string> = {
  1: 'World 1: Jungle Logic',
  2: 'World 2: Cyber Canyon',
  3: 'World 3: Deep Sea Rover',
  4: 'World 4: Orbital Station',
  5: 'World 5: Neural Nexus',
  6: 'World 6: Robotics Arena',
};

function PuzzlePROAdminAnalytics() {
  const { tenant } = useTenant();
  const [students, setStudents] = useState<LivePuzzleUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    if (!tenant?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`${USERS_API_BASE}/users?organisation_id=${encodeURIComponent(tenant.id)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.success && Array.isArray(data.users)) {
          setStudents(data.users);
        } else {
          setStudents([]);
        }
      })
      .catch(() => {
        if (active) setStudents([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tenant?.id]);

  const totalXP = useMemo(
    () => students.reduce((sum, s) => sum + Number(s.total_xp || 0), 0),
    [students]
  );

  const cohorts = useMemo(() => {
    const map = new Map<string, { name: string; worldId: number; count: number; totalXp: number }>();
    for (const s of students) {
      const key = (s.group_name || 'Default Cohort').trim() || 'Default Cohort';
      const entry = map.get(key) || { name: key, worldId: s.assigned_world_id || 1, count: 0, totalXp: 0 };
      entry.count += 1;
      entry.totalXp += Number(s.total_xp || 0);
      map.set(key, entry);
    }
    return Array.from(map.values()).map((c) => {
      const avgXp = c.count > 0 ? Math.round(c.totalXp / c.count) : 0;
      return {
        name: c.name,
        world: WORLD_LABELS[c.worldId] || WORLD_LABELS[1],
        students: c.count,
        completion: Math.min(100, Math.round((avgXp / 3000) * 100)),
      };
    });
  }, [students]);

  const topBuilders = useMemo(
    () =>
      [...students]
        .sort((a, b) => Number(b.total_xp || 0) - Number(a.total_xp || 0))
        .slice(0, 5),
    [students]
  );

  const settingsUrl = tenant?.id
    ? `https://games.resultspro.ng/schools/settings?orgId=${encodeURIComponent(tenant.id)}`
    : 'https://games.resultspro.ng/schools/settings';

  return (
    <div>
      <MotionRise className="flex flex-wrap items-end justify-between gap-4 mb-8 mt-2">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Coding Cohorts &amp; School-Wide Progress</h2>
          <p className="text-sm text-gray-500 mt-1">
            Live PuzzlePRO visual coding, algorithmic thinking, and robotics outcomes for {tenant?.name || 'your school'}.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={settingsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-white border border-[#f59e0b] text-[#d97706] hover:bg-amber-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2"
          >
            Configure White-Label Embed &amp; Plan
          </a>
        </div>
      </MotionRise>

      <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {/* Total Enrolled Coders */}
        <MotionRise className="bg-gradient-to-br from-[#f59e0b] to-[#ea580c] rounded-[1.5rem] p-6 shadow-sm shadow-amber-500/10 flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
          <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-amber-950 rounded-full filter blur-[3rem] opacity-40"></div>
          <div className="flex justify-between items-start z-10">
            <h3 className="text-xl font-normal text-white">Active Coders</h3>
            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">
              <UserGroupIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="z-10">
            <h2 className="text-5xl font-medium tracking-tight text-white mb-2">{loading ? '—' : students.length}</h2>
            <div className="flex items-center gap-1.5 text-xs text-white/90">
              <div className="bg-white/20 px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1">
                <ArrowTrendingUpIcon className="w-3 h-3" /> Live
              </div>
              <span>Synced coders</span>
            </div>
          </div>
        </MotionRise>

        {/* Total School XP */}
        <MotionRise className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square group hover:-translate-y-1 transition-transform">
          <div className="flex justify-between items-start">
            <h3 className="text-xl font-normal text-gray-900">School XP</h3>
            <div className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400">
              <PuzzlePieceIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h2 className="text-5xl font-medium tracking-tight text-gray-900 mb-2">
              {loading ? '—' : totalXP.toLocaleString()}
            </h2>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <div className="bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded text-[10px] font-bold">636 Quests</div>
              <span>Across Worlds 1–6</span>
            </div>
          </div>
        </MotionRise>

        {/* Active Cohorts */}
        <MotionRise className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square group hover:-translate-y-1 transition-transform">
          <div className="flex justify-between items-start">
            <h3 className="text-xl font-normal text-gray-900">Coding Cohorts</h3>
            <div className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400">
              <CodeBracketIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h2 className="text-5xl font-medium tracking-tight text-gray-900 mb-2">{loading ? '—' : cohorts.length}</h2>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <div className="bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded text-[10px] font-bold">Live</div>
              <span>Active class groups</span>
            </div>
          </div>
        </MotionRise>

        {/* Top XP */}
        <MotionRise className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square group hover:-translate-y-1 transition-transform">
          <div className="flex justify-between items-start">
            <h3 className="text-xl font-normal text-gray-900">Top Student XP</h3>
            <div className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400">
              <DocumentCheckIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h2 className="text-5xl font-medium tracking-tight text-gray-900 mb-2">
              {loading ? '—' : Number(topBuilders[0]?.total_xp || 0).toLocaleString()}
            </h2>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className="text-gray-400">{topBuilders[0]?.username || 'No builders yet'}</span>
            </div>
          </div>
        </MotionRise>
      </MotionStagger>

      <MotionRise delay={0.08} className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Main Table Area */}
        <div className="lg:col-span-8 flex flex-col gap-3">
          <div className="bg-white rounded-[1.5rem] shadow-sm border border-gray-100 overflow-hidden flex-1">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">Active PuzzlePRO Class Cohorts</h3>
              <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-3 py-1 rounded-full">
                636 Adventures Synced
              </span>
            </div>
            {cohorts.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">
                {loading ? 'Loading cohorts from service_users...' : 'No coding cohorts synced yet. Open "Manage Students & Cohorts" to add or sync students.'}
              </div>
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    <th className="px-6 py-4">Cohort / Class</th>
                    <th className="px-6 py-4">Current Adventure World</th>
                    <th className="px-6 py-4">Coders</th>
                    <th className="px-6 py-4">Mastery</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {cohorts.map((c, i) => (
                    <tr key={i} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-medium text-gray-900">{c.name}</td>
                      <td className="px-6 py-4 text-sm text-gray-500">{c.world}</td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700">
                          {c.students} Students
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 text-sm text-gray-900">
                          <span>{c.completion}%</span>
                          <div className="w-16 h-1.5 bg-gray-200 rounded-full">
                            <div
                              className={`h-full rounded-full ${c.completion >= 80 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                              style={{ width: `${c.completion}%` }}
                            ></div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Top Student Builders */}
        <div className="lg:col-span-4 flex flex-col gap-3">
          <div className="w-full bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col flex-1">
            <h3 className="text-xl font-normal text-gray-900 mb-6">Top Puzzle Builders</h3>
            <div className="flex-1 flex flex-col gap-6">
              {topBuilders.length === 0 ? (
                <p className="text-sm text-gray-400">
                  {loading ? 'Loading leaderboard...' : 'No student XP recorded yet.'}
                </p>
              ) : (
                topBuilders.map((s, i) => (
                  <div key={String(s.id) || i} className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-full bg-amber-50 overflow-hidden border border-amber-200 shadow-sm shrink-0">
                      <img
                        src={`/avatars/character${(i % 6) + 4}.jpg`}
                        alt={s.username || 'Student'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <h4 className="text-base font-normal text-gray-900">{s.username || 'Explorer'}</h4>
                      <p className="text-sm text-amber-600 font-medium mt-0.5">
                        {WORLD_LABELS[s.assigned_world_id || 1] || WORLD_LABELS[1]}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        {s.group_name || 'Cohort'} • {Number(s.total_xp || 0).toLocaleString()} XP
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </MotionRise>
    </div>
  );
}

function PuzzlePROCurriculumWorlds() {
  const worlds = [
    {
      world: 'World 1',
      title: 'Algorithmic Foundations & Sequencing',
      levels: 'Levels 1 – 106',
      skills: ['Step-by-step instructions', 'Spatial orientation', 'Pattern recognition'],
      status: 'Active across Primary 5 – JSS 1',
    },
    {
      world: 'World 2',
      title: 'Loops, Iteration & Efficiency',
      levels: 'Levels 107 – 212',
      skills: ['Repeat loops', 'Nested loops', 'Path optimization'],
      status: 'Active across JSS 1 – JSS 2',
    },
    {
      world: 'World 3',
      title: 'Conditionals, Sensors & Logic Gates',
      levels: 'Levels 213 – 318',
      skills: ['If / Else branching', 'While loops', 'Obstacle detection'],
      status: 'Active across JSS 2 – JSS 3',
    },
    {
      world: 'World 4',
      title: 'Functions, Modularity & Subroutines',
      levels: 'Levels 319 – 424',
      skills: ['Reusable functions', 'Parameters', 'Event-driven triggers'],
      status: 'Active across JSS 3 – SS 1',
    },
    {
      world: 'World 5',
      title: 'Variables, Arrays & Game Physics',
      levels: 'Levels 425 – 530',
      skills: ['State tracking', 'Coordinate math', 'Sprite collision engines'],
      status: 'Active across SS 1 – SS 2',
    },
    {
      world: 'World 6',
      title: 'Text Bridge: JavaScript & Python Algorithms',
      levels: 'Levels 531 – 636',
      skills: ['Block-to-code transition', 'Pathfinding algorithms', 'AI logic agents'],
      status: 'Active across SS 2 – SS 3',
    },
  ];

  return (
    <div className="space-y-6">
      <MotionRise className="bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-3 py-1 rounded-full">
            636 Interactive Waypoints
          </span>
          <h3 className="text-2xl font-bold text-gray-900 mt-2">PuzzlePRO Curriculum Map</h3>
          <p className="text-sm text-gray-500 mt-1">
            Structured progression from visual Blockly logic to full JavaScript and Python problem-solving.
          </p>
        </div>
        <a
          href="https://games.resultspro.ng/studio"
          target="_blank"
          rel="noopener noreferrer"
          className="bg-[#f59e0b] hover:bg-[#d97706] text-white text-sm font-semibold px-5 py-3 rounded-full shadow-sm transition-colors inline-flex items-center gap-2 shrink-0"
        >
          <SparklesIcon className="w-4 h-4" />
          Launch PuzzlePRO Studio
        </a>
      </MotionRise>

      <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {worlds.map((w) => (
          <MotionRise key={w.world} className="bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">{w.world}</span>
                <span className="text-xs font-semibold text-gray-400">{w.levels}</span>
              </div>
              <h4 className="text-lg font-bold text-gray-900 mb-3">{w.title}</h4>
              <ul className="space-y-1.5 mb-5">
                {w.skills.map((skill) => (
                  <li key={skill} className="text-xs text-gray-600 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                    {skill}
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-3 border-t border-gray-100 text-xs font-medium text-emerald-600">
              {w.status}
            </div>
          </MotionRise>
        ))}
      </MotionStagger>
    </div>
  );
}

function AdminPuzzleLeaderboardView() {
  return (
    <MotionRise style={{ maxWidth: '900px', margin: '1rem auto 4rem auto' }}>
      <CustomizerLeaderboard onClose={() => {}} />
    </MotionRise>
  );
}

export default function AdminPuzzlePROHub() {
  const tabs: AppSubtab[] = [
    {
      id: 'analytics',
      label: 'Coding Cohorts & Analytics',
      icon: ChartBarIcon,
      component: PuzzlePROAdminAnalytics,
    },
    {
      id: 'students',
      label: 'Manage Students & Cohorts',
      icon: UserGroupIcon,
      component: PuzzlePROStudentManager,
    },
    {
      id: 'curriculum',
      label: '636 Adventures Curriculum',
      icon: PuzzlePieceIcon,
      component: PuzzlePROCurriculumWorlds,
    },
    {
      id: 'leaderboard',
      label: 'School XP Leaderboard',
      icon: TrophyIcon,
      component: AdminPuzzleLeaderboardView,
    },
  ];

  return (
    <SpecialistAppContainer
      appTitle="PuzzlePRO Coding & Future Skills Academy"
      appSubtitle="Gamified Blockly & JavaScript coding adventures, 636 algorithmic waypoints, and school-wide STEM telemetry."
      appBadge="PuzzlePRO"
      accentColor="#f59e0b"
      tabs={tabs}
      defaultTabId="analytics"
    />
  );
}

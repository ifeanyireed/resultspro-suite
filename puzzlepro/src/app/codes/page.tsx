'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  IconKey,
  IconSearch,
  IconCopy,
  IconCheck,
  IconSchool,
  IconArrowLeft,
  IconLoader2,
  IconAlertCircle,
  IconX,
  IconEye,
  IconEyeOff,
  IconShieldCheck,
  IconSparkles,
  IconUsers,
} from '@tabler/icons-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { fetchGroupStudentsByCode } from '@/services/api';
import { getCharacterAvatarUrl, getCdnUrl } from '@/utils/cdn';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';

interface StudentItem {
  id: string;
  name: string;
  student_code: string;
  avatar: string;
  total_xp: number;
}

interface GroupInfo {
  id: number;
  name: string;
  code: string;
  centre_name?: string;
  school_name?: string;
}

export default function StudentCodesPage() {
  const [groupCodeInput, setGroupCodeInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [activeGroup, setActiveGroup] = useState<GroupInfo | null>(null);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [nameSearch, setNameSearch] = useState('');

  const [copiedStudentId, setCopiedStudentId] = useState<string | null>(null);
  const [visibleCodeStudentId, setVisibleCodeStudentId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('code');
    if (codeParam) {
      setGroupCodeInput(codeParam);
      handleLookupGroup(codeParam);
    }
  }, []);

  const handleLookupGroup = async (codeToLookup?: string) => {
    const code = (codeToLookup || groupCodeInput).trim();
    if (!code) {
      setErrorMessage('Please enter your group code.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');

    const res = await fetchGroupStudentsByCode(code);
    setIsLoading(false);

    if (!res.success || !res.group) {
      setErrorMessage(res.error || 'Group code not found. Please check with your instructor.');
      setActiveGroup(null);
      setStudents([]);
      return;
    }

    setActiveGroup(res.group);
    setStudents(res.students || []);
  };

  const handleCopyCode = (studentId: string, studentCode: string) => {
    if (!studentCode) return;
    navigator.clipboard.writeText(studentCode);
    setCopiedStudentId(studentId);
    setTimeout(() => setCopiedStudentId(null), 2500);
  };

  const filteredStudents = students.filter((s) => {
    const q = nameSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      (s.student_code && s.student_code.toLowerCase().includes(q))
    );
  });

  return (
    <main
      className="public-page min-h-screen bg-light flex flex-col"
      style={{ background: 'var(--color-nets-light)' }}
    >
      <SiteHeader />

      {/* Navy Hero Section with Split Lookup Card */}
      <section
        className="bg-navy text-white relative overflow-hidden"
        style={{
          background: 'var(--color-nets-navy-dark)',
          paddingTop: '9.5rem',
          paddingBottom: '5.5rem',
          marginTop: '-72px',
        }}
      >
        {/* Background Video / Poster */}
        <div aria-hidden className="absolute inset-0 z-0 opacity-25">
          <video
            autoPlay
            loop
            muted
            playsInline
            poster={getCdnUrl('/images/login_bg_poster.jpg')}
            tabIndex={-1}
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
            className="w-full h-full object-cover"
          >
            <source src={getCdnUrl('/login_bg.mp4')} type="video/mp4" />
            <source src={getCdnUrl('/login_bg.mov')} type="video/quicktime" />
          </video>
        </div>
        <div
          aria-hidden
          className="absolute inset-0 z-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(13,16,96,0.96) 0%, rgba(13,16,96,0.85) 55%, rgba(13,16,96,0.68) 100%)',
          }}
        />

        <div className="container-nets relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Info Column */}
            <MotionRise className="lg:col-span-7 space-y-6">
              <div className="overline-dark">Student Code Directory</div>
              <h1
                className="fw-300 text-white"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', lineHeight: 1.08 }}
              >
                Student Self-Service, <br />
                <span style={{ fontWeight: 700, color: 'var(--color-nets-red)' }}>
                  Instant Access Codes.
                </span>
              </h1>
              <p className="text-body-lg" style={{ color: 'rgba(255,255,255,0.78)', maxWidth: '580px' }}>
                Enter your 6-digit class Group Code provided by your teacher to search your name, grab your 8-digit passwordless code, and jump right into the PuzzlePRO Code Studio.
              </p>

              <div className="flex flex-wrap gap-6 pt-2 text-xs text-white/85">
                <div className="flex items-center gap-2">
                  <IconShieldCheck className="w-4 h-4 text-[#FBBC04]" />
                  <span>Passwordless 8-Digit Student Sign-In</span>
                </div>
                <div className="flex items-center gap-2">
                  <IconUsers className="w-4 h-4 text-[#FBBC04]" />
                  <span>Synced Class &amp; Cohort Rosters</span>
                </div>
                <div className="flex items-center gap-2">
                  <IconSparkles className="w-4 h-4 text-[#FBBC04]" />
                  <span>One-Click Copy to Studio</span>
                </div>
              </div>
            </MotionRise>

            {/* Right Lookup Card */}
            <MotionRise delay={0.1} className="lg:col-span-5">
              <div className="bg-white rounded-2xl p-6 md:p-8 shadow-2xl border border-gray-100 text-gray-900">
                {!activeGroup ? (
                  <div className="flex flex-col gap-5">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#0D1060] bg-amber-100 px-2.5 py-1 rounded-sm">
                          PuzzlePRO Directory
                        </span>
                        <h2 className="text-xl fw-700 text-gray-900 mt-2">
                          Enter 6-Digit Group Code
                        </h2>
                        <p className="text-xs text-muted mt-0.5">
                          Look up your personal 8-digit studio login code
                        </p>
                      </div>
                      <Image
                        src={getCdnUrl('/monkey1.svg')}
                        alt="PuzzlePRO Logo"
                        width={44}
                        height={44}
                        className="object-contain shrink-0"
                      />
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleLookupGroup();
                      }}
                      className="space-y-4"
                    >
                      {errorMessage && (
                        <div className="bg-red-50 text-red-700 text-xs p-3 rounded-sm border border-red-200 flex items-center gap-2">
                          <IconAlertCircle className="w-4 h-4 shrink-0" />
                          <span>{errorMessage}</span>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs fw-700 text-gray-700 uppercase mb-1.5 tracking-wider">
                          6-Digit Serial Group Code
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            placeholder="e.g. 784912 or 592810"
                            value={groupCodeInput}
                            onChange={(e) => {
                              setGroupCodeInput(e.target.value);
                              setErrorMessage('');
                            }}
                            required
                            maxLength={12}
                            className="w-full h-12 pl-10 pr-4 bg-nets-light border border-gray-300 rounded-sm focus:outline-none focus:border-[#0D1060] focus:bg-white text-sm font-mono font-bold tracking-widest text-gray-900 placeholder:text-gray-400 placeholder:font-normal placeholder:tracking-normal"
                          />
                          <IconKey className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading || !groupCodeInput.trim()}
                        className="btn btn-red w-full disabled:opacity-50"
                      >
                        {isLoading ? (
                          <>
                            <IconLoader2 className="w-4 h-4 animate-spin shrink-0" />
                            <span>Finding Group...</span>
                          </>
                        ) : (
                          <>
                            <IconSearch className="w-4 h-4 shrink-0" />
                            <span>Find My Group</span>
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveGroup(null);
                          setStudents([]);
                          setNameSearch('');
                        }}
                        className="text-xs text-muted hover:text-navy transition flex items-center gap-1 cursor-pointer fw-600"
                      >
                        <IconArrowLeft className="w-3.5 h-3.5" />
                        <span>Enter Different Code</span>
                      </button>

                      <span className="text-[11px] bg-amber-100 text-[#0D1060] px-2.5 py-0.5 rounded-sm font-mono fw-700 border border-amber-300">
                        {activeGroup.code}
                      </span>
                    </div>

                    <div className="bg-nets-light p-4 rounded-sm border border-gray-200 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-sm bg-[#0D1060] text-[#FBBC04] flex items-center justify-center shrink-0">
                        <IconSchool className="w-5 h-5" />
                      </div>
                      <div className="overflow-hidden">
                        <h3 className="text-sm fw-700 text-gray-900 truncate">{activeGroup.name}</h3>
                        <p className="text-xs text-muted truncate">
                          {activeGroup.school_name || 'School'}
                          {activeGroup.centre_name ? ` • ${activeGroup.centre_name}` : ''}
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] fw-700 text-gray-700 uppercase mb-1 tracking-wider">
                        Search Your Name
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="Type your name..."
                          value={nameSearch}
                          onChange={(e) => setNameSearch(e.target.value)}
                          className="w-full pl-9 pr-8 py-2.5 bg-white border border-gray-300 rounded-sm focus:outline-none focus:border-[#0D1060] text-xs text-gray-900 placeholder:text-gray-400"
                        />
                        <IconSearch className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        {nameSearch && (
                          <button
                            type="button"
                            onClick={() => setNameSearch('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-800 cursor-pointer"
                          >
                            <IconX className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
                      {filteredStudents.map((st) => {
                        const isCopied = copiedStudentId === st.id;
                        const isVisible = visibleCodeStudentId === st.id;
                        const formattedCode = st.student_code || '8492-1048';

                        return (
                          <div
                            key={st.id}
                            className="p-3 bg-white rounded-sm border border-gray-200 flex items-center justify-between gap-2 hover:border-[#0D1060] transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-gray-100 border border-gray-200 overflow-hidden shrink-0">
                                <Image
                                  src={getCharacterAvatarUrl(st.avatar)}
                                  alt={st.name}
                                  width={36}
                                  height={36}
                                  className="object-cover w-full h-full"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs fw-600 text-gray-900 truncate">{st.name}</div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-[11px] font-mono fw-700 text-[#0D1060] bg-amber-50 px-1.5 py-0.5 rounded-sm border border-amber-200">
                                    {isVisible ? formattedCode : '••••-••••'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setVisibleCodeStudentId(isVisible ? null : st.id)}
                                    className="text-gray-400 hover:text-gray-700 cursor-pointer"
                                    title={isVisible ? 'Hide Code' : 'Show Code'}
                                  >
                                    {isVisible ? (
                                      <IconEyeOff className="w-3.5 h-3.5" />
                                    ) : (
                                      <IconEye className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleCopyCode(st.id, formattedCode)}
                              className={`px-3 py-1.5 rounded-sm text-xs fw-600 transition flex items-center gap-1 cursor-pointer shrink-0 ${
                                isCopied
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-[#FBBC04] hover:bg-[#E5A800] text-[#0D1060]'
                              }`}
                            >
                              {isCopied ? (
                                <>
                                  <IconCheck className="w-3.5 h-3.5" />
                                  <span>Copied!</span>
                                </>
                              ) : (
                                <>
                                  <IconCopy className="w-3.5 h-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}

                      {filteredStudents.length === 0 && (
                        <div className="py-8 text-center text-muted text-xs">
                          {nameSearch
                            ? `No student found matching "${nameSearch}".`
                            : 'No students registered in this group yet.'}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-gray-200 flex items-center justify-between text-xs">
                      <span className="text-muted">Got your code?</span>
                      <Link href="/studio" className="text-navy fw-700 hover:underline">
                        Open Code Studio →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </MotionRise>
          </div>
        </div>
      </section>

      {/* White Section: How It Works */}
      <section className="section-py bg-white border-b border-gray-200 flex-1">
        <div className="container-nets">
          <MotionRise className="text-center max-w-2xl mx-auto mb-12">
            <div className="overline justify-center" style={{ marginBottom: '0.75rem' }}>
              3-Step Access
            </div>
            <h2 className="text-d4 fw-400 text-gray-900">How Student Login Works</h2>
          </MotionRise>

          <MotionStagger className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                title: 'Enter Class Group Code',
                desc: 'Use the 6-digit group serial code shared by your coding instructor or school coordinator.',
              },
              {
                step: '02',
                title: 'Find & Copy Your Code',
                desc: 'Search your name in the synced class roster and copy your personal 8-digit access code.',
              },
              {
                step: '03',
                title: 'Launch Coding Quests',
                desc: 'Paste your 8-digit code into the PuzzlePRO Code Studio to resume your stars, XP, and worlds.',
              },
            ].map((item, idx) => (
              <MotionRise key={item.step} delay={idx * 0.06} className="nets-card p-8 space-y-3">
                <div className="text-4xl fw-300" style={{ color: 'rgba(13,16,96,0.18)' }}>
                  {item.step}
                </div>
                <h3 className="text-lg fw-600 text-gray-900">{item.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{item.desc}</p>
              </MotionRise>
            ))}
          </MotionStagger>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

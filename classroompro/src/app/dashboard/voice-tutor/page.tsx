'use client';

import React, { useEffect, useState } from 'react';
import {
  MicrophoneIcon,
  AcademicCapIcon,
  SpeakerWaveIcon,
  SparklesIcon,
  ClockIcon,
  BookOpenIcon,
} from '@heroicons/react/24/outline';
import {
  fetchLearningVoiceSessions,
  type VoiceLearningSessionRecord,
} from '../../../lib/voiceApi';
import { AskAITutorDrawer } from '../../../components/voice/AskAITutorDrawer';

type TutorMode = 'CONCEPT_WALKTHROUGH' | 'ORAL_QUIZ' | 'PRONUNCIATION_COACH';

const MODES: {
  id: TutorMode;
  title: string;
  desc: string;
  badge: string;
}[] = [
  {
    id: 'CONCEPT_WALKTHROUGH',
    title: 'Guided Concept Walkthrough',
    desc: 'Ask "Help me understand simultaneous equations" for step-by-step NERDC explanations.',
    badge: 'Socratic',
  },
  {
    id: 'ORAL_QUIZ',
    title: 'Oral Quiz & Flashcard Drill',
    desc: 'Spoken Q&A practice grounded in your class notes and SuperMemo-2 flashcard decks.',
    badge: 'Formative',
  },
  {
    id: 'PRONUNCIATION_COACH',
    title: 'Reading & Pronunciation Coach',
    desc: 'Practice reading key terms aloud for oral exams and English comprehension.',
    badge: 'Speech',
  },
];

const QUICK_TOPICS = [
  { id: 'math-sim-eq', subjectId: 'mathematics', subjectName: 'Mathematics', title: 'Simultaneous Linear Equations' },
  { id: 'bio-cell', subjectId: 'biology', subjectName: 'Biology', title: 'Cell Structure and Osmosis' },
  { id: 'eng-oral', subjectId: 'english', subjectName: 'English Language', title: 'Oral Vowels & Stress Patterns' },
  { id: 'phy-motion', subjectId: 'physics', subjectName: 'Physics', title: 'Newtons Laws of Motion' },
];

export default function VoiceTutorView({
  standalone = true,
  user,
}: {
  standalone?: boolean;
  tenantId?: string;
  user?: any;
}) {
  const [selectedMode, setSelectedMode] = useState<TutorMode>('CONCEPT_WALKTHROUGH');
  const [selectedTopic, setSelectedTopic] = useState(QUICK_TOPICS[0]);
  const [customTopic, setCustomTopic] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sessions, setSessions] = useState<VoiceLearningSessionRecord[]>([]);

  useEffect(() => {
    fetchLearningVoiceSessions(user?.id).then(setSessions);
  }, [user?.id, drawerOpen]);

  const activeTitle = customTopic.trim() || selectedTopic.title;

  return (
    <div className={standalone ? 'max-w-6xl mx-auto p-6 md:p-8 space-y-6' : 'space-y-6'}>
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0D1060] via-[#146ef5] to-emerald-600 p-6 md:p-8 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
              <SparklesIcon className="w-4 h-4" />
              ClassroomPRO Voice AI • WebRTC Learning Support
            </div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
              Your Guided AI Study & Oral Revision Tutor
            </h2>
            <p className="text-sm text-white/85">
              Speak naturally in Nigerian English to revise NERDC topics, practice oral quizzes, and build mastery.
              Formative practice only — never replaces your teacher or alters official exam records.
            </p>
          </div>
          <button
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-white text-[#0D1060] font-bold text-sm shadow-md hover:bg-blue-50 transition-colors cursor-pointer shrink-0"
          >
            <MicrophoneIcon className="w-5 h-5 text-[#146ef5]" />
            Start Live Voice Session
          </button>
        </div>
      </div>

      {/* Mode Selection */}
      <div className="grid md:grid-cols-3 gap-4">
        {MODES.map((m) => {
          const active = selectedMode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => setSelectedMode(m.id)}
              className={`text-left p-5 rounded-2xl border transition-all cursor-pointer ${
                active
                  ? 'border-[#146ef5] bg-blue-50/50 shadow-sm'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#146ef5]">
                  {m.badge}
                </span>
                <SpeakerWaveIcon className={`w-4 h-4 ${active ? 'text-[#146ef5]' : 'text-gray-400'}`} />
              </div>
              <h3 className="font-bold text-gray-900 text-sm">{m.title}</h3>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">{m.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Topic Selector & Custom Prompt */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <BookOpenIcon className="w-5 h-5 text-[#146ef5]" />
          <h3 className="font-bold text-gray-900 text-base">Choose a NERDC Topic to Revise</h3>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {QUICK_TOPICS.map((t) => {
            const active = !customTopic && selectedTopic.id === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setCustomTopic('');
                  setSelectedTopic(t);
                }}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  active ? 'border-[#146ef5] bg-blue-50/40' : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  {t.subjectName}
                </span>
                <p className="text-sm font-semibold text-gray-900 mt-2">{t.title}</p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <input
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="Or type any NERDC topic (e.g. Quadratic Equations, Photosynthesis, Government)..."
            className="flex-1 px-4 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:border-[#146ef5]"
          />
          <button
            onClick={() => setDrawerOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-[#146ef5] text-white text-sm font-semibold hover:bg-[#105bd1] transition-colors cursor-pointer"
          >
            Launch Tutor
          </button>
        </div>
      </div>

      {/* Recent Formative Voice Sessions */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClockIcon className="w-5 h-5 text-gray-500" />
            <h3 className="font-bold text-gray-900 text-base">Recent Oral Revision Sessions</h3>
          </div>
          <span className="text-xs text-gray-500">Formative Mastery Log</span>
        </div>

        {sessions.length === 0 ? (
          <div className="text-center py-8 text-sm text-gray-400">
            No voice revision sessions recorded yet. Start your first session above!
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {sessions.slice(0, 6).map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-blue-50 text-[#146ef5] flex items-center justify-center">
                    <AcademicCapIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{s.summary || s.mode}</p>
                    <p className="text-xs text-gray-500">
                      {s.mode} • {Math.max(1, Math.round((s.duration_seconds || 0) / 60))} min
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                  +{s.mastery_delta || 2}% Mastery
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <AskAITutorDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={activeTitle}
        subjectId={selectedTopic.subjectId}
        subjectName={selectedTopic.subjectName}
        mode={selectedMode}
        studentId={user?.id}
      />
    </div>
  );
}

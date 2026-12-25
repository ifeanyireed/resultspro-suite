'use client';

import React, { useEffect, useState } from 'react';
import {
  ShieldCheckIcon,
  ClockIcon,
  SparklesIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';
import {
  fetchVoiceGuardrails,
  updateVoiceGuardrails,
  fetchLearningVoiceSessions,
  type VoiceGuardrailConfig,
  type VoiceLearningSessionRecord,
} from '../../lib/voiceApi';
import { toast } from '../../lib/toast';

export function VoiceLearningOversightView({
  user,
}: {
  standalone?: boolean;
  tenantId?: string;
  user?: any;
}) {
  const [guardrail, setGuardrail] = useState<VoiceGuardrailConfig>({
    student_id: user?.id || 'default-student',
    parent_consent_granted: true,
    daily_minute_cap: 20,
  });
  const [sessions, setSessions] = useState<VoiceLearningSessionRecord[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchVoiceGuardrails(user?.id).then(setGuardrail);
    fetchLearningVoiceSessions(user?.id).then(setSessions);
  }, [user?.id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateVoiceGuardrails(guardrail);
      toast.success('Voice AI safeguarding preferences saved');
    } catch {
      toast.error('Failed to update safeguarding settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#146ef5] flex items-center justify-center">
              <ShieldCheckIcon className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">
                AI Voice Tutor Child Safeguarding & Consent
              </h3>
              <p className="text-xs text-gray-500">
                Control parental consent and daily WebRTC tutoring minute limits. Practice sessions are strictly formative.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
            <CheckCircleIcon className="w-4 h-4" /> NDPC Compliant
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-2">
          <label className="flex items-center justify-between p-4 rounded-xl border border-gray-200 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-gray-900">Parental / School Consent</p>
              <p className="text-xs text-gray-500">Allow student to start spoken AI revision sessions</p>
            </div>
            <input
              type="checkbox"
              checked={guardrail.parent_consent_granted}
              onChange={(e) =>
                setGuardrail({ ...guardrail, parent_consent_granted: e.target.checked })
              }
              className="w-5 h-5 accent-[#146ef5]"
            />
          </label>

          <div className="p-4 rounded-xl border border-gray-200 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-900">Daily Voice Minute Cap</p>
              <span className="text-xs font-bold text-[#146ef5]">
                {guardrail.daily_minute_cap} mins/day
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={guardrail.daily_minute_cap}
              onChange={(e) =>
                setGuardrail({ ...guardrail, daily_minute_cap: Number(e.target.value) })
              }
              className="w-full accent-[#146ef5]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#146ef5] text-white text-sm font-semibold hover:bg-[#105bd1] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Safeguard Settings'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <SparklesIcon className="w-5 h-5 text-[#146ef5]" />
          <h3 className="text-base font-bold text-gray-900">
            Student Spoken Revision & Misconception Log
          </h3>
        </div>
        {sessions.length === 0 ? (
          <p className="text-sm text-gray-400 py-6 text-center">
            No voice tutoring sessions logged yet for this student/class.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {sessions.map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-gray-900">{s.summary || s.mode}</p>
                  <p className="text-xs text-gray-500 flex items-center gap-1.5 mt-0.5">
                    <ClockIcon className="w-3.5 h-3.5" />
                    {Math.max(1, Math.round((s.duration_seconds || 0) / 60))} mins • {s.mode}
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                  +{s.mastery_delta || 2}% Formative
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default VoiceLearningOversightView;

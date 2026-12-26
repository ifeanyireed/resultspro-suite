import axios from 'axios';
import api, { resolveActiveTenantId } from './api';
import { getStoredAccessToken } from './auth/clientSession';

const VOICE_API_BASE =
  process.env.NEXT_PUBLIC_VOICE_API || 'https://resultspro-service-voiceai.onrender.com/api/v1/voice';

const voiceHttp = axios.create({
  baseURL: VOICE_API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

voiceHttp.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = getStoredAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const tenantId = resolveActiveTenantId() || 'default';
    config.headers['X-Tenant-ID'] = tenantId;
    config.headers['x-tenant-id'] = tenantId;
  }
  return config;
});

export interface VoiceTranscriptTurn {
  speaker: 'AI' | 'CALLER' | 'SYSTEM';
  text: string;
  tool_used?: string;
  timestamp: string;
}

export interface VoiceLearningSessionRecord {
  id: string;
  student_id: string;
  subject_id: string;
  topic_id: string;
  content_id: string;
  mode: string;
  duration_seconds: number;
  mastery_delta: number;
  summary: string;
  created_at: string;
}

export interface VoiceGuardrailConfig {
  id?: string;
  student_id: string;
  parent_consent_granted: boolean;
  daily_minute_cap: number;
  allowed_modes_json?: string;
}

export async function startLearningVoiceSession(params: {
  caller_user_id?: string;
  subject_id?: string;
  topic_id?: string;
  content_id?: string;
  topic_title?: string;
  mode?: string;
}) {
  const res = await voiceHttp.post('/sessions/start', {
    channel: 'WEBRTC_LEARNING',
    template_type: 'LEARNING_TUTOR',
    ...params,
  });
  return res.data;
}

export async function sendVoiceTutorTurn(sessionId: string, utterance: string) {
  const res = await voiceHttp.post('/sessions/turn', {
    session_id: sessionId,
    utterance,
  });
  return res.data;
}

export async function endLearningVoiceSession(params: {
  session_id: string;
  duration_seconds: number;
  mastery_delta?: number;
  misconceptions?: string[];
  summary?: string;
}) {
  const res = await voiceHttp.post('/sessions/end', {
    outcome: 'COMPLETED',
    ...params,
  });
  return res.data;
}

export async function fetchLearningVoiceSessions(studentId?: string): Promise<VoiceLearningSessionRecord[]> {
  try {
    const res = await api.get('/voice/sessions', {
      params: studentId ? { student_id: studentId } : undefined,
    });
    return Array.isArray(res.data?.sessions) ? res.data.sessions : [];
  } catch {
    return [];
  }
}

export async function fetchVoiceGuardrails(studentId?: string): Promise<VoiceGuardrailConfig> {
  try {
    const res = await api.get('/voice/guardrails', {
      params: studentId ? { student_id: studentId } : undefined,
    });
    if (res.data?.guardrail) return res.data.guardrail;
  } catch {
    // fallback default
  }
  return {
    student_id: studentId || 'default-student',
    parent_consent_granted: true,
    daily_minute_cap: 20,
  };
}

export async function updateVoiceGuardrails(payload: VoiceGuardrailConfig) {
  const res = await api.put('/voice/guardrails', payload);
  return res.data;
}

export function speakText(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-NG';
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech synthesis errors
  }
}

export function stopSpeaking() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

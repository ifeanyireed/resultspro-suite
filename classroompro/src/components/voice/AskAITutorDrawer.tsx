'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  MicrophoneIcon,
  StopIcon,
  PaperAirplaneIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  XMarkIcon,
  SparklesIcon,
  WifiIcon,
} from '@heroicons/react/24/outline';
import {
  startLearningVoiceSession,
  sendVoiceTutorTurn,
  endLearningVoiceSession,
  speakText,
  stopSpeaking,
  type VoiceTranscriptTurn,
} from '../../lib/voiceApi';
import { toast } from '../../lib/toast';

export interface AskAITutorDrawerProps {
  open: boolean;
  onClose: () => void;
  contentId?: string;
  topicId?: string;
  subjectId?: string;
  title: string;
  subjectName?: string;
  mode?: 'CONCEPT_WALKTHROUGH' | 'ORAL_QUIZ' | 'PRONUNCIATION_COACH';
  studentId?: string;
}

export function AskAITutorDrawer({
  open,
  onClose,
  contentId,
  topicId,
  subjectId,
  title,
  subjectName,
  mode = 'CONCEPT_WALKTHROUGH',
  studentId,
}: AskAITutorDrawerProps) {
  const [sessionId, setSessionId] = useState<string>('');
  const [turns, setTurns] = useState<VoiceTranscriptTurn[]>([]);
  const [inputText, setInputText] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const startedAtRef = useRef<number>(Date.now());
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsOffline(!navigator.onLine);
    }
  }, [open]);

  useEffect(() => {
    if (!open || isOffline) return;
    let cancelled = false;

    const initSession = async () => {
      setIsStarting(true);
      try {
        const res = await startLearningVoiceSession({
          caller_user_id: studentId,
          content_id: contentId,
          topic_id: topicId,
          subject_id: subjectId,
          topic_title: title,
          mode,
        });
        if (cancelled) return;
        const sid = res?.session?.id || '';
        const disclosure = res?.disclosure || `Hi! Let's revise ${title} together.`;
        setSessionId(sid);
        startedAtRef.current = Date.now();
        setTurns([
          {
            speaker: 'AI',
            text: disclosure,
            timestamp: new Date().toISOString(),
          },
        ]);
        if (autoSpeak) speakText(disclosure);
      } catch (err: any) {
        if (!cancelled) {
          const msg = err?.response?.data?.error || 'Could not start AI Voice Tutor session';
          toast.error(msg);
          setTurns([
            {
              speaker: 'SYSTEM',
              text: msg,
              timestamp: new Date().toISOString(),
            },
          ]);
        }
      } finally {
        if (!cancelled) setIsStarting(false);
      }
    };

    initSession();
    return () => {
      cancelled = true;
      stopSpeaking();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [open, contentId, topicId, subjectId, title, mode, studentId, isOffline]);

  const handleSend = async (textToSend?: string) => {
    const utterance = (textToSend ?? inputText).trim();
    if (!utterance || !sessionId || isSending) return;
    setInputText('');
    setIsSending(true);
    setTurns((prev) => [
      ...prev,
      { speaker: 'CALLER', text: utterance, timestamp: new Date().toISOString() },
    ]);

    try {
      const res = await sendVoiceTutorTurn(sessionId, utterance);
      const reply = res?.reply || 'Let us walk through this step by step.';
      setTurns((prev) => [
        ...prev,
        {
          speaker: 'AI',
          text: reply,
          tool_used: res?.tool_used,
          timestamp: new Date().toISOString(),
        },
      ]);
      if (autoSpeak) speakText(reply);
    } catch {
      toast.error('Voice turn failed');
    } finally {
      setIsSending(false);
    }
  };

  const toggleMic = () => {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.error('Browser speech recognition is unavailable — type your question below.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-NG';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || '';
      setIsListening(false);
      if (transcript) {
        handleSend(transcript);
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const handleCloseAndSync = async () => {
    stopSpeaking();
    if (sessionId) {
      const durationSeconds = Math.max(15, Math.round((Date.now() - startedAtRef.current) / 1000));
      try {
        await endLearningVoiceSession({
          session_id: sessionId,
          duration_seconds: durationSeconds,
          mastery_delta: turns.length > 2 ? 4 : 1,
          summary: `Formative voice revision on ${title} (${turns.length} turns)`,
        });
      } catch {
        // non-blocking
      }
    }
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-gray-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-[#146ef5]/5 to-emerald-500/5">
          <div>
            <div className="flex items-center gap-2">
              <SparklesIcon className="w-4 h-4 text-[#146ef5]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#146ef5]">
                ClassroomPRO AI Voice Tutor
              </span>
            </div>
            <h3 className="text-sm font-bold text-gray-900 mt-0.5 line-clamp-1">{title}</h3>
            {subjectName && <p className="text-xs text-gray-500">{subjectName} • Formative Practice</p>}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (autoSpeak) stopSpeaking();
                setAutoSpeak(!autoSpeak);
              }}
              title={autoSpeak ? 'Mute AI Voice' : 'Enable AI Voice'}
              className="p-2 rounded-full hover:bg-gray-100 text-gray-600 cursor-pointer"
            >
              {autoSpeak ? <SpeakerWaveIcon className="w-4 h-4" /> : <SpeakerXMarkIcon className="w-4 h-4" />}
            </button>
            <button
              onClick={handleCloseAndSync}
              className="p-2 rounded-full hover:bg-gray-100 text-gray-600 cursor-pointer"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Compliance & Formative Notice */}
        <div className="px-5 py-2 bg-blue-50/70 border-b border-blue-100 text-[11px] text-blue-800">
          Automated AI Study Assistant (WebRTC). Grounded in NERDC curriculum; practice scores are formative only.
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-gray-50/50">
          {isOffline ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <WifiIcon className="w-5 h-5 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">You are currently offline</p>
                <p className="mt-1 text-amber-800">
                  Live conversational Voice AI requires an internet connection. Offline Study Pack notes and flashcards remain available.
                </p>
              </div>
            </div>
          ) : isStarting ? (
            <div className="text-center py-12 text-xs text-gray-500">Connecting to AI Study Tutor...</div>
          ) : (
            turns.map((turn, i) => (
              <div
                key={i}
                className={`flex ${turn.speaker === 'CALLER' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    turn.speaker === 'CALLER'
                      ? 'bg-[#146ef5] text-white'
                      : turn.speaker === 'SYSTEM'
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : 'bg-white text-gray-800 border border-gray-200 shadow-xs'
                  }`}
                >
                  <p>{turn.text}</p>
                  {turn.tool_used && (
                    <span className="block mt-1 text-[10px] opacity-60 uppercase tracking-wider">
                      {turn.tool_used}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Quick Prompts + Mic & Text Controls */}
        {!isOffline && (
          <div className="p-4 border-t border-gray-100 bg-white space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {['Explain step by step', 'Quiz me orally', 'Check my pronunciation'].map((chip) => (
                <button
                  key={chip}
                  onClick={() => handleSend(chip)}
                  disabled={!sessionId || isSending}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={toggleMic}
                disabled={!sessionId}
                className={`p-3 rounded-full shrink-0 transition-all cursor-pointer ${
                  isListening
                    ? 'bg-red-600 text-white animate-pulse'
                    : 'bg-blue-50 text-[#146ef5] hover:bg-blue-100'
                }`}
                title={isListening ? 'Stop Listening' : 'Speak to Tutor'}
              >
                {isListening ? <StopIcon className="w-5 h-5" /> : <MicrophoneIcon className="w-5 h-5" />}
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Ask a question or speak..."
                className="flex-1 px-4 py-2.5 text-sm rounded-full border border-gray-200 focus:outline-none focus:border-[#146ef5]"
              />

              <button
                onClick={() => handleSend()}
                disabled={!inputText.trim() || !sessionId || isSending}
                className="p-3 rounded-full bg-[#146ef5] text-white disabled:opacity-40 cursor-pointer"
              >
                <PaperAirplaneIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AskAITutorDrawer;

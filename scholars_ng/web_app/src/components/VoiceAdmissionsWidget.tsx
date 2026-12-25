'use client';

import React, { useState, useRef } from 'react';
import {
  PhoneIcon,
  MicrophoneIcon,
  XMarkIcon,
  PaperAirplaneIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import { startVoiceSession, sendVoiceTurn, endVoiceSession } from '@/lib/voiceApi';

export function VoiceAdmissionsWidget({ schoolName = 'our school' }: { schoolName?: string }) {
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [turns, setTurns] = useState<Array<{ speaker: string; text: string }>>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const startTimeRef = useRef<number>(Date.now());

  const handleOpen = async () => {
    setOpen(true);
    if (sessionId) return;
    setLoading(true);
    try {
      const res = await startVoiceSession({
        channel: 'WEBRTC_ADMISSIONS',
        template_type: 'ADMISSIONS_ASSISTANT',
      });
      setSessionId(res?.session?.id || '');
      startTimeRef.current = Date.now();
      setTurns([
        {
          speaker: 'AI',
          text:
            res?.disclosure ||
            `Good day! You are speaking with the automated AI Admissions Assistant for ${schoolName}. How can I help with admissions or booking a school tour?`,
        },
      ]);
    } catch {
      setTurns([
        {
          speaker: 'AI',
          text: `Welcome to ${schoolName} Admissions! Tell me your child's age and target class to get started.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text) return;
    setInput('');
    setTurns((prev) => [...prev, { speaker: 'CALLER', text }]);
    if (!sessionId) return;
    try {
      const res = await sendVoiceTurn({ session_id: sessionId, utterance: text });
      setTurns((prev) => [
        ...prev,
        { speaker: 'AI', text: res?.reply || 'Thank you! Our admissions desk has noted your enquiry.' },
      ]);
    } catch {
      setTurns((prev) => [
        ...prev,
        { speaker: 'AI', text: 'I have noted your question for our Admissions Officer.' },
      ]);
    }
  };

  const handleClose = async () => {
    if (sessionId) {
      const secs = Math.max(15, Math.round((Date.now() - startTimeRef.current) / 1000));
      endVoiceSession(sessionId, secs, 'Public WebRTC Admissions Widget enquiry').catch(() => {});
    }
    setOpen(false);
  };

  return (
    <>
      <button
        onClick={handleOpen}
        className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2.5 px-5 py-3.5 rounded-full bg-[#146ef5] hover:bg-[#105bd1] text-white font-semibold text-sm shadow-xl transition-all cursor-pointer"
      >
        <PhoneIcon className="w-5 h-5" />
        <span>Talk to AI Admissions</span>
      </button>

      {open && (
        <div className="fixed bottom-24 right-6 z-50 w-[360px] max-w-[calc(100vw-2rem)] bg-white rounded-3xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-[#0D1060] text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SparklesIcon className="w-5 h-5 text-blue-300" />
              <div>
                <p className="text-sm font-bold">AI Admissions Assistant</p>
                <p className="text-[11px] text-blue-200">Automated School Desk • 24/7</p>
              </div>
            </div>
            <button onClick={handleClose} className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer">
              <XMarkIcon className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 h-72 overflow-y-auto space-y-2.5 bg-gray-50">
            {loading ? (
              <p className="text-xs text-gray-400 text-center py-8">Connecting to AI Admissions...</p>
            ) : (
              turns.map((t, idx) => (
                <div key={idx} className={`flex ${t.speaker === 'CALLER' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                      t.speaker === 'CALLER'
                        ? 'bg-[#146ef5] text-white'
                        : 'bg-white text-gray-800 border border-gray-200'
                    }`}
                  >
                    {t.text}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-3 bg-white border-t border-gray-100 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {['Admission requirements', 'Book a school tour', 'Resumption date'].map((q) => (
                <button
                  key={q}
                  onClick={() => handleSend(q)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <MicrophoneIcon className="w-5 h-5 text-[#146ef5] shrink-0" />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Ask about fees, classes, or tours..."
                className="flex-1 text-xs px-3 py-2 rounded-full border border-gray-200 focus:outline-none focus:border-[#146ef5]"
              />
              <button
                onClick={() => handleSend()}
                className="p-2 rounded-full bg-[#146ef5] text-white cursor-pointer"
              >
                <PaperAirplaneIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default VoiceAdmissionsWidget;

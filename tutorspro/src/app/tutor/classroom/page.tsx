"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  IconMicrophone as Mic,
  IconMicrophoneOff as MicOff,
  IconVideo as Video,
  IconVideoOff as VideoOff,
  IconMessage as MessageSquare,
  IconLayout as Layout,
  IconLogout as LogOut,
  IconShare2 as Share2,
} from "@tabler/icons-react";
import { MotionRise } from "@/components/ScrollRiseProvider";
import LessonAssessmentForm from "@/components/LessonAssessmentForm";

export default function TutorClassroom() {
  const [isMicOn, setIsMicOn] = useState(true);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [activeTab, setActiveTab] = useState<"chat" | "rubric">("chat");
  const [messageInput, setMessageInput] = useState("");
  const [messages, setMessages] = useState<{ sender: string; text: string; self?: boolean }[]>([
    { sender: "System", text: "Live classroom ready. Use the Whiteboard or launch the 5-dimension Lesson Assessment tab when wrapping up." },
  ]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim()) return;
    setMessages((prev) => [...prev, { sender: "You (Tutor)", text: messageInput.trim(), self: true }]);
    setMessageInput("");
  };

  return (
    <MotionRise className="flex flex-col gap-4">
      {/* Top Bar */}
      <div className="bg-white rounded-[1.5rem] px-6 py-4 border border-gray-100 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center">
            T
          </div>
          <div>
            <h1 className="text-base font-bold text-gray-900">TutorsPRO Live Classroom</h1>
            <p className="text-xs text-gray-500">Interactive Whiteboard, Audio/Video &amp; Post-Lesson Rubric</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/tutor/whiteboard"
            className="px-4 py-2 rounded-full bg-gray-50 border border-gray-200 text-gray-700 hover:bg-gray-100 text-xs font-semibold"
          >
            Full Whiteboard
          </Link>
          <Link
            href="/tutor/dashboard"
            className="px-4 py-2 rounded-full bg-red-50 text-red-600 hover:bg-red-100 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <LogOut className="w-4 h-4" /> End Session
          </Link>
        </div>
      </div>

      {/* 7-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="min-h-[400px] rounded-[1.5rem] bg-white border border-gray-100 shadow-sm flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <Layout className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Interactive Teaching Canvas</h2>
            <p className="text-sm text-gray-500 max-w-md">
              Share your screen, annotate PDFs, or switch to the standalone Whiteboard for freehand math &amp; science diagrams.
            </p>
          </div>

          <div className="bg-white rounded-[1.5rem] px-6 py-4 border border-gray-100 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMicOn((v) => !v)}
                className={`p-3 rounded-full border cursor-pointer ${
                  isMicOn ? "bg-gray-50 border-gray-200 text-gray-700" : "bg-red-50 border-red-200 text-red-600"
                }`}
                aria-label="Toggle microphone"
              >
                {isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => setIsVideoOn((v) => !v)}
                className={`p-3 rounded-full border cursor-pointer ${
                  isVideoOn ? "bg-gray-50 border-gray-200 text-gray-700" : "bg-red-50 border-red-200 text-red-600"
                }`}
                aria-label="Toggle camera"
              >
                {isVideoOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("rubric")}
              className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4" /> Complete Exit Rubric
            </button>
          </div>
        </div>

        <div className="lg:col-span-3 bg-white rounded-[1.5rem] border border-gray-100 shadow-sm flex flex-col min-h-[480px]">
          <div className="flex p-3 gap-2 border-b border-gray-100">
            {(["chat", "rubric"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer ${
                  activeTab === tab ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:text-gray-900"
                }`}
              >
                {tab === "chat" ? "Classroom Chat" : "Lesson Rubric"}
              </button>
            ))}
          </div>

          {activeTab === "chat" ? (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((m, i) => (
                  <div key={i} className={`flex flex-col gap-1 ${m.self ? "items-end" : "items-start"}`}>
                    <span className="text-[11px] font-semibold text-gray-400">{m.sender}</span>
                    <div
                      className={`px-3.5 py-2.5 rounded-2xl text-xs max-w-[90%] ${
                        m.self ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>
              <form onSubmit={handleSend} className="p-3 border-t border-gray-100">
                <div className="relative">
                  <input
                    type="text"
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Send a note to your student..."
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-900 outline-none focus:border-blue-500"
                  />
                  <button type="submit" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-blue-600 cursor-pointer">
                    <MessageSquare className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="p-4 overflow-y-auto">
              <LessonAssessmentForm />
            </div>
          )}
        </div>
      </div>
    </MotionRise>
  );
}

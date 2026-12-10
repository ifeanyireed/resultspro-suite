"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  IconVideo as Video,
  IconVideoOff as VideoOff,
  IconMicrophone as Mic,
  IconMicrophoneOff as MicOff,
  IconMessage as MessageSquare,
  IconHandStop as Hand,
  IconLayout as Layout,
  IconLogout as LogOut,
  IconShare as Share,
  IconMaximize as Maximize,
} from "@tabler/icons-react";
import { useAuthStore } from "@/store/useAuthStore";
import { getStoredAccessToken } from "@/lib/auth/clientSession";
import { RoleGate } from "@/components/RoleGate";
import { MotionRise } from "@/components/ScrollRiseProvider";
import api from "@/lib/api";

interface ClassroomParticipant {
  name: string;
  role: string;
  status: string;
}

interface ClassroomData {
  subject?: string;
  status?: string;
  tutor?: { name?: string };
  participants?: ClassroomParticipant[];
}

export default function Classroom() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<"Chat" | "People">("Chat");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [handRaised, setHandRaised] = useState(false);
  const [data, setData] = useState<ClassroomData | null>(null);
  const [messageInput, setMessageInput] = useState("");
  const [messages, setMessages] = useState<{ sender: string; text: string; self?: boolean }[]>([
    { sender: "Tutor", text: "Welcome to your live session. Let's review today's learning objective." },
  ]);

  useEffect(() => {
    const fetchClassroom = async () => {
      if (!getStoredAccessToken()) return;
      try {
        const res = await api.get("/bookings");
        const list = Array.isArray(res.data?.bookings) ? res.data.bookings : [];
        const active = list[0];
        if (active) {
          setData({
            subject: active.subject,
            status: active.status,
            tutor: { name: "Assigned Tutor" },
            participants: [
              { name: user?.full_name || user?.name || "Student", role: "STUDENT", status: "Active" },
              { name: "Assigned Tutor", role: "TUTOR", status: "Active" },
            ],
          });
        }
      } catch {
        console.warn("Unable to load active classroom session");
      }
    };
    fetchClassroom();
  }, [user?.full_name, user?.name]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim()) return;
    setMessages((prev) => [...prev, { sender: "You", text: messageInput.trim(), self: true }]);
    setMessageInput("");
  };

  return (
    <RoleGate allowedRoles={["STUDENT", "TUTOR", "SUPERADMIN"]}>
      <MotionRise className="flex flex-col gap-4">
        {/* Top Classroom Bar */}
        <div className="bg-white rounded-[1.5rem] px-6 py-4 border border-gray-100 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              {data?.subject?.[0] || "C"}
            </div>
            <div>
              <h1 className="text-base font-bold text-gray-900">{data?.subject || "Interactive Live Classroom"}</h1>
              <div className="text-xs text-gray-500">
                Instructor: {data?.tutor?.name || "TutorsPRO Specialist"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {data?.status || "READY"}
            </span>
            <Link
              href="/student/dashboard"
              className="px-4 py-2 rounded-full bg-red-50 text-red-600 hover:bg-red-100 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-4 h-4" /> Leave
            </Link>
          </div>
        </div>

        {/* 7-Column Classroom Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
          {/* Left: Whiteboard + Controls */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="min-h-[420px] rounded-[1.5rem] bg-white border border-gray-100 shadow-sm relative overflow-hidden flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                <Layout className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Collaborative Whiteboard &amp; Lesson Canvas</h2>
              <p className="text-sm text-gray-500 max-w-md">
                Work through equations, annotate worksheets, launch live knowledge checks, and save shared notes directly to your lesson history.
              </p>
              <div className="mt-6 flex items-center gap-2">
                <button
                  type="button"
                  className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-600 hover:text-gray-900"
                  aria-label="Fullscreen"
                >
                  <Maximize className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-600 hover:text-gray-900"
                  aria-label="Share"
                >
                  <Share className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Media Controls Strip */}
            <div className="bg-white rounded-[1.5rem] px-6 py-4 border border-gray-100 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center">
                  {(user?.full_name || user?.name || "S")[0]}
                </div>
                <div>
                  <div className="text-sm font-bold text-gray-900">{user?.full_name || user?.name || "Student"}</div>
                  <div className="text-xs text-emerald-600 font-medium">Connection: Good</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMicOn((v) => !v)}
                  className={`p-3 rounded-full border transition-colors cursor-pointer ${
                    micOn ? "bg-gray-50 border-gray-200 text-gray-700" : "bg-red-50 border-red-200 text-red-600"
                  }`}
                  aria-label="Toggle microphone"
                >
                  {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setCamOn((v) => !v)}
                  className={`p-3 rounded-full border transition-colors cursor-pointer ${
                    camOn ? "bg-gray-50 border-gray-200 text-gray-700" : "bg-red-50 border-red-200 text-red-600"
                  }`}
                  aria-label="Toggle camera"
                >
                  {camOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setHandRaised((v) => !v)}
                  className={`p-3 rounded-full border transition-colors cursor-pointer ${
                    handRaised ? "bg-amber-50 border-amber-300 text-amber-600" : "bg-gray-50 border-gray-200 text-gray-700"
                  }`}
                  aria-label="Raise hand"
                >
                  <Hand className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Chat & People */}
          <div className="lg:col-span-2 bg-white rounded-[1.5rem] border border-gray-100 shadow-sm flex flex-col min-h-[480px]">
            <div className="flex p-3 gap-2 border-b border-gray-100">
              {(["Chat", "People"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    activeTab === tab ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {activeTab === "Chat" ? (
                messages.map((m, i) => (
                  <div key={i} className={`flex flex-col gap-1 ${m.self ? "items-end" : "items-start"}`}>
                    <span className="text-[11px] font-semibold text-gray-400">{m.sender}</span>
                    <div
                      className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed max-w-[90%] ${
                        m.self ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))
              ) : (
                <div className="space-y-2.5">
                  {(data?.participants || [{ name: "You", role: "STUDENT", status: "Active" }]).map((p, i) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100">
                      <div>
                        <div className="text-xs font-bold text-gray-900">{p.name}</div>
                        <div className="text-[10px] text-gray-500 uppercase">{p.role}</div>
                      </div>
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {activeTab === "Chat" && (
              <form onSubmit={handleSend} className="p-3 border-t border-gray-100">
                <div className="relative">
                  <input
                    type="text"
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Type a message..."
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-900 outline-none focus:border-blue-500"
                  />
                  <button type="submit" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-blue-600 cursor-pointer">
                    <MessageSquare className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </MotionRise>
    </RoleGate>
  );
}

"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  PlusIcon,
  ArrowUpRightIcon,
  PlayIcon,
  PauseIcon,
  StopIcon,
  CheckCircleIcon,
  UserPlusIcon,
  ShoppingCartIcon,
  LinkIcon,
  ClipboardDocumentCheckIcon,
  ClipboardDocumentIcon,
} from '@heroicons/react/24/outline';
import { ArrowTrendingUpIcon } from '@heroicons/react/24/solid';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';

export default function AgentDashboard() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [copiedField, setCopiedField] = useState<'code' | 'url' | null>(null);
  const [editingSlug, setEditingSlug] = useState(false);
  const [slugInput, setSlugInput] = useState('');
  const [slugSaving, setSlugSaving] = useState(false);
  const [slugFeedback, setSlugFeedback] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('resultspro_admin_token');
    if (!token) return;

    fetch(`${process.env.NEXT_PUBLIC_USERS_API || ''}/api/v1/agent/dashboard`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
    .then(res => res.json())
    .then((d) => {
      setData(d);
      setSlugInput(d?.referral_slug || '');
    })
    .catch(console.error);
  }, []);

  const handleCopy = (value: string, field: 'code' | 'url') => {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSaveSlug = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem('resultspro_admin_token');
    if (!token || !slugInput.trim()) return;
    setSlugSaving(true);
    setSlugFeedback('');
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_USERS_API || ''}/api/v1/agent/referral-code`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ referral_slug: slugInput.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSlugFeedback(json?.error || 'Could not update referral slug');
      } else {
        setData((prev: any) => ({
          ...prev,
          referral_slug: json.referral_slug,
          referral_url: json.referral_url,
        }));
        setSlugInput(json.referral_slug || '');
        setEditingSlug(false);
      }
    } catch {
      setSlugFeedback('Network error updating slug');
    } finally {
      setSlugSaving(false);
    }
  };

  if (!data) return <div className="p-8 text-center text-gray-500">Loading Dashboard...</div>;

  return (
    <MotionStagger className="w-full">
      {/* Dashboard Title & Actions */}
      <MotionRise className="flex items-end justify-between mb-8 mt-2">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Agent Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">Plan, prioritize, and accomplish your tasks with ease.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/agent/leads')}
            className="bg-[#146ef5] hover:bg-[#105bd1] text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-[#146ef5]/20 transition-all flex items-center gap-2"
          >
            <PlusIcon className="w-4 h-4" />
            Register School
          </button>
          <button
            onClick={() => router.push('/agent/store')}
            className="bg-white border border-[#146ef5] text-[#146ef5] hover:bg-[#f6f9f8] text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2"
          >
            Buy Cards
          </button>
        </div>
      </MotionRise>

      {/* Partner Referral Code & Invite Link Card */}
      <MotionRise delay={0.03} className="bg-white rounded-[1.5rem] p-5 shadow-sm border border-gray-100 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#146ef5] flex items-center justify-center shrink-0">
            <LinkIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Your Referral Code</span>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#146ef5] font-mono text-xs font-bold">
                {data.referral_code || 'Pending'}
              </span>
            </div>
            <p className="text-sm font-medium text-gray-700 mt-1 break-all">
              {data.referral_url || 'Set a custom referral slug to share with schools'}
            </p>
            {editingSlug && (
              <form onSubmit={handleSaveSlug} className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={slugInput}
                  onChange={(e) => setSlugInput(e.target.value)}
                  placeholder="your-custom-slug"
                  className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#146ef5]"
                />
                <button
                  type="submit"
                  disabled={slugSaving}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#146ef5] text-white rounded-lg hover:bg-[#105bd1] disabled:opacity-60"
                >
                  {slugSaving ? 'Saving...' : 'Save Slug'}
                </button>
                {slugFeedback && <span className="text-xs text-red-600">{slugFeedback}</span>}
              </form>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {data.referral_code && (
            <button
              type="button"
              onClick={() => handleCopy(data.referral_code, 'code')}
              className="px-3.5 py-2 rounded-full border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-1.5"
            >
              {copiedField === 'code' ? <ClipboardDocumentCheckIcon className="w-4 h-4 text-emerald-600" /> : <ClipboardDocumentIcon className="w-4 h-4" />}
              {copiedField === 'code' ? 'Code Copied' : 'Copy Code'}
            </button>
          )}
          {data.referral_url && (
            <button
              type="button"
              onClick={() => handleCopy(data.referral_url, 'url')}
              className="px-3.5 py-2 rounded-full bg-[#146ef5] text-white text-xs font-semibold hover:bg-[#105bd1] flex items-center gap-1.5"
            >
              {copiedField === 'url' ? <ClipboardDocumentCheckIcon className="w-4 h-4" /> : <ClipboardDocumentIcon className="w-4 h-4" />}
              {copiedField === 'url' ? 'Link Copied' : 'Copy Invite Link'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditingSlug((v) => !v)}
            className="px-3 py-2 rounded-full border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            {editingSlug ? 'Cancel' : 'Customize Slug'}
          </button>
        </div>
      </MotionRise>

      {/* Top Metric Cards */}
      <MotionRise delay={0.05} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        
        {/* Card 1: Primary Dark */}
        <div className="bg-gradient-to-br from-[#146ef5] to-[#0a2e70] rounded-[1.5rem] p-6 shadow-sm shadow-[#146ef5]/10 flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
          {/* Subtle Depth Effects */}
          <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-[#041533] rounded-full filter blur-[3rem] opacity-60"></div>
          <div className="absolute -top-12 -left-12 w-40 h-40 bg-white/10 rounded-full filter blur-[3rem] opacity-20"></div>
          
          <div className="flex justify-between items-start z-10">
            <h3 className="text-xl font-normal text-white">Bounties Earned</h3>
            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm group-hover:bg-white group-hover:text-[#146ef5] transition-colors">
              <ArrowUpRightIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="z-10">
            <h2 className="text-4xl md:text-5xl font-medium tracking-tight text-white mb-2">₦{(data.bounties_earned || 0).toLocaleString()}</h2>
            <div className="flex items-center gap-1.5 text-xs text-white/80">
              <div className="bg-white/20 px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1"><ArrowTrendingUpIcon className="w-3 h-3"/> 5%</div>
              <span>Increased from last month</span>
            </div>
          </div>
        </div>

        {/* Card 2: White */}
        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square group hover:-translate-y-1 transition-transform">
          <div className="flex justify-between items-start">
            <h3 className="text-xl font-normal text-gray-900">Unpaid Earnings</h3>
            <div className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 group-hover:border-gray-900 group-hover:text-gray-900 transition-colors">
              <ArrowUpRightIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h2 className="text-4xl md:text-5xl font-medium tracking-tight text-gray-900 mb-2">₦{(data.unpaid_earnings || 0).toLocaleString()}</h2>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <div className="bg-gray-100 px-1.5 py-0.5 rounded text-[10px] font-bold text-gray-600 flex items-center gap-1"><ArrowTrendingUpIcon className="w-3 h-3"/> 6%</div>
              <span>Increased from last month</span>
            </div>
          </div>
        </div>

        {/* Card 3: White */}
        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square group hover:-translate-y-1 transition-transform">
          <div className="flex justify-between items-start">
            <h3 className="text-xl font-normal text-gray-900">Active Schools</h3>
            <div className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 group-hover:border-gray-900 group-hover:text-gray-900 transition-colors">
              <ArrowUpRightIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h2 className="text-4xl md:text-5xl font-medium tracking-tight text-gray-900 mb-2">{data.active_schools || 0}</h2>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <div className="bg-gray-100 px-1.5 py-0.5 rounded text-[10px] font-bold text-gray-600 flex items-center gap-1"><ArrowTrendingUpIcon className="w-3 h-3"/> 2%</div>
              <span>Increased from last month</span>
            </div>
          </div>
        </div>

        {/* Card 4: White */}
        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square group hover:-translate-y-1 transition-transform">
          <div className="flex justify-between items-start">
            <h3 className="text-xl font-normal text-gray-900">Total Cards Sold</h3>
            <div className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 group-hover:border-gray-900 group-hover:text-gray-900 transition-colors">
              <ArrowUpRightIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h2 className="text-4xl md:text-5xl font-medium tracking-tight text-gray-900 mb-2">{(data.total_cards_sold || 0).toLocaleString()}</h2>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className="text-gray-400">On Discuss</span>
            </div>
          </div>
        </div>

      </MotionRise>

      {/* Main Content Area */}
      <MotionRise delay={0.1} className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        
        {/* Left Side (Analytics, Reminders, Leads, etc) */}
        <div className="lg:col-span-9 flex flex-col gap-3">
          
          {/* Top Row of Left Side */}
          <div className="grid grid-cols-1 lg:grid-cols-9 gap-3">
            {/* Analytics Bar Chart (Mock) */}
            <div className="lg:col-span-6 bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col">
              <h3 className="text-xl font-normal text-gray-900 mb-6">Sales Analytics</h3>
          <div className="flex-1 flex items-end justify-between gap-2 px-4 pb-2">
            {(data.sales_analytics || []).map((bar: any, i: number) => (
              <div key={i} className="w-[12%] flex flex-col items-center gap-3">
                <div className="w-full relative flex items-end h-[140px]">
                  {bar.percentage > 15 && bar.status !== 'stripe' && (
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-white border border-gray-200 shadow-sm text-xs font-bold px-2 py-1 rounded">
                      {bar.percentage}%
                    </div>
                  )}
                  <div 
                    className={`w-full rounded-full transition-all hover:opacity-80 ${
                      bar.status === 'solid-dark' ? 'bg-[#146ef5]' : 
                      bar.status === 'solid-light' ? 'bg-[#6ba0f5]' : 
                      'bg-gray-100'
                    }`}
                    style={{ 
                      height: `${bar.percentage}%`,
                      backgroundImage: bar.status === 'stripe' ? 'repeating-linear-gradient(45deg, transparent, transparent 5px, #d1d5db 5px, #d1d5db 7px)' : 'none'
                    }}
                  ></div>
                </div>
                <span className="text-xs font-medium text-gray-400">
                  {bar.day}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Reminders / Next Actions */}
        <div className="lg:col-span-3 bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square">
          <div>
            <h3 className="text-xl font-normal text-gray-900 mb-6">Reminders</h3>
            {data.reminders && data.reminders.length > 0 ? (
              <div className="space-y-2">
                {data.reminders.slice(0, 2).map((rem: any, i: number) => (
                  <div key={rem.id || i} className="pb-4 border-b border-gray-50 last:border-0 last:pb-0">
                    <h4 className="text-xl font-normal text-gray-900 leading-tight mb-2">{rem.title.split(' with ').length > 1 ? <>{rem.title.split(' with ')[0]} with<br/>{rem.title.split(' with ')[1]}</> : rem.title}</h4>
                    <p className="text-sm text-gray-500 flex items-center gap-2">
                      Time : {rem.time_window || "N/A"}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-gray-500">No active reminders.</div>
            )}
          </div>
          <button className="w-full bg-[#146ef5] hover:bg-[#105bd1] text-white font-semibold py-3.5 rounded-full transition-colors flex items-center justify-center gap-2 shadow-sm">
            <PlayIcon className="w-5 h-5 fill-current" />
            Start Actions
          </button>
        </div>

          </div>

          {/* Bottom Row of Left Side */}
          <div className="grid grid-cols-1 lg:grid-cols-9 gap-3">
            
            {/* Registrations List */}
            <div className="lg:col-span-5 bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-normal text-gray-900">Active Leads</h3>
            <button className="text-[#146ef5] text-xs font-semibold px-3 py-1.5 border border-[#146ef5] rounded-full flex items-center gap-1 hover:bg-[#eef5ff] transition-colors">
              <PlusIcon className="w-3 h-3" /> Add Lead
            </button>
          </div>
          <div className="space-y-5">
            {data.leads && data.leads.length > 0 ? data.leads.map((lead: any, i: number) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold border border-white shadow-sm">
                    {lead.name.charAt(0)}
                  </div>
                  <div>
                    <h4 className="text-base font-normal text-gray-900">{lead.name}</h4>
                    <p className="text-sm text-gray-500">Status: <span className="font-medium text-gray-700">{lead.status}</span></p>
                  </div>
                </div>
                <span className="px-2 py-1 bg-yellow-50 text-yellow-600 text-[10px] font-bold rounded-md">In Progress</span>
              </div>
            )) : (
              <div className="text-sm text-gray-500">No active leads.</div>
            )}
          </div>
        </div>

        {/* Project Progress Donut */}
        <div className="lg:col-span-4 bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col items-center">
          <h3 className="text-xl font-normal text-gray-900 mb-6 self-start">Target Progress</h3>
          
          <div className="relative w-full aspect-[2/1] max-w-[260px] flex items-end justify-center mt-2 mb-4">
            <svg viewBox="0 0 100 50" className="w-full h-full overflow-visible">
              <defs>
                <pattern id="stripes-arc" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="4" stroke="#d1d5db" strokeWidth="2" />
                </pattern>
              </defs>
              <path d="M 10 50 A 40 40 0 0 1 90 50" fill="transparent" stroke="url(#stripes-arc)" strokeWidth="15" strokeLinecap="round" strokeDasharray="125.66 125.66" strokeDashoffset="0" />
              <path d="M 10 50 A 40 40 0 0 1 90 50" fill="transparent" stroke="#111827" strokeWidth="15" strokeLinecap="round" strokeDasharray="82.93 125.66" strokeDashoffset="0" />
              <path d="M 10 50 A 40 40 0 0 1 90 50" fill="transparent" stroke="#146ef5" strokeWidth="15" strokeLinecap="round" strokeDasharray={`${(data.target_progress || 0) * 1.2566} 125.66`} strokeDashoffset="0" />
            </svg>
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-end translate-y-[15%]">
              <span className="text-5xl font-normal tracking-tight text-gray-900">{Math.round(data.target_progress || 0)}%</span>
              <span className="text-xs font-medium text-gray-500 mt-1">Target Reached</span>
            </div>
          </div>

          <div className="flex items-center gap-4 mt-auto w-full justify-center pt-6">
            <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#146ef5]"></div><span className="text-xs text-gray-500 font-medium">Completed</span></div>
            <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#111827]"></div><span className="text-xs text-gray-500 font-medium">In Progress</span></div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-white border border-gray-200" style={{ backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 1px, #d1d5db 1px, #d1d5db 3px)' }}></div>
              <span className="text-xs text-gray-500 font-medium">Pending</span>
            </div>
          </div>
        </div>
          </div>
        </div>

        {/* Right Sidebar Stack */}
        <div className="lg:col-span-3 flex flex-col gap-3">
          
          {/* Recent Activity */}
          <div className="w-full bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col">
            <h3 className="text-xl font-normal text-gray-900 mb-6">Recent Activity</h3>
            <div className="flex-1 flex flex-col gap-8 pb-2">
              {data.activities && data.activities.length > 0 ? data.activities.map((act: any, i: number) => (
                <div key={i} className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    act.type === 'BOUNTY_CREDITED' ? 'bg-emerald-50 text-emerald-600' :
                    act.type === 'LEAD_ADDED' ? 'bg-blue-50 text-[#146ef5]' :
                    'bg-orange-50 text-orange-500'
                  }`}>
                    {act.type === 'BOUNTY_CREDITED' ? <CheckCircleIcon className="w-5 h-5" /> : 
                     act.type === 'LEAD_ADDED' ? <UserPlusIcon className="w-5 h-5" /> : 
                     <ShoppingCartIcon className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="text-base font-normal text-gray-900">{act.title}</p>
                    <p className="text-sm text-gray-500 mt-0.5">{act.description}</p>
                  </div>
                </div>
              )) : (
                <div className="text-sm text-gray-500">No recent activity.</div>
              )}
            </div>
          </div>


          <div className="rounded-[1.5rem] p-6 text-white relative overflow-hidden aspect-square flex flex-col justify-between shadow-lg group">
            {/* Background Image */}
            <div 
              className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-110"
              style={{ backgroundImage: "url('/abstract-blue-4.jpg')" }}
            ></div>
            {/* Gradient Dark Overlay */}
            <div className="absolute inset-0 bg-black/10"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"></div>
            
            <h3 className="text-xl font-normal text-white relative z-10 text-left w-full">Time Tracker</h3>
            <div className="relative z-10 flex flex-col items-center justify-center flex-1">
              <div className="text-5xl font-medium tracking-tight mb-8 font-sans">01:24:08</div>
              <div className="flex gap-4">
                <button className="w-12 h-12 rounded-full bg-white flex items-center justify-center hover:scale-105 transition-transform shadow-md">
                  <PauseIcon className="w-5 h-5 text-gray-900" strokeWidth={2.5} />
                </button>
                <button className="w-12 h-12 rounded-full bg-red-500 flex items-center justify-center hover:scale-105 transition-transform shadow-md">
                  <StopIcon className="w-5 h-5 text-white" strokeWidth={2.5} />
                </button>
              </div>
            </div>
          </div>

        </div>

      </MotionRise>
    </MotionStagger>
  );
}

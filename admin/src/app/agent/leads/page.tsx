"use client";

import React, { useEffect, useState } from 'react';
import {
  EnvelopeIcon,
  UserIcon,
  BuildingOfficeIcon,
  LinkIcon,
  CheckIcon,
} from '@heroicons/react/24/outline';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';

interface PortfolioSchool {
  id: string;
  name: string;
  slug: string;
  status: string;
  verification_status: string;
  subscription_tier?: string;
  created_at?: string;
}

export default function LeadRegistrationPage() {
  const [schoolName, setSchoolName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [generatedLink, setGeneratedLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [schools, setSchools] = useState<PortfolioSchool[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('resultspro_admin_token');
    if (!token) {
      setLoading(false);
      return;
    }
    const base = process.env.NEXT_PUBLIC_USERS_API || '';
    fetch(`${base}/api/v1/agent/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then(async (dash) => {
        const code = dash?.referral_slug || dash?.referral_code || '';
        setReferralCode(code);
        if (dash?.agent_id) {
          const pRes = await fetch(`${base}/api/v1/agents/${dash.agent_id}/portfolio`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (pRes.ok) {
            const list = await pRes.json();
            if (Array.isArray(list)) {
              setSchools(list);
            }
          }
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleGenerateInviteLink = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (referralCode) params.set('ref', referralCode);
    if (schoolName.trim()) params.set('school', schoolName.trim());
    if (email.trim()) params.set('email', email.trim());
    const url = `https://resultspro.ng/onboard/school?${params.toString()}`;
    setGeneratedLink(url);
    navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const pendingSchools = schools.filter((s) => s.verification_status !== 'VERIFIED');
  const activeSchools = schools.filter((s) => s.verification_status === 'VERIFIED' || s.status === 'ACTIVE');

  return (
    <MotionStagger className="w-full">
      <MotionRise className="flex items-end justify-between mb-8 mt-2">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Registrations</h1>
          <p className="text-sm text-gray-500 mt-1">Register new schools and track their onboarding progress.</p>
        </div>
      </MotionRise>

      <MotionRise delay={0.05} className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Registration Form */}
        <div className="lg:col-span-1 bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col">
          <div className="mb-6">
            <h3 className="font-bold text-gray-900">Register New School</h3>
            <p className="text-xs text-gray-500 mt-1">
              Generate a unique tracking link {referralCode ? `(${referralCode})` : ''}.
            </p>
          </div>

          <form onSubmit={handleGenerateInviteLink} className="space-y-4 flex-1">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">School Name</label>
              <div className="relative">
                <BuildingOfficeIcon className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="e.g. Greenwood High"
                  className="w-full bg-gray-50 border border-gray-200 focus:border-[#146ef5] outline-none rounded-xl py-2.5 pl-10 pr-4 text-sm text-gray-900 shadow-sm transition-colors placeholder:text-gray-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Contact Person</label>
              <div className="relative">
                <UserIcon className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="Principal's Name"
                  className="w-full bg-gray-50 border border-gray-200 focus:border-[#146ef5] outline-none rounded-xl py-2.5 pl-10 pr-4 text-sm text-gray-900 shadow-sm transition-colors placeholder:text-gray-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Email Address</label>
              <div className="relative">
                <EnvelopeIcon className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@school.com"
                  className="w-full bg-gray-50 border border-gray-200 focus:border-[#146ef5] outline-none rounded-xl py-2.5 pl-10 pr-4 text-sm text-gray-900 shadow-sm transition-colors placeholder:text-gray-400"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-[#146ef5] hover:bg-[#105bd1] text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm mt-4"
            >
              {copied ? <CheckIcon className="w-4 h-4" /> : <LinkIcon className="w-4 h-4" />}
              {copied ? 'Invite Link Copied!' : 'Generate Invite Link'}
            </button>

            {generatedLink && (
              <div className="mt-3 p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs text-slate-700 break-all">
                <span className="block font-bold text-[#146ef5] mb-1">Shareable Onboarding Link:</span>
                {generatedLink}
              </div>
            )}
          </form>
        </div>

        {/* Quick Stats */}
        <div className="lg:col-span-2 grid grid-cols-2 gap-6">
          <div className="bg-[#111827] rounded-[1.5rem] p-6 text-white relative overflow-hidden flex flex-col justify-between shadow-lg">
            <h3 className="text-sm font-bold text-gray-300 relative z-10">Referred Schools</h3>
            <div className="relative z-10 mt-4">
              <div className="text-5xl font-medium tracking-wider mb-2 font-mono">{schools.length}</div>
              <p className="text-xs text-gray-400">Total schools attributed to your code</p>
            </div>
          </div>

          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-gray-600">Verified Schools</h3>
            <div>
              <h2 className="text-4xl font-bold text-gray-900 mb-2">{activeSchools.length}</h2>
              <p className="text-xs text-gray-500">{pendingSchools.length} awaiting verification</p>
            </div>
          </div>
        </div>
      </MotionRise>

      {/* Portfolio / Lead Status Board */}
      <MotionRise delay={0.1} className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 min-h-[360px]">
        <div className="flex justify-between items-center mb-6">
          <h3 className="font-bold text-gray-900">Referred Schools Pipeline</h3>
          <span className="text-xs font-medium text-gray-400">{schools.length} total</span>
        </div>

        {loading ? (
          <div className="text-sm text-gray-500 py-8 text-center">Loading referred schools...</div>
        ) : schools.length === 0 ? (
          <div className="text-sm text-gray-500 py-12 text-center">
            No referred schools yet. Share your invite link above to attribute your first school.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {schools.map((school) => (
              <div
                key={school.id}
                className="bg-gray-50 p-4 rounded-xl border border-gray-100 flex flex-col justify-between gap-2"
              >
                <div>
                  <h4 className="font-bold text-sm text-gray-900">{school.name}</h4>
                  <p className="text-xs text-gray-500 mt-0.5">{school.slug}.scholars.ng</p>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#146ef5] text-[10px] font-bold">
                    {school.subscription_tier || 'FREE'}
                  </span>
                  <span className="text-[11px] font-semibold text-gray-600">
                    {school.verification_status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </MotionRise>
    </MotionStagger>
  );
}

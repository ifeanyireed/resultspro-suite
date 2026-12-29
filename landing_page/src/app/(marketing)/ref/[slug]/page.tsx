'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

const USERS_API =
  process.env.NEXT_PUBLIC_USERS_API || 'https://resultspro-service-users.vercel.app';

export default function ReferralLandingPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const rawSlug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug || '';
  const slug = decodeURIComponent(rawSlug).trim();

  const [agentName, setAgentName] = useState<string>('');
  const [resolvedCode, setResolvedCode] = useState<string>(slug);
  const [status, setStatus] = useState<'loading' | 'valid' | 'unknown'>('loading');

  useEffect(() => {
    if (!slug) {
      setStatus('unknown');
      return;
    }

    try {
      localStorage.setItem('resultspro_referral_code', slug);
      document.cookie = `rp_referral_code=${encodeURIComponent(slug)}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    fetch(`${USERS_API}/api/v1/public/referrals/resolve?code=${encodeURIComponent(slug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.valid) {
          setAgentName(data.agent_name || 'ResultsPRO Partner');
          setResolvedCode(data.code || slug);
          setStatus('valid');
        } else {
          setStatus('unknown');
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('unknown');
      });

    const timer = setTimeout(() => {
      if (!cancelled) {
        router.replace(`/onboard/school?ref=${encodeURIComponent(slug)}`);
      }
    }, 2200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug, router]);

  return (
    <main className="min-h-screen bg-[#fafbfc] flex items-center justify-center px-6 py-16">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-8 shadow-sm text-center">
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 text-[#146ef5] mb-4">
          Partner Referral Link
        </span>

        <h1 className="text-2xl font-extrabold text-slate-900 mb-2">
          {status === 'valid'
            ? `Invited by ${agentName}`
            : 'Preparing Your ResultsPRO Onboarding'}
        </h1>

        <p className="text-sm text-slate-500 mb-6">
          Referral code{' '}
          <span className="font-mono font-bold text-slate-800">{resolvedCode || slug}</span>{' '}
          has been saved for your school or family setup. Redirecting you to school onboarding...
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href={`/onboard/school?ref=${encodeURIComponent(resolvedCode || slug)}`}
            className="px-6 py-3 rounded-xl bg-[#146ef5] text-white text-sm font-bold hover:bg-[#105bd1] transition-colors"
          >
            Continue School Setup
          </Link>
          <Link
            href={`/onboard/parent?ref=${encodeURIComponent(resolvedCode || slug)}`}
            className="px-6 py-3 rounded-xl border border-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-50 transition-colors"
          >
            Parent / Family Setup
          </Link>
        </div>
      </div>
    </main>
  );
}

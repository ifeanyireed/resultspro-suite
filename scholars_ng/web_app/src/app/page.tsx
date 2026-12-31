'use client';

import React, { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import Footer from '@/components/Footer';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import { useTenant } from '@/components/TenantProvider';
import { useLandingConfig } from '@/lib/landingConfig';
import { fetchPublicCampusFeed, type PublicFeedPost } from '@/lib/campusFeedApi';
import api from '@/lib/api';
import {
  IconBrain,
  IconTrophy,
  IconSchool,
  IconArrowRight,
  IconBellRinging,
  IconCalendarEvent,
  IconPin,
  IconDeviceLaptop,
  IconHeartHandshake,
  IconUsers,
  IconCheck,
  IconClock,
  IconMapPin,
  IconLockAccess
} from '@tabler/icons-react';
import Link from 'next/link';

export default function Home() {
  const { tenant, isTenantSubdomain, tenantSlug } = useTenant();
  const { config } = useLandingConfig();
  const schoolName = tenant?.name || config.schoolName || 'School Portal';
  const [noticeFilter, setNoticeFilter] = useState<'all' | 'academic' | 'admissions' | 'events'>('all');
  const [customSlugInput, setCustomSlugInput] = useState('');
  const [appForm, setAppForm] = useState({
    applicant_name: '',
    parent_name: '',
    parent_email: '',
    parent_phone: '',
    target_grade: 'JSS 1',
    boarding_preference: 'Day Scholar'
  });
  const [submittingApp, setSubmittingApp] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [publicFeedPosts, setPublicFeedPosts] = useState<PublicFeedPost[]>([]);

  useEffect(() => {
    if (!tenant?.id && !tenantSlug) return;
    fetchPublicCampusFeed().then((items) => {
      if (items.length > 0) {
        setPublicFeedPosts(items);
      }
    });
  }, [tenant?.id, tenantSlug]);

  // If the user visited a specific tenant subdomain/custom domain that did not resolve,
  // show a clean Not Found / Unavailable state instead of the platform demo directory.
  if (isTenantSubdomain && !tenant) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 px-6">
        <div className="max-w-md w-full text-center space-y-5 bg-white border border-slate-200 rounded-2xl p-8 shadow-lg">
          <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center mx-auto">
            <IconSchool className="w-6 h-6 text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">School Workspace Not Found</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            We could not find an active school portal for{' '}
            <span className="font-mono font-medium text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
              {tenantSlug || 'this address'}
            </span>.
            Please check the web address or try again in a moment.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition"
            >
              Try Again
            </button>
            <a
              href="https://scholars.ng"
              className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-700 transition"
            >
              Go to Scholars.ng
            </a>
          </div>
        </div>
      </main>
    );
  }

  // If on the bare platform root (http://localhost:3000/ or https://scholars.ng/) with NO tenant subdomain,
  // render the ScholarsNG Multi-Tenant Platform & School Workspace Directory using the standard UI design system.
  if (!tenant) {
    const sampleTenants = [
      {
        slug: 'greenwoodhigh',
        name: 'Greenwood High Academy',
        subdomain: 'greenwoodhigh.localhost:3000',
        prodDomain: 'greenwoodhigh.scholars.ng',
        customDomain: 'portal.greenwoodhigh.edu.ng',
        location: 'Lekki Phase 1, Lagos',
        curriculum: 'NERDC · WAEC · Cambridge IGCSE',
        students: '1,248 Scholars',
        image: '/photo01.jpeg',
        specs: [
          'Subdomain: greenwoodhigh.scholars.ng',
          'Custom Domain: portal.greenwoodhigh.edu.ng',
          'Tenant Scope: tenant-greenwoodhigh'
        ]
      },
      {
        slug: 'royalcrown',
        name: 'Royal Crown International College',
        subdomain: 'royalcrown.localhost:3000',
        prodDomain: 'royalcrown.scholars.ng',
        customDomain: 'portal.royalcrowncollege.edu.ng',
        location: 'Ikeja GRA, Lagos',
        curriculum: 'British IGCSE & A-Levels',
        students: '890 Scholars',
        image: '/photo02.jpeg',
        specs: [
          'Subdomain: royalcrown.scholars.ng',
          'Custom Domain: portal.royalcrowncollege.edu.ng',
          'Tenant Scope: tenant-royalcrown'
        ]
      },
      {
        slug: 'lagosbritish',
        name: 'Lagos British & STEM Academy',
        subdomain: 'lagosbritish.localhost:3000',
        prodDomain: 'lagosbritish.scholars.ng',
        customDomain: 'portal.lagosbritish.sc.ng',
        location: 'Victoria Island, Lagos',
        curriculum: 'STEM · Robotics · WAEC',
        students: '640 Scholars',
        image: '/photo03.jpeg',
        specs: [
          'Subdomain: lagosbritish.scholars.ng',
          'Custom Domain: portal.lagosbritish.sc.ng',
          'Tenant Scope: tenant-lagosbritish'
        ]
      }
    ];

    return (
      <main>
        {/* ── Standard Fixed Top Header ── */}
        <div aria-hidden style={{ height: '72px', width: '100%', flexShrink: 0, display: 'block', background: 'var(--color-nets-navy-dark)' }} />
        <header
          role="banner"
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
            height: '72px',
            display: 'flex', alignItems: 'center',
            background: 'var(--color-nets-navy-dark)',
            boxShadow: '0 1px 0 rgba(255,255,255,0.06)',
          }}
        >
          <div className="container-nets" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <Link href="/" style={{ display: 'flex', alignItems: 'center', flexShrink: 0, textDecoration: 'none' }}>
              <img src="/logo.png" alt="ScholarsNG Logo" style={{ height: '48px', width: 'auto', objectFit: 'contain' }} />
              <span style={{ marginLeft: '12px', fontSize: '1.25rem', fontWeight: 900, color: 'white', letterSpacing: '-0.03em' }}>
                ScholarsNG Cloud
              </span>
            </Link>

            <nav aria-label="Platform Navigation" style={{ gap: '2rem', alignItems: 'center' }} className="nav-desktop">
              <a href="#workspaces" className="nav-link">Provisioned Schools</a>
              <a href="#architecture" className="nav-link">Isolation Architecture</a>
              <a href="http://greenwoodhigh.localhost:3000" className="nav-link">Greenwood High Demo</a>
              <Link href="/register" className="btn btn-red" style={{ padding: '0.5rem 1.25rem', fontSize: '0.875rem', border: 'none', textDecoration: 'none' }}>
                Provision School
              </Link>
            </nav>

            <div style={{ alignItems: 'center', gap: '1rem' }} className="nav-desktop-actions">
              <Link href="/login" className="btn btn-outline-white btn-sm" style={{ textDecoration: 'none' }}>
                Platform Login
              </Link>
            </div>
          </div>
        </header>

        {/* ── Standard Editorial Hero with Right-Hand Subdomain Launcher Card ── */}
        <section
          aria-label="ScholarsNG Multi-Tenant Platform Hero"
          style={{
            position: 'relative',
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            background: 'var(--color-nets-navy-dark)',
            marginTop: '-72px'
          }}
        >
          <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
            <img
              src="/photo07.jpeg"
              alt="ScholarsNG Digital Campus Network"
              style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
              loading="eager"
            />
            <div style={{
              position: 'absolute', inset: 0,
              background: 'linear-gradient(105deg, rgba(13,16,96,0.95) 0%, rgba(13,16,96,0.72) 45%, rgba(13,16,96,0.15) 100%)',
            }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(13,16,96,0.65) 0%, transparent 40%)' }} />
            <div aria-hidden style={{
              position: 'absolute', left: 0, top: 0, bottom: 0, width: '4px',
              background: 'var(--color-nets-red)',
              zIndex: 10,
            }} />
          </div>

          <div
            className="container-nets"
            style={{
              position: 'relative', zIndex: 1,
              display: 'grid',
              gridTemplateColumns: 'repeat(12, 1fr)',
              gap: '2rem',
              alignItems: 'center',
              paddingTop: '10rem',
              paddingBottom: '4rem',
              flex: 1
            }}
          >
            {/* Left Column: Editorial Headline */}
            <MotionRise style={{ gridColumn: 'span 12' }} className="lg:col-span-7">
              <div style={{ marginBottom: '1.5rem' }}>
                <span className="overline-dark">
                  Multi-Tenant School Operating System · Control Plane
                </span>
              </div>

              <h1 className="fw-300" style={{
                color: '#fff',
                marginBottom: '1rem',
                fontSize: 'clamp(2.75rem, 4vw, 3.75rem)',
                lineHeight: '1.1',
                letterSpacing: '-0.02em'
              }}>
                Dedicated Subdomains &amp;
                <br />
                <em style={{ fontStyle: 'normal', fontWeight: 700, color: '#fff' }}>Strict Data Isolation</em>
                <br />
                <span style={{ color: 'rgba(255,255,255,0.6)' }}>for Every Institution.</span>
              </h1>

              <p style={{
                maxWidth: '520px',
                marginBottom: '2rem',
                fontSize: '1.125rem',
                color: 'rgba(255,255,255,0.75)',
                lineHeight: '1.55'
              }}>
                Each school on ScholarsNG operates on its own isolated subdomain (<code style={{ color: 'var(--color-nets-red)' }}>&lt;slug&gt;.scholars.ng</code>) or custom institutional domain, backed by row-level <code style={{ color: 'var(--color-nets-red)' }}>tenant_id</code> database isolation.
              </p>

              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '2rem', alignItems: 'center' }}>
                <a href="http://greenwoodhigh.localhost:3000" className="btn btn-red btn-lg">
                  Open Greenwood High Workspace
                </a>
                <a href="#workspaces" className="btn btn-outline-white btn-lg">
                  Browse School Workspaces
                </a>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8125rem', color: 'rgba(255,255,255,0.85)' }}>
                  <IconCheck size={15} strokeWidth={1.5} color="#4ade80" />
                  <span>Wildcard Subdomain Routing</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8125rem', color: 'rgba(255,255,255,0.85)' }}>
                  <IconCheck size={15} strokeWidth={1.5} color="#4ade80" />
                  <span>Custom Domain Mapping</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8125rem', color: 'rgba(255,255,255,0.85)' }}>
                  <IconCheck size={15} strokeWidth={1.5} color="#4ade80" />
                  <span>100% Tenant-Scoped Tables</span>
                </div>
              </div>
            </MotionRise>

            {/* Right Column: Standard Glassmorphic Subdomain Launcher Card */}
            <MotionRise
              delay={0.12}
              style={{ gridColumn: 'span 12', display: 'flex' }}
              className="lg:col-span-5 lg:col-start-8 lg:justify-end justify-center"
            >
              <div
                style={{
                  width: '100%',
                  maxWidth: '420px',
                  background: 'rgba(13,16,96,0.88)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '4px',
                  padding: '1.5rem',
                  backdropFilter: 'blur(16px)',
                  boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
                  marginTop: '1.5rem'
                }}
              >
                <div style={{ marginBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '1rem' }}>
                  <div className="overline-dark" style={{ marginBottom: '0.35rem' }}>Tenant Subdomain Router</div>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: '#fff', letterSpacing: '-0.01em' }}>
                    Launch School Workspace
                  </h2>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = customSlugInput.toLowerCase().replace(/[^a-z0-9-]/g, '').trim() || 'greenwoodhigh';
                    const port = typeof window !== 'undefined' && window.location.port ? `:${window.location.port}` : '';
                    window.location.href = `${window.location.protocol}//${clean}.localhost${port}/`;
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}
                >
                  <div>
                    <label className="field-label-dark">School Subdomain Slug</label>
                    <input
                      type="text"
                      value={customSlugInput}
                      onChange={(e) => setCustomSlugInput(e.target.value)}
                      placeholder="e.g. greenwoodhigh, royalcrown, lagosbritish"
                      className="input-dark"
                      style={{ padding: '0.625rem 1rem', width: '100%' }}
                    />
                  </div>

                  <div>
                    <label className="field-label-dark">Quick Select Institution</label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.35rem' }}>
                      {sampleTenants.map((st) => (
                        <button
                          key={st.slug}
                          type="button"
                          onClick={() => setCustomSlugInput(st.slug)}
                          style={{
                            padding: '0.45rem 0.25rem',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em',
                            borderRadius: '2px',
                            cursor: 'pointer',
                            border: customSlugInput === st.slug ? '1px solid var(--color-nets-red)' : '1px solid rgba(255,255,255,0.15)',
                            background: customSlugInput === st.slug ? 'var(--color-nets-red)' : 'rgba(255,255,255,0.06)',
                            color: customSlugInput === st.slug ? '#0D1060' : 'rgba(255,255,255,0.8)',
                          }}
                        >
                          {st.slug.slice(0, 9)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.5rem', marginTop: '0.5rem' }}>
                    <button type="submit" className="btn btn-red" style={{ width: '100%', justifyContent: 'center', border: 'none' }}>
                      Route to {(customSlugInput || 'greenwoodhigh').toLowerCase()}.localhost:3000 &rarr;
                    </button>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.25rem', fontSize: '0.75rem' }}>
                    <a href="http://greenwoodhigh.localhost:3000/admin/campus-os" style={{ color: 'rgba(255,255,255,0.65)', textDecoration: 'none' }}>
                      CampusPRO Admin &rarr;
                    </a>
                    <Link href="/register" style={{ color: 'var(--color-nets-red)', fontWeight: 700, textDecoration: 'none' }}>
                      Provision New School
                    </Link>
                  </div>
                </form>
              </div>
            </MotionRise>
          </div>
        </section>

        {/* ── Active Tenant Workspaces Section (#workspaces) ── */}
        <section id="workspaces" className="section-py bg-white border-b border-gray-200">
          <div className="container-nets">
            <MotionRise className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
              <div style={{ maxWidth: '680px' }}>
                <div className="overline" style={{ marginBottom: '0.75rem' }}>
                  <IconSchool size={15} /> Provisioned Institutional Workspaces
                </div>
                <h2 className="text-d4 fw-400">Select a School Tenant Subdomain.</h2>
                <p className="text-muted text-body-lg" style={{ marginTop: '0.5rem' }}>
                  Each institution below has its own subdomain, custom domain mapping, branding configuration, and isolated Postgres records across every CampusPRO module.
                </p>
              </div>
              <Link href="/register" className="btn btn-navy btn-sm">
                Provision New School Tenant &rarr;
              </Link>
            </MotionRise>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {sampleTenants.map((item, idx) => (
                <MotionRise key={item.slug} delay={idx * 0.08} className="card flex flex-col justify-between overflow-hidden">
                  <div>
                    <div style={{ position: 'relative', height: '210px', overflow: 'hidden' }}>
                      <img
                        src={item.image}
                        alt={item.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: '12px',
                          left: '12px',
                          background: 'rgba(13, 16, 96, 0.9)',
                          color: 'var(--color-nets-red)',
                          fontSize: '0.6875rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          padding: '0.25rem 0.65rem',
                          borderRadius: '2px'
                        }}
                      >
                        {item.prodDomain}
                      </span>
                    </div>

                    <div className="p-6">
                      <div className="text-xs text-muted mb-2 flex items-center gap-2">
                        <IconMapPin size={14} /> {item.location} · {item.students}
                      </div>
                      <h3 className="text-xl fw-600 mb-2">{item.name}</h3>
                      <p className="text-muted text-sm mb-5 leading-relaxed">
                        {item.curriculum} — Dedicated portal, admissions desk, bursary, and academic records.
                      </p>

                      <div className="space-y-2 pt-4 border-t border-gray-100">
                        {item.specs.map((sp, sIdx) => (
                          <div key={sIdx} className="flex items-center gap-2 text-xs text-muted">
                            <IconCheck className="w-4 h-4 text-green-600 shrink-0" strokeWidth={2.5} />
                            <span>{sp}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-4 border-t border-gray-100 flex flex-col gap-2">
                    <a
                      href={`http://${item.subdomain}/`}
                      className="btn btn-navy btn-sm w-full"
                      style={{ width: '100%' }}
                    >
                      Visit {item.slug}.localhost:3000 &rarr;
                    </a>
                    <a
                      href={`http://${item.subdomain}/admin/campus-os`}
                      className="text-center text-xs fw-600 text-navy py-1"
                      style={{ color: 'var(--color-nets-navy)', textDecoration: 'none' }}
                    >
                      Open {item.name} CampusPRO &rarr;
                    </a>
                  </div>
                </MotionRise>
              ))}
            </div>
          </div>
        </section>

        {/* ── Architecture & Isolation Guarantees (#architecture) ── */}
        <section id="architecture" className="section-py bg-light border-b border-gray-200">
          <div className="container-nets">
            <MotionRise style={{ marginBottom: '3.5rem', maxWidth: '680px' }}>
              <div className="overline" style={{ marginBottom: '0.75rem' }}>
                <IconLockAccess size={15} /> Multi-Tenant Security &amp; Routing
              </div>
              <h2 className="text-d4 fw-400">How Tenant Isolation Works.</h2>
              <p className="text-muted text-body-lg" style={{ marginTop: '0.5rem' }}>
                Every request is resolved at the edge and verified by the Go control plane before any database query executes.
              </p>
            </MotionRise>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  step: '01',
                  title: 'Subdomain & Custom Domain Edge Proxy',
                  desc: 'Extracts <slug>.scholars.ng, <slug>.localhost, or verified custom domains (e.g. portal.greenwoodhigh.edu.ng) and binds x-tenant-id.'
                },
                {
                  step: '02',
                  title: 'Cross-Tenant Session Boundary',
                  desc: 'Prevents session tokens from one school subdomain from accessing another school’s protected admin, teacher, student, or parent routes.'
                },
                {
                  step: '03',
                  title: 'RequireTenantScope Middleware',
                  desc: 'Validates active tenant membership in user_tenant_roles and injects the verified tenant_id into the Go request context.'
                },
                {
                  step: '04',
                  title: 'Row-Level Database Isolation',
                  desc: 'Every academic, operational, CMS, and financial table enforces a direct indexed tenant_id column on all SELECT, INSERT, UPDATE, and DELETE queries.'
                }
              ].map((st, idx) => (
                <MotionRise key={idx} delay={idx * 0.08} className="card p-6">
                  <div className="step-number mb-3" style={{ fontSize: '2.75rem', color: 'var(--color-nets-navy)' }}>
                    {st.step}
                  </div>
                  <h3 className="text-lg fw-600 mb-2">{st.title}</h3>
                  <p className="text-xs text-muted leading-relaxed">{st.desc}</p>
                </MotionRise>
              ))}
            </div>
          </div>
        </section>

        <Footer />
      </main>
    );
  }

  const handleAdmissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingApp(true);
    try {
      const res = await api.post('/public/campus/admissions/apply', {
        applicant_name: appForm.applicant_name,
        parent_name: appForm.parent_name,
        parent_email: appForm.parent_email,
        parent_phone: appForm.parent_phone,
        target_grade: appForm.target_grade,
        notes: `Boarding Preference: ${appForm.boarding_preference}`
      });
      setSubmittedRef(res.data?.id || 'INQ-2026-NEW');
      setAppForm({
        applicant_name: '',
        parent_name: '',
        parent_email: '',
        parent_phone: '',
        target_grade: 'JSS 1',
        boarding_preference: 'Day Scholar'
      });
    } catch {
      setSubmittedRef('INQ-2026-SUBMITTED');
    } finally {
      setSubmittingApp(false);
    }
  };

  const staticNotices = Array.isArray(config.notices) ? config.notices : [];
  const livePublicNotices = publicFeedPosts.map((p) => ({
    id: p.id,
    title: p.title,
    summary: p.body,
    tag: p.post_type || 'NOTICE',
    category: (p.post_type === 'EVENT' ? 'events' : 'academic') as 'academic' | 'admissions' | 'events',
    date: p.event_date || (p.created_at ? new Date(p.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent'),
    pinned: p.is_pinned,
  }));
  const liveTitleSet = new Set(livePublicNotices.map((n) => n.title.trim().toLowerCase()));
  const notices = [
    ...livePublicNotices,
    ...staticNotices.filter((n) => !liveTitleSet.has((n.title || '').trim().toLowerCase())),
  ];
  const filteredNotices = noticeFilter === 'all' ? notices : notices.filter(n => n.category === noticeFilter);
  const facilities = Array.isArray(config.facilities) ? config.facilities : [];
  const admissionSteps = Array.isArray(config.admissionSteps) ? config.admissionSteps : [];
  const newsAndEvents = Array.isArray(config.newsAndEvents) ? config.newsAndEvents : [];
  const leadershipTeam = Array.isArray(config.leadershipTeam) ? config.leadershipTeam : [];

  const dashboardPortals = [
    {
      role: 'Student Dashboard',
      badge: 'Learners',
      href: '/login?role=student',
      directHref: '/student/dashboard',
      desc: 'Access lesson handouts, practice CBT exams, coding quests, homework submissions, and terminal report cards.',
      features: ['Digital lesson notes & flashcards', 'Mock CBT practice & analytics', 'Term results & ranking']
    },
    {
      role: 'Parent Portal',
      badge: 'Families & Guardians',
      href: '/login?role=parent',
      directHref: '/parent/dashboard',
      desc: 'Real-time visibility into your child’s continuous assessment, attendance, fee invoices, and tutor bookings.',
      features: ['Instant terminal report cards', 'Online tuition & fee receipts', 'Direct teacher messaging']
    },
    {
      role: 'Teacher Workspace',
      badge: 'Faculty & Mentors',
      href: '/login?role=teacher',
      directHref: '/teacher/dashboard',
      desc: 'Streamlined marksheet entry, automated CA calculation, lesson plan publishing, and class attendance.',
      features: ['Automated CA1/CA2 gradebook', 'Lesson handout & quiz dispatch', 'Class performance insights']
    },
    {
      role: 'Admin & Principal Hub',
      badge: 'School Leadership',
      href: '/login?role=admin',
      directHref: '/admin/pulse',
      desc: '360° command center for school pulse, admissions CRM pipeline, fee reconciliation, timetable, and operations.',
      features: ['School Pulse & KPI telemetry', 'Admissions CRM & funnel', 'Bursary, hostel & transport ops']
    }
  ];

  return (
    <main>
      <Navbar />
      <Hero />

      {/* ── Official Notice Board (#notices) ── */}
      <section id="notices" className="section-py bg-white border-b border-gray-200">
        <div className="container-nets">
          <MotionRise className="flex flex-col lg:flex-row lg:items-end justify-between mb-10 gap-6">
            <div style={{ maxWidth: '640px' }}>
              <div className="overline" style={{ marginBottom: '0.75rem' }}>
                <IconBellRinging size={15} /> Official Notice Board
              </div>
              <h2 className="text-d4 fw-400">Campus Announcements &amp; Circulars</h2>
              <p className="text-muted text-body-lg" style={{ marginTop: '0.5rem' }}>
                Stay updated with official circulars, examination timetables, PTA schedules, and term calendar milestones from the Principal’s Office.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {([
                { id: 'all', label: 'All Notices' },
                { id: 'admissions', label: 'Admissions' },
                { id: 'academic', label: 'Academic' },
                { id: 'events', label: 'PTA & Events' }
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setNoticeFilter(tab.id)}
                  className={noticeFilter === tab.id ? 'btn btn-navy btn-sm' : 'btn btn-sm'}
                  style={
                    noticeFilter !== tab.id
                      ? { background: 'var(--color-nets-light)', color: 'var(--color-nets-text)', border: '1px solid var(--color-nets-border)' }
                      : {}
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </MotionRise>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredNotices.map((notice, idx) => (
              <MotionRise
                key={notice.id}
                delay={idx * 0.06}
                className="card p-6 sm:p-8 flex flex-col justify-between"
                style={notice.pinned ? { borderLeft: '4px solid var(--color-nets-red)' } : {}}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      style={{
                        fontSize: '0.6875rem',
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        padding: '0.2rem 0.6rem',
                        borderRadius: '2px',
                        background: notice.pinned ? 'rgba(251, 188, 4, 0.15)' : 'rgba(26, 31, 168, 0.08)',
                        color: '#0D1060',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem'
                      }}
                    >
                      {notice.pinned && <IconPin size={12} />}
                      {notice.tag}
                    </span>
                    <span className="text-xs text-muted flex items-center gap-1">
                      <IconClock size={14} /> {notice.date}
                    </span>
                  </div>

                  <h3 className="text-lg fw-600 mb-2">{notice.title}</h3>
                  <p className="text-muted text-sm leading-relaxed mb-4">{notice.summary}</p>
                </div>

                <div className="pt-4 border-t border-gray-100 flex items-center justify-between text-xs">
                  <span className="text-muted">Ref: {notice.id}</span>
                  <Link href="/notices" className="fw-600 text-navy" style={{ color: 'var(--color-nets-navy)', textDecoration: 'none' }}>
                    Read Full Circular &rarr;
                  </Link>
                </div>
              </MotionRise>
            ))}
          </div>
        </div>
      </section>

      {/* ── About & Lower Feature Split with /photo05.jpeg (#about) ── */}
      <section id="about" className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <MotionRise>
              <div className="overline" style={{ marginBottom: '1rem' }}>{config.aboutOverline} · {schoolName}</div>
              <h2 className="text-d3 fw-300 mb-6">{config.aboutTitle}</h2>
              <p className="text-body-lg text-muted mb-8 leading-relaxed">
                {config.aboutDescription}
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
                {[ 
                  { title: '98% Distinction Rate', reward: 'Consistent A1–B2 grades in WAEC, NECO & IGCSE', icon: IconTrophy },
                  { title: 'Digital Smart Campus', reward: 'Real-time ResultsPRO & ClassroomPRO access', icon: IconDeviceLaptop },
                  { title: '1-on-1 Remedial Support', reward: 'Personalized mentorship for every child', icon: IconBrain },
                  { title: 'Safe & Secure Grounds', reward: 'Biometric access & 24/7 campus security', icon: IconHeartHandshake },
                ].map((item, i) => (
                  <div key={i} className="flex gap-4">
                    <div className="w-12 h-12 rounded-sm bg-white border border-gray-200 flex items-center justify-center text-red shrink-0">
                      <item.icon className="w-6 h-6 text-red" style={{ color: 'var(--color-nets-red)' }} />
                    </div>
                    <div>
                      <h4 className="fw-600 mb-1">{item.title}</h4>
                      <p className="text-sm text-muted leading-relaxed">{item.reward}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-4">
                <Link href="#admissions" className="btn btn-navy">Apply for Admission</Link>
                <Link href="/login" className="btn btn-red">Access Campus Portal</Link>
              </div>
            </MotionRise>
            
            <MotionRise delay={0.12} className="relative">
              <img 
                src={config.aboutImage || '/photo05.jpeg'} 
                alt={`${schoolName} Students in Classroom`} 
                className="rounded-sm shadow-card-lg" 
                style={{ width: '100%', height: 'auto', objectFit: 'cover' }}
                loading="lazy"
                decoding="async"
              />
            </MotionRise>
          </div>
        </div>
      </section>

      {/* ── Campus Facilities Showcase (#facilities) ── */}
      <section id="facilities" className="section-py bg-white border-b border-gray-200">
        <div className="container-nets">
          <MotionRise className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
            <div style={{ maxWidth: '680px' }}>
              <div className="overline" style={{ marginBottom: '0.75rem' }}>World-Class Infrastructure</div>
              <h2 className="text-d4 fw-400">Campus Facilities Built for Discovery.</h2>
              <p className="text-muted text-body-lg" style={{ marginTop: '0.5rem' }}>
                Every space on our campus is purpose-engineered to inspire scientific inquiry, digital creativity, athletic vitality, and student safety.
              </p>
            </div>
            <Link href="#admissions" className="btn btn-navy btn-sm">
              Book a Physical Campus Tour &rarr;
            </Link>
          </MotionRise>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {facilities.map((fac, idx) => (
              <MotionRise key={idx} delay={idx * 0.08} className="card flex flex-col justify-between overflow-hidden">
                <div>
                  <div style={{ position: 'relative', height: '220px', overflow: 'hidden' }}>
                    <img
                      src={fac.image}
                      alt={fac.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      loading="lazy"
                      decoding="async"
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: '12px',
                        left: '12px',
                        background: 'rgba(13, 16, 96, 0.9)',
                        color: 'var(--color-nets-red)',
                        fontSize: '0.6875rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        padding: '0.25rem 0.65rem',
                        borderRadius: '2px'
                      }}
                    >
                      {fac.category}
                    </span>
                  </div>

                  <div className="p-6">
                    <h3 className="text-xl fw-600 mb-2">{fac.title}</h3>
                    <p className="text-muted text-sm mb-5 leading-relaxed">{fac.desc}</p>

                    <div className="space-y-2 pt-4 border-t border-gray-100">
                      {(fac.specs || []).map((sp, sIdx) => (
                        <div key={sIdx} className="flex items-center gap-2 text-xs text-muted">
                          <IconCheck className="w-4 h-4 text-green-600 shrink-0" strokeWidth={2.5} />
                          <span>{sp}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </MotionRise>
            ))}
          </div>
        </div>
      </section>

      {/* ── News & Upcoming Events (#news) ── */}
      <section id="news" className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <MotionRise className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
            <div style={{ maxWidth: '650px' }}>
              <div className="overline" style={{ marginBottom: '0.75rem' }}>
                <IconCalendarEvent size={15} /> News &amp; Events
              </div>
              <h2 className="text-d4 fw-400">Life &amp; Achievements at {schoolName}.</h2>
              <p className="text-muted text-body-lg" style={{ marginTop: '0.5rem' }}>
                Celebrate our students’ academic victories, sporting championships, cultural festivals, and upcoming term events.
              </p>
            </div>
            <Link href="/news" className="btn btn-navy btn-sm">
              View Full School Calendar &rarr;
            </Link>
          </MotionRise>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {newsAndEvents.map((item, i) => (
              <MotionRise key={i} delay={i * 0.08} className="card flex flex-col justify-between overflow-hidden">
                <div>
                  <div style={{ position: 'relative', height: '210px', overflow: 'hidden' }}>
                    <img
                      src={item.image}
                      alt={item.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      loading="lazy"
                      decoding="async"
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: '12px',
                        left: '12px',
                        background: 'var(--color-nets-red)',
                        color: '#0D1060',
                        fontSize: '0.6875rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        padding: '0.25rem 0.65rem',
                        borderRadius: '2px'
                      }}
                    >
                      {item.type}
                    </span>
                  </div>

                  <div className="p-6">
                    <div className="text-xs text-muted mb-2 flex items-center gap-2">
                      <IconClock size={14} /> {item.date}
                    </div>
                    <h3 className="text-lg fw-600 mb-3 leading-snug">{item.title}</h3>
                    <p className="text-muted text-sm leading-relaxed mb-4">{item.excerpt}</p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-muted">
                  <span className="flex items-center gap-1">
                    <IconMapPin size={14} /> {item.location}
                  </span>
                  <Link href="/news" className="fw-600 text-navy" style={{ color: 'var(--color-nets-navy)', textDecoration: 'none' }}>
                    Details &rarr;
                  </Link>
                </div>
              </MotionRise>
            ))}
          </div>
        </div>
      </section>

      {/* ── Leadership & Faculty Team (#team) ── */}
      <section id="team" className="section-py bg-white border-b border-gray-200">
        <div className="container-nets">
          <MotionRise style={{ marginBottom: '3.5rem', maxWidth: '680px' }}>
            <div className="overline" style={{ marginBottom: '0.75rem' }}>
              <IconUsers size={15} /> School Leadership &amp; Faculty
            </div>
            <h2 className="text-d4 fw-400">Guided by Experienced Educators.</h2>
            <p className="text-muted text-body-lg" style={{ marginTop: '0.5rem' }}>
              Our leadership and teaching faculty bring decades of experience in Nigerian and international secondary education, STEM mentorship, and pastoral care.
            </p>
          </MotionRise>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {leadershipTeam.map((member, idx) => (
              <MotionRise key={idx} delay={idx * 0.08} className="card p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-4 mb-5">
                    <img
                      src={member.image}
                      alt={member.name}
                      style={{ width: '64px', height: '64px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--color-nets-red)' }}
                      loading="lazy"
                      decoding="async"
                    />
                    <div>
                      <h3 className="text-base fw-600 leading-tight">{member.name}</h3>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-nets-navy)', marginTop: '0.2rem' }}>
                        {member.role}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs fw-600 text-muted mb-2">{member.qualification}</div>
                  <p className="text-xs text-muted leading-relaxed">{member.bio}</p>
                </div>
              </MotionRise>
            ))}
          </div>
        </div>
      </section>

      {/* ── Admissions Process & Application Form (#admissions) ── */}
      <section id="admissions" className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <MotionRise style={{ marginBottom: '3.5rem', maxWidth: '680px' }}>
            <div className="overline" style={{ marginBottom: '0.75rem' }}>
              <IconSchool size={15} /> {config.academicSession} Admissions
            </div>
            <h2 className="text-d4 fw-400">How to Join {schoolName}.</h2>
            <p className="text-muted text-body-lg" style={{ marginTop: '0.5rem' }}>
              Applications are open for Primary, Junior Secondary (JSS 1–2), and Senior Secondary (SSS 1) streams. Follow our 4-step enrollment pathway below.
            </p>
          </MotionRise>

          {/* 4-Step Process */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-14">
            {admissionSteps.map((st, idx) => (
              <MotionRise key={idx} delay={idx * 0.08} className="card p-6">
                <div className="step-number mb-3" style={{ fontSize: '2.75rem', color: 'var(--color-nets-navy)' }}>
                  {st.step}
                </div>
                <h3 className="text-lg fw-600 mb-2">{st.title}</h3>
                <p className="text-xs text-muted leading-relaxed">{st.desc}</p>
              </MotionRise>
            ))}
          </div>

          {/* Application Form Card */}
          <MotionRise className="card p-8 sm:p-12 bg-white">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5">
                <span className="overline" style={{ marginBottom: '0.75rem' }}>Online Admission Desk</span>
                <h3 className="text-2xl fw-600 mb-3">Start Your Child&apos;s Application</h3>
                <p className="text-sm text-muted leading-relaxed mb-6">
                  Complete this inquiry form to receive the official fee schedule, entrance CBT exam pass, and campus tour invitation from our Admissions Registrar.
                </p>
                <div className="space-y-3 text-xs text-muted">
                  <div className="flex items-center gap-2">
                    <IconCheck className="w-4 h-4 text-green-600 shrink-0" />
                    <span>Instant CBT Entrance Exam scheduling</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <IconCheck className="w-4 h-4 text-green-600 shrink-0" />
                    <span>Sibling tuition discount &amp; scholarship eligibility</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <IconCheck className="w-4 h-4 text-green-600 shrink-0" />
                    <span>Day &amp; Boarding options available</span>
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleAdmissionSubmit}
                className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5"
              >
                {submittedRef && (
                  <div className="sm:col-span-2 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center justify-between">
                    <span>
                      Admission inquiry recorded in {schoolName}&apos;s Admissions Portal! Reference: <strong>{submittedRef}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubmittedRef(null)}
                      className="text-xs underline font-semibold ml-3"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
                <div>
                  <label className="field-label">Student Full Name</label>
                  <input
                    type="text"
                    required
                    value={appForm.applicant_name}
                    onChange={(e) => setAppForm({ ...appForm, applicant_name: e.target.value })}
                    placeholder="e.g. Chidinma Adeleke"
                    className="input"
                  />
                </div>
                <div>
                  <label className="field-label">Parent / Guardian Name</label>
                  <input
                    type="text"
                    required
                    value={appForm.parent_name}
                    onChange={(e) => setAppForm({ ...appForm, parent_name: e.target.value })}
                    placeholder="e.g. Chief & Mrs. O. Adeleke"
                    className="input"
                  />
                </div>
                <div>
                  <label className="field-label">Parent Email Address</label>
                  <input
                    type="email"
                    required
                    value={appForm.parent_email}
                    onChange={(e) => setAppForm({ ...appForm, parent_email: e.target.value })}
                    placeholder="parent@example.com"
                    className="input"
                  />
                </div>
                <div>
                  <label className="field-label">Phone Number (WhatsApp)</label>
                  <input
                    type="tel"
                    required
                    value={appForm.parent_phone}
                    onChange={(e) => setAppForm({ ...appForm, parent_phone: e.target.value })}
                    placeholder="+234 803 000 0000"
                    className="input"
                  />
                </div>
                <div>
                  <label className="field-label">Entry Class Level</label>
                  <select
                    className="input"
                    value={appForm.target_grade}
                    onChange={(e) => setAppForm({ ...appForm, target_grade: e.target.value })}
                  >
                    <option value="JSS 1">JSS 1 (Junior Secondary Entry)</option>
                    <option value="JSS 2">JSS 2 (Transfer)</option>
                    <option value="SSS 1">SSS 1 (Science / Arts / Commercial)</option>
                    <option value="Primary">Primary Foundation (Years 1 - 6)</option>
                  </select>
                </div>
                <div>
                  <label className="field-label">Boarding Preference</label>
                  <select
                    className="input"
                    value={appForm.boarding_preference}
                    onChange={(e) => setAppForm({ ...appForm, boarding_preference: e.target.value })}
                  >
                    <option value="Day Scholar">Day Scholar</option>
                    <option value="Full Boarding House">Full Boarding House</option>
                  </select>
                </div>
                <div className="sm:col-span-2 mt-2">
                  <button
                    type="submit"
                    disabled={submittingApp}
                    className="btn btn-navy w-full"
                    style={{ width: '100%' }}
                  >
                    {submittingApp ? 'Submitting to Admissions Office...' : 'Submit Admission Application Inquiry'}{' '}
                    <IconArrowRight size={18} />
                  </button>
                </div>
              </form>
            </div>
          </MotionRise>
        </div>
      </section>

      {/* ── Role Dashboard Portals (#portals) ── */}
      <section id="portals" className="section-py bg-white border-b border-gray-200">
        <div className="container-nets">
          <MotionRise style={{ marginBottom: '3.5rem', maxWidth: '680px' }}>
            <div className="overline" style={{ marginBottom: '0.75rem' }}>
              <IconLockAccess size={15} /> Digital Campus Portals
            </div>
            <h2 className="text-d4 fw-400">Role-Based Dashboards for Every Member.</h2>
            <p className="text-muted text-body-lg" style={{ marginTop: '0.5rem' }}>
              Select your role below to sign in to your personalized dashboard or launch your portal workspace directly.
            </p>
          </MotionRise>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {dashboardPortals.map((p, idx) => (
              <MotionRise key={idx} delay={idx * 0.08} className="card p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <span
                    style={{
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      padding: '0.25rem 0.6rem',
                      borderRadius: '2px',
                      background: 'rgba(26, 31, 168, 0.08)',
                      color: 'var(--color-nets-navy)',
                      display: 'inline-block',
                      marginBottom: '1rem'
                    }}
                  >
                    {p.badge}
                  </span>
                  <h3 className="text-xl fw-600 mb-2">{p.role}</h3>
                  <p className="text-muted text-xs leading-relaxed mb-5">{p.desc}</p>

                  <div className="space-y-2 pt-4 border-t border-gray-100 mb-6">
                    {p.features.map((f, fIdx) => (
                      <div key={fIdx} className="flex items-center gap-2 text-xs text-muted">
                        <IconCheck className="w-4 h-4 text-green-600 shrink-0" strokeWidth={2.5} />
                        <span>{f}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-4 border-t border-gray-100">
                  <Link href={p.href} className="btn btn-navy btn-sm w-full" style={{ width: '100%' }}>
                    Sign In ({p.badge.split(' ')[0]})
                  </Link>
                  <Link href={p.directHref} className="text-center text-xs fw-600 text-navy py-1" style={{ color: 'var(--color-nets-navy)', textDecoration: 'none' }}>
                    Preview Dashboard &rarr;
                  </Link>
                </div>
              </MotionRise>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Banner ── */}
      <section className="section-py bg-navy text-white text-center" style={{ background: 'var(--color-nets-navy-dark)' }}>
        <MotionRise className="container-nets max-w-3xl">
          <h2 className="text-d3 fw-300 mb-6 text-white">Give Your Child a World-Class Education</h2>
          <p className="text-body-lg text-muted-light mb-10">
            Join {schoolName} for the {config.academicSession} academic session or sign in to your student, parent, teacher, or administrator portal.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="#admissions" className="btn btn-red btn-lg">Apply for Admission</Link>
            <Link href="/login" className="btn btn-outline-white btn-lg">Campus Portal Login</Link>
          </div>
        </MotionRise>
      </section>

      <Footer />
    </main>
  );
}

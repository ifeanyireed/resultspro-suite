import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getCdnUrl } from '@/utils/cdn';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import {
  IconSparkles,
  IconCode,
  IconTarget,
  IconAward,
  IconShieldCheck,
  IconMapPin,
  IconPhone,
  IconMail,
  IconArrowRight,
  IconBuildingCastle,
  IconPalette,
  IconBolt,
  IconBrandPython,
} from '@tabler/icons-react';

export const metadata: Metadata = {
  title: 'PuzzlePRO | Gamified Coding for Kids — Blocks, HTML, CSS, JavaScript & Python',
  description:
    'Learn with PuzzlePRO by ResultsPro. Empowering children through 636 gamified coding exercises across Scratch Blocks, HTML, CSS, JavaScript, and Python.',
  openGraph: {
    title: 'PuzzlePRO | Gamified Coding for Kids',
    description: 'Empowering children with 636 interactive coding exercises across 5 progressive worlds.',
  },
};

export default function LandingPage() {
  const worlds = [
    {
      num: 1,
      name: 'Monkey Explorers',
      lang: 'Block Coding (Scratch style)',
      badge: 'Foundational Logic',
      icon: IconCode,
      desc: 'Master foundational sequencing, loops, conditionals, variables, and reusable functions with visual movement blocks.',
    },
    {
      num: 2,
      name: 'The Digital Kingdom',
      lang: 'HTML (Build the World)',
      badge: 'Web Structure',
      icon: IconBuildingCastle,
      desc: 'Build web pages from scratch using headings, lists, images, tables, forms, and semantic HTML5 document structures.',
    },
    {
      num: 3,
      name: 'The Kingdom Comes Alive',
      lang: 'CSS (Design the World)',
      badge: 'Visual Styling',
      icon: IconPalette,
      desc: 'Design beautiful web pages with CSS colors, typography, box model spacing, Flexbox, Grid, keyframe animations, and themes.',
    },
    {
      num: 4,
      name: 'Bring the Kingdom to Life',
      lang: 'JavaScript (Awaken the World)',
      badge: 'Interactive Logic',
      icon: IconBolt,
      desc: 'Program interactive game mechanics, DOM events, conditional rules, loops, arrays, objects, timers, and state management.',
    },
    {
      num: 5,
      name: 'The Master Engineer',
      lang: 'Python (Power the World)',
      badge: 'Systems & AI',
      icon: IconBrandPython,
      desc: 'Master backend engineering, data algorithms, file handling, automation, dictionaries, and system integration.',
    },
  ];

  const pillars = [
    {
      title: 'Gamified Learning',
      desc: 'Kids learn by guiding the Explorer Monkey through vibrant interactive maze puzzles with instant visual feedback.',
      icon: IconTarget,
    },
    {
      title: 'Real-World Skills',
      desc: 'Smoothly transitions young learners from block-based visual logic to industry-standard HTML, CSS, JavaScript, and Python.',
      icon: IconCode,
    },
    {
      title: 'Classroom & Family Ready',
      desc: 'Equipped with dedicated portals for schools, teachers, parents, and administrative controls with progress tracking.',
      icon: IconAward,
    },
    {
      title: 'Strict Child Safety',
      desc: '100% COPPA aligned with strict privacy guarantees, ad controls, and encrypted user data protection.',
      icon: IconShieldCheck,
    },
  ];

  return (
    <main
      className="public-page min-h-screen bg-light flex flex-col"
      style={{ background: 'var(--color-nets-light)' }}
    >
      <SiteHeader />

      {/* Navy Hero Section */}
      <section
        className="bg-navy text-white relative overflow-hidden"
        style={{
          background: 'var(--color-nets-navy-dark)',
          paddingTop: '10rem',
          paddingBottom: '6rem',
          marginTop: '-72px',
        }}
      >
        <video
          autoPlay
          loop
          muted
          playsInline
          poster={getCdnUrl('/images/login_bg_poster.jpg')}
          aria-hidden="true"
          tabIndex={-1}
          className="absolute inset-0 w-full h-full object-cover filter brightness-85 contrast-105 z-0"
        >
          <source src={getCdnUrl('/login_bg.mp4')} type="video/mp4" />
          <source src={getCdnUrl('/login_bg.mov')} type="video/quicktime" />
        </video>
        <div
          aria-hidden
          className="absolute inset-0 z-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(13,16,96,0.92) 0%, rgba(13,16,96,0.78) 55%, rgba(13,16,96,0.52) 100%)',
          }}
        />
        <div className="container-nets relative z-10">
          <MotionRise className="max-w-3xl">
            <div className="overline-dark" style={{ marginBottom: '1.25rem' }}>
              Our Mission &amp; Story
            </div>
            <h1
              className="fw-300 text-white"
              style={{ fontSize: 'clamp(2.5rem, 4.5vw, 4rem)', lineHeight: 1.08, marginBottom: '1.5rem' }}
            >
              Building Logical Minds, <br />
              <span style={{ fontWeight: 700, color: 'var(--color-nets-red)' }}>
                One Puzzle at a Time.
              </span>
            </h1>
            <p className="text-body-lg mb-8" style={{ color: 'rgba(255,255,255,0.78)', maxWidth: '620px' }}>
              PuzzlePRO transforms abstract computer science concepts into fun, story-driven puzzle quests. Designed by ResultsPro for schools, families, and young self-starters.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link href="/studio" className="btn btn-red">
                <IconSparkles className="w-4 h-4" />
                <span>Explore Code Studio</span>
              </Link>
              <Link href="/contact" className="btn btn-outline-white">
                <IconMail className="w-4 h-4" />
                <span>Contact Our Team</span>
              </Link>
            </div>
          </MotionRise>
        </div>
      </section>

      {/* White Section: Metrics & Core Pillars */}
      <section className="section-py bg-white border-b border-gray-200">
        <div className="container-nets space-y-16">
          {/* Stats Strip */}
          <MotionStagger className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { value: '636', label: 'Coding Exercises', sub: 'Interactive quests' },
              { value: '5', label: 'Learning Worlds', sub: 'Blocks to Python' },
              { value: '100%', label: 'Kid-Safe & Controlled', sub: 'COPPA aligned' },
              { value: 'K–12', label: 'Classroom & Family', sub: 'CampusPRO synced' },
            ].map((stat, idx) => (
              <MotionRise
                key={idx}
                delay={idx * 0.05}
                className={`nets-card p-6 sm:p-8 border-t-2 ${
                  idx % 2 === 0 ? 'border-t-[#1A1FA8]' : 'border-t-[#FBBC04]'
                }`}
              >
                <div className="text-3xl sm:text-4xl fw-700 text-navy">{stat.value}</div>
                <div className="text-sm fw-600 text-gray-900 mt-2">{stat.label}</div>
                <div className="text-xs text-muted mt-0.5">{stat.sub}</div>
              </MotionRise>
            ))}
          </MotionStagger>

          {/* Vision & Pillars Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <MotionRise className="lg:col-span-5 space-y-5">
              <div className="overline">Built for Young Creators</div>
              <h2 className="text-d3 fw-300 text-navy">
                Why Kids &amp; Educators <strong className="fw-700">Love PuzzlePRO.</strong>
              </h2>
              <p className="text-body-lg text-muted leading-relaxed">
                Our curriculum bridges visual block coding with professional software development—taking students smoothly from drag-and-drop logic to real HTML, CSS, JavaScript, and Python.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link href="/controls" className="btn btn-navy btn-sm">
                  School Portal
                </Link>
                <Link href="/controls" className="btn btn-red btn-sm">
                  Family Portal
                </Link>
              </div>
            </MotionRise>

            <MotionStagger className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {pillars.map((pillar, i) => {
                const Icon = pillar.icon;
                return (
                  <MotionRise key={i} delay={i * 0.06} className="nets-card p-6 space-y-3">
                    <div className="w-11 h-11 rounded-sm bg-nets-light border border-gray-200 flex items-center justify-center">
                      <Icon className="w-5 h-5" style={{ color: 'var(--color-nets-navy)' }} />
                    </div>
                    <h3 className="text-lg fw-600 text-gray-900">{pillar.title}</h3>
                    <p className="text-sm text-muted leading-relaxed">{pillar.desc}</p>
                  </MotionRise>
                );
              })}
            </MotionStagger>
          </div>
        </div>
      </section>

      {/* Light Gray Section: 5 Progressive Learning Worlds */}
      <section className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <MotionRise className="text-center max-w-2xl mx-auto mb-14">
            <div className="overline justify-center" style={{ marginBottom: '0.75rem' }}>
              Structured Curriculum
            </div>
            <h2 className="text-d4 fw-400 text-gray-900 mb-3">
              The 5 Progressive Learning Worlds
            </h2>
            <p className="text-muted text-body-lg">
              A 636-level learning path designed for gradual skill accumulation from primary logic to real-world engineering.
            </p>
          </MotionRise>

          <MotionStagger className="space-y-4 max-w-5xl mx-auto">
            {worlds.map((w, idx) => {
              const Icon = w.icon;
              return (
                <MotionRise
                  key={w.num}
                  delay={idx * 0.05}
                  className="nets-card p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5"
                >
                  <div className="flex items-start gap-5">
                    <div
                      className="w-12 h-12 rounded-sm flex items-center justify-center shrink-0"
                      style={{ background: 'var(--color-nets-navy-dark)', color: 'var(--color-nets-red)' }}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className="text-[11px] fw-700 uppercase tracking-widest px-2.5 py-0.5 rounded-sm"
                          style={{ background: 'rgba(13,16,96,0.08)', color: 'var(--color-nets-navy-dark)' }}
                        >
                          World {w.num}
                        </span>
                        <h3 className="text-lg fw-600 text-gray-900">{w.name}</h3>
                        <span className="text-xs fw-600 text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-sm">
                          {w.lang}
                        </span>
                      </div>
                      <p className="text-sm text-muted leading-relaxed max-w-3xl">{w.desc}</p>
                    </div>
                  </div>
                  <span className="text-xs fw-700 uppercase tracking-wider text-navy shrink-0">
                    {w.badge}
                  </span>
                </MotionRise>
              );
            })}
          </MotionStagger>
        </div>
      </section>

      {/* White Section: White-Label iFrame Embed for School Portals */}
      <section className="section-py bg-white border-b border-gray-200">
        <div className="container-nets">
          <MotionRise className="nets-card p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="overline">For Schools &amp; Partner LMS Portals</div>
              <h2 className="text-d4 fw-400 text-gray-900">
                Embed PuzzlePRO Directly in Your School Portal
              </h2>
              <p className="text-sm text-muted leading-relaxed">
                Already running a school website or LMS? Drop one signed <code className="px-1.5 py-0.5 bg-gray-100 rounded text-navy">&lt;iframe&gt;</code> snippet into your portal with domain whitelisting, passwordless 8-digit student access codes, and an ad-free white-label experience on paid school plans.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href="/schools/settings" className="btn btn-navy btn-sm">
                  Configure Embed &amp; Plan
                </Link>
                <Link href="/onboard/school" className="btn btn-red btn-sm">
                  Onboard Your School
                </Link>
              </div>
            </div>
            <div className="lg:col-span-5 bg-slate-900 text-slate-100 p-5 rounded-2xl border border-slate-800 font-mono text-xs overflow-x-auto space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-amber-300 font-sans font-semibold">
                1-Line Signed iFrame Snippet
              </div>
              <code className="block break-all text-slate-200">
                {`<iframe src="https://games.resultspro.ng/embed?org_token=EMB.your_signed_token" width="100%" height="750px" frameborder="0" allowfullscreen></iframe>`}
              </code>
            </div>
          </MotionRise>
        </div>
      </section>

      {/* White Section: Headquarters & Contact */}
      <section className="section-py bg-white border-b border-gray-200">
        <div className="container-nets">
          <MotionRise className="nets-card p-8 sm:p-10 space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="overline">Headquarters &amp; Support</div>
                <h2 className="text-d4 fw-400 text-gray-900">ResultsPro / PuzzlePRO Office</h2>
                <p className="text-sm text-muted leading-relaxed">
                  Have questions or want to partner with us for your school or learning center? Visit or reach out to our team directly.
                </p>
              </div>
              <Link href="/contact" className="btn btn-navy shrink-0">
                <span>Get in Touch</span>
                <IconArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-6 border-t border-gray-200">
              <div className="flex items-start gap-3.5 p-4 bg-nets-light rounded-sm border border-gray-200">
                <IconMapPin className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--color-nets-navy)' }} />
                <div>
                  <div className="text-xs fw-700 uppercase tracking-wider text-gray-900">Address</div>
                  <div className="text-xs text-muted mt-1 leading-relaxed">
                    4th Floor, Tower C, Churchgate Plaza, Constitution Avenue, Central Business District, Abuja, Nigeria
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3.5 p-4 bg-nets-light rounded-sm border border-gray-200">
                <IconPhone className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--color-nets-navy)' }} />
                <div>
                  <div className="text-xs fw-700 uppercase tracking-wider text-gray-900">Phone</div>
                  <a href="tel:+2348067028859" className="text-xs text-navy fw-600 mt-1 block hover:underline">
                    +2348067028859
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3.5 p-4 bg-nets-light rounded-sm border border-gray-200">
                <IconMail className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--color-nets-navy)' }} />
                <div>
                  <div className="text-xs fw-700 uppercase tracking-wider text-gray-900">Email</div>
                  <a href="mailto:hello@resultspro.ng" className="text-xs text-navy fw-600 mt-1 block hover:underline">
                    hello@resultspro.ng
                  </a>
                </div>
              </div>
            </div>
          </MotionRise>
        </div>
      </section>

      {/* Navy CTA Banner */}
      <section className="section-py bg-navy text-white text-center" style={{ background: 'var(--color-nets-navy-dark)' }}>
        <MotionRise className="container-nets max-w-3xl">
          <h2 className="text-d3 fw-300 mb-5 text-white">
            Ready to launch coding at your school or home?
          </h2>
          <p className="text-body-lg text-muted-light mb-8">
            Start exploring 636 interactive coding quests or register your school and family accounts in minutes.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/studio" className="btn btn-red btn-lg">
              Launch Code Studio
            </Link>
            <Link href="/onboard" className="btn btn-outline-white btn-lg">
              Get Started
            </Link>
          </div>
        </MotionRise>
      </section>

      <SiteFooter />
    </main>
  );
}

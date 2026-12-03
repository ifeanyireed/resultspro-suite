import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import Footer from '@/components/Footer';
import ProductShowcase, { DemoScreenshotFrame } from '@/components/ProductShowcase';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import {
  IconArrowRight,
  IconBuildingSkyscraper,
  IconCalculator,
  IconChalkboard,
  IconCheck,
  IconClockBolt,
  IconDeviceLaptop,
  IconLayoutDashboard,
  IconMessageChatbot,
  IconPresentationAnalytics,
  IconPuzzle,
  IconScan,
  IconSchool,
  IconShieldCheck,
  IconTicket,
  IconTrophy,
  IconUserCheck,
  IconUsers,
  IconWriting,
} from '@tabler/icons-react';
import Link from 'next/link';

const IMPACT_METRICS = [
  {
    value: '10× Faster',
    label: 'End-of-term broadsheet & report card compilation',
    icon: IconClockBolt,
  },
  {
    value: '100%',
    label: 'Deterministic arithmetic for totals, grades & class ranks',
    icon: IconCalculator,
  },
  {
    value: '₦500 / PIN',
    label: 'Self-funding scratch card model that pays for itself',
    icon: IconTicket,
  },
  {
    value: '4 Portals',
    label: 'Dedicated views for Principals, Teachers, Parents & Students',
    icon: IconLayoutDashboard,
  },
];

const AI_PILLARS = [
  {
    title: '1. AI Marksheet OCR & Roster Sync',
    description:
      'Snap photos of multi-page handwritten marksheets or upload spreadsheets. AI extracts scores and matches student names to your class roster—with mandatory teacher sign-off.',
    icon: IconScan,
    href: '/dashboard/teacher',
    linkLabel: 'See Marksheet OCR',
  },
  {
    title: '2. Pre-Publication AI Result Auditor',
    description:
      'Stop result-day embarrassment before printing. Automatically flag missing CA scores, duplicate entries, max-score overflows, attendance conflicts, and sudden >25% term drops.',
    icon: IconShieldCheck,
    href: '/dashboard/admin/audit',
    linkLabel: 'See Result Auditor',
  },
  {
    title: '3. AI Teacher & Principal Remarks',
    description:
      'Generate authentic, student-specific report card narratives in Encouraging, Corrective, Developmental, or Celebratory tones grounded in each learner’s actual scores.',
    icon: IconWriting,
    href: '/dashboard/admin/comments',
    linkLabel: 'See Remarks Studio',
  },
  {
    title: '4. Multi-Campus Performance Intelligence',
    description:
      'Compare branches side-by-side—from Ikeja to Lekki and Abuja. Ask plain-English questions backed by verified school metrics, subject averages, and promotion forecasts.',
    icon: IconPresentationAnalytics,
    href: '/dashboard/admin',
    linkLabel: 'See Executive Console',
  },
  {
    title: '5. AI Parent Result Interpretation',
    description:
      'Replace confusing grade tables with clear, supportive explanations parents actually understand—complete with academic trajectory insights and guided home study plans.',
    icon: IconMessageChatbot,
    href: '/dashboard/parent',
    linkLabel: 'See Parent View',
  },
  {
    title: '6. ClassroomPRO Closed-Loop Learning',
    description:
      'Don’t let termly grades end on paper. Connect subject dips directly to ClassroomPRO NERDC lesson notes, AI stories, flashcards, and practice quizzes for targeted recovery.',
    icon: IconSchool,
    href: '/dashboard/student/ai-coach',
    linkLabel: 'See Learning Loop',
  },
];

const ROLE_PORTALS = [
  {
    role: 'Proprietors & Principals',
    badge: 'Executive Control',
    headline: 'Total Visibility Across Every Class & Campus',
    summary:
      'Track teacher submission readiness in real time, review flagged anomalies, approve final broadsheets, manage scratch card batches, and benchmark multi-campus performance.',
    icon: IconBuildingSkyscraper,
    href: '/dashboard/admin',
    demo: {
      label: 'Principal & Multi-Campus Executive Dashboard',
      caption: 'Drop screenshot of /dashboard/admin showing campus benchmarking and readiness alerts.',
      routeHint: 'app.resultspro.ng/dashboard/admin',
      fileHint: 'public/demos/portal-principal.png',
    },
  },
  {
    role: 'Teachers & Exam Officers',
    badge: 'Zero Manual Drudgery',
    headline: 'Reclaim Two Weeks Every Single Term',
    summary:
      'Scan paper registers or import spreadsheets, verify extracted scores in seconds, draft personalized student comments in batches, and export print-ready class broadsheets.',
    icon: IconUserCheck,
    href: '/dashboard/teacher',
    demo: {
      label: 'Teacher Score Entry, Audit & Broadsheet Workspace',
      caption: 'Drop screenshot of /dashboard/teacher showing OCR capture and class gradebook.',
      routeHint: 'app.resultspro.ng/dashboard/teacher',
      fileHint: 'public/demos/portal-teacher.png',
    },
  },
  {
    role: 'Parents & Guardians',
    badge: 'Instant Clarity',
    headline: 'Check Results Online & Know How to Help at Home',
    summary:
      'Verify terminal results instantly with a school Scratch Card PIN or parent login, read plain-language AI breakdowns of strengths and gaps, and follow targeted revision plans.',
    icon: IconUsers,
    href: '/dashboard/parent',
    demo: {
      label: 'Parent Report Card & AI Result Interpreter',
      caption: 'Drop screenshot of /dashboard/parent showing termly standing and AI home guidance.',
      routeHint: 'app.resultspro.ng/dashboard/parent',
      fileHint: 'public/demos/portal-parent.png',
    },
  },
  {
    role: 'Students',
    badge: 'Continuous Growth',
    headline: 'Turn Report Cards Into a Personal Study Roadmap',
    summary:
      'View verified termly report cards, track subject progress across sessions, and work with an AI Study Coach that converts weak topics into bite-sized revision sessions.',
    icon: IconTrophy,
    href: '/dashboard/student',
    demo: {
      label: 'Student Report Card & AI Study Coach',
      caption: 'Drop screenshot of /dashboard/student showing subject trends and AI coach.',
      routeHint: 'app.resultspro.ng/dashboard/student',
      fileHint: 'public/demos/portal-student.png',
    },
  },
];

const SUITE_MODULES = [
  {
    name: 'CampusPRO',
    role: 'School Operations & ERP',
    description:
      'Your school’s official academic backbone: multi-campus structure, student rosters, admissions, attendance, bursary, and parent communication synced automatically with ResultsPRO.',
    icon: IconBuildingSkyscraper,
  },
  {
    name: 'ClassroomPRO',
    role: 'Learning & Continuous Assessment',
    description:
      'NERDC-aligned lesson notes, AI storybooks, flashcards, and CBT quizzes that push teacher-approved CA scores directly into ResultsPRO and remediate report-card gaps.',
    icon: IconDeviceLaptop,
  },
  {
    name: 'ExamsPRO',
    role: 'WAEC, NECO & JAMB CBT Prep',
    description:
      'Gamified national exam practice, timed mock tests, and competitive study battles that prepare senior students far beyond termly classroom assessments.',
    icon: IconTrophy,
  },
  {
    name: 'TutorsPRO & PuzzlePRO',
    role: '1-on-1 Tutoring & STEM Quests',
    description:
      'Extend every student’s growth with vetted 1-on-1 live tutors and 636 gamified coding quests—turning end-of-term insights into year-round excellence.',
    icon: IconChalkboard,
  },
];

const ROLLOUT_STEPS = [
  {
    step: '01',
    title: 'Onboard Your School in Minutes',
    description:
      'Import your class arms, subjects, and student roster via Excel/CSV—or sync instantly from CampusPRO with your own school subdomain.',
  },
  {
    step: '02',
    title: 'Brand Your Broadsheets & Grading Scale',
    description:
      'Upload your school crest, set A1–F9 or custom grading boundaries, configure CA/Exam weights, and attach Principal and Form-Teacher digital signatures.',
  },
  {
    step: '03',
    title: 'Scan Scores, Audit & Publish',
    description:
      'Let teachers scan handwritten sheets or enter scores, clear AI audit flags, and publish print-ready PDFs or Scratch Card PINs in one click.',
  },
];

export default function Home() {
  return (
    <main>
      <Navbar />
      <Hero />

      {/* 1. Impact & Proof Metrics Strip */}
      <section className="bg-white border-b border-gray-200 py-10">
        <div className="container-nets">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {IMPACT_METRICS.map((metric, idx) => {
              const MetricIcon = metric.icon;
              return (
                <div key={idx} className="flex items-start gap-4">
                  <div
                    className="w-11 h-11 rounded-sm flex items-center justify-center shrink-0"
                    style={{
                      background: 'var(--color-nets-navy-10)',
                      color: 'var(--color-nets-navy)',
                    }}
                  >
                    <MetricIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-gray-900 leading-tight">
                      {metric.value}
                    </div>
                    <p className="text-xs text-muted mt-1 leading-relaxed">
                      {metric.label}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Interactive Product Tour & Demo Screenshot Showcase */}
      <ProductShowcase />

      {/* 3. The 6 Major AI Pillars */}
      <section id="ai-pillars" className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <MotionRise style={{ marginBottom: '4rem', maxWidth: '760px' }}>
            <div className="overline" style={{ marginBottom: '1rem' }}>
              6 Major AI Pillars
            </div>
            <h2 className="text-d4 fw-400 mb-4">
              More Than Result Processing — A Complete Academic Intelligence Engine.
            </h2>
            <p className="text-body-lg text-muted">
              Every module is purpose-built for how African K–12 schools actually run end-of-term assessments—combining AI speed with strict mathematical accuracy.
            </p>
          </MotionRise>

          <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {AI_PILLARS.map((pillar, i) => {
              const PillarIcon = pillar.icon;
              return (
                <div key={i} className="card p-8 bg-white flex flex-col justify-between">
                  <div>
                    <div
                      className="w-12 h-12 rounded-sm flex items-center justify-center mb-6"
                      style={{ background: 'var(--color-nets-red-10)' }}
                    >
                      <PillarIcon className="w-7 h-7 text-red" />
                    </div>
                    <h3 className="text-xl fw-600 mb-3 text-gray-900">{pillar.title}</h3>
                    <p className="text-muted text-sm mb-6 leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                  <Link
                    href={pillar.href}
                    className="nav-link text-navy inline-flex items-center gap-1.5"
                    style={{ color: 'var(--color-nets-navy)' }}
                  >
                    {pillar.linkLabel} &rarr;
                  </Link>
                </div>
              );
            })}
          </MotionStagger>
        </div>
      </section>

      {/* 4. Built for Every Role + Screenshot Demo Slots */}
      <section id="portals" className="section-py bg-white border-b border-gray-200">
        <div className="container-nets">
          <MotionRise className="max-w-3xl mb-14">
            <div className="overline mb-4">Built for Every Stakeholder</div>
            <h2 className="text-d3 fw-300 text-gray-900 mb-4">
              One Platform. Four Purpose-Built Experiences.
            </h2>
            <p className="text-body-lg text-muted">
              Give proprietors, teachers, parents, and students exactly what they need—with strict role permissions and campus-level data isolation.
            </p>
          </MotionRise>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {ROLE_PORTALS.map((portal, i) => {
              const RoleIcon = portal.icon;
              return (
                <MotionRise
                  key={i}
                  delay={i * 0.06}
                  className="card p-7 md:p-8 bg-white flex flex-col justify-between gap-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-5">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-11 h-11 rounded-sm flex items-center justify-center shrink-0"
                          style={{
                            background: 'var(--color-nets-navy-10)',
                            color: 'var(--color-nets-navy)',
                          }}
                        >
                          <RoleIcon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-xs font-bold uppercase tracking-wider text-gray-400">
                            {portal.badge}
                          </div>
                          <h3 className="text-lg font-semibold text-gray-900">
                            {portal.role}
                          </h3>
                        </div>
                      </div>
                      <Link
                        href={portal.href}
                        className="text-xs font-semibold inline-flex items-center gap-1 hover:underline shrink-0"
                        style={{ color: 'var(--color-nets-navy)' }}
                      >
                        Preview <IconArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    <h4 className="text-xl fw-600 text-gray-900 mb-2">
                      {portal.headline}
                    </h4>
                    <p className="text-sm text-muted leading-relaxed">
                      {portal.summary}
                    </p>
                  </div>

                  {/* Role Demo Screenshot Slot */}
                  <DemoScreenshotFrame
                    label={portal.demo.label}
                    caption={portal.demo.caption}
                    routeHint={portal.demo.routeHint}
                    fileHint={portal.demo.fileHint}
                    aspectClass="aspect-[16/9]"
                    compact
                  />
                </MotionRise>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Self-Funding Scratch Cards & Result Verification */}
      <section className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <MotionRise className="lg:col-span-5 space-y-6">
              <div className="overline">Self-Funding School Economics</div>
              <h2 className="text-d3 fw-300 text-gray-900">
                Turn Result Publishing Into a{' '}
                <strong className="fw-700 text-navy">Net Revenue Center.</strong>
              </h2>
              <p className="text-body-lg text-muted">
                Choose predictable termly plans—or launch at zero upfront subscription cost using digital and printable Scratch Card PINs that parents purchase each term.
              </p>

              <ul className="space-y-3.5">
                {[
                  'Generate verified PIN batches at ₦500/PIN and set your school’s parent fee',
                  'Deliver PINs as printable scratch cards or instant SMS/WhatsApp codes',
                  'Allow up to 5 secure verifications per PIN with live batch telemetry',
                  'Includes branded school portal, A4 PDF downloads & AI Parent Interpreter',
                ].map((point, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-gray-700">
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                      style={{
                        background: 'var(--color-nets-red-10)',
                        color: '#B45309',
                      }}
                    >
                      <IconCheck className="w-3.5 h-3.5" />
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link href="/pricing" className="btn btn-navy">
                  Compare Pricing &amp; PIN Plans
                </Link>
                <Link
                  href="/check"
                  className="btn bg-white border border-gray-300 text-gray-900 hover:bg-gray-50"
                >
                  Test Result Checker
                </Link>
              </div>
            </MotionRise>

            <MotionRise delay={0.12} className="lg:col-span-7">
              <DemoScreenshotFrame
                label="Scratch Card Batch Manager & Instant Parent Result Checker"
                caption="Place screenshot showing generated PIN batches, usage analytics, or a verified parent report card view."
                routeHint="app.resultspro.ng/dashboard/scratch-cards"
                fileHint="public/demos/scratch-cards-portal.png"
                liveHref="/dashboard/scratch-cards"
                liveLabel="Open Scratch Card Manager"
              />
            </MotionRise>
          </div>
        </div>
      </section>

      {/* 6. Connected ResultsPRO Suite Positioning */}
      <section className="section-py bg-white border-b border-gray-200">
        <div className="container-nets">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <MotionRise className="lg:col-span-5">
              <div className="overline mb-4">The Connected ResultsPRO Suite</div>
              <h2 className="text-d3 fw-300 text-gray-900 mb-6">
                Powerful Standalone. Unstoppable as a Connected School OS.
              </h2>
              <p className="text-body-lg text-muted mb-6">
                Start with ResultsPRO this term for instant result processing—and unlock seamless integration across our broader African education ecosystem whenever your school is ready to expand.
              </p>
              <div className="p-5 rounded-sm bg-slate-50 border border-gray-200 mb-8">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-navy mb-2">
                  <IconPuzzle className="w-4 h-4 text-red" />
                  <span>Zero Double Data Entry</span>
                </div>
                <p className="text-sm text-muted leading-relaxed">
                  Student rosters and attendance flow from CampusPRO, approved CA scores sync from ClassroomPRO, and weak report-card topics launch personalized remedial practice automatically.
                </p>
              </div>
              <Link href="/schools" className="btn btn-navy">
                Explore Enterprise School Deployment <IconArrowRight className="w-4 h-4" />
              </Link>
            </MotionRise>

            <MotionStagger className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {SUITE_MODULES.map((mod, idx) => {
                const ModIcon = mod.icon;
                return (
                  <div
                    key={idx}
                    className="card p-6 bg-white flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <div
                          className="w-11 h-11 rounded-sm flex items-center justify-center"
                          style={{
                            background: 'var(--color-nets-navy-10)',
                            color: 'var(--color-nets-navy)',
                          }}
                        >
                          <ModIcon className="w-5 h-5" />
                        </div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          {mod.role}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">
                        {mod.name}
                      </h3>
                      <p className="text-sm text-muted leading-relaxed">
                        {mod.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </MotionStagger>
          </div>
        </div>
      </section>

      {/* 7. 3-Step Rollout */}
      <section className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <MotionRise className="max-w-2xl mb-14">
            <div className="overline mb-4">Fast Implementation</div>
            <h2 className="text-d3 fw-300 text-gray-900 mb-4">
              Go Live Before This Term Ends.
            </h2>
            <p className="text-body-lg text-muted">
              No lengthy IT projects or server setup. Most Nigerian schools configure their portal and publish their first audited broadsheets in under 30 minutes.
            </p>
          </MotionRise>

          <MotionStagger className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {ROLLOUT_STEPS.map((item) => (
              <div key={item.step} className="card p-8 bg-white">
                <div className="step-number mb-4">{item.step}</div>
                <h3 className="text-xl fw-600 text-gray-900 mb-3">{item.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{item.description}</p>
              </div>
            ))}
          </MotionStagger>
        </div>
      </section>

      {/* 8. Closing Conversion CTA Banner */}
      <section className="section-py bg-navy text-white text-center">
        <MotionRise className="container-nets max-w-3xl">
          <div className="overline-dark justify-center mb-5">
            Ready for Stress-Free Result Week?
          </div>
          <h2 className="text-d3 fw-300 mb-6 text-white">
            Give Your Teachers Their Weekends Back — and Give Parents Clarity.
          </h2>
          <p className="text-body-lg text-muted-light mb-10">
            Start free for up to 100 students, fund your rollout with Scratch Card PINs, or schedule a tailored walkthrough for your multi-campus school group.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/onboard/school" className="btn btn-red btn-lg">
              Onboard Your School Free
            </Link>
            <Link href="/pricing" className="btn btn-outline-white btn-lg">
              View Pricing
            </Link>
            <Link href="/contact" className="btn btn-outline-white btn-lg">
              Talk to Sales
            </Link>
          </div>
        </MotionRise>
      </section>

      <Footer />
    </main>
  );
}

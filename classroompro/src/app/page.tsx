import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import Footer from '@/components/Footer';
import ProductShowcase, { DemoScreenshotFrame } from '@/components/ProductShowcase';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import {
  IconArrowRight,
  IconAward,
  IconBook2,
  IconBuildingSkyscraper,
  IconCards,
  IconChalkboard,
  IconChartBar,
  IconCheck,
  IconClipboardCheck,
  IconCloudDownload,
  IconLayoutDashboard,
  IconLayersIntersect,
  IconPackage,
  IconPuzzle,
  IconSchool,
  IconTrophy,
  IconUserCheck,
  IconUsers,
  IconVideo,
  IconWifiOff,
} from '@tabler/icons-react';
import Link from 'next/link';

const IMPACT_METRICS = [
  {
    value: 'Primary 1 – SSS 3',
    label: 'Complete NERDC, WAEC, NECO, JAMB & BECE curriculum coverage',
    icon: IconSchool,
  },
  {
    value: '6 Modalities',
    label: 'Notes, AI stories, videos, SRS flashcards, quizzes & CBT exams',
    icon: IconLayersIntersect,
  },
  {
    value: '100% Offline',
    label: 'Download full term Study Packs to any device & auto-sync later',
    icon: IconWifiOff,
  },
  {
    value: '4 Portals',
    label: 'Tailored workspaces for Students, Teachers, Parents & Principals',
    icon: IconLayoutDashboard,
  },
];

const LEARNING_PILLARS = [
  {
    title: '1. NERDC Lesson Notes & AI Storybooks',
    description:
      'Distraction-free Markdown lesson notes aligned to weekly schemes of work, enriched with diagrams and engaging AI-illustrated storybooks that make tough concepts unforgettable.',
    icon: IconBook2,
    href: '/dashboard/notes',
    linkLabel: 'Explore Lesson Notes',
  },
  {
    title: '2. Curated Curriculum Video Lessons',
    description:
      'Every weekly topic links directly to vetted educational video lectures with structured summaries and key takeaways—giving students clear visual explanations at school or home.',
    icon: IconVideo,
    href: '/dashboard/videos',
    linkLabel: 'Explore Video Lessons',
  },
  {
    title: '3. Spaced-Repetition (SRS) Flashcards',
    description:
      'Built-in Leitner and SuperMemo-2 flashcard decks drill formulas, vocabulary, and definitions at scientifically timed intervals so knowledge actually sticks.',
    icon: IconCards,
    href: '/dashboard/flashcards',
    linkLabel: 'Explore Flashcard Decks',
  },
  {
    title: '4. Formative Quizzes & Timed CBT Exams',
    description:
      'Run weekly practice checks, mid-term Continuous Assessments, and full timed mock exams with automatic marking and 1-click teacher score approval into official records.',
    icon: IconClipboardCheck,
    href: '/dashboard/exams',
    linkLabel: 'Explore CBT Assessments',
  },
  {
    title: '5. Scheme-of-Work Study Pack Studio',
    description:
      'Teachers and HODs bundle Weeks 1–12 notes, videos, flashcards, quizzes, exams, and completion badges into Free class packs or Paid packs parents can buy directly.',
    icon: IconPackage,
    href: '/dashboard/teacher/study-packs',
    linkLabel: 'Explore Creator Studio',
  },
  {
    title: '6. Offline-First Sync & Mastery Analytics',
    description:
      'Students download full term bundles into browser IndexedDB for zero-internet study, while multi-year attempt telemetry tracks XP, badges, and topic-level learning gaps.',
    icon: IconCloudDownload,
    href: '/dashboard/downloads',
    linkLabel: 'Explore Offline Sync',
  },
];

const ROLE_PORTALS = [
  {
    role: 'Students',
    badge: 'Engaging Mastery',
    headline: 'Learn Anytime, Earn Badges & Close Every Topic Gap',
    summary:
      'Follow your exact weekly scheme of work through notes, AI stories, videos, SRS flashcards, and quizzes—download Study Packs for offline revision and climb class XP leaderboards.',
    icon: IconAward,
    href: '/dashboard',
    demo: {
      label: 'Student Topic Hub, Study Packs & Mastery Tracker',
      caption: 'Drop screenshot of /dashboard showing weekly NERDC topics, XP badges, and offline downloads.',
      routeHint: 'classroom.resultspro.ng/dashboard',
      fileHint: 'public/demos/portal-student.png',
    },
  },
  {
    role: 'Teachers & HODs',
    badge: 'Creator & Assessment Power',
    headline: 'Build Study Packs Once. Reuse & Refine Every Session.',
    summary:
      'Create Free or Paid scheme-of-work Study Packs, assign weekly quizzes and timed CBT continuous assessments, monitor class topic gaps, and approve CA scores directly to CampusPRO.',
    icon: IconUserCheck,
    href: '/dashboard/teacher',
    demo: {
      label: 'Teacher Dashboard & Study Pack Creator Studio',
      caption: 'Drop screenshot of /dashboard/teacher showing pack authoring, class analytics, and CA score approval.',
      routeHint: 'classroom.resultspro.ng/dashboard/teacher',
      fileHint: 'public/demos/portal-teacher.png',
    },
  },
  {
    role: 'Parents & Guardians',
    badge: 'Active Home Support',
    headline: 'Track Every Child’s Mastery & Unlock Targeted Packs',
    summary:
      'Monitor quiz performance, flashcard streaks, and earned badges across up to 3+ wards, receive early weak-topic alerts, and purchase curriculum-matched Study Packs directly for each child.',
    icon: IconUsers,
    href: '/dashboard/parent',
    demo: {
      label: 'Parent Ward Progress & Study Pack Purchase Hub',
      caption: 'Drop screenshot of /dashboard/parent showing child mastery telemetry and pack entitlements.',
      routeHint: 'classroom.resultspro.ng/dashboard/parent',
      fileHint: 'public/demos/portal-parent.png',
    },
  },
  {
    role: 'Principals & School Admins',
    badge: 'Curriculum Governance',
    headline: 'Standardize Teaching Quality Across Every Class & Campus',
    summary:
      'Oversee scheme-of-work coverage across arms and branches, moderate teacher-authored Study Packs, manage private school libraries, and inspect term-long engagement analytics.',
    icon: IconBuildingSkyscraper,
    href: '/dashboard/admin',
    demo: {
      label: 'Principal Curriculum Oversight & School Library Console',
      caption: 'Drop screenshot of /dashboard/admin showing school-wide Study Packs and engagement metrics.',
      routeHint: 'classroom.resultspro.ng/dashboard/admin',
      fileHint: 'public/demos/portal-admin.png',
    },
  },
];

const SUITE_MODULES = [
  {
    name: 'CampusPRO',
    role: 'School Operations & ERP',
    description:
      'Supplies official multi-campus structures, class arms, teacher allocations, and student enrolments—so ClassroomPRO stays synced with zero manual roster management.',
    icon: IconBuildingSkyscraper,
  },
  {
    name: 'ResultsPRO',
    role: 'AI Result Intelligence Engine',
    description:
      'Receives teacher-approved CA scores from ClassroomPRO and closes the loop by turning weak report-card subjects into 1-click ClassroomPRO remedial revision packs.',
    icon: IconChartBar,
  },
  {
    name: 'ExamsPRO',
    role: 'WAEC, NECO & JAMB CBT Prep',
    description:
      'Complements weekly classroom mastery with gamified national exam preparation, past-question drills, timed mock tests, and competitive study battles.',
    icon: IconTrophy,
  },
  {
    name: 'TutorsPRO & PuzzlePRO',
    role: '1-on-1 Tutoring & Coding Quests',
    description:
      'Connects learners needing extra help with vetted 1-on-1 live tutors and extends STEM learning through 636 Blockly visual coding adventures.',
    icon: IconChalkboard,
  },
];

const ROLLOUT_STEPS = [
  {
    step: '01',
    title: 'Set Up Your School & Classes',
    description:
      'Register your school in minutes—import classes and student rosters via CSV or connect automatically to your CampusPRO multi-campus directory.',
  },
  {
    step: '02',
    title: 'Assign NERDC & Teacher Study Packs',
    description:
      'Start immediately with ready-made NERDC curriculum packs or let teachers publish school-branded notes, videos, flashcards, and CBT quizzes.',
  },
  {
    step: '03',
    title: 'Learn Offline & Sync Official Scores',
    description:
      'Students download packs onto phones or tablets, complete weekly mastery milestones, and teachers approve CA scores straight into terminal results.',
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

      {/* 3. The 6 Major Learning Pillars (Unique Icons) */}
      <section id="features" className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <MotionRise style={{ marginBottom: '4rem', maxWidth: '760px' }}>
            <div className="overline" style={{ marginBottom: '1rem' }}>
              6 Core Learning Pillars
            </div>
            <h2 className="text-d4 fw-400 mb-4">
              Everything Students &amp; Teachers Need for Mastery — Online or Offline.
            </h2>
            <p className="text-body-lg text-muted">
              Built from the ground up around Nigerian schemes of work so every note, video, flashcard deck, and CBT assessment reinforces the exact topic taught in class that week.
            </p>
          </MotionRise>

          <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {LEARNING_PILLARS.map((pillar, i) => {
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
              One Learning Hub. Four Dedicated Workspaces.
            </h2>
            <p className="text-body-lg text-muted">
              Whether a student is revising offline at home, a teacher is publishing a scheme-of-work pack, or a parent is checking weekly progress—everyone gets a focused experience.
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

      {/* 5. Offline-First & Scheme-of-Work Study Packs Spotlight */}
      <section className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <MotionRise className="lg:col-span-5 space-y-6">
              <div className="overline">Offline-First Architecture</div>
              <h2 className="text-d3 fw-300 text-gray-900">
                Download Once at School.{' '}
                <strong className="fw-700 text-navy">Learn Anywhere Without Data.</strong>
              </h2>
              <p className="text-body-lg text-muted">
                Unreliable home internet should never pause a student’s education. ClassroomPRO packages complete Weeks 1–12 Study Packs—notes, diagrams, flashcards, quizzes, and mock exams—into compact offline bundles that sync automatically when back online.
              </p>

              <ul className="space-y-3.5">
                {[
                  'Full IndexedDB offline storage for lessons, diagrams, flashcards & quizzes',
                  'Automatic background sync of quiz attempts, XP & mastery badges',
                  'Perpetual access for students once a Free or Paid Study Pack is unlocked',
                  'Flexible plans for individual learners, families (Parent Pack) & whole schools',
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
                  View School &amp; Parent Plans
                </Link>
                <Link
                  href="/dashboard/downloads"
                  className="btn bg-white border border-gray-300 text-gray-900 hover:bg-gray-50"
                >
                  See Offline Sync Hub
                </Link>
              </div>
            </MotionRise>

            <MotionRise delay={0.12} className="lg:col-span-7">
              <DemoScreenshotFrame
                label="Offline Study Pack Manager & Sync Queue"
                caption="Place screenshot showing downloaded term Study Packs, offline storage status, and automatic sync confirmation."
                routeHint="classroom.resultspro.ng/dashboard/downloads"
                fileHint="public/demos/offline-study-packs.png"
                liveHref="/dashboard/downloads"
                liveLabel="Open Offline Downloads"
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
                Where Daily Learning Connects Directly to Official Results.
              </h2>
              <p className="text-body-lg text-muted mb-6">
                Run ClassroomPRO standalone for your digital library and assessments—or pair it with the wider ResultsPRO Suite to create a seamless closed-loop academic operating system.
              </p>
              <div className="p-5 rounded-sm bg-slate-50 border border-gray-200 mb-8">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-navy mb-2">
                  <IconPuzzle className="w-4 h-4 text-red" />
                  <span>Closed-Loop Academic Improvement</span>
                </div>
                <p className="text-sm text-muted leading-relaxed">
                  Teacher-approved CA scores flow from ClassroomPRO to CampusPRO and ResultsPRO—and when a report card spots a weak subject, parents launch a targeted ClassroomPRO remedial pack in one click.
                </p>
              </div>
              <Link href="/schools" className="btn btn-navy">
                Explore School Deployment <IconArrowRight className="w-4 h-4" />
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
              Launch Your Digital Classroom This Week.
            </h2>
            <p className="text-body-lg text-muted">
              No heavy hardware or complex IT setup. Schools onboard classes, unlock NERDC Study Packs, and start tracking student mastery in a single afternoon.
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
            Ready to Transform Daily Learning?
          </div>
          <h2 className="text-d3 fw-300 mb-6 text-white">
            Give Every Student Curriculum-Aligned Mastery — Online or Offline.
          </h2>
          <p className="text-body-lg text-muted-light mb-10">
            Start with Individual or Parent Packs from ₦2,000/term, deploy School Pro across your classrooms, or book a live walkthrough with our education team.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/onboard/school" className="btn btn-red btn-lg">
              Onboard Your School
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

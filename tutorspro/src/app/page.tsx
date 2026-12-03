import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import Footer from '@/components/Footer';
import ProductShowcase, { DemoScreenshotFrame } from '@/components/ProductShowcase';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import {
  IconArrowRight,
  IconBuildingSkyscraper,
  IconCalendarEvent,
  IconCash,
  IconCertificate,
  IconChalkboard,
  IconChartBar,
  IconCheck,
  IconDeviceLaptop,
  IconLayoutDashboard,
  IconPuzzle,
  IconSchool,
  IconShieldCheck,
  IconTrophy,
  IconUserCheck,
  IconUsers,
  IconVideo,
  IconWallet,
} from '@tabler/icons-react';
import Link from 'next/link';

const IMPACT_METRICS = [
  {
    value: 'From ₦5,000',
    label: 'Transparent 60-min 1-on-1 sessions & discounted 10-session bundles',
    icon: IconCash,
  },
  {
    value: '100% Vetted',
    label: 'Credential-checked subject experts with verified parent reviews',
    icon: IconShieldCheck,
  },
  {
    value: 'HD Whiteboard',
    label: 'Built-in live video classroom, shared canvas & session recordings',
    icon: IconVideo,
  },
  {
    value: '4 Portals',
    label: 'Dedicated dashboards for Students, Parents, Tutors & Partner Schools',
    icon: IconLayoutDashboard,
  },
];

const TUTORING_PILLARS = [
  {
    title: '1. Vetted 1-on-1 Subject Specialists',
    description:
      'Connect with rigorously screened educators across Mathematics, Sciences, English, and Coding—matched to your child’s exact grade level, learning pace, and goals.',
    icon: IconUserCheck,
    href: '/tutors',
    linkLabel: 'Browse Verified Tutors',
  },
  {
    title: '2. Live Video Classroom & Whiteboard',
    description:
      'Skip patchy third-party links. Teach and learn inside an interactive classroom with HD video, a collaborative math/science whiteboard, shared worksheets, and replays.',
    icon: IconVideo,
    href: '/tutor/classroom',
    linkLabel: 'See Virtual Classroom',
  },
  {
    title: '3. Smart Calendar & Lesson Planner',
    description:
      'Book available time slots directly from each tutor’s live calendar, organize structured weekly lesson plans, and track homework assignments effortlessly.',
    icon: IconCalendarEvent,
    href: '/how-it-works',
    linkLabel: 'See How Booking Works',
  },
  {
    title: '4. Exam Prep & Career Skill Tracks',
    description:
      'Accelerate readiness for WAEC, NECO, JAMB, BECE, SAT, and IGCSE—or build future-ready mastery in coding, languages, and professional certifications.',
    icon: IconTrophy,
    href: '/pricing',
    linkLabel: 'View Exam Mastery Plans',
  },
  {
    title: '5. Parent Progress & Feedback Reports',
    description:
      'Stay fully informed without hovering over every lesson. Receive session summaries, homework completion updates, mastery trends, and completion certificates.',
    icon: IconChartBar,
    href: '/parent/progress',
    linkLabel: 'Explore Parent Tracking',
  },
  {
    title: '6. Escrow Wallet & Fast Tutor Payouts',
    description:
      'Pay securely upfront with full session protection, bundle credits for savings, and give independent tutors transparent earnings ledgers with reliable bank payouts.',
    icon: IconWallet,
    href: '/tutor/onboarding',
    linkLabel: 'Apply as a Tutor',
  },
];

const ROLE_PORTALS = [
  {
    role: 'Students',
    badge: 'Focused 1-on-1 Growth',
    headline: 'Join Live Lessons, Submit Homework & Replay Recordings',
    summary:
      'Browse vetted tutors, manage upcoming bookings, collaborate on the live whiteboard, complete follow-up assignments, and earn verified certificates.',
    icon: IconCertificate,
    href: '/student/dashboard',
    demo: {
      label: 'Student Bookings, Assignments & Virtual Classroom Hub',
      caption: 'Drop screenshot of /student/dashboard showing upcoming sessions, homework, and progress.',
      routeHint: 'tutors.resultspro.ng/student/dashboard',
      fileHint: 'public/demos/portal-student.png',
    },
  },
  {
    role: 'Parents & Guardians',
    badge: 'Full Peace of Mind',
    headline: 'Monitor Every Session, Tutor Note & Mastery Milestone',
    summary:
      'Track ward attendance and academic progress across subjects, read direct tutor feedback after every session, and manage tutoring budgets from one wallet.',
    icon: IconUsers,
    href: '/parent/dashboard',
    demo: {
      label: 'Parent Ward Progress, Feedback & Session History',
      caption: 'Drop screenshot of /parent/dashboard showing session logs, tutor feedback, and progress charts.',
      routeHint: 'tutors.resultspro.ng/parent/dashboard',
      fileHint: 'public/demos/portal-parent.png',
    },
  },
  {
    role: 'Verified Tutors',
    badge: 'Teach & Earn Flexibly',
    headline: 'Run Your Tutoring Practice With Zero Admin Friction',
    summary:
      'Set your hourly rate and live availability, accept booking requests, teach with built-in lesson plans and whiteboards, collect reviews, and withdraw earnings reliably.',
    icon: IconChalkboard,
    href: '/tutor/dashboard',
    demo: {
      label: 'Tutor Schedule, Student Progress & Payout Wallet',
      caption: 'Drop screenshot of /tutor/dashboard showing booking requests, calendar, and earnings payouts.',
      routeHint: 'tutors.resultspro.ng/tutor/dashboard',
      fileHint: 'public/demos/portal-tutor.png',
    },
  },
  {
    role: 'Partner Schools',
    badge: 'White-Label Enterprise Hub',
    headline: 'Launch Your School’s Own After-School Tutoring Portal',
    summary:
      'Deploy an isolated tenant subdomain (school.tutorspro.ng) for up to 50 staff tutors and 1,000 students with custom branding, CSV imports, and school-wide analytics.',
    icon: IconBuildingSkyscraper,
    href: '/schools',
    demo: {
      label: 'White-Label School Tutoring Console & Usage Analytics',
      caption: 'Drop screenshot showing school-branded tutor roster, seat assignments, and engagement logs.',
      routeHint: "school.tutorspro.ng/dashboard",
      fileHint: 'public/demos/portal-school.png',
    },
  },
];

const SUITE_MODULES = [
  {
    name: 'ResultsPRO',
    role: 'AI Result Intelligence Engine',
    description:
      'When a student’s terminal report card flags a drop in Mathematics or Physics, parents can immediately book a vetted TutorsPRO specialist for targeted recovery.',
    icon: IconChartBar,
  },
  {
    name: 'ClassroomPRO',
    role: 'NERDC Notes & Study Packs',
    description:
      'Tutors reinforce weekly classroom schemes of work using aligned NERDC lesson notes, SRS flashcards, and formative quizzes between live sessions.',
    icon: IconDeviceLaptop,
  },
  {
    name: 'CampusPRO',
    role: 'School Operations & ERP',
    description:
      'Schools running CampusPRO can extend after-school remedial tutoring to enrolled students and parents with unified identity and zero duplicate onboarding.',
    icon: IconSchool,
  },
  {
    name: 'ExamsPRO & PuzzlePRO',
    role: 'CBT Exam Prep & Coding Quests',
    description:
      'Pair live 1-on-1 coaching with gamified WAEC/JAMB mock battles and 636 Blockly coding adventures for round-the-clock practice.',
    icon: IconTrophy,
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Match With a Verified Tutor',
    description:
      'Search by subject, grade level, exam target, and budget—compare verified profiles, teaching bios, and parent reviews in seconds.',
  },
  {
    step: '02',
    title: 'Book a Slot & Fund Securely',
    description:
      'Choose a convenient time from the tutor’s live calendar and book a single session, 10-session bundle, or termly Exam Mastery plan.',
  },
  {
    step: '03',
    title: 'Learn Live & Track Every Milestone',
    description:
      'Join the interactive video classroom and whiteboard, review post-class recordings and homework, and watch grades climb every term.',
  },
];

export default function Home() {
  return (
    <main>
      <Navbar />
      <Hero />

      {/* 1. Impact & Trust Metrics Strip */}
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

      {/* 3. 6 Core Tutoring Pillars (Unique Icons) */}
      <section id="features" className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <MotionRise style={{ marginBottom: '4rem', maxWidth: '760px' }}>
            <div className="overline" style={{ marginBottom: '1rem' }}>
              6 Core Tutoring Pillars
            </div>
            <h2 className="text-d4 fw-400 mb-4">
              Everything Required for High-Impact Private &amp; School Tutoring.
            </h2>
            <p className="text-body-lg text-muted">
              More than a tutor listing—TutorsPRO brings vetting, scheduling, live whiteboards, parent progress tracking, and escrow payouts into one reliable platform.
            </p>
          </MotionRise>

          <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {TUTORING_PILLARS.map((pillar, i) => {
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
              One Tutoring Ecosystem. Four Dedicated Portals.
            </h2>
            <p className="text-body-lg text-muted">
              Whether you are a student preparing for WAEC, a parent tracking weekly improvement, a tutor growing your income, or a school scaling remedial support—TutorsPRO fits your workflow.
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

      {/* 5. For Schools & Verified Tutors Spotlight */}
      <section className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <MotionRise className="lg:col-span-5 space-y-6">
              <div className="overline">For Schools &amp; Independent Educators</div>
              <h2 className="text-d3 fw-300 text-gray-900">
                Scale After-School Tutoring Under{' '}
                <strong className="fw-700 text-navy">Your Own Brand.</strong>
              </h2>
              <p className="text-body-lg text-muted">
                Launch a dedicated school tutoring hub (school.tutorspro.ng) for your teachers and students—or join our national network as an independent vetted tutor with zero marketing overhead.
              </p>

              <ul className="space-y-3.5">
                {[
                  'Enterprise School Hub: up to 50 teacher seats & 1,000 students at ₦250k/yr',
                  'Isolated tenant data, custom school logo & colors, and bulk CSV imports',
                  'Independent Tutors set flexible rates and withdraw earnings directly to bank',
                  'Full audit logs, session recordings, and parent satisfaction ratings',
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
                <Link href="/schools" className="btn btn-navy">
                  TutorsPRO for Schools
                </Link>
                <Link
                  href="/tutor/onboarding"
                  className="btn bg-white border border-gray-300 text-gray-900 hover:bg-gray-50"
                >
                  Apply as a Tutor
                </Link>
              </div>
            </MotionRise>

            <MotionRise delay={0.12} className="lg:col-span-7">
              <DemoScreenshotFrame
                label="White-Label School Tutoring Hub & Tutor Payout Console"
                caption="Place screenshot showing the school enterprise tutoring workspace or tutor onboarding & payouts view."
                routeHint="tutors.resultspro.ng/schools"
                fileHint="public/demos/school-tutoring-hub.png"
                liveHref="/schools"
                liveLabel="Explore School Enterprise Hub"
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
                Human Mentorship Backed by Real Academic Data.
              </h2>
              <p className="text-body-lg text-muted mb-6">
                Book TutorsPRO standalone for any learner—or connect it with the wider ResultsPRO Suite so tutors immediately know which topics a student struggled with in class or on their last report card.
              </p>
              <div className="p-5 rounded-sm bg-slate-50 border border-gray-200 mb-8">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-navy mb-2">
                  <IconPuzzle className="w-4 h-4 text-red" />
                  <span>From Report Card Gap to Live Tutor</span>
                </div>
                <p className="text-sm text-muted leading-relaxed">
                  No more guessing what to revise. Tutors align every 1-on-1 session to actual ClassroomPRO topic gaps and ResultsPRO termly performance insights.
                </p>
              </div>
              <Link href="/pricing" className="btn btn-navy">
                Compare Session &amp; Term Plans <IconArrowRight className="w-4 h-4" />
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

      {/* 7. 3-Step How It Works */}
      <section className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <MotionRise className="max-w-2xl mb-14">
            <div className="overline mb-4">Simple Onboarding</div>
            <h2 className="text-d3 fw-300 text-gray-900 mb-4">
              Book Your First Live Session Today.
            </h2>
            <p className="text-body-lg text-muted">
              From tutor search to your first interactive whiteboard class in three straightforward steps.
            </p>
          </MotionRise>

          <MotionStagger className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {HOW_IT_WORKS_STEPS.map((item) => (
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
            Ready to Accelerate Your Grades?
          </div>
          <h2 className="text-d3 fw-300 mb-6 text-white">
            Experience the Difference of Vetted 1-on-1 Live Tutoring.
          </h2>
          <p className="text-body-lg text-muted-light mb-10">
            Browse verified subject specialists, choose a Starter session or Exam Mastery plan, or register as a tutor to share your expertise.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/tutors" className="btn btn-red btn-lg">
              Find a Tutor Now
            </Link>
            <Link href="/pricing" className="btn btn-outline-white btn-lg">
              View Pricing
            </Link>
            <Link href="/tutor/onboarding" className="btn btn-outline-white btn-lg">
              Become a Tutor
            </Link>
          </div>
        </MotionRise>
      </section>

      <Footer />
    </main>
  );
}

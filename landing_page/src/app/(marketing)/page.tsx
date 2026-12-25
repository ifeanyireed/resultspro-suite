import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import Footer from '@/components/Footer';
import { MotionRise } from '@/components/ScrollRiseProvider';
import { IconSchool, IconBuildingCommunity, IconBrain, IconBook, IconTrophy, IconUserPlus, IconChartBar, IconDeviceLaptop, IconChalkboard, IconCertificate, IconPuzzle, IconArrowUpRight, IconMicrophone, IconPhoneCall } from '@tabler/icons-react';
import Link from 'next/link';

export default function Home() {
  return (
    <main>
      <Navbar />
      <Hero />

      {/* Services Grid (Mimicking NETS ServicesGrid) */}
      <section className="section-py bg-light">
        <div className="container-nets">
          <MotionRise style={{ marginBottom: '4rem', maxWidth: '600px' }}>
            <div className="overline" style={{ marginBottom: '1rem' }}>The Suite</div>
            <h2 className="text-d4 fw-400">Comprehensive educational infrastructure.</h2>
          </MotionRise>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { id: 'scholars_ng', title: 'ScholarsNG', desc: 'Unified white-label Digital Campus OS orchestrating CampusPRO, ClassroomPRO, ResultsPRO, TutorsPRO & PuzzlePRO.', icon: IconSchool, href: '/scholars_ng', liveUrl: 'https://scholars.ng' },
              { id: 'campuspro', title: 'CampusPRO', desc: '21-module School Operations & ERP System of Record: classes, teachers, students, attendance, bursary, messaging & AI Voice Assistants.', icon: IconBuildingCommunity, href: '/campuspro', liveUrl: 'https://scholars.ng' },
              { id: 'classroompro', title: 'ClassroomPRO', desc: 'Offline-first NERDC Markdown notes, AI storybooks, YouTube video lessons, SRS flashcards, CBT quizzes & AI Voice Tutor.', icon: IconDeviceLaptop, href: '/classroompro', liveUrl: 'https://classroom.resultspro.ng' },
              { id: 'resultspro', title: 'ResultsPRO', desc: 'AI handwritten marksheet OCR, pre-publication result auditor, AI report card remarks, multi-campus intelligence & AI Results Officer.', icon: IconChartBar, href: '/resultspro', liveUrl: 'https://app.resultspro.ng' },
              { id: 'tutorspro', title: 'TutorsPRO', desc: '1-on-1 vetted tutor discovery, session scheduling, live video classroom with interactive whiteboard & tutor payouts.', icon: IconChalkboard, href: '/tutorspro', liveUrl: 'https://tutors.resultspro.ng' },
              { id: 'puzzlepro', title: 'PuzzlePRO', desc: '636 Blockly & coding adventure quests across 6 progressive worlds, synced with CampusPRO class cohorts & XP leaderboards.', icon: IconPuzzle, href: '/puzzlepro', liveUrl: 'https://games.resultspro.ng' },
              { id: 'examspro', title: 'ExamsPRO', desc: 'Gamified CBT preparation for WAEC, NECO, JAMB, and national external examinations.', icon: IconTrophy, href: '/examspro', liveUrl: 'https://exams.resultspro.ng' },
              { id: 'coursespro', title: 'CoursesPRO', desc: 'Curated digital courses and professional certification pathways.', icon: IconCertificate, href: '/coursespro', liveUrl: 'https://courses.resultspro.ng' },
            ].map((cat, i) => (
              <MotionRise key={i} id={cat.id} delay={i * 0.06} className="card p-8 hover:shadow-card-lg transition-shadow flex flex-col justify-between">
                <div>
                  <cat.icon className="w-8 h-8 text-red mb-6" style={{ color: 'var(--color-nets-red)' }} />
                  <h3 className="text-xl fw-600 mb-2">{cat.title}</h3>
                  <p className="text-muted text-sm mb-6">{cat.desc}</p>
                </div>
                <div className="flex items-center justify-between gap-3 pt-2">
                  <Link href={cat.href} className="nav-link text-navy" style={{ color: 'var(--color-nets-navy)' }}>
                    Learn more &rarr;
                  </Link>
                  <a
                    href={cat.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                  >
                    Live App <IconArrowUpRight size={14} />
                  </a>
                </div>
              </MotionRise>
            ))}
          </div>

          {/* Scholars Voice AI Spotlight */}
          <MotionRise delay={0.12} className="mt-10 card p-8 md:p-10 border border-gray-200 bg-white">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl">
                <div className="overline mb-2" style={{ color: 'var(--color-nets-red)' }}>Scholars Voice AI</div>
                <h3 className="text-2xl fw-600 mb-3">AI Assistants for Every School — Operations &amp; Learning.</h3>
                <p className="text-muted text-sm leading-relaxed mb-6">
                  Powered by one shared, NDPC-compliant Voice AI engine with strict multi-tenant isolation, WAT quiet hours, and centralized minute wallets.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="p-4 rounded-sm bg-nets-light border border-gray-100">
                    <div className="flex items-center gap-2 fw-600 text-sm mb-2">
                      <IconPhoneCall className="w-4 h-4" style={{ color: 'var(--color-nets-red)' }} />
                      <span>CampusPRO Voice Staff (PSTN + WebRTC)</span>
                    </div>
                    <p className="text-xs text-muted leading-relaxed">
                      AI Admissions Assistant, Parent Engagement Hotline, Live-Balance Fee Reminders &amp; Internal Staff Briefings.
                    </p>
                  </div>
                  <div className="p-4 rounded-sm bg-nets-light border border-gray-100">
                    <div className="flex items-center gap-2 fw-600 text-sm mb-2">
                      <IconMicrophone className="w-4 h-4" style={{ color: 'var(--color-nets-red)' }} />
                      <span>ClassroomPRO Voice Tutor (WebRTC)</span>
                    </div>
                    <p className="text-xs text-muted leading-relaxed">
                      Guided NERDC concept walkthroughs, oral quiz &amp; flashcard drills, and pronunciation coaching with parental consent.
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
                <Link href="/campuspro#modules" className="btn btn-navy text-center">Explore CampusPRO Voice AI</Link>
                <Link href="/classroompro#features" className="btn btn-outline-navy text-center">Explore AI Voice Tutor</Link>
              </div>
            </div>
          </MotionRise>
        </div>
      </section>

      {/* Why ResultsPRO Suite (Mimicking WhyNETS) */}
      <section className="section-py bg-white border-y border-gray-200">
        <div className="container-nets">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <MotionRise>
              <div className="overline" style={{ marginBottom: '1rem' }}>The Mission</div>
              <h2 className="text-d3 fw-300 mb-6">Prepare Africa for Takeover.</h2>
              <p className="text-body-lg text-muted mb-8">
                From the parent&apos;s seat at the kitchen table, through the teacher&apos;s classroom, the exam hall, the report card, the tutor&apos;s screen, and the principal&apos;s office, we are building an infrastructure to power the needed culture shift.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
                {[
                  { title: 'Zero Processing Time', desc: 'Automate grading & results', icon: IconChartBar },
                  { title: 'Actionable Intelligence', desc: 'AI insights for parents', icon: IconBrain },
                  { title: 'Gamified Learning', desc: 'Engage students effectively', icon: IconTrophy },
                  { title: 'Seamless Collaboration', desc: 'Connect homes and schools', icon: IconUserPlus },
                ].map((item, i) => (
                  <MotionRise key={i} delay={i * 0.08} className="flex gap-4">
                    <div className="w-12 h-12 rounded-sm bg-nets-light flex items-center justify-center shrink-0">
                      <item.icon className="w-6 h-6" style={{ color: 'var(--color-nets-red)' }} />
                    </div>
                    <div>
                      <h4 className="fw-600">{item.title}</h4>
                      <p className="text-sm text-muted">{item.desc}</p>
                    </div>
                  </MotionRise>
                ))}
              </div>
              <Link href="/onboard" className="btn btn-navy">Deploy Infrastructure</Link>
            </MotionRise>
            
            <MotionRise delay={0.15} className="relative">
              <img src="https://res.cloudinary.com/qsdwzejd/image/upload/v1789250607/landing_page/photo13.jpg" alt="School management" className="rounded-sm shadow-card-lg w-full h-[600px] object-cover" />
            </MotionRise>
          </div>
        </div>
      </section>

      {/* CTA Banner (Mimicking CTABanner) */}
      <section className="section-py bg-navy text-white text-center">
        <MotionRise className="container-nets max-w-3xl">
          <h2 className="text-d3 fw-300 mb-6 text-white">Join the Future of African Education</h2>
          <p className="text-body-lg text-muted-light mb-10">
            Start your transformation journey today. Set up your digital campus in minutes.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/onboard" className="btn btn-red btn-lg">Partner With Us</Link>
            <Link href="/contact" className="btn btn-outline-white btn-lg">Contact Sales</Link>
          </div>
        </MotionRise>
      </section>
    </main>
  );
}

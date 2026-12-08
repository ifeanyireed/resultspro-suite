import Link from 'next/link';
import { IconHelp, IconBook, IconMessageCircle, IconArrowRight, IconMail } from '@tabler/icons-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { MotionRise } from '@/components/ScrollRiseProvider';

export const metadata = {
  title: 'Help Center | Scholars.ng — ResultsPro Edu Suite',
  description: 'Get help with ScholarsNG, CampusPRO, ResultsPRO, ClassroomPRO, TutorsPRO, and PuzzlePRO.',
};

export default function SupportPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-light" style={{ background: 'var(--color-nets-light)' }}>
        {/* Hero Section */}
        <section className="bg-navy text-white relative overflow-hidden" style={{ background: 'var(--color-nets-navy-dark)', paddingTop: '12rem', paddingBottom: '7rem' }}>
          <div className="absolute top-0 right-0 w-[50%] h-[100%] bg-amber-600/10 blur-[120px] rounded-full pointer-events-none" />

          <MotionRise className="container-nets relative z-10 text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-sm fw-600 mb-6 backdrop-blur-sm text-amber-300 mx-auto">
              <IconHelp size={16} />
              <span>Help Center</span>
            </div>
            <h1 className="fw-300 tracking-tight" style={{ fontSize: 'clamp(3rem, 5vw, 4.5rem)', lineHeight: 1.1, marginBottom: '1.5rem' }}>
              How can we <span style={{ fontWeight: 700, color: 'white' }}>help you?</span>
            </h1>
            <p className="text-lg text-white/75 max-w-xl mx-auto">
              Reach our school onboarding and technical support team, or explore our platform walkthroughs.
            </p>
          </MotionRise>
        </section>

        {/* Support Categories */}
        <section className="section-py bg-white border-b border-gray-200">
          <div className="container-nets">
            <MotionRise delay={0.1} className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
              <a href="mailto:hello@resultspro.ng" className="p-8 rounded-2xl border border-gray-200 hover:border-blue-500 hover:shadow-card-lg transition-all group block">
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mb-6">
                  <IconMessageCircle size={24} />
                </div>
                <h3 className="text-xl fw-600 text-navy mb-2 flex items-center justify-between">
                  Contact Support
                  <IconArrowRight size={20} className="text-slate-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
                </h3>
                <p className="text-muted mb-4">Email our customer success and school onboarding team directly.</p>
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600">
                  <IconMail size={16} /> hello@resultspro.ng
                </span>
              </a>

              <Link href="/#campuspro-tour" className="p-8 rounded-2xl border border-gray-200 hover:border-emerald-500 hover:shadow-card-lg transition-all group block">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center mb-6">
                  <IconBook size={24} />
                </div>
                <h3 className="text-xl fw-600 text-navy mb-2 flex items-center justify-between">
                  CampusPRO Screen Tour
                  <IconArrowRight size={20} className="text-slate-300 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all" />
                </h3>
                <p className="text-muted">Explore interactive walkthroughs of ScholarsNG, CampusPRO, and specialist apps.</p>
              </Link>
            </MotionRise>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

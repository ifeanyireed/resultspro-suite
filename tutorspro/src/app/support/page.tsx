import Link from 'next/link';
import { IconHelp, IconBook, IconMessageCircle, IconArrowRight } from '@tabler/icons-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { MotionRise } from '@/components/ScrollRiseProvider';

export const metadata = {
  title: 'Help Center | TutorsPRO — ResultsPro Edu Suite',
  description: 'Get help with TutorsPRO tutoring, bookings, live classrooms, and payouts.',
};

export default function SupportPage() {
  return (
    <main className="min-h-screen bg-light flex flex-col" style={{ background: 'var(--color-nets-light)' }}>
      <Navbar />
      <section className="bg-navy text-white text-center relative overflow-hidden" style={{ background: 'var(--color-nets-navy-dark)', paddingTop: '10rem', paddingBottom: '6rem', marginTop: '-72px' }}>
        <div aria-hidden className="absolute inset-0 z-0 opacity-20">
          <img src="/photo08.jpeg" alt="" className="w-full h-full object-cover" />
        </div>
        <div
          aria-hidden
          className="absolute inset-0 z-0"
          style={{
            background: "linear-gradient(105deg, rgba(13,16,96,0.96) 0%, rgba(13,16,96,0.82) 55%, rgba(13,16,96,0.65) 100%)",
          }}
        />
        <div className="container-nets relative z-10">
          <MotionRise className="max-w-3xl mx-auto">
            <div className="overline-dark justify-center" style={{ marginBottom: '1.25rem' }}>Help Center</div>
            <h1 className="fw-300 text-white" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)', lineHeight: 1.1, marginBottom: '1.5rem' }}>
              How Can We <span style={{ fontWeight: 700, color: 'var(--color-nets-red)' }}>Help You?</span>
            </h1>
            <p className="text-body-lg text-white/75">
              Need assistance with tutor bookings, live classroom sessions, or payouts? Reach our team or browse FAQs.
            </p>
          </MotionRise>
        </div>
      </section>

      <section className="section-py bg-white border-b border-gray-200 flex-1">
          <div className="container-nets">
            <MotionRise delay={0.1} className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
              <Link href="/contact" className="p-8 rounded-2xl border border-gray-200 hover:border-blue-500 hover:shadow-card-lg transition-all group block">
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mb-6">
                  <IconMessageCircle size={24} />
                </div>
                <h3 className="text-xl fw-600 text-navy mb-2 flex items-center justify-between">
                  Contact Support
                  <IconArrowRight size={20} className="text-slate-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
                </h3>
                <p className="text-muted">Open a support inquiry or reach out to our customer success team directly.</p>
              </Link>

              <Link href="/faq" className="p-8 rounded-2xl border border-gray-200 hover:border-emerald-500 hover:shadow-card-lg transition-all group block">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center mb-6">
                  <IconBook size={24} />
                </div>
                <h3 className="text-xl fw-600 text-navy mb-2 flex items-center justify-between">
                  Frequently Asked Questions
                  <IconArrowRight size={20} className="text-slate-300 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all" />
                </h3>
                <p className="text-muted">Browse answers on booking tutors, wallet funding, and tutor verification.</p>
              </Link>
            </MotionRise>
          </div>
      </section>
      <Footer />
    </main>
  );
}

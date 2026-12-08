import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { MotionRise } from '@/components/ScrollRiseProvider';

export const metadata = {
  title: 'Terms of Service | TutorsPRO — ResultsPro Edu Suite',
};

export default function TermsOfService() {
  return (
    <main className="min-h-screen bg-light flex flex-col" style={{ background: 'var(--color-nets-light)' }}>
      <Navbar />
      <section className="bg-navy text-white relative overflow-hidden" style={{ background: 'var(--color-nets-navy-dark)', paddingTop: '10rem', paddingBottom: '5rem', marginTop: '-72px' }}>
        <div aria-hidden className="absolute inset-0 z-0 opacity-20">
          <img src="/photo11.jpeg" alt="" className="w-full h-full object-cover" />
        </div>
        <div
          aria-hidden
          className="absolute inset-0 z-0"
          style={{
            background: "linear-gradient(105deg, rgba(13,16,96,0.96) 0%, rgba(13,16,96,0.82) 55%, rgba(13,16,96,0.65) 100%)",
          }}
        />
        <MotionRise className="container-nets relative z-10">
          <div className="overline-dark" style={{ marginBottom: '1.25rem' }}>Legal</div>
          <h1 className="fw-300 text-white tracking-tight" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)', lineHeight: 1.1 }}>
            Terms of <span style={{ fontWeight: 700, color: 'var(--color-nets-red)' }}>Service.</span>
          </h1>
        </MotionRise>
      </section>

      <section className="section-py bg-white border-b border-gray-200 flex-1">
          <MotionRise delay={0.1} className="container-nets max-w-3xl">
            <div className="prose prose-lg text-slate-600">
              <p className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-8">Last updated: December 2026</p>

              <h2 className="text-2xl font-bold text-navy mt-10 mb-4">1. Acceptance of Terms</h2>
              <p className="mb-6 leading-relaxed">
                By accessing and using TutorsPRO (part of the ResultsPro Edu Suite), you accept and agree to be bound by the terms and provision of this agreement.
              </p>

              <h2 className="text-2xl font-bold text-navy mt-10 mb-4">2. Tutoring Sessions &amp; Payments</h2>
              <p className="mb-6 leading-relaxed">
                All tutoring bookings, wallet transactions, and tutor payouts are governed by our platform verification, safeguarding, and session completion policies.
              </p>

              <h2 className="text-2xl font-bold text-navy mt-10 mb-4">3. Safeguarding &amp; Privacy</h2>
              <p className="mb-6 leading-relaxed">
                We enforce strict identity verification and tenant isolation to protect students, parents, and tutors using our live classroom and messaging tools.
              </p>

              <h2 className="text-2xl font-bold text-navy mt-10 mb-4">4. Contact Information</h2>
              <p className="mb-6 leading-relaxed">
                If you have any questions regarding these Terms, please contact us at <a href="mailto:hello@resultspro.ng" className="text-blue-600 hover:underline">hello@resultspro.ng</a>.
              </p>
            </div>
          </MotionRise>
      </section>
      <Footer />
    </main>
  );
}

import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { MotionRise } from '@/components/ScrollRiseProvider';

export const metadata = {
  title: 'Privacy Policy | TutorsPRO — ResultsPro Edu Suite',
};

export default function PrivacyPolicy() {
  return (
    <main className="min-h-screen bg-light flex flex-col" style={{ background: 'var(--color-nets-light)' }}>
      <Navbar />
      <section className="bg-navy text-white relative overflow-hidden" style={{ background: 'var(--color-nets-navy-dark)', paddingTop: '10rem', paddingBottom: '5rem', marginTop: '-72px' }}>
        <div aria-hidden className="absolute inset-0 z-0 opacity-20">
          <img src="/photo10.jpeg" alt="" className="w-full h-full object-cover" />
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
            Privacy <span style={{ fontWeight: 700, color: 'var(--color-nets-red)' }}>Policy.</span>
          </h1>
        </MotionRise>
      </section>

      <section className="section-py bg-white border-b border-gray-200 flex-1">
          <MotionRise delay={0.1} className="container-nets max-w-3xl">
            <div className="prose prose-lg text-slate-600">
              <p className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-8">Last updated: December 2026</p>

              <h2 className="text-2xl font-bold text-navy mt-10 mb-4">1. Information We Collect</h2>
              <p className="mb-6 leading-relaxed">
                At TutorsPRO and ResultsPro, we collect information you provide when creating a student, parent, or tutor account, booking sessions, or communicating with our support team.
              </p>

              <h2 className="text-2xl font-bold text-navy mt-10 mb-4">2. How We Use Your Information</h2>
              <p className="mb-6 leading-relaxed">
                We use your information to match learners with verified tutors, facilitate live lessons, process payments, and send essential booking and security notifications.
              </p>

              <h2 className="text-2xl font-bold text-navy mt-10 mb-4">3. Student Data Protection</h2>
              <p className="mb-6 leading-relaxed">
                Student learning records and parent communications are strictly protected and never sold to third parties under any circumstances.
              </p>

              <h2 className="text-2xl font-bold text-navy mt-10 mb-4">4. Contact Us</h2>
              <p className="mb-6 leading-relaxed">
                If you have any questions about this Privacy Policy, please contact us at <a href="mailto:hello@resultspro.ng" className="text-blue-600 hover:underline">hello@resultspro.ng</a>.
              </p>
            </div>
          </MotionRise>
      </section>
      <Footer />
    </main>
  );
}

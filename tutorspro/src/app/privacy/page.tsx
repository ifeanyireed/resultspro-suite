import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { MotionRise } from '@/components/ScrollRiseProvider';

export const metadata = {
  title: 'Privacy Policy | TutorsPRO — ResultsPro Edu Suite',
};

export default function PrivacyPolicy() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-light" style={{ background: 'var(--color-nets-light)' }}>
        <section className="bg-navy text-white" style={{ background: 'var(--color-nets-navy-dark)', paddingTop: '10rem', paddingBottom: '4rem' }}>
          <MotionRise className="container-nets">
            <h1 className="fw-300 tracking-tight" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)', lineHeight: 1.1 }}>
              Privacy <span style={{ fontWeight: 700, color: 'white' }}>Policy.</span>
            </h1>
          </MotionRise>
        </section>

        <section className="section-py bg-white border-b border-gray-200">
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
      </main>
      <Footer />
    </>
  );
}

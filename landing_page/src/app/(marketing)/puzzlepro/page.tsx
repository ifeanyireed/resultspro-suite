import HeroAnimationWrapper from '@/components/HeroAnimationWrapper';
import { MotionRise } from '@/components/ScrollRiseProvider';
import Link from 'next/link';
import { 
  IconPuzzle, 
  IconCode, 
  IconTrophy, 
  IconBuildingCommunity, 
  IconCheck, 
  IconArrowRight 
} from '@tabler/icons-react';

export const metadata = {
  title: 'PuzzlePRO | 636 Gamified Coding & Robotics Adventures',
  description: 'Master visual logic, HTML, CSS, JavaScript, and Python through 636 gamified coding quests across 6 progressive worlds—with zero-duplication roster sync from CampusPRO.',
};

const FEATURES = [
  {
    icon: IconCode,
    title: '636 Coding & Robotics Quests (Worlds 1–6)',
    desc: 'Take learners from Blockly visual sequences and autonomous loops to HTML, CSS, JavaScript, and Python AI agents across 6 progressive adventure worlds.'
  },
  {
    icon: IconBuildingCommunity,
    title: 'CampusPRO-Synced Cohort World Assignment',
    desc: 'Zero duplicate student or class data entry. School campuses, class cohorts, and ward profiles sync read-only from CampusPRO so educators assign Coding Worlds in one click.'
  },
  {
    icon: IconPuzzle,
    title: 'Interactive Blockly & Code Customizer Studio',
    desc: 'Browser-based visual coding and game physics studio where students program sprites, solve algorithmic mazes, and build shareable STEM portfolios.'
  },
  {
    icon: IconTrophy,
    title: 'School & Multi-Campus XP Leaderboards',
    desc: 'Track algorithmic badges, level completion percentages, and live school XP leaderboards across all synced class cohorts and family portals.'
  },
  {
    icon: IconPuzzle,
    title: 'White-Label iFrame Embed for School Portals',
    desc: 'Embed PuzzlePRO Code Studio inside any school website or LMS with one signed iframe tag, domain origin whitelisting, 8-digit student codes, and ad-free paid school plans.'
  }
];

export default function PuzzleProPage() {
  return (
    <main className="min-h-screen bg-light" style={{ background: 'var(--color-nets-light)' }}>
      {/* Hero Section */}
      <section className="bg-navy text-white relative overflow-hidden" style={{ background: 'var(--color-nets-navy-dark)', paddingTop: '12rem', paddingBottom: '8rem' }}>
        <div className="absolute top-0 right-0 w-[50%] h-[100%] bg-blue-600/10 blur-[120px] rounded-full pointer-events-none" />
        
        <div className="container-nets relative z-10">
          <HeroAnimationWrapper>
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-sm fw-600 mb-6 backdrop-blur-sm text-blue-300">
              <IconPuzzle size={16} />
              <span>ResultsPro PuzzlePRO</span>
            </div>
            <h1 className="fw-300 tracking-tight" style={{ fontSize: 'clamp(3rem, 5vw, 4.5rem)', lineHeight: 1.1, marginBottom: '1.5rem' }}>
              Inspiring the next generation of <span style={{ fontWeight: 700, color: 'white' }}>young coders.</span>
            </h1>
            <p className="text-body-lg text-white/70 mt-6 max-w-2xl">
              Turn screen time into skill time. PuzzlePRO offers 636 coding games for kids in HTML, CSS, JavaScript, and Python, fully equipped with a powerful Educator Portal for schools.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center gap-4 mt-10">
              <Link href="https://games.resultspro.ng/schools" target="_blank" rel="noopener noreferrer" className="btn w-full sm:w-auto" style={{ backgroundColor: 'var(--color-nets-red)', color: '#0D1060', fontWeight: 700, padding: '1rem 2rem', fontSize: '1rem' }}>
                Visit PuzzlePRO
              </Link>
              <Link href="#features" className="btn btn-outline-white w-full sm:w-auto text-center" style={{ padding: '1rem 2rem', fontSize: '1rem' }}>
                Explore Features
              </Link>
            </div>
          </div>
          </HeroAnimationWrapper>
        </div>
      </section>

      {/* Value Prop */}
      <section className="section-py bg-white border-b border-gray-200">
        <div className="container-nets">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
            <MotionRise>
              <h2 className="text-3xl fw-600 text-navy mb-6 leading-tight">
                A complete computer science curriculum in a box.
              </h2>
              <p className="text-muted text-lg mb-8 leading-relaxed">
                We remove the technical hurdles of teaching kids to code. With zero installation required, students jump straight into browser-based learning environments while teachers effortlessly track progress.
              </p>
              <ul className="space-y-4">
                {[
                  'Progressive difficulty scaling',
                  'Support for multiple campuses/hubs',
                  'Frictionless 8-digit access codes',
                  'One-line white-label iFrame embed for school portals & LMS',
                  'Comprehensive XP & milestone tracking'
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <div className="mt-1 bg-green-100 text-green-700 p-1 rounded-full">
                      <IconCheck size={14} />
                    </div>
                    <span className="fw-500 text-navy">{item}</span>
                  </li>
                ))}
              </ul>
            </MotionRise>
            <MotionRise delay={0.15} className="relative h-[500px] w-full rounded-2xl overflow-hidden shadow-2xl bg-orange-50 flex items-center justify-center">
              <IconPuzzle size={120} className="text-orange-200" />
              {/* Optional: <img src="/puzzlepro.jpeg" alt="PuzzlePro" className="absolute inset-0 w-full h-full object-cover" /> */}
            </MotionRise>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="section-py bg-light">
        <div className="container-nets">
          <MotionRise className="text-center max-w-2xl mx-auto mb-16">
            <div className="overline-dark mb-4">Core Capabilities</div>
            <h2 className="text-4xl fw-600 text-navy mb-4 tracking-tight">Gamified STEM education.</h2>
            <p className="text-muted text-lg">Everything you need to successfully launch coding in your school.</p>
          </MotionRise>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {FEATURES.map((feat, i) => (
              <MotionRise key={i} delay={i * 0.08} className="bg-white p-8 rounded-xl shadow-sm border border-gray-200 hover:shadow-card-lg transition-all">
                <div className="w-12 h-12 bg-orange-50 rounded-lg flex items-center justify-center mb-6 text-orange-600">
                  <feat.icon size={24} />
                </div>
                <h3 className="text-xl fw-600 text-navy mb-3">{feat.title}</h3>
                <p className="text-muted leading-relaxed">{feat.desc}</p>
              </MotionRise>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-navy text-white relative overflow-hidden" style={{ background: 'var(--color-nets-navy-dark)' }}>
        <MotionRise className="container-nets relative z-10 text-center max-w-3xl mx-auto">
          <h2 className="text-4xl fw-600 mb-6">Ready to empower your students?</h2>
          <p className="text-xl text-white/70 mb-10">Discover why schools trust PuzzlePRO to deliver engaging coding curriculum.</p>
          <Link href="https://games.resultspro.ng/schools" target="_blank" rel="noopener noreferrer" className="btn inline-flex items-center gap-2" style={{ backgroundColor: 'var(--color-nets-red)', color: '#0D1060', fontWeight: 700, padding: '1rem 2.5rem', fontSize: '1.125rem' }}>
            Learn More on PuzzlePRO <IconArrowRight size={20} />
          </Link>
        </MotionRise>
      </section>
    </main>
  );
}

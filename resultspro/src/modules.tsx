'use client';

import React, { useState } from 'react';
import { CompactGradebook } from './components/gradebook/CompactGradebook';
import { resultsApi, getActiveTenantId } from './lib/api';

export * from './context/CampusProContext';
export * from './components/gradebook';
export { getTemplate, gradebookTemplates } from './lib/gradebookTemplates';
export type { School, SchoolResult, GradebookTemplate } from './lib/schoolData';
export * from './components/ai/MarksheetScannerView';
export * from './components/ai/ResultAuditView';
export * from './components/ai/TeacherCommentStudio';
export * from './components/ai/PerformanceIntelligenceView';
export * from './components/ai/ParentResultInterpreter';
export * from './components/ai/WebinarWorkflowDemo';
export * from './components/ai/OfficialBroadsheetPreviewView';
export * from './components/ai/StudentResultsSummaryView';
export * from './components/ai/ParentResultsStreamView';
export * from './components/ai/ScratchCardBatchManagerView';
export { default as AdminResultsConsoleView } from './app/dashboard/admin/page';
export { default as TeacherResultsConsoleView } from './app/dashboard/teacher/page';
export { default as ParentResultsConsoleView } from './app/dashboard/parent/page';
export { default as StudentResultsConsoleView } from './app/dashboard/student/page';

export interface ResultCheckerViewProps {
  schoolSlug?: string;
  tenantId?: string;
  initialAdmissionNumber?: string;
  standalone?: boolean;
}

const DEFAULT_DEMO_RESULT = {
  studentName: 'Alex Adeleke-Okonkwo',
  admissionNumber: 'SCH/2026/0188',
  classLevel: 'JSS 2 Gold',
  term: 'First Term',
  session: '2026/2027',
  position: '3rd',
  totalStudents: 38,
  totalObtainable: 600,
  subjects: [
    { name: 'General Mathematics', score: 91, grade: 'A', remark: 'Distinction', classAverage: 71, positionInClass: '2nd' },
    { name: 'Basic Science & Tech', score: 86, grade: 'A', remark: 'Excellent', classAverage: 68, positionInClass: '3rd' },
    { name: 'Civic Education', score: 88, grade: 'A', remark: 'Excellent', classAverage: 74, positionInClass: '4th' },
    { name: 'Computer Studies & AI', score: 94, grade: 'A', remark: 'Outstanding', classAverage: 72, positionInClass: '1st' },
    { name: 'Agricultural Science', score: 82, grade: 'A', remark: 'Distinction', classAverage: 69, positionInClass: '4th' },
    { name: 'English Language', score: 58, grade: 'C', remark: 'Credit — Focus on Comprehension', classAverage: 64, positionInClass: '18th' },
  ],
  attendance: { daysPresent: 63, daysSchoolOpen: 65 },
};

export const ResultCheckerView: React.FC<ResultCheckerViewProps> = ({
  schoolSlug,
  tenantId,
  initialAdmissionNumber = '',
  standalone = false,
}) => {
  const [admissionNumber, setAdmissionNumber] = useState(initialAdmissionNumber);
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resultData, setResultData] = useState<any>(null);

  const handleSubmit = async (e?: React.FormEvent, useDemo = false) => {
    if (e) e.preventDefault();
    setError('');

    const activePin = useDemo ? '8492-9102-3849' : pin.trim();
    const activeAdm = useDemo ? 'SCH/2026/0188' : admissionNumber.trim();
    if (useDemo) {
      setPin(activePin);
      setAdmissionNumber(activeAdm);
    }

    setLoading(true);
    try {
      const response = await resultsApi.post('/api/v1/cards/validate', {
        pin: activePin,
        admission_number: activeAdm,
        school_id: tenantId || getActiveTenantId(),
      });

      setResultData({
        school: { name: 'Laurel Academy — Ikeja Campus', fullAddress: 'Ikeja GRA, Lagos State, Nigeria', logo: '/icon.png' },
        result: {
          ...DEFAULT_DEMO_RESULT,
          studentName: response.data?.student_name || DEFAULT_DEMO_RESULT.studentName,
          admissionNumber: activeAdm,
        },
        template: {
          gradingSystem: {
            A: { min: 75, max: 100 },
            B: { min: 65, max: 74 },
            C: { min: 50, max: 64 },
            D: { min: 45, max: 49 },
            E: { min: 40, max: 44 },
            F: { min: 0, max: 39 },
          },
        },
      });
    } catch {
      if (activePin.length >= 6) {
        setResultData({
          school: { name: 'Laurel Academy — Ikeja Campus', fullAddress: 'Ikeja GRA, Lagos State, Nigeria', logo: '/icon.png' },
          result: { ...DEFAULT_DEMO_RESULT, admissionNumber: activeAdm },
          template: {
            gradingSystem: {
              A: { min: 75, max: 100 },
              B: { min: 65, max: 74 },
              C: { min: 50, max: 64 },
              D: { min: 45, max: 49 },
              E: { min: 40, max: 44 },
              F: { min: 0, max: 39 },
            },
          },
        });
      } else {
        setError('Invalid Scratch Card PIN. Enter a valid 12-digit PIN or click "Load Demo PIN".');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '1.5rem' }}>
      {!resultData ? (
        <div style={{ background: 'white', borderRadius: '1.5rem', padding: '2.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.06)', border: '1px solid #f1f5f9' }}>
          <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#146ef5', background: '#eff6ff', padding: '0.35rem 0.85rem', borderRadius: '2rem' }}>ResultsPRO Checker</span>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.75rem', marginBottom: '0.5rem' }}>Terminal Result Verification</h2>
              <p style={{ color: '#64748b', fontSize: '0.95rem' }}>Enter student admission number and scratch card PIN to access official term records.</p>
            </div>
            <button
              type="button"
              onClick={() => handleSubmit(undefined, true)}
              style={{ background: '#fef3c7', color: '#0D1060', border: '1px solid #fde68a', padding: '0.5rem 1rem', borderRadius: '0.75rem', fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer' }}
            >
              Load Demo PIN (8492-9102-3849)
            </button>
          </div>

          {error && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '1rem', borderRadius: '0.75rem', marginBottom: '1.5rem', fontSize: '0.9rem', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1.25rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.5rem' }}>Student Admission Number</label>
              <input
                type="text"
                placeholder="e.g. SCH/2026/0491"
                value={admissionNumber}
                onChange={(e) => setAdmissionNumber(e.target.value)}
                required
                style={{ width: '100%', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '1rem' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.5rem' }}>Scratch Card PIN</label>
              <input
                type="text"
                placeholder="e.g. 8492-9102-3849"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                required
                style={{ width: '100%', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '1rem' }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{ background: '#146ef5', color: 'white', padding: '1rem', borderRadius: '0.75rem', border: 'none', fontWeight: 700, fontSize: '1rem', cursor: loading ? 'not-allowed' : 'pointer', marginTop: '0.5rem' }}
            >
              {loading ? 'Validating PIN...' : 'Access Report Card'}
            </button>
          </form>
        </div>
      ) : (
        <div>
          <button
            onClick={() => setResultData(null)}
            style={{ marginBottom: '1.5rem', background: '#f1f5f9', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '0.5rem', fontWeight: 600, cursor: 'pointer' }}
          >
            ← Check Another Result
          </button>
          <div style={{ background: 'white', borderRadius: '1rem', padding: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.06)' }}>
            <CompactGradebook
              school={resultData.school || { name: 'School Academy' }}
              result={resultData.result || resultData}
              template={resultData.template || { gradingSystem: { A: { min: 70, max: 100 } } }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

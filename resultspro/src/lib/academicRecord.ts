// Derives student academic records from the CampusPRO official score ledger
// (GET /api/v1/campus/exam-scores/official). Nothing here is hardcoded or mocked:
// every number is computed from ledger rows returned by the API.
import type { CampusOfficialScoreRecord } from "@/context/CampusProContext";

export interface SubjectResultRow {
  name: string;
  ca_1: number;
  ca_2: number;
  exam: number;
  score: number; // total out of max
  maxObtainable: number;
  grade: string;
  remark: string;
  remarks: string;
  classAverage: number;
  positionInClass: string;
  source: string;
}

export interface StudentAcademicRecord {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  subjects: SubjectResultRow[];
  totalScore: number;
  totalObtainable: number;
  average: number;
  position: string; // e.g. "3rd"
  classSize: number;
  distinctions: number;
}

export function gradeFor(total: number): { grade: string; remark: string } {
  if (total >= 75) return { grade: "A1", remark: "Excellent" };
  if (total >= 70) return { grade: "B2", remark: "Very Good" };
  if (total >= 65) return { grade: "B3", remark: "Good" };
  if (total >= 60) return { grade: "C4", remark: "Credit" };
  if (total >= 55) return { grade: "C5", remark: "Credit" };
  if (total >= 50) return { grade: "C6", remark: "Credit" };
  if (total >= 45) return { grade: "D7", remark: "Pass" };
  if (total >= 40) return { grade: "E8", remark: "Pass" };
  return { grade: "F9", remark: "Fail" };
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

interface Aggregate {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  // subject -> component -> {score,max}
  subjects: Map<string, { ca1: number; ca2: number; exam: number; max: number; source: string }>;
}

function aggregate(scores: CampusOfficialScoreRecord[]): Aggregate[] {
  const byStudent = new Map<string, Aggregate>();
  for (const r of scores) {
    let agg = byStudent.get(r.student_id);
    if (!agg) {
      agg = {
        studentId: r.student_id,
        studentName: r.student_name,
        admissionNumber: r.admission_number,
        className: r.class_name,
        subjects: new Map(),
      };
      byStudent.set(r.student_id, agg);
    }
    let sub = agg.subjects.get(r.subject_name);
    if (!sub) {
      sub = { ca1: 0, ca2: 0, exam: 0, max: 0, source: r.source_system };
      agg.subjects.set(r.subject_name, sub);
    }
    const code = (r.component_code || "").toUpperCase();
    if (code === "CA1") sub.ca1 = r.score;
    else if (code === "CA2") sub.ca2 = r.score;
    else if (code === "EXAM") sub.exam = r.score;
    sub.max += r.max_obtainable;
  }
  return Array.from(byStudent.values());
}

function totalOf(sub: { ca1: number; ca2: number; exam: number }) {
  return sub.ca1 + sub.ca2 + sub.exam;
}

/** Build the full academic record for a single student, ranked against their class. */
export function buildStudentRecord(
  scores: CampusOfficialScoreRecord[],
  studentId: string
): StudentAcademicRecord | null {
  const all = aggregate(scores);
  const me = all.find((a) => a.studentId === studentId);
  if (!me) return null;

  const classmates = all.filter((a) => a.className === me.className);

  const subjects: SubjectResultRow[] = Array.from(me.subjects.entries()).map(([name, s]) => {
    const total = totalOf(s);
    const cohort = classmates
      .map((c) => c.subjects.get(name))
      .filter((x): x is NonNullable<typeof x> => !!x)
      .map(totalOf);
    const rank = cohort.filter((t) => t > total).length + 1;
    const classAverage = cohort.length ? Math.round(cohort.reduce((a, b) => a + b, 0) / cohort.length) : total;
    const { grade, remark } = gradeFor(total);
    return {
      name,
      ca_1: s.ca1,
      ca_2: s.ca2,
      exam: s.exam,
      score: total,
      maxObtainable: s.max,
      grade,
      remark,
      remarks: remark,
      classAverage,
      positionInClass: ordinal(rank),
      source: s.source,
    };
  });

  const avgOf = (a: Aggregate) => {
    const vals = Array.from(a.subjects.values()).map(totalOf);
    return vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : 0;
  };
  const myAvg = avgOf(me);
  const position = classmates.filter((c) => avgOf(c) > myAvg).length + 1;
  const totalScore = subjects.reduce((acc, s) => acc + s.score, 0);

  return {
    studentId: me.studentId,
    studentName: me.studentName,
    admissionNumber: me.admissionNumber,
    className: me.className,
    subjects,
    totalScore,
    totalObtainable: subjects.reduce((acc, s) => acc + (s.maxObtainable || 100), 0),
    average: Number(myAvg.toFixed(1)),
    position: ordinal(position),
    classSize: classmates.length,
    distinctions: subjects.filter((s) => s.score >= 70).length,
  };
}

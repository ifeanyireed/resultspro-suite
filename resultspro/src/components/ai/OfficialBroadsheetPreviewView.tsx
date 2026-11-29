"use client";

import React, { useState, useMemo } from "react";
import {
  PrinterIcon,
  BuildingLibraryIcon,
  UserCircleIcon,
  AcademicCapIcon,
  CheckBadgeIcon,
} from "@heroicons/react/24/outline";
import { useCampusProContext } from "../../context/CampusProContext";
import { CompactGradebook } from "../gradebook/CompactGradebook";

export const OfficialBroadsheetPreviewView: React.FC<{ roleScope?: "ADMIN" | "TEACHER" | "PARENT" | "STUDENT" }> = ({
  roleScope = "ADMIN",
}) => {
  const {
    schoolName,
    schoolMotto,
    branches,
    students,
    subjects,
    activeSession,
    activeTerm,
    parentProfile,
  } = useCampusProContext();

  const [selectedCampus, setSelectedCampus] = useState<string>("");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");

  const campusOptions = useMemo(
    () =>
      branches.length > 0
        ? branches.map((b) => b.name)
        : ["Laurel Academy — Ikeja Campus", "Laurel Academy — Lekki Campus", "Laurel Academy — Abuja Campus"],
    [branches]
  );

  const activeCampusName = selectedCampus || campusOptions[0];

  const studentRoster = useMemo(() => {
    if ((roleScope === "PARENT" || roleScope === "STUDENT") && parentProfile.wards.length > 0) {
      return parentProfile.wards.map((w) => ({
        id: w.student_id || w.id,
        name: w.name,
        admissionNumber: w.admission_number,
        className: `${w.class_name} ${w.arm_name}`.trim(),
        gender: w.gender === "F" ? "Female" : "Male",
        attendanceRate: w.attendance_rate || 97,
      }));
    }
    if (students.length > 0) {
      return students.slice(0, 12).map((s) => ({
        id: s.student_id || s.id,
        name: s.student_name,
        admissionNumber: s.admission_number,
        className: `${s.class_name} ${s.arm_name || ""}`.trim(),
        gender: s.gender === "F" ? "Female" : "Male",
        attendanceRate: 96,
      }));
    }
    return [
      {
        id: "stu-0188",
        name: "Alex Adeleke-Okonkwo",
        admissionNumber: "SCH/2026/0188",
        className: "JSS 2 Gold",
        gender: "Male",
        attendanceRate: 97,
      },
      {
        id: "stu-0142",
        name: "Chidinma Adeleke",
        admissionNumber: "LAU/IKJ/2026/014",
        className: "JSS 2 Gold",
        gender: "Female",
        attendanceRate: 98,
      },
      {
        id: "stu-0195",
        name: "Ibrahim Danjuma",
        admissionNumber: "LAU/ABJ/2026/029",
        className: "SS 1 Science",
        gender: "Male",
        attendanceRate: 95,
      },
    ];
  }, [roleScope, parentProfile.wards, students]);

  const activeStudent = useMemo(
    () => studentRoster.find((s) => s.id === selectedStudentId) || studentRoster[0],
    [studentRoster, selectedStudentId]
  );

  const subjectRows = useMemo(() => {
    const baseSubjects =
      subjects.length >= 5
        ? subjects.slice(0, 8).map((s) => s.title)
        : [
            "General Mathematics",
            "English Language",
            "Basic Science & Tech",
            "Computer Studies & AI",
            "Civic Education",
            "Agricultural Science",
            "Business Studies",
            "French Language",
          ];

    const seedScores = [
      { ca1: 19, ca2: 18, exam: 54, avg: 71, pos: "2nd" },
      { ca1: 16, ca2: 17, exam: 51, avg: 68, pos: "4th" },
      { ca1: 18, ca2: 17, exam: 51, avg: 69, pos: "3rd" },
      { ca1: 20, ca2: 19, exam: 55, avg: 73, pos: "1st" },
      { ca1: 18, ca2: 18, exam: 52, avg: 74, pos: "3rd" },
      { ca1: 17, ca2: 16, exam: 49, avg: 67, pos: "5th" },
      { ca1: 16, ca2: 16, exam: 47, avg: 65, pos: "6th" },
      { ca1: 15, ca2: 15, exam: 44, avg: 63, pos: "7th" },
    ];

    return baseSubjects.map((name, idx) => {
      const sc = seedScores[idx % seedScores.length];
      const total = sc.ca1 + sc.ca2 + sc.exam;
      const grade = total >= 75 ? "A1" : total >= 70 ? "B2" : total >= 65 ? "B3" : total >= 50 ? "C4" : "D7";
      const remark = total >= 75 ? "Distinction" : total >= 70 ? "Very Good" : total >= 65 ? "Good" : "Credit";
      return {
        name,
        ca_1: sc.ca1,
        ca_2: sc.ca2,
        exam: sc.exam,
        score: total,
        grade,
        remark,
        remarks: remark,
        classAverage: sc.avg,
        positionInClass: sc.pos,
      };
    });
  }, [subjects]);

  const schoolObj = {
    id: "campuspro-tenant",
    name: `${schoolName.toUpperCase()} (${activeCampusName.toUpperCase()})`,
    fullAddress: "CampusPRO Verified Multi-Campus Academic Ledger · Nigeria",
    contactPhone: "+234 803 400 9100",
    contactPhone2: "+234 809 555 0199",
    contactEmail: "registry@resultspro.ng",
    contactEmail2: "academic@scholars.ng",
    logo: "/icon.png",
    motto: schoolMotto,
  };

  const resultObj = {
    id: `eot-${activeStudent.id}`,
    schoolId: "campuspro-tenant",
    studentId: activeStudent.id,
    studentName: activeStudent.name,
    admissionNumber: activeStudent.admissionNumber,
    classLevel: activeStudent.className,
    term: activeTerm,
    session: activeSession,
    sex: activeStudent.gender,
    age: 13,
    dateOfBirth: "14 May 2013",
    height: "156 cm",
    weight: "46 kg",
    favouriteColor: "Navy Blue",
    position: "2nd",
    totalStudents: 38,
    totalObtainable: subjectRows.length * 100,
    overallRemark: "Distinction — Promoted on Merit",
    examComponents: [
      { name: "CA 1", score: 20 },
      { name: "CA 2", score: 20 },
      { name: "Exam", score: 60 },
    ],
    subjects: subjectRows,
    attendance: {
      daysPresent: 63,
      daysSchoolOpen: 65,
    },
    affectiveDomain: {
      Punctuality: 5,
      Neatness: 5,
      Politeness: 5,
      Honesty: 5,
      "Leadership & Teamwork": 4,
    },
    psychomotorDomain: {
      "Handwriting & Clarity": 4,
      "Laboratory Practical": 5,
      "Coding & Digital Fluency": 5,
      "Sports & Athletics": 4,
    },
    classTeacherComments: `${activeStudent.name} has demonstrated consistent mastery across core subjects this term, with approved Continuous Assessment scores synced from ClassroomPRO and verified exam scores in CampusPRO.`,
    principalComments: `An exemplary terminal record (${activeTerm}, ${activeSession}). Keep up the strong academic discipline.`,
    staffInfo: {
      classTeacherName: "Engr. David Adeleke (Form Teacher)",
      principalName: "Dr. Olufemi Adeleke (Principal)",
    },
  };

  const templateObj = {
    id: "standard-nigerian",
    name: "Standard Nigerian Terminal Broadsheet",
    gradingSystem: {
      A1: { min: 75, max: 100 },
      B2: { min: 70, max: 74 },
      B3: { min: 65, max: 69 },
      C4: { min: 60, max: 64 },
      C5: { min: 55, max: 59 },
      C6: { min: 50, max: 54 },
      D7: { min: 45, max: 49 },
      E8: { min: 40, max: 44 },
      F9: { min: 0, max: 39 },
    },
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-2xl font-extrabold text-gray-900">
            Report Card &amp; Broadsheet
          </h3>
          <p className="text-sm text-gray-500 mt-0.5">
            {activeTerm} · {activeSession}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
            <BuildingLibraryIcon className="w-4 h-4 text-gray-500" />
            <select
              value={activeCampusName}
              onChange={(e) => setSelectedCampus(e.target.value)}
              className="bg-transparent text-xs font-bold text-gray-800 focus:outline-none"
            >
              {campusOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
            <UserCircleIcon className="w-4 h-4 text-gray-500" />
            <select
              value={activeStudent.id}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="bg-transparent text-xs font-bold text-gray-800 focus:outline-none"
            >
              {studentRoster.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.admissionNumber})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl bg-[#146ef5] text-white text-xs font-extrabold flex items-center gap-2 hover:bg-[#105bd1] transition-colors cursor-pointer"
          >
            <PrinterIcon className="w-4 h-4" />
            Print Official Broadsheet
          </button>
        </div>
      </div>

      {/* Broadsheet Sheet */}
      <div className="bg-gray-50 rounded-3xl p-6 md:p-10 border border-gray-200 overflow-x-auto flex justify-center">
        <div className="bg-white shadow-xl rounded-2xl p-6 border border-gray-100">
          <CompactGradebook
            school={schoolObj as any}
            result={resultObj as any}
            template={templateObj as any}
            previewMode
          />
        </div>
      </div>
    </div>
  );
};

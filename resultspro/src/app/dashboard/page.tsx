"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { MarksheetScannerView } from "@/components/ai/MarksheetScannerView";
import { ResultAuditView } from "@/components/ai/ResultAuditView";
import { TeacherCommentStudio } from "@/components/ai/TeacherCommentStudio";
import { PerformanceIntelligenceView } from "@/components/ai/PerformanceIntelligenceView";
import { ParentResultInterpreter } from "@/components/ai/ParentResultInterpreter";
import { WebinarWorkflowDemo } from "@/components/ai/WebinarWorkflowDemo";
import { StudentResultsSummaryView } from "@/components/ai/StudentResultsSummaryView";

function ResultsProDashboardHomeContent() {
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");

  if (tab === "intelligence") return <PerformanceIntelligenceView />;
  if (tab === "ocr") return <MarksheetScannerView />;
  if (tab === "audit") return <ResultAuditView />;
  if (tab === "comments") return <TeacherCommentStudio />;
  if (tab === "parent") return <ParentResultInterpreter />;
  if (tab === "webinar") return <WebinarWorkflowDemo />;

  return <StudentResultsSummaryView />;
}

export default function ResultsProDashboardHome() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-gray-500">Loading...</div>}>
      <ResultsProDashboardHomeContent />
    </Suspense>
  );
}

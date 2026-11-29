'use client';

import React from 'react';
import {
  ChartBarIcon,
  DocumentTextIcon,
  CheckBadgeIcon,
  CameraIcon,
  ShieldExclamationIcon,
  SparklesIcon,
  PlayCircleIcon,
  TicketIcon,
} from '@heroicons/react/24/outline';
import { SpecialistAppContainer, AppSubtab } from '@/components/SpecialistAppContainer';
import {
  ResultCheckerView,
  MarksheetScannerView,
  ResultAuditView,
  TeacherCommentStudio,
  PerformanceIntelligenceView,
  WebinarWorkflowDemo,
  OfficialBroadsheetPreviewView,
  ScratchCardBatchManagerView,
} from '@resultspro/modules';
import { MotionRise } from '@/components/ScrollRiseProvider';

export default function AdminResultsHub() {
  const tabs: AppSubtab[] = [
    {
      id: 'intelligence',
      label: 'Overview',
      icon: ChartBarIcon,
      component: PerformanceIntelligenceView,
    },
    {
      id: 'marksheet-ocr',
      label: 'Marksheet OCR',
      icon: CameraIcon,
      component: MarksheetScannerView,
    },
    {
      id: 'audit',
      label: 'Result Audit',
      icon: ShieldExclamationIcon,
      component: ResultAuditView,
    },
    {
      id: 'comments',
      label: 'AI Remarks',
      icon: SparklesIcon,
      component: TeacherCommentStudio,
    },
    {
      id: 'broadsheet',
      label: 'Broadsheets',
      icon: DocumentTextIcon,
      component: OfficialBroadsheetPreviewView,
    },
    {
      id: 'scratch-batches',
      label: 'Scratch Cards',
      icon: TicketIcon,
      component: ScratchCardBatchManagerView,
    },
    {
      id: 'validator',
      label: 'PIN Checker',
      icon: CheckBadgeIcon,
      component: ResultCheckerView,
    },
  ];

  return (
    <MotionRise>
      <SpecialistAppContainer
        appTitle="ResultsPRO Hub"
        appSubtitle="School result processing, marksheet OCR, result auditing, and broadsheets."
        appBadge="ResultsPRO"
        accentColor="#146ef5"
        tabs={tabs}
        defaultTabId="intelligence"
      />
    </MotionRise>
  );
}

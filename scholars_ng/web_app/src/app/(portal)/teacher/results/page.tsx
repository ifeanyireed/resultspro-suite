'use client';

import React from 'react';
import {
  CameraIcon,
  ShieldExclamationIcon,
  SparklesIcon,
  DocumentTextIcon,
  PlayCircleIcon,
} from '@heroicons/react/24/outline';
import { SpecialistAppContainer, AppSubtab } from '@/components/SpecialistAppContainer';
import {
  MarksheetScannerView,
  ResultAuditView,
  TeacherCommentStudio,
  OfficialBroadsheetPreviewView,
  WebinarWorkflowDemo,
} from '@resultspro/modules';
import { MotionRise } from '@/components/ScrollRiseProvider';

export default function TeacherResultsHub() {
  const tabs: AppSubtab[] = [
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
  ];

  return (
    <MotionRise>
      <SpecialistAppContainer
        appTitle="ResultsPRO Hub"
        appSubtitle="Scan marksheets, audit scores, generate remarks, and print class broadsheets."
        appBadge="ResultsPRO"
        accentColor="#146ef5"
        tabs={tabs}
        defaultTabId="marksheet-ocr"
      />
    </MotionRise>
  );
}

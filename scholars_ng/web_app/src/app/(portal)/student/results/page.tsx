'use client';

import React from 'react';
import {
  Award01Icon,
  AnalyticsUpIcon,
  DocumentValidationIcon,
  File01Icon,
} from 'hugeicons-react';
import { SpecialistAppContainer, AppSubtab } from '@/components/SpecialistAppContainer';
import {
  ResultCheckerView,
  ParentResultInterpreter,
  StudentResultsSummaryView,
  OfficialBroadsheetPreviewView,
} from '@resultspro/modules';
import { MotionRise } from '@/components/ScrollRiseProvider';

export default function StudentResultsHub() {
  const tabs: AppSubtab[] = [
    {
      id: 'summary',
      label: 'Overview',
      icon: AnalyticsUpIcon,
      component: StudentResultsSummaryView,
    },
    {
      id: 'ai-coach',
      label: 'AI Coach',
      icon: Award01Icon,
      component: ParentResultInterpreter,
    },
    {
      id: 'report-card',
      label: 'Report Card',
      icon: File01Icon,
      component: OfficialBroadsheetPreviewView,
    },
    {
      id: 'checker',
      label: 'PIN Checker',
      icon: DocumentValidationIcon,
      component: ResultCheckerView,
    },
  ];

  return (
    <MotionRise>
      <SpecialistAppContainer
        appTitle="ResultsPRO Hub"
        appSubtitle="Term results, AI revision recommendations, and official report cards."
        appBadge="ResultsPRO"
        accentColor="#146ef5"
        tabs={tabs}
        defaultTabId="summary"
      />
    </MotionRise>
  );
}

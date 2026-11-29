'use client';

import React from 'react';
import { AnalyticsUpIcon, File01Icon, DocumentValidationIcon } from 'hugeicons-react';
import { SpecialistAppContainer, AppSubtab } from '@/components/SpecialistAppContainer';
import {
  ResultCheckerView,
  ParentResultInterpreter,
  ParentResultsStreamView,
  OfficialBroadsheetPreviewView,
} from '@resultspro/modules';
import { MotionRise } from '@/components/ScrollRiseProvider';

export default function ParentResultsHub() {
  const tabs: AppSubtab[] = [
    {
      id: 'ai-interpreter',
      label: 'AI Summary',
      icon: AnalyticsUpIcon,
      component: ParentResultInterpreter,
    },
    {
      id: 'assessments',
      label: 'Ward Standing',
      icon: AnalyticsUpIcon,
      component: ParentResultsStreamView,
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
        appSubtitle="Ward progress explanations, term assessments, and official report cards."
        appBadge="ResultsPRO"
        accentColor="#146ef5"
        tabs={tabs}
        defaultTabId="ai-interpreter"
      />
    </MotionRise>
  );
}

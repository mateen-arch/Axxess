import React from 'react';
import { useHealthcare } from '../../context/HealthcareContext';
import { Sidebar } from '../layout/Sidebar';
import { TopHeader } from '../layout/TopHeader';
import { BentoGrid } from '../dashboard/BentoGrid';
import { PatientChartsView } from '../patients/PatientChartsView';
import { ScheduleView } from '../schedule/ScheduleView';
import { IntakeView } from '../intake/IntakeView';
import { ReportCenterView } from '../reports/ReportCenterView';
import { ConnectAndPlannerSuite } from '../connect/ConnectAndPlannerSuite';

export const CareOrbitCentralApp: React.FC = () => {
  const { activeNavTab, organization } = useHealthcare();

  const renderActiveView = () => {
    switch (activeNavTab) {
      case 'dashboard':
        return <BentoGrid />;
      case 'patients':
        return <PatientChartsView />;
      case 'schedule':
        return <ScheduleView />;
      case 'intake':
        return <IntakeView />;
      case 'messages':
      case 'connect':
      case 'planner':
        return <ConnectAndPlannerSuite />;
      case 'reports':
        return <ReportCenterView />;
      default:
        return <BentoGrid />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-pearl-100 dark:bg-charcoal-900 text-slate-900 dark:text-slate-100 font-sans transition-colors">
      {/* 1. Left Modern Navigation Sidebar */}
      <Sidebar />

      {/* 2. Main Work Area */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative">
        {/* Top Header Bar */}
        <TopHeader />

        {/* Dynamic View Body */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden content-body">
          {renderActiveView()}

        </main>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { useHealthcare } from '../../context/HealthcareContext';
import { TopHeader } from '../layout/TopHeader';
import { ModuleNavbar, type ModuleNavItem } from '../layout/ModuleNavbar';
import { BentoGrid } from '../dashboard/BentoGrid';
import { PatientChartsView } from '../patients/PatientChartsView';
import { ScheduleView } from '../schedule/ScheduleView';
import { IntakeView } from '../intake/IntakeView';
import { ReportCenterView } from '../reports/ReportCenterView';
import { ConnectAndPlannerSuite } from '../connect/ConnectAndPlannerSuite';
import { AgencyAdministrationView } from '../central/AgencyAdministrationView';
import { SupportTicketsView } from '../central/SupportTicketsView';
import { BookDemoModal } from '../portal/DemoRequestPage';

export const CareOrbitCentralApp: React.FC = () => {
  const { activeNavTab, setActiveNavTab, organization, authUser, inquiries, referrals, census, setCurrentWebsite, setHomeHealthTab } = useHealthcare();
  const [demoModalOpen, setDemoModalOpen] = useState(false);

  const navGroups: ModuleNavItem[] = [
    { id: 'dashboard', label: 'My Dashboard' },
    { id: 'intake', label: 'Central Intake', badge: (inquiries.length + referrals.length) > 0 ? `${inquiries.length + referrals.length}` : undefined },
    { id: 'schedule', label: 'Schedule Center' },
    { id: 'patients', label: 'Patient Charts', badge: `${census.total}` },
    { id: 'reports', label: 'Reports & Census' },
    { id: 'support-tickets', label: 'Support Tickets' },
    ...(['admin', 'agency_admin', 'administrator'].includes((authUser?.role || '').toLowerCase())
      ? [{ id: 'agency-admin', label: 'Agency Administration' }]
      : []),
  ];

  const renderActiveView = () => {
    switch (activeNavTab) {
      case 'dashboard':
        return <BentoGrid />;
      case 'patients':
        return <PatientChartsView onNewPatient={() => { setHomeHealthTab('create-patient'); setCurrentWebsite('home_health'); }} />;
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
      case 'agency-admin':
        return <AgencyAdministrationView />;
      case 'support-tickets':
        return <SupportTicketsView />;
      default:
        return <BentoGrid />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-pearl-100 dark:bg-charcoal-900 text-slate-900 dark:text-slate-100 font-sans transition-colors">
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative">
        {/* Top Header Bar */}
        <TopHeader showMenuButton={false} />

        <ModuleNavbar groups={navGroups} current={activeNavTab} onSelect={setActiveNavTab} />

        {/* Dynamic View Body */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden content-body">
          {renderActiveView()}

          {/* Modern Enterprise Status Footer */}
          <footer className="app-footer no-print print:hidden mt-auto py-3.5 px-4 sm:px-8 flex flex-col md:flex-row items-center justify-between gap-2 text-[11px] text-center md:text-left transition-colors">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 sm:gap-3">
              <span className="font-extrabold text-slate-800 dark:text-slate-200">CareOrbit Central Healthcare</span>
              <span className="hidden sm:inline">•</span>
              <span>Release Version: {organization.releaseVersion}</span>
              <span className="hidden sm:inline">•</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Environment: {organization.environment}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 font-medium text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => setDemoModalOpen(true)}
                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 font-bold transition cursor-pointer"
              >
                Book a Demo
              </button>
              <span>Built with pride for {organization.name} • Dallas, Texas</span>
            </div>
          </footer>
        </main>
      </div>
      <BookDemoModal isOpen={demoModalOpen} onClose={() => setDemoModalOpen(false)} />
    </div>
  );
};

import React, { useState, useEffect } from 'react';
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
  const isAgencyAdmin = Boolean(
    authUser?.isSuperAdmin ||
      ['admin', 'agency_admin', 'administrator'].includes((authUser?.role || '').toLowerCase())
  );

  useEffect(() => {
    if (activeNavTab === 'agency-admin' && !isAgencyAdmin) {
      setActiveNavTab('dashboard');
    }
  }, [activeNavTab, isAgencyAdmin, setActiveNavTab]);

  const navGroups: ModuleNavItem[] = [
    {
      id: 'home',
      label: 'Home',
      children: [{ id: 'dashboard', label: 'My Dashboard' }],
    },
    {
      id: 'intake',
      label: 'Central Intake',
      badge: (inquiries.length + referrals.length) > 0 ? `${inquiries.length + referrals.length}` : undefined,
      children: [
        { id: 'intake', label: 'Inquiries' },
        { id: 'intake-referrals', label: 'Referrals' },
      ],
    },
    {
      id: 'schedule',
      label: 'Schedule Center',
      children: [
        { id: 'schedule', label: 'Employee Calendar' },
        { id: 'schedule-patient', label: 'Patient Calendar' },
        { id: 'schedule-unassigned', label: 'Unassigned Patient Visits' },
      ],
    },
    {
      id: 'patients-group',
      label: 'Patients',
      badge: `${census.total}`,
      children: [{ id: 'patients', label: 'Patient Charts' }],
    },
    {
      id: 'reports-group',
      label: 'Reports',
      children: [{ id: 'reports', label: 'Report Center' }],
    },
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
        return <ScheduleView initialSubTab="employee" />;
      case 'schedule-patient':
        return <ScheduleView initialSubTab="patient" />;
      case 'schedule-unassigned':
        return <ScheduleView initialSubTab="unassigned" />;
      case 'intake':
        return <IntakeView initialSubTab="inquiries" />;
      case 'intake-referrals':
        return <IntakeView initialSubTab="referrals" />;
      case 'messages':
      case 'connect':
      case 'planner':
        return <ConnectAndPlannerSuite />;
      case 'reports':
        return <ReportCenterView />;
      case 'agency-admin':
        return isAgencyAdmin ? <AgencyAdministrationView /> : <BentoGrid />;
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

        </main>
      </div>
      <BookDemoModal isOpen={demoModalOpen} onClose={() => setDemoModalOpen(false)} />
    </div>
  );
};

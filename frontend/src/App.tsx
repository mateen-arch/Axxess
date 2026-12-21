import React from 'react';
import { HealthcareProvider, useHealthcare } from './context/HealthcareContext';
import { CareOrbitHubLanding } from './components/portal/CareOrbitHubLanding';
import { CareOrbitCentralApp } from './components/apps/CareOrbitCentralApp';
import { CareOrbitHomeHealthApp } from './components/apps/CareOrbitHomeHealthApp';
import { CareOrbitHomeCareApp } from './components/apps/CareOrbitHomeCareApp';
import { CareOrbitConnectApp } from './components/apps/CareOrbitConnectApp';
import { CommandPaletteModal } from './components/layout/CommandPaletteModal';
import { PatientDrawer } from './components/patients/PatientDrawer';
import { NewPatientModal } from './components/patients/NewPatientModal';
import { MessageDetailModal } from './components/dashboard/MessageDetailModal';
import { VideoModal } from './components/video/VideoModal';
import { ModulesAuthPage } from './components/auth/ModulesAuthPage';
import { AcceptInvitationPage } from './components/auth/AcceptInvitationPage';
import './styles/modern-ui.css';
import { DemoRequestPage } from './components/portal/DemoRequestPage';

const MainAppContent: React.FC = () => {
  const { authUser, isAuthChecking, currentWebsite, setCurrentWebsite } = useHealthcare();

  const invitationMatch = window.location.pathname.match(/^\/invite\/([^/]+)\/?$/);
  if (invitationMatch) return <AcceptInvitationPage token={decodeURIComponent(invitationMatch[1])} />;
  if (window.location.pathname.replace(/\/+$/,'') === '/book-demo') return <DemoRequestPage />;

  if (isAuthChecking) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-pearl-100 dark:bg-charcoal-900 text-slate-700 dark:text-slate-200 text-sm font-bold">
        Verifying CareOrbit session...
      </div>
    );
  }

  if (!authUser) {
    return <ModulesAuthPage />;
  }

  const isAdminUser = Boolean(
    authUser.isSuperAdmin ||
      ['admin', 'agency_admin', 'administrator'].includes((authUser.role || '').toLowerCase())
  );
  const rawAllowed = Array.isArray(authUser.moduleAccess)
    ? authUser.moduleAccess
    : ['central', 'home_health', 'home_care', 'connect'];
  const allowedSet = new Set(rawAllowed);
  if (isAdminUser) {
    if (!allowedSet.has('home_care') && allowedSet.has('home_health')) allowedSet.add('home_care');
    if (allowedSet.has('central') || allowedSet.has('home_health') || allowedSet.has('home_care')) {
      allowedSet.add('connect');
    }
  }
  const allowedApps = Array.from(allowedSet);
  const effectiveWebsite = currentWebsite === 'hub'
    ? 'hub'
    : allowedApps.includes(currentWebsite) ? currentWebsite : allowedApps[0] || 'central';

  const renderCurrentWebsite = () => {
    switch (effectiveWebsite) {
      case 'hub':
        return <CareOrbitHubLanding />;
      case 'central':
        return <CareOrbitCentralApp />;
      case 'home_health':
        return <CareOrbitHomeHealthApp />;
      case 'home_care':
        return <CareOrbitHomeCareApp />;
      case 'connect':
        return <CareOrbitConnectApp />;
      default:
        return <CareOrbitHubLanding />;
    }
  };

  return (
    <>
      {/* 1. Dynamic Selected Website */}
      {renderCurrentWebsite()}

      {/* 2. Interactive Global Modals and Drawers (Shared Across All 3 Websites) */}
      <CommandPaletteModal />
      <PatientDrawer />
      <NewPatientModal />
      <MessageDetailModal />
      <VideoModal />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <HealthcareProvider>
      <MainAppContent />
    </HealthcareProvider>
  );
};

export default App;

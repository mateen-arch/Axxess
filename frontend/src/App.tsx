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
  const hasAccess = currentWebsite === 'hub' || allowedApps.includes(currentWebsite);

  const renderAccessDenied = () => (
    <div className="min-h-screen w-full flex items-center justify-center bg-pearl-100 dark:bg-charcoal-900 px-4">
      <div className="max-w-md w-full rounded-2xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-850 p-8 text-center shadow-xl space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <h2 className="text-lg font-black text-slate-950 dark:text-white">Access Restricted</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          You don&apos;t have permissions to access this channel. Contact your agency administrator if you need access.
        </p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => setCurrentWebsite('hub')}
            className="h-9 rounded-xl border border-pearl-300 dark:border-charcoal-600 px-4 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-pearl-100 dark:hover:bg-charcoal-800 cursor-pointer"
          >
            Back to Hub
          </button>
          {allowedApps.length > 0 && (
            <button
              type="button"
              onClick={() => setCurrentWebsite(allowedApps[0] as any)}
              className="h-9 rounded-xl bg-rose-700 hover:bg-rose-800 px-4 text-xs font-bold text-white cursor-pointer"
            >
              Open My Workspace
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const renderCurrentWebsite = () => {
    if (!hasAccess) return renderAccessDenied();
    switch (currentWebsite) {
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

import React from 'react';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { AdminSidebar } from './components/layout/AdminSidebar';
import { AdminHeader } from './components/layout/AdminHeader';
import { ToastContainer } from './components/common/ToastContainer';
import { OverviewPage } from './pages/OverviewPage';
import { AgencyManagementPage } from './pages/AgencyManagementPage';
import { PatientsGovernancePage } from './pages/PatientsGovernancePage';
import { ModulesManagementPage } from './pages/ModulesManagementPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { SystemSettingsPage } from './pages/SystemSettingsPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { SupportTicketsPage } from './pages/SupportTicketsPage';
import { PlatformOperationsPage } from './pages/PlatformOperationsPage';

const AdminLayout: React.FC = () => {
  const { activeTab } = useAdmin();
  const content = (() => {
    switch (activeTab) {
      case 'agencies': return <AgencyManagementPage />;
      case 'patients': return <PatientsGovernancePage />;
      case 'modules': return <ModulesManagementPage />;
      case 'audit': return <AuditLogsPage />;
      case 'settings': return <SystemSettingsPage />;
      case 'support': return <SupportTicketsPage />;
      case 'operations': return <PlatformOperationsPage />;
      case 'overview':
      default: return <OverviewPage />;
    }
  })();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-pearl-50 text-slate-900 transition-colors dark:bg-charcoal-900 dark:text-slate-100 font-sans">
      <AdminSidebar />
      <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <AdminHeader />
        <main className="flex-1 overflow-y-auto px-6 py-5">{content}</main>
      </div>
      <ToastContainer />
    </div>
  );
};

const AdminAuthGate: React.FC = () => {
  const { adminUser, isAuthChecking } = useAdmin();
  if (isAuthChecking) return <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm font-bold text-white">Verifying administrator session...</div>;
  if (!adminUser) return <><AdminLoginPage /><ToastContainer /></>;
  return <AdminLayout />;
};

export const App: React.FC = () => <AdminProvider><AdminAuthGate /></AdminProvider>;
export default App;

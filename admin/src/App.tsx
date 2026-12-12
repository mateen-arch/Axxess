import React, { useState } from 'react';
import { AdminProvider, canAccessAdminTab, useAdmin } from './context/AdminContext';
import { AdminSidebar, SIDEBAR_SECTIONS } from './components/layout/AdminSidebar';
import { AdminHeader } from './components/layout/AdminHeader';
import { ToastContainer } from './components/common/ToastContainer';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { ComingSoonPage } from './pages/ComingSoonPage';
import { DashboardPage } from './pages/DashboardPage';
import { AgencyManagementPage } from './pages/AgencyManagementPage';
import { RolePermissionManagementPage } from './pages/RolePermissionManagementPage';
import { BranchOverviewPage } from './pages/BranchOverviewPage';
import { PanelManagementPage } from './pages/PanelManagementPage';
import { SalesDemoManagementPage } from './pages/SalesDemoManagementPage';
import { SubscriptionPlansPage } from './pages/SubscriptionPlansPage';
import { PaymentsInvoicesPage } from './pages/PaymentsInvoicesPage';
import { AnalyticsReportsPage } from './pages/AnalyticsReportsPage';
import { SupportTicketsPage } from './pages/SupportTicketsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { GlobalSettingsPage } from './pages/GlobalSettingsPage';
import { MyAccountPage } from './pages/MyAccountPage';

const AdminShell: React.FC = () => {
  const { activeTab, adminUser } = useAdmin();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const renderPage = () => {
    if (activeTab === 'dashboard') {
      return <DashboardPage />;
    }
    if (activeTab === 'agency-management') {
      return <AgencyManagementPage />;
    }
    if (activeTab === 'role-permission-management') {
      return <RolePermissionManagementPage />;
    }
    if (activeTab === 'branch-overview') {
      return <BranchOverviewPage />;
    }
    if (activeTab === 'panel-management') {
      return <PanelManagementPage />;
    }
    if (activeTab === 'sales-demo-management') {
      return <SalesDemoManagementPage />;
    }
    if (activeTab === 'subscription-plans') {
      return <SubscriptionPlansPage />;
    }
    if (activeTab === 'payments-invoices') {
      return <PaymentsInvoicesPage />;
    }
    if (activeTab === 'analytics-reports') {
      return <AnalyticsReportsPage />;
    }
    if (activeTab === 'support-tickets') {
      return <SupportTicketsPage />;
    }
    if (activeTab === 'notifications') {
      return <NotificationsPage />;
    }
    if (activeTab === 'global-settings') {
      return <GlobalSettingsPage />;
    }
    if (activeTab === 'my-account') {
      return <MyAccountPage />;
    }
    if (activeTab === 'notifications') {
      return <NotificationsPage />;
    }
    if (activeTab === 'global-settings') {
      return <GlobalSettingsPage />;
    }
    if (activeTab === 'my-account') {
      return <MyAccountPage />;
    }
    for (const section of SIDEBAR_SECTIONS) {
      const match = section.items.find(item => item.id === activeTab);
      if (match) {
        return (
          <ComingSoonPage
            sectionTitle={section.title}
            pageTitle={match.label}
            icon={match.icon}
          />
        );
      }
    }
    const fallbackSection = SIDEBAR_SECTIONS[0];
    const fallbackItem = fallbackSection.items[0];
    return (
      <ComingSoonPage
        sectionTitle={fallbackSection.title}
        pageTitle={fallbackItem.label}
        icon={fallbackItem.icon}
      />
    );
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-pearl-50 text-slate-900 transition-colors dark:bg-charcoal-900 dark:text-slate-100 font-sans">
      <AdminSidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />
      <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <AdminHeader onOpenMobileSidebar={() => setMobileSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto px-6 py-5">
          {canAccessAdminTab(adminUser, activeTab) ? renderPage() : (
            <div className="mx-auto mt-16 max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm font-semibold text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              Your platform role does not grant access to this module. Ask a Super Administrator to update your role permissions.
            </div>
          )}
        </main>
      </div>
      <ToastContainer />
    </div>
  );
};

const AdminAuthGate: React.FC = () => {
  const { adminUser, isAuthChecking } = useAdmin();

  if (isAuthChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm font-bold text-white">
        Verifying administrator session...
      </div>
    );
  }

  if (!adminUser) {
    return (
      <>
        <AdminLoginPage />
        <ToastContainer />
      </>
    );
  }

  return <AdminShell />;
};

export const App: React.FC = () => (
  <AdminProvider>
    <AdminAuthGate />
  </AdminProvider>
);

export default App;

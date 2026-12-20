import React, { useState } from 'react';
import {
  LayoutGrid,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { HomeCareTopNav } from '../homecare/HomeCareTopNav';
import { HOME_CARE_PAGE_TITLES } from '../homecare/homeCareNavigation';
import { HomeHealthComingSoon } from '../homehealth/HomeHealthComingSoon';
import { AlertCenterView } from '../homecare/AlertCenterView';
import { HomeCareEditProfilePage } from '../homecare/HomeCareEditProfilePage';
import { HomeCareResetSignaturePage } from '../homecare/HomeCareResetSignaturePage';
import { HomeCareQACenterView } from '../homecare/HomeCareQACenterView';
import { HomeCareMyScheduleView } from '../homecare/HomeCareMyScheduleView';
import { HomeCareDashboard } from '../homecare/HomeCareDashboard';
import { HomeCareMyMessagesView } from '../homecare/HomeCareMyMessagesView';
import { HomeCareNewClientPage } from '../homecare/HomeCareNewClientPage';
import { HomeCareNewMedicalClientPage } from '../homecare/HomeCareNewMedicalClientPage';
import { HomeCareNewNonMedicalReferralPage } from '../homecare/HomeCareNewNonMedicalReferralPage';
import { HomeCareNewMedicalReferralPage } from '../homecare/HomeCareNewMedicalReferralPage';
import { HomeCareNewInquiryPage } from '../homecare/HomeCareNewInquiryPage';
import { HomeCareNewCarePeriodPage } from '../homecare/HomeCareNewCarePeriodPage';
import { HomeCareNewMessagePage } from '../homecare/HomeCareNewMessagePage';
import { HomeCareNewCommunicationNotePage } from '../homecare/HomeCareNewCommunicationNotePage';
import { HomeCareNewOrderPage } from '../homecare/HomeCareNewOrderPage';
import { HomeCareNewPhysicianPage } from '../homecare/HomeCareNewPhysicianPage';
import { HomeCareIncidentLogPage } from '../homecare/HomeCareIncidentLogPage';
import { HomeCareClientInfectionLogPage } from '../homecare/HomeCareClientInfectionLogPage';
import { HomeCareFaceToFacePage } from '../homecare/HomeCareFaceToFacePage';
import { HomeCareNewTreatmentPage } from '../homecare/HomeCareNewTreatmentPage';
import { HomeCareOrdersPendingCoSignaturePage } from '../homecare/HomeCareOrdersPendingCoSignaturePage';
import { HomeCareOrdersPendingPhysicianSignaturePage } from '../homecare/HomeCareOrdersPendingPhysicianSignaturePage';
import { HomeCareOrdersToBeSentPage } from '../homecare/HomeCareOrdersToBeSentPage';
import { HomeCareOrdersHistoryPage } from '../homecare/HomeCareOrdersHistoryPage';
import { HomeCareOasisReadyForExportPage } from '../homecare/HomeCareOasisReadyForExportPage';
import { HomeCareExportedOasisPage } from '../homecare/HomeCareExportedOasisPage';
import { HomeCareListClientsPage } from '../homecare/HomeCareListClientsPage';
import { HomeCareReferralListPage } from '../homecare/HomeCareReferralListPage';
import { HomeCareInquiryListPage } from '../homecare/HomeCareInquiryListPage';
import { HomeCareTemplateListPage } from '../homecare/HomeCareTemplateListPage';
import { HomeCarePhysicianListPage } from '../homecare/HomeCarePhysicianListPage';
import { HomeCareIncidentLogsListPage } from '../homecare/HomeCareIncidentLogsListPage';
import { HomeCareClientInfectionLogsListPage } from '../homecare/HomeCareClientInfectionLogsListPage';
import { HomeCareCommunicationNotesListPage } from '../homecare/HomeCareCommunicationNotesListPage';
import { HomeCareMissedVisitsListPage } from '../homecare/HomeCareMissedVisitsListPage';
import { HomeCareTreatmentListPage } from '../homecare/HomeCareTreatmentListPage';
import { HomeCarePrintQueuePage } from '../homecare/HomeCarePrintQueuePage';
import { HomeCareClientCenterPage } from '../homecare/HomeCareClientCenterPage';
import { HomeCareEditClientPage } from '../homecare/HomeCareEditClientPage';
import { HomeCarePendingAdmissionsPage } from '../homecare/HomeCarePendingAdmissionsPage';
import { HomeCareNonAdmittedClientsPage } from '../homecare/HomeCareNonAdmittedClientsPage';
import { HomeCareHospitalizationLogsPage } from '../homecare/HomeCareHospitalizationLogsPage';
import { HomeCareDeletedClientsPage } from '../homecare/HomeCareDeletedClientsPage';
import { HomeCareScheduleCenterPage } from '../homecare/HomeCareScheduleCenterPage';
import { HomeCareScheduleSummaryPage } from '../homecare/HomeCareScheduleSummaryPage';
import { HomeCareUnassignedShiftsPage } from '../homecare/HomeCareUnassignedShiftsPage';
import { HomeCareCopyWeekPage } from '../homecare/HomeCareCopyWeekPage';
import { HomeCarePendingRNCoSignaturePage } from '../homecare/HomeCarePendingRNCoSignaturePage';
import { HomeCareNewServicePlanListPage } from '../homecare/HomeCareNewServicePlanListPage';
import { HomeCareServicePlanListPage } from '../homecare/HomeCareServicePlanListPage';
import { HomeCareReportCenterPage } from '../homecare/HomeCareReportCenterPage';
import { HomeCareCompletedReportsPage } from '../homecare/HomeCareCompletedReportsPage';
import { HomeCareEvvExceptionCenterPage } from '../homecare/HomeCareEvvExceptionCenterPage';
import { HomeCareEvvLegacyVisitMaintenancePage } from '../homecare/HomeCareEvvLegacyVisitMaintenancePage';
import { AppSwitcherModal } from '../portal/AppSwitcherModal';
import { ProfileMenuButton } from '../layout/ProfileMenuButton';
import { NotificationBellButton } from '../layout/NotificationBellButton';

export const CareOrbitHomeCareApp: React.FC = () => {
  const {
    theme,
    toggleTheme,
    setIsCommandPaletteOpen,
    homeCareTab,
    organization,
    authUser,
    setHomeCareTab,
    setCurrentWebsite,
    logoutAuth,
  } = useHealthcare();

  const [isAppSwitcherOpen, setIsAppSwitcherOpen] = useState(false);
  const [selectedHomeCareClientId, setSelectedHomeCareClientId] = useState('');

  const handleSelectTab = (tabId: string, recordId?: string) => {
    if (recordId) setSelectedHomeCareClientId(recordId);
    if (tabId === 'switch-to-home-health') {
      setCurrentWebsite('home_health');
      return;
    }
    if (tabId === 'switch-agency') {
      setCurrentWebsite('hub');
      return;
    }
    if (tabId === 'logout') {
      logoutAuth();
      return;
    }
    setHomeCareTab(tabId);
  };

  const pageTitle = HOME_CARE_PAGE_TITLES[homeCareTab] || 'My Dashboard';

  return (
    <div className="homecare-app flex h-screen w-full overflow-hidden bg-pearl-100 font-sans text-slate-900 transition-colors dark:bg-charcoal-900 dark:text-slate-100">
      {/* Main Content Shell (No Sidebar — Horizontal Navbar) */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Utility Header */}
        <header className="homecare-screen-chrome flex h-16 shrink-0 items-center justify-between gap-3 border-b border-pearl-200/90 bg-white/80 px-4 backdrop-blur-xl dark:border-charcoal-700/80 dark:bg-charcoal-900/80 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsAppSwitcherOpen(true)}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-pearl-100 px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 dark:hover:text-rose-300 cursor-pointer"
            >
              <LayoutGrid size={15} className="text-rose-600 dark:text-rose-400" />
              <span className="hidden sm:inline">Apps</span>
            </button>

            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <h1 className="truncate text-base font-black tracking-tight text-slate-950 dark:text-white sm:text-xl md:text-2xl">
                CareOrbit Home Care
              </h1>
              {homeCareTab !== 'dashboard' && (
                <div className="hidden items-center gap-2 sm:flex">
                  <span className="text-slate-300 dark:text-charcoal-600 font-light">/</span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1 text-xs font-bold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                    {pageTitle}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Search Box */}
          <div className="hidden min-w-0 max-w-md flex-1 sm:block">
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="flex h-9 w-full items-center gap-2 rounded-xl border border-pearl-200 bg-pearl-50 px-3.5 text-left text-xs font-medium text-slate-500 transition hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-400 cursor-pointer"
            >
              <Search size={15} className="shrink-0 text-rose-600 dark:text-rose-400" />
              <span className="truncate">Search clients, shifts, or orders</span>
              <kbd className="ml-auto hidden shrink-0 rounded-md border border-pearl-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-400 lg:inline dark:border-charcoal-600 dark:bg-charcoal-750">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-100 text-slate-600 transition hover:text-rose-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300 cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} />}
            </button>
            <NotificationBellButton />
            <ProfileMenuButton onSwitchPanel={() => setIsAppSwitcherOpen(true)} />
          </div>
        </header>

        {/* Horizontal Navigation Bar */}
        <HomeCareTopNav currentTab={homeCareTab} onSelectTab={handleSelectTab} />

        {/* Dynamic Content Body */}
        <main className="min-h-0 flex-1 overflow-y-auto p-2 sm:p-4 lg:p-6">
          <div className="print-only homecare-print-header" aria-hidden="true">
            <div className="homecare-print-brand-row">
              <div className="homecare-print-wordmark"><span className="homecare-print-mark">C</span><span>CareOrbit <b>Home Care</b></span></div>
              <span className="homecare-print-document-label">CARE MANAGEMENT RECORD</span>
            </div>
            <div className="homecare-print-title-row">
              <div>
                <p className="homecare-print-kicker">{organization.name || 'Agency Record'}</p>
                <h1>{pageTitle}</h1>
              </div>
              <div className="homecare-print-meta">
                <span>Printed {new Date().toLocaleString()}</span>
                <span>Prepared by {authUser?.fullName || 'Authorized Care Team'}</span>
              </div>
            </div>
            <div className="homecare-print-rule" />
            <p className="homecare-print-confidential">Confidential care record · For authorized use only</p>
          </div>
          <div className="homecare-print-content">
          {homeCareTab === 'dashboard' ? (
            <HomeCareDashboard onNavigate={handleSelectTab} />
          ) : homeCareTab === 'alert-center' ? (
            <AlertCenterView />
          ) : homeCareTab === 'edit-profile' ? (
            <HomeCareEditProfilePage onClose={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'reset-signature' ? (
            <HomeCareResetSignaturePage onCancel={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'qa-center' ? (
            <HomeCareQACenterView onNavigate={handleSelectTab} />
          ) : homeCareTab === 'my-schedule' || homeCareTab === 'schedule-my-schedule' ? (
            <HomeCareMyScheduleView />
          ) : homeCareTab === 'my-messages' ? (
            <HomeCareMyMessagesView
              onClose={() => setHomeCareTab('dashboard')}
              onNewMessage={() => setHomeCareTab('create-message')}
            />
          ) : homeCareTab === 'create-non-medical-client' || homeCareTab === 'admin-new-non-medical-client' ? (
            <HomeCareNewClientPage clientType="non-medical" onCancel={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'create-non-medical-client' || homeCareTab === 'admin-new-non-medical-client' ? (
            <HomeCareNewClientPage clientType="non-medical" onCancel={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'create-medical-client' || homeCareTab === 'admin-new-medical-client' ? (
            <HomeCareNewMedicalClientPage onCancel={() => setHomeCareTab('dashboard')} onNavigate={handleSelectTab} />
          ) : homeCareTab === 'create-non-medical-referral' || homeCareTab === 'admin-new-non-medical-referral' ? (
            <HomeCareNewNonMedicalReferralPage onCancel={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'create-medical-referral' || homeCareTab === 'admin-new-medical-referral' ? (
            <HomeCareNewMedicalReferralPage onCancel={() => setHomeCareTab('dashboard')} onNavigate={handleSelectTab} />
          ) : homeCareTab === 'create-inquiry' || homeCareTab === 'admin-new-inquiry' ? (
            <HomeCareNewInquiryPage onCancel={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'create-care-period' || homeCareTab === 'admin-new-care-period' ? (
            <HomeCareNewCarePeriodPage onCancel={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'create-message' ? (
            <HomeCareNewMessagePage onCancel={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'create-communication-note' || homeCareTab === 'admin-new-communication-note' ? (
            <HomeCareNewCommunicationNotePage onExit={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'create-order' || homeCareTab === 'admin-new-order' ? (
            <HomeCareNewOrderPage onExit={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'create-physician' || homeCareTab === 'admin-new-physician' ? (
            <HomeCareNewPhysicianPage onExit={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'create-incident-log' ? (
            <HomeCareIncidentLogPage onExit={() => setHomeCareTab('dashboard')} onNavigate={handleSelectTab} />
          ) : homeCareTab === 'create-client-infection-log' ? (
            <HomeCareClientInfectionLogPage onExit={() => setHomeCareTab('dashboard')} onNavigate={handleSelectTab} />
          ) : homeCareTab === 'create-face-to-face-encounter' || homeCareTab === 'create-f2f-encounter' || homeCareTab === 'admin-new-face-to-face' ? (
            <HomeCareFaceToFacePage onCancel={() => setHomeCareTab('dashboard')} onNavigate={handleSelectTab} />
          ) : homeCareTab === 'create-treatment' || homeCareTab === 'admin-new-treatment' ? (
            <HomeCareNewTreatmentPage onExit={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'orders-pending-co-signature' ? (
            <HomeCareOrdersPendingCoSignaturePage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'schedule-pending-co-signature' ? (
            <HomeCarePendingRNCoSignaturePage />
          ) : homeCareTab === 'admin-new-service-plan-list' ? (
            <HomeCareNewServicePlanListPage onCancel={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'admin-list-service-plan-list' ? (
            <HomeCareServicePlanListPage onNavigate={handleSelectTab} onClose={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'report-center' ? (
            <HomeCareReportCenterPage />
          ) : homeCareTab === 'completed-reports' ? (
            <HomeCareCompletedReportsPage />
          ) : homeCareTab === 'evv-exception-center' ? (
            <HomeCareEvvExceptionCenterPage />
          ) : homeCareTab === 'evv-legacy-visit-maintenance' ? (
            <HomeCareEvvLegacyVisitMaintenancePage />
          ) : homeCareTab === 'completed-reports' ? (
            <HomeCareCompletedReportsPage />
          ) : homeCareTab === 'evv-exception-center' ? (
            <HomeCareEvvExceptionCenterPage />
          ) : homeCareTab === 'orders-pending-physician-signature' ? (
            <HomeCareOrdersPendingPhysicianSignaturePage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'create-incident-log' ? (
            <HomeCareIncidentLogPage onExit={() => setHomeCareTab('dashboard')} onNavigate={handleSelectTab} />
          ) : homeCareTab === 'create-client-infection-log' ? (
            <HomeCareClientInfectionLogPage onExit={() => setHomeCareTab('dashboard')} onNavigate={handleSelectTab} />
          ) : homeCareTab === 'create-face-to-face-encounter' || homeCareTab === 'create-f2f-encounter' || homeCareTab === 'admin-new-face-to-face' ? (
            <HomeCareFaceToFacePage onCancel={() => setHomeCareTab('dashboard')} onNavigate={handleSelectTab} />
          ) : homeCareTab === 'create-treatment' || homeCareTab === 'admin-new-treatment' ? (
            <HomeCareNewTreatmentPage onExit={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'orders-pending-co-signature' ? (
            <HomeCareOrdersPendingCoSignaturePage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'schedule-pending-co-signature' ? (
            <HomeCarePendingRNCoSignaturePage />
          ) : homeCareTab === 'admin-new-service-plan-list' ? (
            <HomeCareNewServicePlanListPage onCancel={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'admin-list-service-plan-list' ? (
            <HomeCareServicePlanListPage onNavigate={handleSelectTab} onClose={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'report-center' ? (
            <HomeCareReportCenterPage />
          ) : homeCareTab === 'completed-reports' ? (
            <HomeCareCompletedReportsPage />
          ) : homeCareTab === 'evv-exception-center' || homeCareTab === 'evv-legacy-visit-maintenance' ? (
            <HomeCareEvvExceptionCenterPage />
          ) : homeCareTab === 'completed-reports' ? (
            <HomeCareCompletedReportsPage />
          ) : homeCareTab === 'evv-exception-center' ? (
            <HomeCareEvvExceptionCenterPage />
          ) : homeCareTab === 'orders-pending-physician-signature' ? (
            <HomeCareOrdersPendingPhysicianSignaturePage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'orders-to-be-sent' ? (
            <HomeCareOrdersToBeSentPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'orders-history' ? (
            <HomeCareOrdersHistoryPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'oasis-ready-for-export' || homeCareTab === 'not-exported-oasis' ? (
            <HomeCareOasisReadyForExportPage />
          ) : homeCareTab === 'exported-oasis' ? (
            <HomeCareExportedOasisPage />
          ) : homeCareTab === 'list-clients' || homeCareTab === 'admin-list-clients' ? (
            <HomeCareListClientsPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'list-referrals' || homeCareTab === 'clients-referrals' || homeCareTab === 'admin-list-referrals' ? (
            <HomeCareReferralListPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'list-inquiry' || homeCareTab === 'clients-inquiry' || homeCareTab === 'admin-list-inquiry' ? (
            <HomeCareInquiryListPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'list-templates' || homeCareTab === 'admin-list-templates' || homeCareTab === 'admin-new-template' ? (
            <HomeCareTemplateListPage />
          ) : homeCareTab === 'list-physicians' || homeCareTab === 'admin-list-physicians' ? (
            <HomeCarePhysicianListPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'list-incident-logs' ? (
            <HomeCareIncidentLogsListPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'list-templates' || homeCareTab === 'admin-list-templates' || homeCareTab === 'admin-new-template' ? (
            <HomeCareTemplateListPage />
          ) : homeCareTab === 'list-physicians' || homeCareTab === 'admin-list-physicians' ? (
            <HomeCarePhysicianListPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'list-incident-logs' ? (
            <HomeCareIncidentLogsListPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'list-client-infection-logs' ? (
            <HomeCareClientInfectionLogsListPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'list-communication-notes' ? (
            <HomeCareCommunicationNotesListPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'list-missed-visits' || homeCareTab === 'admin-list-missed-visits' ? (
            <HomeCareMissedVisitsListPage />
          ) : homeCareTab === 'list-communication-notes' ? (
            <HomeCareCommunicationNotesListPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'list-missed-visits' || homeCareTab === 'admin-list-missed-visits' ? (
            <HomeCareMissedVisitsListPage />
          ) : homeCareTab === 'list-treatments' || homeCareTab === 'admin-list-treatments' ? (
            <HomeCareTreatmentListPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'print-queue' ? (
            <HomeCarePrintQueuePage onCancel={() => setHomeCareTab('dashboard')} />
          ) : homeCareTab === 'client-center' ? (
            <HomeCareClientCenterPage initialClientId={selectedHomeCareClientId} onNavigate={handleSelectTab} />
          ) : homeCareTab === 'edit-client' ? (
            <HomeCareEditClientPage patientId={selectedHomeCareClientId} onCancel={() => setHomeCareTab('client-center')} onSaved={() => setHomeCareTab('client-center')} />
          ) : homeCareTab === 'pending-admissions' ? (
            <HomeCarePendingAdmissionsPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'non-admissions' ? (
            <HomeCareNonAdmittedClientsPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'hospitalization-logs' ? (
            <HomeCareHospitalizationLogsPage />
          ) : homeCareTab === 'deleted-clients' ? (
            <HomeCareDeletedClientsPage />
          ) : homeCareTab === 'schedule-center' ? (
            <HomeCareScheduleCenterPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'organization-schedule' ? (
            <HomeCareScheduleSummaryPage onNavigate={handleSelectTab} />
          ) : homeCareTab === 'unassigned-shifts' ? (
            <HomeCareUnassignedShiftsPage />
          ) : homeCareTab === 'copy-week' ? (
            <HomeCareCopyWeekPage onClose={() => setHomeCareTab('dashboard')} />
          ) : (
            <HomeHealthComingSoon
              page={homeCareTab}
              title={pageTitle}
              onBack={() => setHomeCareTab('dashboard')}
            />
          )}
          </div>
        </main>
      </div>

      <AppSwitcherModal
        isOpen={isAppSwitcherOpen}
        onClose={() => setIsAppSwitcherOpen(false)}
      />
    </div>
  );
};

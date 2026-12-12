import React, { useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';

interface HomeHealthSidebarProps {
  currentTab?: string;
  onTabChange?: (tab: string) => void;
}

interface NavGroup {
  id: string;
  label: string;
  items: { id: string; label: string }[];
}

const HOME_HEALTH_NAV: NavGroup[] = [
  {
    id: 'home',
    label: 'Home',
    items: [
      { id: 'dashboard', label: 'My Dashboard' },
      { id: 'my-schedule', label: 'My Schedule' },
      { id: 'my-messages', label: 'My Messages' },
      { id: 'qa-center', label: 'QA Center' },
      { id: 'edit-profile', label: 'Edit Profile' },
      { id: 'reset-signature', label: 'Reset Signature' },
    ],
  },
  {
    id: 'create',
    label: 'Create',
    items: [
      { id: 'create-patient', label: 'New Patient' },
      { id: 'create-referral', label: 'New Referral' },
      { id: 'create-order', label: 'New Order' },
      { id: 'create-communication-note', label: 'Communication Note' },
      { id: 'create-physician', label: 'New Physician' },
      { id: 'create-incident-log', label: 'Incident Log' },
    ],
  },
  {
    id: 'view',
    label: 'View',
    items: [
      { id: 'list-patients', label: 'Patient Center' },
      { id: 'list-referrals', label: 'Referrals' },
      { id: 'orders-pending-co-signature', label: 'Orders Pending Co-Signature' },
      { id: 'orders-to-be-sent', label: 'Orders To Be Sent' },
      { id: 'orders-pending-physician-signature', label: 'Orders Pending MD Signature' },
      { id: 'orders-history', label: 'Orders History' },
      { id: 'not-exported-oasis', label: 'Not Exported OASIS' },
      { id: 'past-due-recertifications-report', label: 'Past Due Recertifications' },
      { id: 'upcoming-recerts', label: 'Upcoming Recerts' },
    ],
  },
  {
    id: 'schedule',
    label: 'Schedule',
    items: [
      { id: 'schedule-center', label: 'Schedule Center' },
      { id: 'schedule-report', label: 'Schedule Report' },
      { id: 'unassigned-shifts', label: 'Unassigned Shifts' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    items: [
      { id: 'report-center', label: 'Report Center' },
      { id: 'unscheduled-visits-report', label: 'Unscheduled Visits Report' },
      { id: 'completed-reports', label: 'Completed Reports' },
    ],
  },
];

export const HomeHealthSidebar: React.FC<HomeHealthSidebarProps> = ({
  currentTab = 'dashboard',
  onTabChange,
}) => {
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav className="no-print print:hidden relative z-30 shrink-0 border-b border-pearl-200/90 bg-white/95 px-3 sm:px-4 lg:px-6 dark:border-charcoal-700/80 dark:bg-charcoal-900/95">
      <div className="hidden lg:flex items-center gap-1 py-1.5">
        {HOME_HEALTH_NAV.map((group) => {
          const isOpen = openGroup === group.id;
          return (
            <div
              key={group.id}
              className="relative"
              onMouseEnter={() => setOpenGroup(group.id)}
              onMouseLeave={() => setOpenGroup(null)}
            >
              <button
                type="button"
                onClick={() => setOpenGroup(isOpen ? null : group.id)}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  isOpen
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'text-slate-700 hover:bg-pearl-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-charcoal-800'
                }`}
              >
                <span>{group.label}</span>
                <ChevronDown size={13} className="opacity-60" />
              </button>

              {isOpen && (
                <div className="absolute left-0 top-full z-50 min-w-[230px] rounded-xl border border-pearl-200 bg-white p-1.5 shadow-xl dark:border-charcoal-700 dark:bg-charcoal-850">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onTabChange?.(item.id);
                        setOpenGroup(null);
                      }}
                      className={`flex w-full items-center rounded-lg px-3 py-1.5 text-left text-xs transition cursor-pointer ${
                        currentTab === item.id
                          ? 'bg-rose-50 font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                          : 'font-medium text-slate-700 hover:bg-pearl-100 hover:text-rose-700 dark:text-slate-200 dark:hover:bg-charcoal-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex lg:hidden items-center justify-between py-2">
        <button
          type="button"
          onClick={() => setMobileOpen((p) => !p)}
          className="inline-flex items-center gap-2 rounded-xl border border-pearl-200 bg-pearl-50 px-3 py-1.5 text-xs font-bold text-slate-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200"
        >
          {mobileOpen ? <X size={15} /> : <Menu size={15} />}
          <span>Menu</span>
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden max-h-[60vh] overflow-y-auto border-t border-pearl-200 py-2 space-y-2 dark:border-charcoal-700">
          {HOME_HEALTH_NAV.map((group) => (
            <div key={group.id} className="space-y-1">
              <div className="px-2 text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                {group.label}
              </div>
              <div className="pl-2 space-y-0.5">
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onTabChange?.(item.id);
                      setMobileOpen(false);
                    }}
                    className={`flex w-full items-center rounded-lg px-3 py-1.5 text-left text-xs ${
                      currentTab === item.id
                        ? 'bg-rose-50 font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                        : 'font-medium text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </nav>
  );
};

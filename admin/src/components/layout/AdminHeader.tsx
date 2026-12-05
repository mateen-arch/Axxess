import React from 'react';
import { CheckCircle2, LogOut, Moon, RefreshCw, Sun } from 'lucide-react';
import { AdminTab, useAdmin } from '../../context/AdminContext';

const pageInfo: Record<AdminTab, { title: string; subtitle: string }> = {
  overview: { title: 'Platform Overview', subtitle: 'Agency adoption, aggregate usage, and platform activity' },
  agencies: { title: 'Agency Registry', subtitle: 'Provision agencies, issue first administrator credentials, and manage agency status' },
  patients: { title: 'All Patients (Cross-Agency)', subtitle: 'Master patient directory, clinical metadata, and status across all agencies' },
  modules: { title: 'Platform Modules', subtitle: 'Manage platform-wide availability and maintenance status' },
  audit: { title: 'Audit Trail', subtitle: 'Review platform and agency administration events' },
  settings: { title: 'System Health', subtitle: 'Check platform service availability and your administrator session' },
  support: { title: 'Support Tickets', subtitle: 'Review and respond to agency support requests' },
  operations: { title: 'Platform Operations', subtitle: 'Manage branches, access, roles, sales, subscriptions, and settings' },
};

export const AdminHeader: React.FC = () => {
  const { activeTab, isDarkMode, toggleDarkMode, triggerRefresh, adminUser, logoutAdmin } = useAdmin();
  const info = pageInfo[activeTab];
  const initials = (adminUser?.fullName || 'Admin').split(/\s+/).filter(Boolean).slice(0, 2).map(name => name[0]?.toUpperCase()).join('') || 'AD';

  return <header className="flex h-16 shrink-0 items-center justify-between border-b border-pearl-200 bg-white px-6 transition-colors dark:border-charcoal-700 dark:bg-charcoal-850">
    <div><h1 className="flex items-center gap-2 text-base font-black tracking-tight text-slate-950 dark:text-white"><span>{info.title}</span><span className="hidden items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/60 dark:text-emerald-400 sm:inline-flex"><CheckCircle2 size={11} />Platform</span></h1><p className="mt-0.5 hidden text-xs text-slate-500 dark:text-slate-400 sm:block">{info.subtitle}</p></div>
    <div className="flex items-center gap-2.5">
      <button type="button" onClick={triggerRefresh} className="flex h-8 items-center gap-1.5 rounded-xl border border-pearl-200 bg-pearl-50 px-3 text-xs font-bold text-slate-700 shadow-2xs hover:border-rose-300 hover:text-rose-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200" title="Reload this page's data"><RefreshCw size={13} /><span className="hidden md:inline">Refresh</span></button>
      <button type="button" onClick={toggleDarkMode} className="flex h-8 w-8 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-600 hover:border-rose-300 hover:text-rose-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300" title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}>{isDarkMode ? <Sun size={15} /> : <Moon size={15} />}</button>
      <div className="flex items-center gap-2.5 border-l border-pearl-200 pl-3 dark:border-charcoal-700"><div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-rose-600 to-rose-700 text-xs font-bold text-white">{initials}</div><div className="hidden text-left lg:block"><div className="text-xs font-black leading-tight text-slate-900 dark:text-white">{adminUser?.fullName || 'Super Administrator'}</div><div className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">Platform administrator</div></div><button type="button" onClick={logoutAdmin} className="ml-1 flex h-8 w-8 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-500 hover:border-rose-300 hover:text-rose-600 dark:border-charcoal-700 dark:bg-charcoal-800" title="Sign out"><LogOut size={14} /></button></div>
    </div>
  </header>;
};

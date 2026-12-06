import React from 'react';
import { LogOut, Menu, Moon, Sun } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { SIDEBAR_SECTIONS } from './AdminSidebar';

interface AdminHeaderProps {
  onOpenMobileSidebar?: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({ onOpenMobileSidebar }) => {
  const { activeTab, isDarkMode, toggleDarkMode, adminUser, logoutAdmin } = useAdmin();

  let currentSectionTitle = 'OVERVIEW';
  let currentPageTitle = 'Dashboard';
  for (const section of SIDEBAR_SECTIONS) {
    const match = section.items.find(item => item.id === activeTab);
    if (match) {
      currentSectionTitle = section.title;
      currentPageTitle = match.label;
      break;
    }
  }

  const initials = (adminUser?.fullName || 'SA')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join('') || 'SA';

  return (
    <header className="h-16 px-4 sm:px-6 bg-white dark:bg-charcoal-850 border-b border-pearl-200 dark:border-charcoal-700 flex items-center justify-between shrink-0 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileSidebar && (
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden p-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 text-slate-600 dark:text-slate-300 hover:border-rose-300 hover:text-rose-600 cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu size={18} />
          </button>
        )}
        <div className="min-w-0">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            {currentSectionTitle}
          </div>
          <h1 className="text-base font-black tracking-tight text-slate-950 dark:text-white truncate">
            {currentPageTitle}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={toggleDarkMode}
          className="w-8 h-8 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50 dark:bg-charcoal-800 text-slate-600 dark:text-slate-300 hover:border-rose-300 hover:text-rose-600 flex items-center justify-center transition cursor-pointer shadow-2xs"
          title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDarkMode ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        <div className="flex items-center gap-2.5 border-l border-pearl-200 dark:border-charcoal-700 pl-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-rose-600 to-rose-700 text-white flex items-center justify-center font-bold text-xs">
            {initials}
          </div>
          <div className="hidden md:block text-left">
            <div className="text-xs font-black leading-tight text-slate-900 dark:text-white">
              {adminUser?.fullName || 'Super Administrator'}
            </div>
            <div className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
              {adminUser?.title || 'Super Admin'}
            </div>
          </div>
          <button
            type="button"
            onClick={logoutAdmin}
            className="ml-1 w-8 h-8 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50 dark:bg-charcoal-800 text-slate-500 hover:border-rose-300 hover:text-rose-600 flex items-center justify-center transition cursor-pointer"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </header>
  );
};

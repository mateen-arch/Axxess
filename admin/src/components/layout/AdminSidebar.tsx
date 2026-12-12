import React, { useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  KeyRound,
  GitBranch,
  LayoutGrid,
  Briefcase,
  CreditCard,
  Receipt,
  BarChart3,
  LifeBuoy,
  Bell,
  Settings,
  UserCircle,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  LogOut,
  X,
} from 'lucide-react';
import { AdminTab, canAccessAdminTab, useAdmin } from '../../context/AdminContext';

export interface SidebarNavItem {
  id: AdminTab;
  label: string;
  icon: React.ElementType;
}

export interface SidebarSection {
  key: string;
  title: string;
  items: SidebarNavItem[];
}

export const SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    key: 'overview',
    title: 'OVERVIEW',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    key: 'platform',
    title: 'PLATFORM MANAGEMENT',
    items: [
      { id: 'agency-management', label: 'Agency Management', icon: Building2 },
      { id: 'role-permission-management', label: 'Role & Permission Management', icon: KeyRound },
      { id: 'branch-overview', label: 'Branch Overview', icon: GitBranch },
      { id: 'panel-management', label: 'Panel Management', icon: LayoutGrid },
    ],
  },
  {
    key: 'business',
    title: 'BUSINESS MANAGEMENT',
    items: [
      { id: 'sales-demo-management', label: 'Sales & Demo Management', icon: Briefcase },
      { id: 'subscription-plans', label: 'Subscription & Plans', icon: CreditCard },
      { id: 'payments-invoices', label: 'Payments & Invoices', icon: Receipt },
      { id: 'analytics-reports', label: 'Analytics & Reports', icon: BarChart3 },
    ],
  },
  {
    key: 'support',
    title: 'SUPPORT',
    items: [
      { id: 'support-tickets', label: 'Support Tickets', icon: LifeBuoy },
      { id: 'notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    key: 'system',
    title: 'SYSTEM',
    items: [
      { id: 'global-settings', label: 'Global Settings', icon: Settings },
      { id: 'my-account', label: 'My Account', icon: UserCircle },
    ],
  },
];

interface AdminSidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  mobileOpen = false,
  onCloseMobile,
}) => {
  const { activeTab, setActiveTab, adminUser, logoutAdmin } = useAdmin();

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    overview: true,
    platform: true,
    business: true,
    support: true,
    system: true,
  });

  const toggleSection = (key: string) => {
    setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const initials = (adminUser?.fullName || 'SA')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join('') || 'SA';

  const handleSelectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    onCloseMobile?.();
  };

  const sidebarContent = (
    <aside className="w-72 h-full bg-white dark:bg-charcoal-850 border-r border-pearl-200 dark:border-charcoal-700 flex flex-col shrink-0 select-none transition-colors">
      {/* Brand Header */}
      <div className="h-16 px-5 border-b border-pearl-200 dark:border-charcoal-700 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20">
            <ShieldCheck size={20} className="stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-black tracking-tight text-slate-900 dark:text-white">
                CareOrbit
              </span>
              <span className="px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 font-extrabold text-[9px] uppercase tracking-wider">
                {adminUser?.isSuperAdmin || adminUser?.role === 'super_admin' ? 'Super Admin' : 'Platform Staff'}
              </span>
            </div>
            <div className="text-[10px] font-semibold text-slate-400">
              Platform Administration
            </div>
          </div>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Collapsible Sections Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-3">
        {SIDEBAR_SECTIONS.map((section) => {
          const visibleItems = section.items.filter((item) => canAccessAdminTab(adminUser, item.id));
          if (!visibleItems.length) return null;
          const isExpanded = Boolean(expandedSections[section.key]);
          const hasActiveChild = visibleItems.some(item => item.id === activeTab);

          return (
            <div key={section.key} className="space-y-1">
              <button
                type="button"
                onClick={() => toggleSection(section.key)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[10px] font-extrabold tracking-wider uppercase transition-colors cursor-pointer ${
                  hasActiveChild && !isExpanded
                    ? 'text-rose-600 dark:text-rose-400 bg-rose-50/60 dark:bg-rose-950/20'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-pearl-100 dark:hover:bg-charcoal-800 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span>{section.title}</span>
                {isExpanded ? (
                  <ChevronDown size={14} className="shrink-0 opacity-75" />
                ) : (
                  <ChevronRight size={14} className="shrink-0 opacity-75" />
                )}
              </button>

              {isExpanded && (
                <div className="space-y-1 pl-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTab(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer border text-left ${
                          isActive
                            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-extrabold shadow-2xs border-rose-200/70 dark:border-rose-900/50'
                            : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-pearl-100 dark:hover:bg-charcoal-800 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <span className="w-4 flex items-center justify-center shrink-0">
                          <Icon
                            size={16}
                            className={isActive ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}
                          />
                        </span>
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Signed-in Super Admin Footer */}
      <div className="p-3 border-t border-pearl-200 dark:border-charcoal-700 bg-pearl-50/60 dark:bg-charcoal-800/40 shrink-0">
        <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-pearl-200/80 dark:border-charcoal-700 bg-white dark:bg-charcoal-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-rose-600 to-rose-700 text-white flex items-center justify-center font-bold text-xs shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                {adminUser?.fullName || 'Super Admin'}
              </div>
              <div className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 truncate">
                {adminUser?.title || (adminUser?.isSuperAdmin ? 'Super Administrator' : 'Platform Team')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={logoutAdmin}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer shrink-0"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};

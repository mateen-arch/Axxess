import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Home,
  PlusCircle,
  Eye,
  Users,
  Calendar,
  Shield,
  BarChart3,
  UserCircle,
  HeartHandshake,
  ArrowLeft,
  X,
} from 'lucide-react';
import { HOME_CARE_NAV_SECTIONS, type HomeCareNavNode } from './homeCareNavigation';
import { useHealthcare } from '../../context/HealthcareContext';

interface HomeCareSidebarProps {
  currentTab: string;
  onSelectTab: (tabId: string) => void;
}

const SECTION_ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  home: Home,
  create: PlusCircle,
  view: Eye,
  clients: Users,
  schedule: Calendar,
  admin: Shield,
  reports: BarChart3,
  'my-account-root': UserCircle,
};

export const HomeCareSidebar: React.FC<HomeCareSidebarProps> = ({
  currentTab,
  onSelectTab,
}) => {
  const { organization, authUser, setCurrentWebsite, isMobileSidebarOpen, setIsMobileSidebarOpen } = useHealthcare();
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(['home', 'create', 'clients', 'schedule']));

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderNode = (node: HomeCareNavNode, depth = 0) => {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isExpanded = expanded.has(node.id);
    const isActive = currentTab === node.id;
    const Icon = depth === 0 ? SECTION_ICONS[node.id] || Home : null;

    if (hasChildren) {
      return (
        <div key={node.id} className="space-y-0.5">
          <button
            type="button"
            onClick={() => toggleExpand(node.id)}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition cursor-pointer ${
              depth === 0
                ? 'text-slate-800 hover:bg-pearl-100 dark:text-slate-100 dark:hover:bg-charcoal-800'
                : 'text-slate-600 hover:bg-pearl-100/70 dark:text-slate-300 dark:hover:bg-charcoal-800/70'
            }`}
            style={{ paddingLeft: `${12 + depth * 12}px` }}
          >
            <span className="flex items-center gap-2 min-w-0">
              {Icon && <Icon size={15} className="text-rose-600 dark:text-rose-400 shrink-0" />}
              <span className="truncate">{node.label}</span>
            </span>
            {isExpanded ? (
              <ChevronDown size={14} className="text-slate-400 shrink-0" />
            ) : (
              <ChevronRight size={14} className="text-slate-400 shrink-0" />
            )}
          </button>

          {isExpanded && (
            <div className="space-y-0.5">
              {node.children!.map((child) => renderNode(child, depth + 1))}
            </div>
          )}
        </div>
      );
    }

    return (
      <button
        key={node.id}
        type="button"
        onClick={() => {
          onSelectTab(node.id);
          setIsMobileSidebarOpen(false);
        }}
        className={`flex w-full items-center justify-between rounded-xl py-1.5 pr-3 text-left text-xs transition cursor-pointer ${
          isActive
            ? 'bg-rose-50 font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
            : 'font-medium text-slate-600 hover:bg-pearl-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-charcoal-800 dark:hover:text-slate-100'
        }`}
        style={{ paddingLeft: `${12 + depth * 12}px` }}
      >
        <span className="truncate">{node.label}</span>
      </button>
    );
  };

  const sidebarContent = (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-pearl-200/90 bg-white/95 backdrop-blur-xl dark:border-charcoal-700/80 dark:bg-charcoal-900/95">
      {/* Brand Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-pearl-200/80 px-4 dark:border-charcoal-700/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
            <HeartHandshake size={16} />
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-black text-slate-950 dark:text-white">
              CareOrbit Home Care
            </div>
            <div className="truncate text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              {organization.name || 'Agency Workspace'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCurrentWebsite('hub')}
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg border border-pearl-200 bg-pearl-50 text-slate-500 hover:text-rose-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-400 cursor-pointer"
          title="Back to CareOrbit Hub"
        >
          <ArrowLeft size={13} />
        </button>
        <button
          type="button"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="lg:hidden flex h-7 w-7 items-center justify-center rounded-lg text-slate-500"
        >
          <X size={16} />
        </button>
      </div>

      {/* Navigation Tree */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {HOME_CARE_NAV_SECTIONS.map((sec) => renderNode(sec, 0))}
      </nav>

      {/* Footer User Pill */}
      <div className="border-t border-pearl-200/80 p-3 dark:border-charcoal-700/80">
        <div className="flex items-center gap-2.5 rounded-xl bg-pearl-50 px-3 py-2 dark:bg-charcoal-800/80">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-600 text-xs font-black text-white">
            {(authUser?.fullName || 'U').slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
              {authUser?.fullName || 'Staff Member'}
            </div>
            <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
              {authUser?.title || authUser?.role || 'Home Care'}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full">{sidebarContent}</div>
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};

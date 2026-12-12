import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Menu, X } from 'lucide-react';
import { HOME_CARE_NAV_SECTIONS as HOME_CARE_NAV, HomeCareNavNode } from './homeCareNavigation';

interface HomeCareTopNavProps {
  currentTab: string;
  onSelectTab: (tabId: string) => void;
}

export const HomeCareTopNav: React.FC<HomeCareTopNavProps> = ({
  currentTab,
  onSelectTab,
}) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderDropdownItems = (nodes: HomeCareNavNode[], depth = 0) =>
    nodes.map((node) => {
      const hasChildren = Boolean(node.children && node.children.length > 0);
      if (hasChildren) {
        return (
          <div key={node.id} className="group/sub relative">
            <div className="flex items-center justify-between rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-200 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 cursor-pointer">
              <span>{node.label}</span>
              <ChevronRight size={13} className="opacity-60" />
            </div>
            <div className="hidden group-hover/sub:block lg:absolute lg:left-full lg:top-0 z-50 min-w-[210px] rounded-xl border border-pearl-200 bg-white p-1.5 shadow-xl dark:border-charcoal-700 dark:bg-charcoal-850">
              {renderDropdownItems(node.children!, depth + 1)}
            </div>
          </div>
        );
      }

      const isActive = currentTab === node.id;
      return (
        <button
          key={node.id}
          type="button"
          onClick={() => {
            onSelectTab(node.id);
            setOpenMenuId(null);
            setMobileOpen(false);
          }}
          className={`flex w-full items-center rounded-lg px-3 py-1.5 text-left text-xs transition cursor-pointer ${
            isActive
              ? 'bg-rose-50 font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
              : 'font-medium text-slate-700 hover:bg-pearl-100 hover:text-rose-700 dark:text-slate-200 dark:hover:bg-charcoal-800'
          }`}
        >
          {node.label}
        </button>
      );
    });

  return (
    <nav className="no-print print:hidden relative z-20 border-b border-pearl-200/90 bg-white/95 px-3 sm:px-4 lg:px-6 dark:border-charcoal-700/80 dark:bg-charcoal-900/95">
      {/* Desktop Horizontal Nav */}
      <div className="hidden lg:flex items-center gap-1 py-1.5">
        {HOME_CARE_NAV.map((section) => {
          const isOpen = openMenuId === section.id;
          return (
            <div
              key={section.id}
              className="relative"
              onMouseEnter={() => setOpenMenuId(section.id)}
              onMouseLeave={() => setOpenMenuId(null)}
            >
              <button
                type="button"
                onClick={() => setOpenMenuId(isOpen ? null : section.id)}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  isOpen
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'text-slate-700 hover:bg-pearl-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-charcoal-800'
                }`}
              >
                <span>{section.label}</span>
                <ChevronDown size={13} className="opacity-60" />
              </button>

              {isOpen && section.children && (
                <div className="absolute left-0 top-full z-50 min-w-[220px] rounded-xl border border-pearl-200 bg-white p-1.5 shadow-xl dark:border-charcoal-700 dark:bg-charcoal-850">
                  {renderDropdownItems(section.children)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Mobile / Tablet Nav Toggle */}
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
        <div className="lg:hidden max-h-[65vh] overflow-y-auto border-t border-pearl-200 py-2 space-y-2 dark:border-charcoal-700">
          {HOME_CARE_NAV.map((section) => (
            <div key={section.id} className="space-y-1">
              <div className="px-2 text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                {section.label}
              </div>
              <div className="pl-2 space-y-0.5">
                {section.children && renderDropdownItems(section.children)}
              </div>
            </div>
          ))}
        </div>
      )}
    </nav>
  );
};

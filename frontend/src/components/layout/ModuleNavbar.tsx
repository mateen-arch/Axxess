import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Menu, X } from 'lucide-react';

export interface ModuleNavItem {
  id: string;
  label: string;
  badge?: string;
  children?: ModuleNavItem[];
}

interface ModuleNavbarProps {
  groups: ModuleNavItem[];
  current: string;
  onSelect: (id: string) => void;
}

export const ModuleNavbar: React.FC<ModuleNavbarProps> = ({ groups, current, onSelect }) => {
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderItems = (items: ModuleNavItem[], depth = 0): React.ReactNode => items.map(item => {
    const nested = Boolean(item.children?.length);
    const expanded = openItem === item.id;
    return <div key={`${depth}-${item.id}`} className={`relative ${depth ? 'group/sub' : ''}`} onMouseEnter={() => nested && setOpenItem(item.id)} onMouseLeave={() => nested && setOpenItem(null)}>
      {nested ? <>
        <button type="button" onClick={() => setOpenItem(expanded ? null : item.id)} aria-expanded={expanded} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-rose-50 hover:text-rose-700 dark:text-slate-200 dark:hover:bg-charcoal-800 dark:hover:text-rose-300">
          <span>{item.label}</span>{depth ? <ChevronRight size={13} className="opacity-60" /> : <ChevronDown size={13} className={`opacity-60 transition-transform ${expanded ? 'rotate-180' : ''}`} />}
        </button>
        <div className={`${expanded ? 'block' : 'hidden'} ${depth === 0 ? 'absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2' : 'absolute left-full top-0 z-50 max-lg:left-0 max-lg:top-full'} min-w-[220px] rounded-xl border border-pearl-200 bg-white p-1.5 shadow-xl dark:border-charcoal-700 dark:bg-charcoal-850`}>
          {renderItems(item.children!, depth + 1)}
        </div>
      </> : <button type="button" onClick={() => { onSelect(item.id); setOpenGroup(null); setOpenItem(null); setMobileOpen(false); }} className={`block w-full rounded-lg px-3 py-2 text-left text-xs transition hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-charcoal-800 ${current === item.id ? 'font-bold text-rose-700 dark:text-rose-300' : 'font-medium text-slate-700 dark:text-slate-200'}`}>{item.label}</button>}
    </div>;
  });

  return <nav className="no-print print:hidden relative z-30 shrink-0 border-b border-pearl-200/90 bg-white/95 px-3 sm:px-4 lg:px-6 dark:border-charcoal-700/80 dark:bg-charcoal-900/95">
    <div className="hidden min-h-11 items-center justify-between gap-2 py-1.5 lg:flex">
      {groups.map(group => !group.children?.length ? <button key={group.id} type="button" onClick={() => onSelect(group.id)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-200 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-charcoal-800 dark:hover:text-rose-300 ${current === group.id ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' : 'text-slate-700 dark:text-slate-200'}`}>
        {group.label}{group.badge && <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-black text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">{group.badge}</span>}
      </button> : <div key={group.id} className="group relative flex-1 text-center" onMouseEnter={() => setOpenGroup(group.id)} onMouseLeave={() => { setOpenGroup(null); setOpenItem(null); }}>
        <button type="button" onClick={() => setOpenGroup(openGroup === group.id ? null : group.id)} aria-expanded={openGroup === group.id} className={`inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-all duration-200 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-charcoal-800 dark:hover:text-rose-300 ${openGroup === group.id ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' : 'text-slate-700 dark:text-slate-200'}`}>
          {group.label}<ChevronDown size={13} className={`opacity-60 transition-transform duration-200 ${openGroup === group.id ? 'rotate-180' : ''}`} />
        </button>
        {openGroup === group.id && <div className="absolute left-1/2 top-full z-50 mt-1 min-w-[220px] -translate-x-1/2 rounded-xl border border-pearl-200 bg-white p-1.5 text-left shadow-xl animate-in fade-in slide-in-from-top-1 duration-150 dark:border-charcoal-700 dark:bg-charcoal-850">{renderItems(group.children || [])}</div>}
      </div>)}
    </div>
    <div className="py-2 lg:hidden"><button type="button" onClick={() => setMobileOpen(value => !value)} aria-expanded={mobileOpen} className="inline-flex items-center gap-2 rounded-xl border border-pearl-200 bg-pearl-50 px-3 py-1.5 text-xs font-bold text-slate-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200">{mobileOpen ? <X size={15} /> : <Menu size={15} />}Menu</button></div>
    {mobileOpen && <div className="max-h-[65vh] space-y-2 overflow-y-auto border-t border-pearl-200 py-2 dark:border-charcoal-700">{groups.map(group => !group.children?.length ? <button key={group.id} type="button" onClick={() => { onSelect(group.id); setMobileOpen(false); }} className={`block w-full rounded-lg px-3 py-2 text-left text-xs font-bold ${current === group.id ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' : 'text-slate-700 dark:text-slate-200'}`}>{group.label}{group.badge && ` (${group.badge})`}</button> : <section key={group.id}><h2 className="px-2 py-1 text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">{group.label}</h2>{renderItems(group.children)}</section>)}</div>}
  </nav>;
};

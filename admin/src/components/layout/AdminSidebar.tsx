import React from 'react';
import {
  LayoutDashboard,
  Layers,
  FileClock,
  Sliders,
  ShieldCheck,
  Building2,
  HeartPulse,
  Stethoscope,
  MessageSquare,
  ExternalLink,
  LogOut,
  LifeBuoy,
  Settings2,
} from 'lucide-react';
import { useAdmin, AdminTab } from '../../context/AdminContext';
import { SystemModuleKey } from '../../types/admin';

export const AdminSidebar: React.FC = () => {
  const { activeTab, setActiveTab, selectedModule, setSelectedModule, adminUser, logoutAdmin } = useAdmin();
  const initials = (adminUser?.fullName || 'Admin')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(name => name[0]?.toUpperCase())
    .join('') || 'AD';

  const coreNavItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ElementType;
  }> = [
      { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
      { id: 'agencies', label: 'Agency Registry', icon: Building2 },
      { id: 'patients', label: 'All Patients', icon: HeartPulse },
      { id: 'modules', label: 'Platform Modules', icon: Layers },
      { id: 'audit', label: 'Audit Trail', icon: FileClock },
      { id: 'settings', label: 'System Settings', icon: Sliders },
      { id: 'support', label: 'Support Tickets', icon: LifeBuoy },
      { id: 'operations', label: 'Platform Operations', icon: Settings2 },
    ];

  const modulesList: Array<{ id: SystemModuleKey; label: string; icon: React.ElementType; color: string }> = [
    { id: 'central', label: 'CareOrbit Central', icon: Building2, color: 'text-sky-500' },
    { id: 'home_health', label: 'CareOrbit Home Health', icon: Stethoscope, color: 'text-emerald-500' },
    { id: 'connect', label: 'CareOrbit Connect', icon: MessageSquare, color: 'text-purple-500' },
  ];

  return (
    <aside className="w-64 sm:w-72 bg-white dark:bg-charcoal-850 border-r border-pearl-200 dark:border-charcoal-700 flex flex-col shrink-0 transition-colors select-none">
      {/* 1. Brand Logo Header */}
      <div className="h-16 px-5 border-b border-pearl-200 dark:border-charcoal-700 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20">
            <ShieldCheck size={20} className="stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-black tracking-tight text-slate-900 dark:text-white">CareOrbit</span>
              <span className="px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 font-extrabold text-[9px] uppercase tracking-wider">
                Super Admin
              </span>
            </div>
            <div className="text-[10px] font-semibold text-slate-400">Platform Administration</div>
          </div>
        </div>
      </div>

      {/* 2. Navigation Items */}
      <div className="flex-1 overflow-y-auto px-3 py-5 flex flex-col justify-between gap-6">
        {/* Core Admin */}
        <div>
          <div className="px-3 mb-2.5 text-[10px] font-extrabold tracking-wider uppercase text-slate-400 dark:text-slate-500">
            Core Administration
          </div>
          <nav className="space-y-1.5">
            {coreNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${isActive
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-extrabold shadow-2xs border-rose-200/60 dark:border-rose-900/40'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-pearl-100 dark:hover:bg-charcoal-750 hover:text-slate-900 dark:hover:text-white'
                    }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 flex items-center justify-center shrink-0">
                      <Icon size={16} className={isActive ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'} />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-pearl-200/80 dark:border-charcoal-700/80 mx-2" />

        {/* 3. The Three System Modules (Managed Separately) */}
        <div>
          <div className="px-3 mb-2.5 flex items-center justify-between">
            <span className="text-[10px] font-extrabold tracking-wider uppercase text-slate-400 dark:text-slate-500">
              Module Shortcuts
            </span>
          </div>
          <div className="space-y-1.5">
            {modulesList.map((m) => {
              const MIcon = m.icon;
              const isSelected = activeTab === 'modules' && selectedModule === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setActiveTab('modules');
                    setSelectedModule(m.id);
                  }}
                  className={`w-full flex items-center px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${isSelected
                      ? 'bg-pearl-200/80 dark:bg-charcoal-750 text-slate-950 dark:text-white font-extrabold border-pearl-300 dark:border-charcoal-600 shadow-2xs'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-pearl-100 dark:hover:bg-charcoal-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 flex items-center justify-center shrink-0">
                      <MIcon size={16} className={m.color} />
                    </span>
                    <span className="truncate">{m.label}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Bottom Client Launcher & Signed-In Admin Card */}
      <div className="p-3 border-t border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800/40 space-y-2.5">
        <a
          href="https://careorbit-central.vercel.app/hub#top"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-charcoal-800 hover:border-rose-300 hover:text-rose-600 transition-all border border-pearl-200 dark:border-charcoal-700 shadow-2xs group cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <ExternalLink size={15} className="text-slate-400 group-hover:text-rose-600 transition-colors" />
            <span>Open Client Platform</span>
          </div>
        </a>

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
                {adminUser?.title || 'Super Administrator'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={logoutAdmin}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer shrink-0"
            title="Sign out"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>

    </aside>
  );
};

import React from 'react';
import { X, Building2, Stethoscope, MessageSquare, ArrowRight, LayoutGrid } from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';

interface AppSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AppSwitcherModal: React.FC<AppSwitcherModalProps> = ({ isOpen, onClose }) => {
  const { currentWebsite, setCurrentWebsite, authUser } = useHealthcare();

  if (!isOpen) return null;

  const websites = [
    {
      id: 'central' as const,
      title: 'CareOrbit Central',
      category: 'Enterprise, Intake & Operations Hub',
      icon: Building2,
      color: 'from-blue-600 to-indigo-600',
      badge: 'Active System',
      description: 'Executive census dashboard, central intake pipeline, patient directory & charts, schedule center, and reports.'
    },
    {
      id: 'connect' as const,
      title: 'CareOrbit Connect',
      category: 'Messaging & Route Planner',
      icon: MessageSquare,
      color: 'from-purple-600 to-pink-600',
      badge: 'Active System',
      description: 'HIPAA care team messaging and daily territory route planner with Leaflet GIS map.'
    },
    {
      id: 'home_health' as const,
      title: 'CareOrbit Home Health',
      category: 'Clinical Point-of-Care EHR',
      icon: Stethoscope,
      color: 'from-amber-600 to-rose-600',
      badge: 'Active System',
      description: 'Comprehensive point-of-care clinical EHR platform with automated OASIS-E engine, schedule tasks, and patient encounters.'
    },
    {
      id: 'home_care' as const,
      title: 'CareOrbit Home Care',
      category: 'Personal & Medical Home Care',
      icon: Stethoscope,
      color: 'from-rose-600 to-amber-600',
      badge: 'Active System',
      description: 'Non-medical and medical home care workspace for client management, shift scheduling, EVV compliance, and QA.'
    }
  ];
  const isAdminUser = Boolean(
    authUser?.isSuperAdmin ||
      ['admin', 'agency_admin', 'administrator'].includes((authUser?.role || '').toLowerCase())
  );
  const accessibleWebsites = websites.filter(
    (app) =>
      !authUser?.moduleAccess ||
      authUser.moduleAccess.includes(app.id) ||
      (isAdminUser && app.id === 'home_care' && authUser.moduleAccess.includes('home_health')) ||
      (isAdminUser &&
        app.id === 'connect' &&
        (authUser.moduleAccess.includes('central') ||
          authUser.moduleAccess.includes('home_health') ||
          authUser.moduleAccess.includes('home_care')))
  );

  const handleSelect = (id: 'central' | 'home_health' | 'home_care' | 'connect') => {
    setCurrentWebsite(id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs animate-fadeIn">
      <div 
        className="relative w-full max-w-xl bg-white dark:bg-charcoal-850 rounded-3xl shadow-2xl border border-pearl-200 dark:border-charcoal-700 overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-pearl-200 dark:border-charcoal-700 bg-pearl-50/70 dark:bg-charcoal-800/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <LayoutGrid size={20} />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 dark:text-white text-base">CareOrbit App Switcher</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Switch workspace or return to the main portal</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-pearl-100 dark:hover:bg-charcoal-700 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Apps List */}
        <div className="p-4 space-y-2.5">
          {accessibleWebsites.map(app => {
            const Icon = app.icon;
            const isCurrent = currentWebsite === app.id;

            return (
              <div
                key={app.id}
                onClick={() => handleSelect(app.id)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 group ${
                  isCurrent
                    ? 'border-rose-500 bg-rose-50/40 dark:bg-rose-950/20 shadow-xs ring-1 ring-rose-500/20'
                    : 'border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 hover:bg-pearl-50 dark:hover:bg-charcoal-750'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-2xs shrink-0 group-hover:bg-rose-600 group-hover:text-white transition-all">
                    <Icon size={20} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-extrabold text-sm text-slate-900 dark:text-white group-hover:text-rose-600 transition-colors truncate">
                        {app.title}
                      </h4>
                      {isCurrent && (
                        <span className="px-2 py-0.2 rounded-full text-[9px] font-black uppercase tracking-wider bg-rose-600 text-white">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {app.description}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-1.5 text-xs font-bold text-rose-600 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span>Open</span>
                  <ArrowRight size={13} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-4 pb-4">
          <button
            type="button"
            onClick={() => {
              setCurrentWebsite('hub');
              onClose();
            }}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-rose-700 px-5 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 hover:from-rose-500 hover:to-rose-600 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-charcoal-850"
          >
            <ArrowRight size={16} className="rotate-180" />
            Return to Portal Hub
          </button>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-pearl-50/60 dark:bg-charcoal-800/40 border-t border-pearl-200 dark:border-charcoal-700">
          <span className="text-xs text-slate-400 font-medium">Standards Home Care Suite</span>
        </div>
      </div>
    </div>
  );
};


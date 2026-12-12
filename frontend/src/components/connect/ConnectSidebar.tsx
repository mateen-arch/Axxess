import React from 'react';
import { CheckSquare, MessageSquare } from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';

export const ConnectSidebar: React.FC = () => {
  const { connectModule, setConnectModule } = useHealthcare();

  return (
    <nav className="no-print print:hidden flex items-center gap-2 border-b border-pearl-200/90 bg-white/95 px-3 sm:px-4 lg:px-6 py-1.5 dark:border-charcoal-700/80 dark:bg-charcoal-900/95">
      <button
        type="button"
        onClick={() => setConnectModule('connect')}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
          connectModule === 'connect'
            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
            : 'text-slate-700 hover:bg-pearl-100 dark:text-slate-200 dark:hover:bg-charcoal-800'
        }`}
      >
        <MessageSquare size={14} />
        <span>Care Team Chat</span>
      </button>

      <button
        type="button"
        onClick={() => setConnectModule('planner')}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
          connectModule === 'planner'
            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
            : 'text-slate-700 hover:bg-pearl-100 dark:text-slate-200 dark:hover:bg-charcoal-800'
        }`}
      >
        <CheckSquare size={14} />
        <span>Route Planner</span>
      </button>
    </nav>
  );
};

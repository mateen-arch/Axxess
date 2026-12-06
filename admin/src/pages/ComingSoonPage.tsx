import React from 'react';
import { Clock } from 'lucide-react';

interface ComingSoonPageProps {
  sectionTitle: string;
  pageTitle: string;
  icon: React.ElementType;
}

export const ComingSoonPage: React.FC<ComingSoonPageProps> = ({
  sectionTitle,
  pageTitle,
  icon: Icon,
}) => {
  return (
    <div className="h-full min-h-[420px] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-3xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-850 p-8 text-center shadow-xs">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-4 border border-rose-200/70 dark:border-rose-900/50">
          <Icon size={26} />
        </div>
        <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          {sectionTitle}
        </div>
        <h2 className="mt-1 text-xl font-black text-slate-900 dark:text-white tracking-tight">
          {pageTitle}
        </h2>
        <div className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/50 text-xs font-extrabold">
          <Clock size={13} />
          <span>Coming Soon</span>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { CheckCircle2, Mail, PenTool } from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';

interface HomeCareResetSignaturePageProps {
  onCancel: () => void;
}

export const HomeCareResetSignaturePage: React.FC<HomeCareResetSignaturePageProps> = ({
  onCancel,
}) => {
  const { authUser } = useHealthcare();
  const [isSent, setIsSent] = useState(false);

  const userEmail = authUser?.email || 'admin@careorbit.com';

  const handleResetSignature = () => {
    setIsSent(true);
    setTimeout(() => setIsSent(false), 4500);
  };

  return (
    <div className="mx-auto max-w-2xl pt-6 animate-in fade-in duration-300">
      {isSent && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4" />
          <span>Signature reset instructions sent to {userEmail}.</span>
        </div>
      )}

      <div className="rounded-2xl border border-pearl-200/90 bg-white p-6 sm:p-8 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <PenTool size={18} />
          </div>
          <h1 className="text-lg font-black text-slate-950 dark:text-white">
            Reset Signature
          </h1>
        </div>

        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          Click on the button below to reset your signature. An e-mail with instructions on how to reset your signature will be sent to{' '}
          <span className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
            <Mail size={12} />
            {userEmail}
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleResetSignature}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-rose-600 px-5 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 cursor-pointer"
          >
            <PenTool size={14} />
            <span>Reset Signature</span>
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-xl border border-pearl-200 bg-white px-5 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-pearl-50 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

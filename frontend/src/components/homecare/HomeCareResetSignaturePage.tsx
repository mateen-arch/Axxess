import React, { useState } from 'react';
import { CheckCircle2, Mail, PenTool, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';

interface HomeCareResetSignaturePageProps {
  onCancel: () => void;
}

export const HomeCareResetSignaturePage: React.FC<HomeCareResetSignaturePageProps> = ({
  onCancel,
}) => {
  const { authUser } = useHealthcare();
  const userEmail = authUser?.email || 'admin@careorbit.health';

  const [newSignature, setNewSignature] = useState('');
  const [confirmSignature, setConfirmSignature] = useState('');
  const [reason, setReason] = useState('Forgot current electronic signature');
  const [sendEmailCopy, setSendEmailCopy] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (newSignature && newSignature !== confirmSignature) {
      setErrorMessage('New Signature and Confirm New Signature do not match.');
      return;
    }
    setIsSending(true);
    setTimeout(() => {
      setIsSending(false);
      setNewSignature('');
      setConfirmSignature('');
      showToast(`Signature reset instructions have been sent to ${userEmail}.`);
    }, 350);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 animate-in fade-in duration-300">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMessage}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-pearl-200/90 bg-white/95 p-4 sm:p-5 shadow-xs backdrop-blur-md dark:border-charcoal-700/80 dark:bg-charcoal-850/95">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <PenTool size={22} />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-950 dark:text-white">
              Reset Signature
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Reset your CareOrbit Home Care electronic signature or send reset instructions to your registered email.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:bg-pearl-50 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <X size={13} />
            <span>Cancel</span>
          </button>
          <button
            type="submit"
            disabled={isSending}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw size={13} className={isSending ? 'animate-spin' : ''} />
            <span>{isSending ? 'Sending...' : 'Reset Signature'}</span>
          </button>
        </div>
      </div>

      {/* Section 1: Account & Email Verification */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-5 sm:p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
          <Mail size={16} className="text-rose-600" />
          <span>Email Verification &amp; Delivery</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Registered Admin Email
            </label>
            <input
              type="email"
              readOnly
              value={userEmail}
              className="h-10 w-full rounded-xl border border-pearl-200 bg-pearl-50 px-3 text-xs font-semibold text-slate-700 dark:border-charcoal-700 dark:bg-charcoal-900 dark:text-slate-300"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Reason for Reset
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              <option value="Forgot current electronic signature">Forgot current electronic signature</option>
              <option value="Security rotation / periodic update">Security rotation / periodic update</option>
              <option value="Account compromised or locked">Account compromised or locked</option>
            </select>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={sendEmailCopy}
            onChange={(e) => setSendEmailCopy(e.target.checked)}
            className="h-4 w-4 rounded border-pearl-300 text-rose-600 focus:ring-rose-500"
          />
          <span>Send an e-mail with instructions on how to reset your signature to {userEmail}</span>
        </label>
      </section>

      {/* Section 2: New Electronic Signature */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-5 sm:p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
          <ShieldCheck size={16} className="text-rose-600" />
          <span>Set New Electronic Signature (Optional)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              New Signature
            </label>
            <input
              type="password"
              value={newSignature}
              onChange={(e) => setNewSignature(e.target.value)}
              placeholder="Enter new electronic signature"
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Confirm New Signature
            </label>
            <input
              type="password"
              value={confirmSignature}
              onChange={(e) => setConfirmSignature(e.target.value)}
              placeholder="Confirm new electronic signature"
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>
        </div>
      </section>
    </form>
  );
};

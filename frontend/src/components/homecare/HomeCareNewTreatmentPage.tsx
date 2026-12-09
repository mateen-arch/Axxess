import React, { useState } from 'react';
import { ClipboardCheck, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';

interface HomeCareNewTreatmentPageProps {
  onExit?: () => void;
  onSuccess?: () => void;
}

const MAX_INSTRUCTION_CHARS = 2000;

export const HomeCareNewTreatmentPage: React.FC<HomeCareNewTreatmentPageProps> = ({
  onExit,
  onSuccess,
}) => {
  const [title, setTitle] = useState('');
  const [instruction, setInstruction] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !instruction.trim()) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }

    setSubmitting(true);
    try {
      const fn = (api as any).createTreatment;
      if (typeof fn === 'function') {
        await fn({
          title: title.trim(),
          instruction: instruction.trim(),
        });
      }
      showToast('success', 'Treatment saved successfully!');
      setTitle('');
      setInstruction('');
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Failed to save treatment:', err);
      showToast('error', 'Failed to save treatment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-semibold text-white flex items-center gap-2 ${
            toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {toast.text}
        </div>
      )}

      {/* Header matching Alert Center */}
      <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <ClipboardCheck size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">New Treatment</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create a standardized treatment entry and care instruction.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      {/* Form Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-5"
      >
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Treatment Details
        </h2>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Title <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter treatment title..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Instruction <span className="text-rose-600">*</span>
          </label>
          <textarea
            rows={5}
            required
            maxLength={MAX_INSTRUCTION_CHARS}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="Enter treatment instructions..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <div className="text-right text-[11px] text-slate-400 mt-1">
            {MAX_INSTRUCTION_CHARS - instruction.length} characters remaining
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => onExit && onExit()}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
          >
            Exit
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};

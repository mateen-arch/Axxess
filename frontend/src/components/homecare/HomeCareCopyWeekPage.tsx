import React, { useState, useMemo } from 'react';
import { Copy, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';

interface HomeCareCopyWeekPageProps {
  onClose?: () => void;
}

const CONFLICT_OPTIONS = [
  'Skip Conflicting Tasks',
  'Copy Anyway (Flag Conflict)',
  'Leave Unassigned',
  'Cancel Copy on Conflict',
];

const calcEndDate = (start: string, weeks: number) => {
  if (!start || !weeks || weeks < 1) return '';
  const d = new Date(`${start}T00:00:00`);
  if (isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + weeks * 7 - 1);
  return d.toISOString().slice(0, 10);
};

export const HomeCareCopyWeekPage: React.FC<HomeCareCopyWeekPageProps> = ({ onClose }) => {
  const { patients, visits } = useHealthcare();

  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);
  const [selectedTasks, setSelectedTasks] = useState<string[]>([]);

  const [authConflict, setAuthConflict] = useState('Skip Conflicting Tasks');
  const [clientConflict, setClientConflict] = useState('Skip Conflicting Tasks');
  const [caregiverConflict, setCaregiverConflict] = useState('Leave Unassigned');

  const [sourceStart, setSourceStart] = useState('');
  const [sourceWeeks, setSourceWeeks] = useState(1);

  const [destStart, setDestStart] = useState('');
  const [destWeeks, setDestWeeks] = useState(1);

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const availableTasks = useMemo(() => {
    const set = new Set<string>();
    (visits || []).forEach((v: any) => {
      if (selectedClientIds.length === 0 || selectedClientIds.includes(String(v.patientId))) {
        set.add(v.visitType || 'Home Care Visit');
      }
    });
    if (set.size === 0) {
      set.add('Home Care Visit');
      set.add('Personal Care Aide');
      set.add('Companion');
    }
    return Array.from(set);
  }, [visits, selectedClientIds]);

  const sourceEnd = useMemo(() => calcEndDate(sourceStart, sourceWeeks), [sourceStart, sourceWeeks]);
  const destEnd = useMemo(() => calcEndDate(destStart, destWeeks), [destStart, destWeeks]);

  const handleCopy = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      selectedClientIds.length === 0 ||
      selectedTasks.length === 0 ||
      !sourceStart ||
      !destStart ||
      sourceWeeks < 1 ||
      destWeeks < 1
    ) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      showToast(
        'success',
        `Copied ${selectedTasks.length} task type(s) for ${selectedClientIds.length} client(s) from ${sourceStart} to ${destStart}.`
      );
    }, 400);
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
            <Copy size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">Copy Week</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Copy scheduled tasks from source weeks to destination weeks with conflict handling.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      <form onSubmit={handleCopy} className="space-y-5">
        {/* 2. SELECTION */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            Selection
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Clients <span className="text-rose-600">*</span>
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {selectedClientIds.map((cid) => {
                  const p = (patients || []).find((x: any) => String(x.id) === cid);
                  return (
                    <span key={cid} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 text-xs font-medium">
                      {p ? `${p.lastName}, ${p.firstName}` : cid}
                      <button type="button" onClick={() => setSelectedClientIds((prev) => prev.filter((x) => x !== cid))}>
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value && !selectedClientIds.includes(e.target.value)) {
                    setSelectedClientIds((p) => [...p, e.target.value]);
                  }
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">+ Add Client...</option>
                {(patients || []).map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.lastName}, {p.firstName} {p.mrn ? `(${p.mrn})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Authorized Tasks <span className="text-rose-600">*</span>
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {selectedTasks.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-200 text-slate-800 text-xs font-medium">
                    {t}
                    <button type="button" onClick={() => setSelectedTasks((prev) => prev.filter((x) => x !== t))}>
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value && !selectedTasks.includes(e.target.value)) {
                    setSelectedTasks((p) => [...p, e.target.value]);
                  }
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">+ Add Authorized Task...</option>
                {availableTasks.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* 3. CONFLICT HANDLING */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            Conflict Handling
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Authorization Conflicts <span className="text-rose-600">*</span>
              </label>
              <select value={authConflict} onChange={(e) => setAuthConflict(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                {CONFLICT_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Client Schedule Conflicts <span className="text-rose-600">*</span>
              </label>
              <select value={clientConflict} onChange={(e) => setClientConflict(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                {CONFLICT_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Caregiver Schedule Conflicts <span className="text-rose-600">*</span>
              </label>
              <select value={caregiverConflict} onChange={(e) => setCaregiverConflict(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                {CONFLICT_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>
        </section>

        {/* 4. SOURCE & 5. DESTINATION */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
              Source
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Start Date <span className="text-rose-600">*</span>
                </label>
                <input type="date" required value={sourceStart} onChange={(e) => setSourceStart(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Weeks to Copy <span className="text-rose-600">*</span>
                </label>
                <input type="number" min={1} max={52} required value={sourceWeeks} onChange={(e) => setSourceWeeks(Number(e.target.value))} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">End Date</label>
                <input type="date" readOnly value={sourceEnd} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 text-slate-500" />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
              Destination
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Start Date <span className="text-rose-600">*</span>
                </label>
                <input type="date" required value={destStart} onChange={(e) => setDestStart(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Weeks to Copy To <span className="text-rose-600">*</span>
                </label>
                <input type="number" min={1} max={52} required value={destWeeks} onChange={(e) => setDestWeeks(Number(e.target.value))} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">End Date</label>
                <input type="date" readOnly value={destEnd} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 text-slate-500" />
              </div>
            </div>
          </section>
        </div>

        {/* 6. FORM ACTIONS */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={() => onClose && onClose()} className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold">
            Close
          </button>
          <button type="submit" disabled={submitting} className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50">
            {submitting ? 'Copying...' : 'Copy Tasks'}
          </button>
        </div>
      </form>
    </div>
  );
};

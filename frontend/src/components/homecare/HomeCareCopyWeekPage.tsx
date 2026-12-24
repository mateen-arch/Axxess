import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Copy, CheckCircle2, AlertTriangle, X, Search, ChevronDown } from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface HomeCareCopyWeekPageProps {
  onClose?: () => void;
}

const AUTH_TASK_GROUPS: { heading: string; items: string[] }[] = [
  {
    heading: 'Assessments',
    items: [
      'Home Health Other, Assessment',
      'Non-Oasis Discharge',
      'Non-Oasis Recertification',
      'Non-Oasis Start of Care',
      'PT Evaluation',
    ],
  },
  {
    heading: 'Visit Notes',
    items: [
      'Certified HHA, hourly',
      'Certified HHA, hourly - AM',
      'Certified HHA, hourly - PM',
      'Certified HHA, Other (15 min)',
      'Chore',
      'CNA',
      'Communication Note',
      'Companion',
      'Complex Care SN',
      'Continuous Care Flow sheet',
      'HHA Introductory Visit',
      'HHA Level 1',
      'HHA Level 2',
      'HHA Level 3',
      'HHA Level 4',
      'HHA Visit',
      'Home Health Other, MAV',
      'Home Maker Note',
      'Homemaker/Personal Care',
      'LPN Skilled Nursing Daytime',
      'LPN Skilled Nursing Holiday',
      'LPN Skilled Nursing Nights',
      'LPN Skilled Nursing Weekend',
      'LPN Visit',
      'LPN, in School',
      'LPN, Other (15 min)',
      'Occupational Therapy Visit',
      'OT Visit',
      'Overtime - LPN Skilled Nursing Daytime',
      'Overtime - LPN Skilled Nursing Holiday',
      'Overtime - LPN Skilled Nursing Nights',
      'Overtime - LPN Skilled Nursing Weekend',
      'Overtime - RN Skilled Nursing Daytime',
      'Overtime - RN Skilled Nursing Holiday',
      'Overtime - RN Skilled Nursing Night',
      'Overtime - RN Skilled Nursing Weekend',
      'OXYGEN SAFETY CHECKLIST',
      'PCA',
      'Personal Care',
      'Physical Therapy Visit',
      'PT Visit',
      'RN Skilled Nursing Daytime',
      'RN Skilled Nursing Holiday',
      'RN Skilled Nursing Nights',
      'RN Skilled Nursing Weekend',
      'RN, in School',
      'RN, Other (15 min)',
      'Skilled Nursing Visit',
      'SN Orientation/Training Visit',
      'Speech Therapy Visit',
      'ST Visit',
      'Supportive Home Care Aide',
      'Treatment Profile',
      'VERBAL ORDER',
    ],
  },
  {
    heading: 'Care Plans',
    items: ['HHA Care Plan', 'Plan of Care'],
  },
  {
    heading: 'Orders',
    items: ['Physician Order', 'Plan of Treatment/Care'],
  },
  {
    heading: 'Coordination of Care',
    items: [
      '60-Day Summary/Case Conference',
      'Coordination of Care',
      'SN Discharge Summary',
      'Transfer Summary',
    ],
  },
  {
    heading: 'Supervisory',
    items: ['HHA Supervisory Visit', 'LPN Supervisory Visit'],
  },
];

const ALL_AUTH_TASKS = AUTH_TASK_GROUPS.flatMap((g) => g.items);

const AUTH_CONFLICT_OPTIONS = [
  'Ignore and Schedule Anyway',
  'Reject/Skip Task',
];

const CLIENT_CONFLICT_OPTIONS = [
  'Ignore and Schedule Anyway',
  'Reject/Skip Task',
];

const CAREGIVER_CONFLICT_OPTIONS = [
  'Ignore and Schedule Anyway',
  'Reject/Skip Task',
  'Unassign Caregiver and Schedule As Normal',
];

const calcEndDate = (start: string, weeks: number) => {
  if (!start || !weeks || weeks < 1) return '';
  const d = new Date(`${start}T00:00:00`);
  if (isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + weeks * 7 - 1);
  return d.toISOString().slice(0, 10);
};

export const HomeCareCopyWeekPage: React.FC<HomeCareCopyWeekPageProps> = ({ onClose }) => {
  const { patients: contextPatients } = useHealthcare();
  const [clients, setClients] = useState<any[]>(() =>
    (contextPatients || []).filter(
      (p: any) => !p.serviceLine || String(p.serviceLine).toLowerCase() === 'home_care'
    )
  );
  const [loadingClients, setLoadingClients] = useState(false);

  // Dynamically fetch live Home Care clients from the database
  useEffect(() => {
    let active = true;
    setLoadingClients(true);
    api
      .getPatients('home_care')
      .then((res: any) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : res?.patients || [];
        setClients(list);
      })
      .catch((err) => {
        console.error('Failed to fetch Home Care clients for Copy Week:', err);
        if (active) {
          setClients(
            (contextPatients || []).filter(
              (p: any) => !p.serviceLine || String(p.serviceLine).toLowerCase() === 'home_care'
            )
          );
        }
      })
      .finally(() => {
        if (active) setLoadingClients(false);
      });
    return () => {
      active = false;
    };
  }, [contextPatients]);

  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);
  const [selectedTasks, setSelectedTasks] = useState<string[]>([]);
  const [taskDropdownOpen, setTaskDropdownOpen] = useState(false);
  const [taskKeyword, setTaskKeyword] = useState('');
  const taskBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (taskBoxRef.current && !taskBoxRef.current.contains(e.target as Node)) {
        setTaskDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const [authConflict, setAuthConflict] = useState('');
  const [clientConflict, setClientConflict] = useState('');
  const [caregiverConflict, setCaregiverConflict] = useState('');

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

  const filteredTaskGroups = useMemo(() => {
    const q = taskKeyword.trim().toLowerCase();
    if (!q) return AUTH_TASK_GROUPS;
    return AUTH_TASK_GROUPS.map((g) => ({
      heading: g.heading,
      items: g.items.filter(
        (item) => item.toLowerCase().includes(q) || g.heading.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [taskKeyword]);

  const toggleTask = (task: string) => {
    setSelectedTasks((prev) =>
      prev.includes(task) ? prev.filter((x) => x !== task) : [...prev, task]
    );
  };

  const checkAllVisible = () => {
    const visible = filteredTaskGroups.flatMap((g) => g.items);
    setSelectedTasks((prev) => Array.from(new Set([...prev, ...visible])));
  };

  const uncheckAll = () => {
    setSelectedTasks([]);
  };

  const sourceEnd = useMemo(() => calcEndDate(sourceStart, sourceWeeks), [sourceStart, sourceWeeks]);
  const destEnd = useMemo(() => calcEndDate(destStart, destWeeks), [destStart, destWeeks]);

  const handleCopy = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      selectedClientIds.length === 0 ||
      selectedTasks.length === 0 ||
      !authConflict ||
      !clientConflict ||
      !caregiverConflict ||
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

      {/* Header */}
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
        {/* SELECTION */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            Selection
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {/* Clients (dynamic from DB) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Clients <span className="text-rose-600">*</span>
              </label>
              {selectedClientIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {selectedClientIds.map((cid) => {
                    const p = clients.find((x: any) => String(x.id) === cid);
                    return (
                      <span
                        key={cid}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 text-xs font-medium"
                      >
                        {p ? `${p.lastName}, ${p.firstName}` : cid}
                        <button
                          type="button"
                          onClick={() => setSelectedClientIds((prev) => prev.filter((x) => x !== cid))}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value && !selectedClientIds.includes(e.target.value)) {
                    setSelectedClientIds((p) => [...p, e.target.value]);
                  }
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">
                  {loadingClients
                    ? 'Loading clients...'
                    : clients.length === 0
                    ? 'No clients found in database'
                    : '+ Add Client...'}
                </option>
                {clients.map((p: any) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.lastName}, {p.firstName} {p.mrn ? `(${p.mrn})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Authorized Tasks (grouped searchable multi-select with Check all / Uncheck all) */}
            <div ref={taskBoxRef} className="relative">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Authorized Tasks <span className="text-rose-600">*</span>
              </label>
              {selectedTasks.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2 max-h-20 overflow-y-auto">
                  {selectedTasks.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-medium"
                    >
                      {t}
                      <button type="button" onClick={() => toggleTask(t)}>
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setTaskDropdownOpen((prev) => !prev)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-left cursor-pointer"
              >
                <span className={selectedTasks.length > 0 ? 'text-slate-900 dark:text-white font-semibold' : 'text-slate-500'}>
                  {selectedTasks.length > 0
                    ? `${selectedTasks.length} of ${ALL_AUTH_TASKS.length} task(s) selected`
                    : '+ Add Authorized Task...'}
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${taskDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {taskDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
                  {/* Search box */}
                  <div className="p-2 border-b border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={taskKeyword}
                        onChange={(e) => setTaskKeyword(e.target.value)}
                        placeholder="Enter keywords"
                        autoFocus
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
                      />
                    </div>
                    <div className="flex items-center justify-between px-1 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={checkAllVisible}
                        className="text-rose-600 hover:underline cursor-pointer"
                      >
                        Check all
                      </button>
                      <button
                        type="button"
                        onClick={uncheckAll}
                        className="text-slate-500 hover:text-slate-800 dark:hover:text-white hover:underline cursor-pointer"
                      >
                        Uncheck all
                      </button>
                    </div>
                  </div>

                  {/* Grouped scrollable options */}
                  <div className="max-h-72 overflow-y-auto p-1.5 space-y-2">
                    {filteredTaskGroups.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        No matching tasks found.
                      </div>
                    ) : (
                      filteredTaskGroups.map((group) => (
                        <div key={group.heading}>
                          <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 rounded-md sticky top-0">
                            {group.heading} ({group.items.length})
                          </div>
                          <div className="mt-1 space-y-0.5">
                            {group.items.map((item) => {
                              const checked = selectedTasks.includes(item);
                              return (
                                <label
                                  key={`${group.heading}-${item}`}
                                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleTask(item)}
                                    className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 accent-rose-600"
                                  />
                                  <span className="text-slate-700 dark:text-slate-200">{item}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* CONFLICT HANDLING */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            Conflict Handling
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Authorization Conflicts <span className="text-rose-600">*</span>
              </label>
              <select
                required
                value={authConflict}
                onChange={(e) => setAuthConflict(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">Select</option>
                {AUTH_CONFLICT_OPTIONS.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Client Schedule Conflicts <span className="text-rose-600">*</span>
              </label>
              <select
                required
                value={clientConflict}
                onChange={(e) => setClientConflict(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">Select</option>
                {CLIENT_CONFLICT_OPTIONS.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Caregiver Schedule Conflicts <span className="text-rose-600">*</span>
              </label>
              <select
                required
                value={caregiverConflict}
                onChange={(e) => setCaregiverConflict(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">Select</option>
                {CAREGIVER_CONFLICT_OPTIONS.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* SOURCE & DESTINATION */}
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
                <input
                  type="date"
                  required
                  value={sourceStart}
                  onChange={(e) => setSourceStart(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Weeks to Copy <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={52}
                  required
                  value={sourceWeeks}
                  onChange={(e) => setSourceWeeks(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">End Date</label>
                <input
                  type="date"
                  readOnly
                  value={sourceEnd}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 text-slate-500"
                />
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
                <input
                  type="date"
                  required
                  value={destStart}
                  onChange={(e) => setDestStart(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Weeks to Copy To <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={52}
                  required
                  value={destWeeks}
                  onChange={(e) => setDestWeeks(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">End Date</label>
                <input
                  type="date"
                  readOnly
                  value={destEnd}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 text-slate-500"
                />
              </div>
            </div>
          </section>
        </div>

        {/* FORM ACTIONS */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => onClose && onClose()}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
          >
            Close
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {submitting ? 'Copying...' : 'Copy Tasks'}
          </button>
        </div>
      </form>
    </div>
  );
};

import React, { useState, useEffect, useMemo } from 'react';
import {
  CalendarRange,
  CheckCircle2,
  AlertTriangle,
  Search,
  StickyNote,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface HomeCareNewCarePeriodPageProps {
  onCancel?: () => void;
  onSuccess?: () => void;
}

const CARE_PERIOD_LENGTHS = [
  'Open',
  '30 Days',
  '60 Days',
  '90 Days',
  '180 Days',
  '365 Days',
];

export const HomeCareNewCarePeriodPage: React.FC<HomeCareNewCarePeriodPageProps> = ({
  onCancel,
  onSuccess,
}) => {
  const { patients, clinicians } = useHealthcare();
  const [physicians, setPhysicians] = useState<any[]>([]);

  useEffect(() => {
    const pFn = (api as any).getPhysicians;
    if (typeof pFn === 'function') {
      pFn()
        .then((res: any) => setPhysicians(Array.isArray(res) ? res : res?.physicians || []))
        .catch(() => {});
    }
  }, []);

  const [selectedClientId, setSelectedClientId] = useState('');
  useEffect(() => {
    try {
      const savedId = sessionStorage.getItem('careorbit_selected_client_id');
      if (savedId && (patients || []).some((p: any) => String(p.id) === String(savedId))) {
        setSelectedClientId(savedId);
        sessionStorage.removeItem('careorbit_selected_client_id');
      }
    } catch {}
  }, [patients]);
  const [clientOpen, setClientOpen] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [carePeriodStartDate, setCarePeriodStartDate] = useState('');
  const [carePeriodLength, setCarePeriodLength] = useState('Open');
  const [socDate, setSocDate] = useState('');
  const [caseManager, setCaseManager] = useState('');
  const [primaryPhysician, setPrimaryPhysician] = useState('');
  const [comments, setComments] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const selectedClient = useMemo(
    () => (patients || []).find((p: any) => String(p.id) === selectedClientId),
    [patients, selectedClientId]
  );

  const socOptions = useMemo(() => {
    if (!selectedClient) return [];
    const sc = selectedClient as any;
    const list: string[] = [];
    if (sc.startOfCare) list.push(sc.startOfCare);
    if (sc.socDate && !list.includes(sc.socDate)) {
      list.push(sc.socDate);
    }
    return list;
  }, [selectedClient]);

  useEffect(() => {
    if (socOptions.length > 0) {
      setSocDate(socOptions[0]);
    } else {
      setSocDate('');
    }
  }, [socOptions]);

  useEffect(() => {
    if (!selectedClient) return;
    const sc = selectedClient as any;
    const soc = String(sc.startOfCare || sc.socDate || '').slice(0, 10);
    const cpStart = String(sc.carePeriodStartDate || sc.episodeStart || soc || new Date().toISOString().slice(0, 10)).slice(0, 10);
    if (cpStart) setCarePeriodStartDate(cpStart);
    if (sc.carePeriodLength) setCarePeriodLength(sc.carePeriodLength);
    if (soc) setSocDate(soc);
    if (sc.caseManager) setCaseManager(sc.caseManager);
    if (sc.primaryPhysician) setPrimaryPhysician(sc.primaryPhysician);
  }, [selectedClient]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClientId || !carePeriodStartDate || !caseManager) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createEpisode({
        patientId: selectedClientId,
        episodeStartDate: carePeriodStartDate,
        length: carePeriodLength,
        startOfCareDate: socDate || carePeriodStartDate,
        caseManager,
        primaryPhysician,
        comments,
      });
      showToast('success', 'Care Period created successfully!');
      setSelectedClientId('');
      setCarePeriodStartDate('');
      setCarePeriodLength('Open');
      setCaseManager('');
      setPrimaryPhysician('');
      setComments('');
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Failed to create care period:', err);
      showToast('error', 'Failed to create care period. Please try again.');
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
            <CalendarRange size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">New Care Period</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create and configure a new care period for an active client.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 2. CLIENT */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            Client
          </h2>
          <div className="max-w-md">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Client <span className="text-rose-600">*</span>
            </label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setClientOpen((p) => !p)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-left cursor-pointer"
              >
                <span className={selectedClientId ? 'text-slate-900 dark:text-white' : 'text-slate-400'}>
                  {(() => {
                    const found = (patients || []).find((p: any) => String(p.id) === String(selectedClientId));
                    return found ? `${found.lastName}, ${found.firstName}${found.mrn ? ` (${found.mrn})` : ''}` : '-- Select Client --';
                  })()}
                </span>
                <span className="text-[10px] text-slate-400">▼</span>
              </button>

              {clientOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setClientOpen(false)} />
                  <div className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2 space-y-1.5">
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="Search client by name or MRN..."
                      autoFocus
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
                    />
                    <div className="max-h-52 overflow-y-auto space-y-0.5">
                      {(patients || [])
                        .filter((p: any) =>
                          `${p.lastName || ''} ${p.firstName || ''} ${p.mrn || ''}`
                            .toLowerCase()
                            .includes(clientSearch.toLowerCase())
                        )
                        .map((p: any) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setSelectedClientId(p.id);
                              setClientOpen(false);
                              setClientSearch('');
                            }}
                            className={`w-full text-left px-2.5 py-1.5 text-xs rounded-lg cursor-pointer ${
                              String(selectedClientId) === String(p.id)
                                ? 'bg-rose-50 font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                            }`}
                          >
                            {p.lastName}, {p.firstName} {p.mrn ? `(${p.mrn})` : ''}
                          </button>
                        ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        {/* 3. DETAILS */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Care Period Start Date <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                required
                value={carePeriodStartDate}
                onChange={(e) => setCarePeriodStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Care Period Length
              </label>
              <select
                value={carePeriodLength}
                onChange={(e) => setCarePeriodLength(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {[
                  '14 days',
                  '30 days',
                  '60 days',
                  '90 days',
                  '120 days',
                  '180 days',
                  '365 days',
                  'Specify End Date',
                  'Open',
                ].map((len) => (
                  <option key={len} value={len}>{len}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Start of Care Date
              </label>
              <select
                value={socDate}
                onChange={(e) => setSocDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {socOptions.length === 0 ? (
                  <option value="">Select a client first</option>
                ) : (
                  socOptions.map((d) => <option key={d} value={d}>{d}</option>)
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Case Manager <span className="text-rose-600">*</span>
              </label>
              <select
                required
                value={caseManager}
                onChange={(e) => setCaseManager(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">-- Select Case Manager --</option>
                {(clinicians || []).map((c: any) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Primary Physician
              </label>
              <div className="relative">
                <select
                  value={primaryPhysician}
                  onChange={(e) => setPrimaryPhysician(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="">-- Select Physician --</option>
                  {physicians.map((ph: any) => {
                    const label = ph.name || `${ph.firstName || ''} ${ph.lastName || ''}`.trim();
                    return <option key={ph.id} value={label}>{label}</option>;
                  })}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* 4. COMMENTS */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600">Comments</h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-900">
              <StickyNote className="w-3.5 h-3.5" />
              This comment will display as a sticky note
            </span>
          </div>
          <textarea
            rows={4}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Enter care period comments..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </section>

        {/* 5. FORM ACTIONS */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => onCancel && onCancel()}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
          >
            Cancel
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

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  ExternalLink,
  RefreshCw,
  User,
  Activity,
  X,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useHealthcare } from '../../context/HealthcareContext';

interface ThirtyDayCalendarViewProps {
  onBack?: () => void;
  onNavigateToChart?: (patientId: string) => void;
  onNavigateToEpisodeManager?: () => void;
}

const STATUS_STYLE = (statusRaw: string): { bg: string; border: string; text: string; key: string; label: string } => {
  const s = String(statusRaw || '').toLowerCase();
  if (s.includes('complete') || s.includes('submitted') || s.includes('approved') || s.includes('signed')) {
    return { bg: 'bg-emerald-50 dark:bg-emerald-950/50', border: 'border-emerald-300 dark:border-emerald-800', text: 'text-emerald-800 dark:text-emerald-200', key: 'complete', label: statusRaw || 'Completed' };
  }
  if (s.includes('progress') || s.includes('saved') || s.includes('open')) {
    return { bg: 'bg-blue-50 dark:bg-blue-950/50', border: 'border-blue-300 dark:border-blue-800', text: 'text-blue-800 dark:text-blue-200', key: 'in_progress', label: statusRaw || 'In Progress' };
  }
  if (s.includes('missed') || s.includes('cancel') || s.includes('declined')) {
    return { bg: 'bg-red-50 dark:bg-red-950/50', border: 'border-red-300 dark:border-red-800', text: 'text-red-800 dark:text-red-200', key: 'missed', label: statusRaw || 'Missed' };
  }
  if (s.includes('not yet due') || s.includes('scheduled') || s.includes('due')) {
    return { bg: 'bg-sky-50 dark:bg-sky-950/50', border: 'border-sky-300 dark:border-sky-800', text: 'text-sky-800 dark:text-sky-200', key: 'not_yet_due', label: statusRaw || 'Not Yet Due' };
  }
  return { bg: 'bg-purple-50 dark:bg-purple-950/50', border: 'border-purple-300 dark:border-purple-800', text: 'text-purple-800 dark:text-purple-200', key: 'not_yet_started', label: statusRaw || 'Not Yet Started' };
};

const fmtMMDD = (d: Date) => `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
const fmtMMDDYYYY = (d: Date) => `${fmtMMDD(d)}/${d.getFullYear()}`;
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const addDays = (d: Date, n: number) => {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  next.setDate(next.getDate() + n);
  return next;
};

const parseLocalDate = (raw?: string): Date | null => {
  if (!raw) return null;
  const s = String(raw).slice(0, 10);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const dt = new Date(raw);
  return isNaN(dt.getTime()) ? null : new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
};

export const ThirtyDayCalendarView: React.FC<ThirtyDayCalendarViewProps> = ({
  onBack,
  onNavigateToChart,
  onNavigateToEpisodeManager,
}) => {
  const { patients, setHomeHealthTab } = useHealthcare();
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [visits, setVisits] = useState<any[]>([]);
  const [apiLupa, setApiLupa] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [billingPeriod, setBillingPeriod] = useState<'first' | 'second'>('first');
  const [selectedEpisodeKey, setSelectedEpisodeKey] = useState('ep-0');
  const [showFreqModal, setShowFreqModal] = useState(false);

  const patient = useMemo(
    () => patients.find((item: any) => String(item.id) === String(selectedPatientId)) || null,
    [patients, selectedPatientId]
  );

  useEffect(() => {
    if (!patients?.length) return;
    try {
      const savedId = sessionStorage.getItem('careorbit_selected_patient_id');
      if (savedId && patients.some((item: any) => String(item.id) === String(savedId))) {
        setSelectedPatientId(savedId);
        sessionStorage.removeItem('careorbit_selected_patient_id');
        return;
      }
    } catch {}
    setSelectedPatientId((current) =>
      patients.some((item: any) => String(item.id) === String(current)) ? current : patients[0]?.id || ''
    );
  }, [patients]);

  const loadSchedule = useCallback(async () => {
    if (!patient) {
      setVisits([]);
      setApiLupa(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [schedRes, tasksRes] = await Promise.allSettled([
        api.getScheduleCenterData(patient.mrn || patient.id),
        api.getPatientTasks(patient.id),
      ]);
      const combined: any[] = [];
      if (schedRes.status === 'fulfilled') {
        setApiLupa(schedRes.value?.lupaRisk || null);
        if (Array.isArray(schedRes.value?.visits)) {
          schedRes.value.visits.forEach((v: any) => combined.push(v));
        }
      }
      if (tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value)) {
        tasksRes.value.forEach((t: any) => {
          const already = combined.some((v) => String(v.id) === String(t.id));
          if (!already) {
            combined.push({
              id: `task-${t.id}`,
              rawDate: t.scheduleStart || t.scheduleEnd,
              task: t.task || t.taskName || 'Clinical Visit',
              status: t.status || 'Not Yet Started',
              clinician: t.assignedTo || patient.assignedNurseName || 'Unassigned',
              timeSlot: t.timeSlot || '',
            });
          }
        });
      }
      setVisits(combined);
    } catch (err: any) {
      setVisits([]);
      setError(err?.message || 'Could not load this patient’s calendar.');
    } finally {
      setLoading(false);
    }
  }, [patient]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  // Build Episode Options dynamically from patient SOC date / visits
  const episodes = useMemo(() => {
    const p: any = patient || {};
    const baseRaw = p.startOfCareDate || p.startOfCare || p.admissionDate || visits[0]?.rawDate || visits[0]?.scheduledDate;
    const base = parseLocalDate(baseRaw) || new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    return [0, 1].map((idx) => {
      const start = addDays(base, idx * 60);
      const end = addDays(start, 59);
      return {
        key: `ep-${idx}`,
        start,
        end,
        label: `${fmtMMDDYYYY(start)} - ${fmtMMDDYYYY(end)}`,
      };
    });
  }, [patient, visits]);

  const activeEpisode = useMemo(
    () => episodes.find((e) => e.key === selectedEpisodeKey) || episodes[0],
    [episodes, selectedEpisodeKey]
  );

  // Selected 30-day billing period range
  const periodRange = useMemo(() => {
    const start = billingPeriod === 'first' ? activeEpisode.start : addDays(activeEpisode.start, 30);
    const end = addDays(start, 29);
    const label = billingPeriod === 'first' ? 'First 30-Day Payment Period' : 'Second 30-Day Payment Period';
    return { start, end, label };
  }, [activeEpisode, billingPeriod]);

  // Build weekly Sunday-Saturday grid covering the 30-day period
  const calendarDays = useMemo(() => {
    const gridStart = addDays(periodRange.start, -periodRange.start.getDay());
    const gridEnd = addDays(periodRange.end, 6 - periodRange.end.getDay());
    const list: Date[] = [];
    let cur = gridStart;
    while (cur <= gridEnd) {
      list.push(cur);
      cur = addDays(cur, 1);
    }
    return list;
  }, [periodRange]);

  const visitsByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    visits.forEach((v) => {
      const dt = parseLocalDate(v.rawDate || v.scheduledDate);
      if (!dt) return;
      const key = toIso(dt);
      (map[key] ||= []).push(v);
    });
    return map;
  }, [visits]);

  const periodVisits = useMemo(() => {
    const startIso = toIso(periodRange.start);
    const endIso = toIso(periodRange.end);
    return visits.filter((v) => {
      const dt = parseLocalDate(v.rawDate || v.scheduledDate);
      if (!dt) return false;
      const iso = toIso(dt);
      return iso >= startIso && iso <= endIso;
    });
  }, [visits, periodRange]);

  const lupaThreshold = useMemo(() => {
    const raw = Number(apiLupa?.threshold || apiLupa?.lupaThreshold);
    if (!isNaN(raw) && raw > 0) return raw;
    return billingPeriod === 'first' ? 4 : 3;
  }, [apiLupa, billingPeriod]);

  const lupaStatus = useMemo(() => {
    const count = periodVisits.length;
    if (count >= lupaThreshold) return { label: 'Low Risk', color: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300' };
    if (count >= Math.max(1, lupaThreshold - 1)) return { label: 'Moderate Risk', color: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300' };
    return { label: 'High Risk', color: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300' };
  }, [periodVisits.length, lupaThreshold]);

  const frequencySummary = useMemo(() => {
    const map = new Map<string, { task: string; total: number; completed: number; pending: number }>();
    periodVisits.forEach((v) => {
      const name = v.task || v.visitType || 'Clinical Visit';
      const entry = map.get(name) || { task: name, total: 0, completed: 0, pending: 0 };
      entry.total += 1;
      const st = STATUS_STYLE(v.status);
      if (st.key === 'complete') entry.completed += 1;
      else entry.pending += 1;
      map.set(name, entry);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [periodVisits]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-pearl-100 dark:bg-charcoal-900">
      {/* Top Contextual Bar */}
      <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-pearl-200 bg-white/95 px-4 py-2.5 dark:border-charcoal-700 dark:bg-charcoal-900 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-600 shadow-2xs transition hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300 cursor-pointer"
          >
            <ArrowLeft size={15} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                CareOrbit Home Health
              </span>
              <span className="text-slate-300 dark:text-charcoal-600 font-light">/</span>
              <span className="truncate text-xs font-black text-slate-950 dark:text-white">30-Day Calendar</span>
            </div>
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Home health billing and visit calendar
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select patient"
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="h-9 max-w-64 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-semibold dark:border-charcoal-700 dark:bg-charcoal-800"
          >
            <option value="">Select patient</option>
            {patients.map((item: any) => (
              <option key={item.id} value={item.id}>
                {item.lastName}, {item.firstName} ({item.mrn || item.id})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={loadSchedule}
            disabled={loading || !patient}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold disabled:opacity-50 dark:border-charcoal-700 dark:bg-charcoal-800 cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {/* Header Summary Bar */}
        <section className="rounded-2xl border border-pearl-200 bg-white p-4 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Client Name (ID)</div>
                <div className="text-sm font-black text-slate-950 dark:text-white">
                  {patient ? `${patient.lastName}, ${patient.firstName} (${patient.mrn || '—'})` : 'No client selected'}
                </div>
              </div>

              <div className="h-8 w-px bg-pearl-200 dark:bg-charcoal-700 hidden sm:block" />

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">LUPA Risk</div>
                <span className={`mt-0.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${lupaStatus.color}`}>
                  {lupaStatus.label === 'Low Risk' ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                  {lupaStatus.label}
                </span>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">LUPA Threshold</div>
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  {lupaThreshold} <span className="text-[11px] font-semibold text-slate-400">({periodVisits.length} scheduled)</span>
                </div>
              </div>

              <div className="h-8 w-px bg-pearl-200 dark:bg-charcoal-700 hidden sm:block" />

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Payment Period</div>
                <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-rose-700 dark:text-rose-400">
                  <CalendarDays size={14} />
                  {periodRange.label}
                </div>
              </div>
            </div>

            {patient && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => (onNavigateToChart ? onNavigateToChart(patient.id) : setHomeHealthTab('patient-charts'))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <ExternalLink size={13} /> Patient Chart
                </button>
                {onNavigateToEpisodeManager && (
                  <button
                    type="button"
                    onClick={onNavigateToEpisodeManager}
                    className="rounded-xl border border-pearl-200 px-3 py-1.5 text-xs font-bold hover:bg-pearl-50 dark:border-charcoal-700 cursor-pointer"
                  >
                    Episode Manager
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Filters Row */}
          <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-pearl-100 pt-3.5 dark:border-charcoal-700">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Episode</label>
                <select
                  value={selectedEpisodeKey}
                  onChange={(e) => setSelectedEpisodeKey(e.target.value)}
                  className="h-9 rounded-xl border border-pearl-300 bg-white px-3 text-xs font-semibold text-slate-800 dark:border-charcoal-600 dark:bg-charcoal-800 dark:text-white"
                >
                  {episodes.map((ep) => (
                    <option key={ep.key} value={ep.key}>{ep.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Billing Period</label>
                <select
                  value={billingPeriod}
                  onChange={(e) => setBillingPeriod(e.target.value as 'first' | 'second')}
                  className="h-9 rounded-xl border border-pearl-300 bg-white px-3 text-xs font-semibold text-slate-800 dark:border-charcoal-600 dark:bg-charcoal-800 dark:text-white"
                >
                  <option value="first">First 30 Days ({fmtMMDD(activeEpisode.start)} - {fmtMMDD(addDays(activeEpisode.start, 29))})</option>
                  <option value="second">Second 30 Days ({fmtMMDD(addDays(activeEpisode.start, 30))} - {fmtMMDD(addDays(activeEpisode.start, 59))})</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setShowFreqModal(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 px-4 text-xs font-bold text-white shadow-sm hover:bg-rose-800 cursor-pointer"
              >
                <Activity size={14} />
                View Frequency &amp; Duration
              </button>
            </div>

            {/* Status Legend */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-500" /> Complete</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-blue-600" /> In Progress</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-purple-600" /> Not Yet Started</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-red-600" /> Missed</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-sky-400" /> Not Yet Due</span>
            </div>
          </div>
        </section>

        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">{error}</p>}

        {/* Weekly Calendar Grid (Sunday - Saturday) */}
        <section className="overflow-hidden rounded-2xl border border-pearl-200 bg-white shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
          <div className="grid grid-cols-7 border-b border-pearl-200 bg-pearl-50 dark:border-charcoal-700 dark:bg-charcoal-800">
            {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day) => (
              <div key={day} className="border-r border-pearl-200 px-2 py-2.5 text-center text-[11px] font-black uppercase tracking-wider text-slate-600 last:border-r-0 dark:border-charcoal-700 dark:text-slate-300">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 overflow-y-auto max-h-[68vh]">
            {calendarDays.map((day) => {
              const key = toIso(day);
              const list = visitsByDate[key] || [];
              const inPeriod = day >= periodRange.start && day <= periodRange.end;
              return (
                <div
                  key={key}
                  className={`min-h-[120px] border-b border-r border-pearl-200 p-1.5 transition dark:border-charcoal-700 ${
                    inPeriod ? 'bg-white dark:bg-charcoal-850' : 'bg-pearl-50/70 opacity-60 dark:bg-charcoal-900/50'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className={`text-[11px] font-extrabold ${inPeriod ? 'text-slate-800 dark:text-slate-100' : 'text-slate-400'}`}>
                      {fmtMMDD(day)}
                    </span>
                    {list.length > 0 && (
                      <span className="rounded-full bg-pearl-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500 dark:bg-charcoal-700 dark:text-slate-300">
                        {list.length}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {list.map((visit) => {
                      const st = STATUS_STYLE(visit.status);
                      return (
                        <div
                          key={visit.id}
                          className={`rounded-lg border p-1.5 text-[10px] leading-tight shadow-2xs ${st.bg} ${st.border} ${st.text}`}
                        >
                          <div className="font-black break-words">{visit.task || visit.visitType || 'Visit'}</div>
                          <div className="mt-0.5 font-semibold opacity-90">{st.label}</div>
                          <div className="mt-1 flex items-center gap-1 opacity-85">
                            <User size={10} className="shrink-0" />
                            <span className="truncate">{visit.clinician || visit.employeeName || visit.assignedTo || 'Unassigned'}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {loading && <p className="p-4 text-center text-xs text-slate-500">Loading 30-day calendar…</p>}
          {!loading && !patient && <p className="p-10 text-center text-sm text-slate-500">No patients are available in this agency.</p>}
        </section>
      </main>

      {/* View Frequency & Duration Modal */}
      {showFreqModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl border border-pearl-200 bg-white p-6 shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
            <div className="flex items-center justify-between border-b border-pearl-200 pb-3 dark:border-charcoal-700">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">Frequency &amp; Duration</h3>
                <p className="text-[11px] text-slate-500">
                  {periodRange.label} ({fmtMMDDYYYY(periodRange.start)} - {fmtMMDDYYYY(periodRange.end)})
                </p>
              </div>
              <button type="button" onClick={() => setShowFreqModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-pearl-200 dark:border-charcoal-700">
              <table className="w-full text-left text-xs">
                <thead className="bg-pearl-50 text-[11px] font-bold text-slate-600 dark:bg-charcoal-800 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2">Visit / Task Type</th>
                    <th className="px-3 py-2 text-center">Total</th>
                    <th className="px-3 py-2 text-center">Complete</th>
                    <th className="px-3 py-2 text-center">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-700">
                  {frequencySummary.length === 0 ? (
                    <tr><td colSpan={4} className="px-3 py-6 text-center text-slate-400">No visits scheduled in this 30-day period.</td></tr>
                  ) : (
                    frequencySummary.map((row) => (
                      <tr key={row.task}>
                        <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">{row.task}</td>
                        <td className="px-3 py-2 text-center font-bold">{row.total}</td>
                        <td className="px-3 py-2 text-center font-bold text-emerald-700">{row.completed}</td>
                        <td className="px-3 py-2 text-center font-bold text-purple-700">{row.pending}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={() => setShowFreqModal(false)} className="h-9 rounded-xl bg-rose-700 px-5 text-xs font-bold text-white hover:bg-rose-800 cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

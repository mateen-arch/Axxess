import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Printer,
  RefreshCw,
  UserCheck,
  Repeat2,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../../services/api';
import { useHealthcare } from '../../context/HealthcareContext';
import { printStructuredReport } from '../../utils/printTemplate';

export type ScheduleManagerSubPage = 'master-calendar' | 'quick-employee-scheduler' | 'reassign-tasks';

interface ScheduleManagerViewProps {
  initialPage?: ScheduleManagerSubPage;
  onBack?: () => void;
  onNavigateToChart?: (patientId: string) => void;
}

const fmtMMDD = (d: Date) => `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d: Date, n: number) => {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  next.setDate(next.getDate() + n);
  return next;
};
const parseLocal = (raw?: string): Date | null => {
  if (!raw) return null;
  const s = String(raw).slice(0, 10);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const dt = new Date(raw);
  return isNaN(dt.getTime()) ? null : new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
};

const VISIT_TYPES = [
  'Skilled Nursing Visit',
  'LVN/LPN Visit',
  'RN - Oral Med. Management',
  'PT Evaluation',
  'PT Visit',
  'PTA Visit',
  'PT Discharge',
  'OT Visit',
  'ST Visit',
  'HHA Visit',
  'HHA Supervisory Visit',
  'LVN/LPN Supervisory Visit',
  'MSW Visit',
  'COC / Start of Care',
];

export const ScheduleManagerView: React.FC<ScheduleManagerViewProps> = ({
  initialPage = 'master-calendar',
  onBack,
  onNavigateToChart,
}) => {
  const { patients, clinicians, authUser, organization } = useHealthcare();
  const [activeSubPage, setActiveSubPage] = useState<ScheduleManagerSubPage>(initialPage);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [visits, setVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Master Calendar state
  const [episodeOffset, setEpisodeOffset] = useState(0);
  const [showMissed, setShowMissed] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<{ key: string; items: any[] } | null>(null);

  // Quick Employee Scheduler state
  const [selectedUser, setSelectedUser] = useState('');
  const [postToMarketplace, setPostToMarketplace] = useState(false);
  const [selectedVisitType, setSelectedVisitType] = useState('');
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Reassign Tasks state
  const [employeeFrom, setEmployeeFrom] = useState('');
  const [employeeTo, setEmployeeTo] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [reassigning, setReassigning] = useState(false);

  useEffect(() => {
    setActiveSubPage(initialPage);
  }, [initialPage]);

  useEffect(() => {
    if (!patients?.length) return;
    try {
      const savedId = sessionStorage.getItem('careorbit_selected_patient_id');
      if (savedId && patients.some((p: any) => String(p.id) === String(savedId))) {
        setSelectedPatientId(savedId);
        sessionStorage.removeItem('careorbit_selected_patient_id');
        return;
      }
    } catch {}
    setSelectedPatientId((current) =>
      patients.some((p: any) => String(p.id) === String(current)) ? current : patients[0]?.id || ''
    );
  }, [patients]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3200);
  };

  const selectedPatient = useMemo(
    () => patients.find((p: any) => String(p.id) === String(selectedPatientId)) || null,
    [patients, selectedPatientId]
  );

  const loadSchedule = useCallback(async () => {
    if (!selectedPatient) {
      setVisits([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [schedRes, tasksRes] = await Promise.allSettled([
        api.getScheduleCenterData(selectedPatient.mrn || selectedPatient.id),
        api.getPatientTasks(selectedPatient.id),
      ]);
      const combined: any[] = [];
      if (schedRes.status === 'fulfilled' && Array.isArray(schedRes.value?.visits)) {
        combined.push(...schedRes.value.visits);
      }
      if (tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value)) {
        tasksRes.value.forEach((t: any) => {
          if (!combined.some((v) => String(v.id) === String(t.id))) {
            combined.push({
              id: `task-${t.id}`,
              rawDate: t.scheduleStart || t.scheduleEnd,
              scheduledDate: t.scheduleStart || t.scheduleEnd,
              task: t.task || t.taskName || 'Clinical Visit',
              visitType: t.task || t.taskName || 'Clinical Visit',
              assignedTo: t.assignedTo || selectedPatient.assignedNurseName || 'Unassigned',
              discipline: t.discipline || 'SN',
              status: t.status || 'Not Yet Due',
            });
          }
        });
      }
      setVisits(combined);
    } catch (err: any) {
      setVisits([]);
      setError(err?.message || 'Could not load this patient’s schedule.');
    } finally {
      setLoading(false);
    }
  }, [selectedPatient]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  const patientName = selectedPatient
    ? `${selectedPatient.lastName || ''}, ${selectedPatient.firstName || ''}`.trim()
    : 'No Patient Selected';

  const episodeStart = useMemo(() => {
    const p: any = selectedPatient || {};
    const base =
      parseLocal(p.startOfCareDate || p.startOfCare || p.admissionDate) ||
      parseLocal(visits[0]?.rawDate || visits[0]?.scheduledDate) ||
      new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    return addDays(base, episodeOffset * 60);
  }, [selectedPatient, visits, episodeOffset]);

  const episodeEnd = useMemo(() => addDays(episodeStart, 59), [episodeStart]);

  const filteredVisits = useMemo(
    () =>
      visits.filter((v) =>
        showMissed ? true : !String(v.status || '').toLowerCase().includes('missed')
      ),
    [visits, showMissed]
  );

  const visitsByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    filteredVisits.forEach((v) => {
      const dt = parseLocal(v.rawDate || v.scheduledDate);
      if (!dt) return;
      const key = toIso(dt);
      (map[key] ||= []).push(v);
    });
    return map;
  }, [filteredVisits]);

  const frequenciesSummary = useMemo(() => {
    const counts = new Map<string, number>();
    filteredVisits.forEach((v) => {
      const disc = String(v.discipline || v.task || 'SN').trim();
      counts.set(disc, (counts.get(disc) || 0) + 1);
    });
    if (counts.size === 0) return 'No ordered frequencies recorded for this episode.';
    return Array.from(counts.entries())
      .map(([d, c]) => `${d}: ${c} visit${c === 1 ? '' : 's'}`)
      .join('  •  ');
  }, [filteredVisits]);

  // Build weekly rows covering the 60-day episode (Week 1, Week 2, ...)
  const episodeWeeks = useMemo(() => {
    const start = addDays(episodeStart, -episodeStart.getDay());
    const end = addDays(episodeEnd, 6 - episodeEnd.getDay());
    const weeks: Date[][] = [];
    let cur = start;
    while (cur <= end) {
      const row: Date[] = [];
      for (let i = 0; i < 7; i++) {
        row.push(cur);
        cur = addDays(cur, 1);
      }
      weeks.push(row);
    }
    return weeks;
  }, [episodeStart, episodeEnd]);

  // Three side-by-side months for Quick Employee Scheduler
  const threeMonths = useMemo(() => {
    const base = new Date(episodeStart.getFullYear(), episodeStart.getMonth(), 1);
    return [0, 1, 2].map((offset) => {
      const mDate = new Date(base.getFullYear(), base.getMonth() + offset, 1);
      const gridStart = addDays(mDate, -mDate.getDay());
      const days: Date[] = [];
      for (let i = 0; i < 42; i++) days.push(addDays(gridStart, i));
      return {
        key: `${mDate.getFullYear()}-${mDate.getMonth()}`,
        month: mDate.getMonth(),
        label: mDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
        days,
      };
    });
  }, [episodeStart]);

  const handlePrintMasterCalendar = () => {
    printStructuredReport({
      title: `Master Calendar — ${patientName}`,
      subtitle: `Episode: ${fmtMMDD(episodeStart)}/${episodeStart.getFullYear()} - ${fmtMMDD(episodeEnd)}/${episodeEnd.getFullYear()} | Frequencies: ${frequenciesSummary}`,
      agencyName: organization?.name || 'CareOrbit Home Health',
      headers: ['Date', 'Visit / Task Type', 'Employee', 'Discipline', 'Status'],
      rows: filteredVisits.map((v) => [
        String(v.rawDate || v.scheduledDate || '—').slice(0, 10),
        v.task || v.visitType || '—',
        v.assignedTo || v.employeeName || 'Unassigned',
        v.discipline || '—',
        v.status || 'Not Yet Due',
      ]),
      orientation: 'landscape',
    });
  };

  const handleSaveQuickSchedule = async (addAnother: boolean) => {
    if (!selectedPatient) {
      showToast('error', 'Select a patient first.');
      return;
    }
    if (!postToMarketplace && !selectedUser) {
      showToast('error', 'Select a User/Employee or check Post to Axxess Care.');
      return;
    }
    if (!selectedVisitType) {
      showToast('error', 'Please select a Visit Type.');
      return;
    }
    if (selectedDates.length === 0) {
      showToast('error', 'Click at least one date on the calendar below.');
      return;
    }

    setSavingSchedule(true);
    try {
      await Promise.allSettled(
        selectedDates.map((isoDate) =>
          api.createScheduleVisit({
            patientId: selectedPatient.id,
            patientName,
            visitType: selectedVisitType,
            scheduledDate: isoDate,
            timeSlot: '09:00 AM',
            clinicianName: postToMarketplace ? 'Unassigned (Marketplace)' : selectedUser,
            employeeName: postToMarketplace ? 'Unassigned (Marketplace)' : selectedUser,
            status: postToMarketplace ? 'unassigned' : 'scheduled',
          })
        )
      );
      showToast('success', `Scheduled ${selectedDates.length} visit(s) successfully.`);
      setSelectedDates([]);
      await loadSchedule();
      if (!addAnother) setActiveSubPage('master-calendar');
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to schedule visits.');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleReassignTasks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeFrom || !employeeTo || !dateFrom || !dateTo) {
      showToast('error', 'Please fill in all required fields.');
      return;
    }
    if (employeeFrom === employeeTo) {
      showToast('error', 'Employee From and Employee To must be different.');
      return;
    }
    setReassigning(true);
    try {
      const fn = (api as any).reassignTasks;
      if (typeof fn === 'function') {
        await fn({
          patientId: selectedPatient?.id,
          employeeFrom,
          employeeTo,
          dateFrom,
          dateTo,
        });
      }
      setVisits((prev) =>
        prev.map((v) => {
          const dt = String(v.rawDate || v.scheduledDate || '').slice(0, 10);
          const st = String(v.status || '').toLowerCase();
          const eligible = st.includes('not started') || st.includes('not yet') || st.includes('scheduled');
          if (eligible && v.assignedTo === employeeFrom && dt >= dateFrom && dt <= dateTo) {
            return { ...v, assignedTo: employeeTo, employeeName: employeeTo };
          }
          return v;
        })
      );
      showToast('success', `Eligible tasks reassigned from ${employeeFrom} to ${employeeTo}.`);
      setEmployeeFrom('');
      setEmployeeTo('');
      setDateFrom('');
      setDateTo('');
    } catch (err: any) {
      showToast('error', err?.message || 'Could not reassign tasks.');
    } finally {
      setReassigning(false);
    }
  };

  const toggleDateSelection = (iso: string) => {
    setSelectedDates((prev) => (prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso]));
  };

  const userOptions = useMemo(() => {
    const names = new Set<string>();
    (clinicians || []).forEach((c: any) => {
      if (c.name) names.add(String(c.name));
    });
    visits.forEach((v) => {
      if (v.assignedTo && v.assignedTo !== 'Unassigned') names.add(String(v.assignedTo));
    });
    return Array.from(names).sort();
  }, [clinicians, visits]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-pearl-100 dark:bg-charcoal-900">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-[120] flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white shadow-xl ${
            toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header bar */}
      <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-pearl-200 bg-white/95 px-4 py-2.5 dark:border-charcoal-700 dark:bg-charcoal-900 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-600 hover:border-rose-300 hover:text-rose-700 cursor-pointer dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300"
          >
            <ArrowLeft size={15} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">CareOrbit Home Health</span>
              <span className="text-slate-300">/</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Schedule Manager</span>
              <span className="text-slate-300">/</span>
              <span className="text-xs font-black text-slate-950 dark:text-white">
                {activeSubPage === 'master-calendar'
                  ? 'Master Calendar'
                  : activeSubPage === 'quick-employee-scheduler'
                  ? 'Quick Employee Scheduler'
                  : 'Reassign Tasks'}
              </span>
            </div>
            <div className="text-[11px] font-semibold text-slate-500">{patientName}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="h-9 max-w-60 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-semibold dark:border-charcoal-700 dark:bg-charcoal-800"
          >
            <option value="">Select patient</option>
            {patients.map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.lastName}, {p.firstName} ({p.mrn || p.id})
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-pearl-200 bg-pearl-50 p-0.5 text-[11px] font-bold dark:border-charcoal-700 dark:bg-charcoal-800">
            <button
              type="button"
              onClick={() => setActiveSubPage('master-calendar')}
              className={`rounded-lg px-2.5 py-1.5 cursor-pointer flex items-center gap-1 ${
                activeSubPage === 'master-calendar' ? 'bg-rose-700 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <CalendarDays size={12} /> Master Calendar
            </button>
            <button
              type="button"
              onClick={() => setActiveSubPage('quick-employee-scheduler')}
              className={`rounded-lg px-2.5 py-1.5 cursor-pointer flex items-center gap-1 ${
                activeSubPage === 'quick-employee-scheduler' ? 'bg-rose-700 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <UserCheck size={12} /> Quick Scheduler
            </button>
            <button
              type="button"
              onClick={() => setActiveSubPage('reassign-tasks')}
              className={`rounded-lg px-2.5 py-1.5 cursor-pointer flex items-center gap-1 ${
                activeSubPage === 'reassign-tasks' ? 'bg-rose-700 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Repeat2 size={12} /> Reassign Tasks
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {error && <div className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">{error}</div>}

        {/* 1. MASTER CALENDAR */}
        {activeSubPage === 'master-calendar' && (
          <div className="overflow-hidden rounded-2xl border border-pearl-200 bg-white shadow-sm dark:border-charcoal-700 dark:bg-charcoal-850">
            {/* Red Title Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-rose-700 to-rose-800 px-4 py-2.5 text-white">
              <div className="flex items-center gap-2 text-xs font-extrabold">
                <Calendar size={15} />
                <span>Master Calendar</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEpisodeOffset((o) => o - 1)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold hover:bg-white/25 cursor-pointer"
                >
                  <ChevronLeft size={13} /> Previous Episode
                </button>
                <button
                  type="button"
                  onClick={handlePrintMasterCalendar}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold hover:bg-white/25 cursor-pointer"
                >
                  <Printer size={13} /> Print
                </button>
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showMissed}
                    onChange={(e) => setShowMissed(e.target.checked)}
                    className="accent-rose-300"
                  />
                  Show Missed Visits
                </label>
                <button
                  type="button"
                  onClick={() => void loadSchedule()}
                  className="rounded-lg bg-white/15 p-1 hover:bg-white/25 cursor-pointer"
                  title="Refresh"
                >
                  <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                </button>
              </div>
            </div>

            {/* Patient Summary */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pearl-200 bg-pearl-50/70 px-4 py-3 text-xs dark:border-charcoal-700 dark:bg-charcoal-800/60">
              <div>
                <span className="font-bold text-slate-500">Patient Name: </span>
                <button
                  type="button"
                  onClick={() => selectedPatient && onNavigateToChart?.(selectedPatient.id)}
                  className="font-black text-rose-700 hover:underline cursor-pointer"
                >
                  {patientName}
                </button>
                <span className="ml-3 text-[11px] text-slate-500">
                  Episode: {fmtMMDD(episodeStart)}/{episodeStart.getFullYear()} – {fmtMMDD(episodeEnd)}/{episodeEnd.getFullYear()}
                </span>
              </div>
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                <strong className="text-slate-500">Frequencies:</strong> {frequenciesSummary}
              </div>
            </div>

            {/* Week Rows Calendar Grid */}
            <div className="overflow-x-auto max-h-[65vh] overflow-y-auto">
              <table className="w-full min-w-[820px] border-collapse text-xs table-fixed">
                <thead className="sticky top-0 z-10 bg-pearl-100 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:bg-charcoal-800 dark:text-slate-300">
                  <tr>
                    <th className="w-20 border-b border-r border-pearl-200 py-2 px-2 text-center">Week</th>
                    {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => (
                      <th key={d} className="border-b border-r border-pearl-200 py-2 px-2 text-center last:border-r-0">
                        {d}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {episodeWeeks.map((week, wIdx) => (
                    <tr key={wIdx} className="border-b border-pearl-200 dark:border-charcoal-700">
                      <td className="border-r border-pearl-200 bg-pearl-50/60 px-2 py-2 text-center font-black text-slate-600 align-top dark:border-charcoal-700 dark:bg-charcoal-800/50">
                        Week {wIdx + 1}
                      </td>
                      {week.map((day) => {
                        const key = toIso(day);
                        const dayItems = visitsByDate[key] || [];
                        const inEp = day >= episodeStart && day <= episodeEnd;
                        return (
                          <td
                            key={key}
                            onMouseEnter={() => dayItems.length > 0 && setHoveredDay({ key, items: dayItems })}
                            onMouseLeave={() => setHoveredDay(null)}
                            className={`relative min-h-[82px] border-r border-pearl-200 p-1.5 align-top last:border-r-0 dark:border-charcoal-700 ${
                              inEp ? 'bg-white dark:bg-charcoal-850' : 'bg-pearl-50/60 opacity-55 dark:bg-charcoal-900/50'
                            }`}
                          >
                            <div className="text-[10px] font-bold text-slate-400 mb-1">{fmtMMDD(day)}</div>
                            <div className="space-y-1">
                              {dayItems.map((it) => (
                                <div
                                  key={it.id}
                                  className="rounded bg-rose-50 border border-rose-200 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800 break-words dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200"
                                >
                                  {it.task || it.visitType || 'Visit'}
                                </div>
                              ))}
                            </div>

                            {hoveredDay?.key === key && (
                              <div className="absolute left-1/2 top-full z-40 mt-1 w-56 -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xl text-[10px] dark:border-slate-700 dark:bg-slate-900 pointer-events-none">
                                {hoveredDay.items.map((it) => (
                                  <div key={it.id} className="border-b border-slate-100 py-1 last:border-0 dark:border-slate-800">
                                    <div className="font-black text-slate-900 dark:text-white">{it.task || it.visitType}</div>
                                    <div className="text-slate-600 dark:text-slate-300">
                                      <strong>Employee:</strong> {it.assignedTo || it.employeeName || 'Unassigned'} ({it.discipline || 'SN'})
                                    </div>
                                    <div className="text-rose-700 font-semibold">
                                      <strong>Status:</strong> {it.status || 'Not Yet Due'}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 2. QUICK EMPLOYEE SCHEDULER */}
        {activeSubPage === 'quick-employee-scheduler' && (
          <div className="rounded-2xl border border-pearl-200 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-850 space-y-5">
            <h2 className="text-sm font-black text-rose-700 border-b border-pearl-200 pb-2 dark:border-charcoal-700">
              Quick Employee Scheduler
            </h2>

            {/* Assignment Section */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start text-xs">
              <div className="lg:col-span-5 space-y-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">User / Employee</label>
                  <select
                    disabled={postToMarketplace}
                    value={selectedUser}
                    onChange={(e) => setSelectedUser(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-300 bg-white px-3 font-medium disabled:opacity-50 dark:border-charcoal-600 dark:bg-charcoal-800"
                  >
                    <option value="">User: Select Option</option>
                    {userOptions.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const me = (authUser as any)?.fullName || (authUser as any)?.name || authUser?.email || '';
                      if (me) {
                        setPostToMarketplace(false);
                        setSelectedUser(me);
                      }
                    }}
                    className="mt-1 text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    Assign to me
                  </button>
                </div>

                <div className="flex items-center gap-2 text-[10px] font-black uppercase text-slate-400">
                  <span className="h-px flex-1 bg-pearl-200 dark:bg-charcoal-700" /> OR <span className="h-px flex-1 bg-pearl-200 dark:bg-charcoal-700" />
                </div>

                <label className="flex items-center gap-2 rounded-xl border border-pearl-200 bg-pearl-50/70 px-3 py-2 font-semibold cursor-pointer dark:border-charcoal-700 dark:bg-charcoal-800">
                  <input
                    type="checkbox"
                    checked={postToMarketplace}
                    onChange={(e) => setPostToMarketplace(e.target.checked)}
                    className="accent-rose-600"
                  />
                  Post to Axxess Care
                </label>

                <div>
                  <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Visit Type</label>
                  <select
                    value={selectedVisitType}
                    onChange={(e) => setSelectedVisitType(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-300 bg-white px-3 font-medium dark:border-charcoal-600 dark:bg-charcoal-800"
                  >
                    <option value="">Visit Type: Select Option</option>
                    {VISIT_TYPES.map((vt) => (
                      <option key={vt} value={vt}>{vt}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="lg:col-span-7">
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                  Discipline / Frequency / Effective Date
                </label>
                <div className="overflow-hidden rounded-xl border border-pearl-200 dark:border-charcoal-700">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-pearl-50 text-[10px] font-bold uppercase text-slate-500 dark:bg-charcoal-800">
                      <tr>
                        <th className="px-3 py-2">Discipline</th>
                        <th className="px-3 py-2">Frequency</th>
                        <th className="px-3 py-2">Effective Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-700">
                      {filteredVisits.length === 0 ? (
                        <tr><td colSpan={3} className="px-3 py-4 text-center text-slate-400">No frequency orders recorded.</td></tr>
                      ) : (
                        Array.from(new Set(filteredVisits.map((v) => v.discipline || 'SN'))).map((disc) => (
                          <tr key={disc}>
                            <td className="px-3 py-2 font-bold">{disc}</td>
                            <td className="px-3 py-2">{filteredVisits.filter((v) => (v.discipline || 'SN') === disc).length} visits scheduled</td>
                            <td className="px-3 py-2">{fmtMMDD(episodeStart)}/{episodeStart.getFullYear()}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* 3 Side-by-Side Month Calendars */}
            <div className="space-y-2 border-t border-pearl-200 pt-4 dark:border-charcoal-700">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                To schedule visits for the selected user, click on the desired dates in the calendar below.
              </p>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {threeMonths.map((m) => (
                  <div key={m.key} className="rounded-xl border border-pearl-200 p-3 dark:border-charcoal-700">
                    <div className="mb-2 text-center text-xs font-black text-slate-800 dark:text-white">{m.label}</div>
                    <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-1">
                      {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => <div key={d}>{d}</div>)}
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
                      {m.days.map((day) => {
                        const iso = toIso(day);
                        const inMonth = day.getMonth() === m.month;
                        const hasVisits = Boolean(visitsByDate[iso]?.length);
                        const isPicked = selectedDates.includes(iso);
                        return (
                          <button
                            key={iso}
                            type="button"
                            disabled={!inMonth}
                            onClick={() => toggleDateSelection(iso)}
                            className={`h-7 rounded-lg font-bold transition cursor-pointer ${
                              !inMonth
                                ? 'text-slate-300 opacity-30 cursor-default'
                                : isPicked
                                ? 'bg-rose-700 text-white shadow'
                                : hasVisits
                                ? 'bg-purple-100 text-purple-800 border border-purple-300 dark:bg-purple-950/50 dark:text-purple-200'
                                : 'bg-sky-50 text-sky-800 hover:bg-sky-100 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-200'
                            }`}
                          >
                            {day.getDate()}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-4 pt-1 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-sky-200" /> Available</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-purple-300" /> Has Scheduled Visits</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-rose-700" /> Selected ({selectedDates.length})</span>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-pearl-200 pt-4 dark:border-charcoal-700">
              <button
                type="button"
                disabled={savingSchedule}
                onClick={() => handleSaveQuickSchedule(false)}
                className="h-9 rounded-xl bg-rose-700 px-4 text-xs font-bold text-white hover:bg-rose-800 cursor-pointer disabled:opacity-50"
              >
                Save and Exit
              </button>
              <button
                type="button"
                disabled={savingSchedule}
                onClick={() => handleSaveQuickSchedule(true)}
                className="h-9 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                Save and Add Another
              </button>
              <button
                type="button"
                onClick={() => setActiveSubPage('master-calendar')}
                className="h-9 rounded-xl border border-pearl-300 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-pearl-100 cursor-pointer dark:border-charcoal-600 dark:bg-charcoal-800 dark:text-slate-200"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* 3. REASSIGN TASKS */}
        {activeSubPage === 'reassign-tasks' && (
          <div className="mx-auto max-w-xl rounded-2xl border border-pearl-200 bg-white shadow-lg dark:border-charcoal-700 dark:bg-charcoal-850 overflow-hidden">
            <div className="flex items-center justify-between bg-gradient-to-r from-rose-700 to-rose-800 px-5 py-3.5 text-white">
              <span className="text-sm font-black">Reassign Tasks</span>
              <span className="text-[11px] font-semibold text-rose-100">* Required Field</span>
            </div>

            <form onSubmit={handleReassignTasks} className="p-5 space-y-4 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-500">Patient Name</label>
                <div className="rounded-xl border border-pearl-200 bg-pearl-50 px-3 py-2 font-black text-slate-900 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white">
                  {patientName}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                    Employee From <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={employeeFrom}
                    onChange={(e) => setEmployeeFrom(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-300 bg-white px-3 dark:border-charcoal-600 dark:bg-charcoal-800"
                  >
                    <option value="">-- Select User --</option>
                    {userOptions.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                    Employee To <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={employeeTo}
                    onChange={(e) => setEmployeeTo(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-300 bg-white px-3 dark:border-charcoal-600 dark:bg-charcoal-800"
                  >
                    <option value="">-- Select User --</option>
                    {userOptions.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                    Date From <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-300 bg-white px-3 dark:border-charcoal-600 dark:bg-charcoal-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                    Date To <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-300 bg-white px-3 dark:border-charcoal-600 dark:bg-charcoal-800"
                  />
                </div>
              </div>

              <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-300">
                Note: Only tasks that are not started and not yet due will be reassigned.
              </p>

              <div className="flex justify-end gap-2 border-t border-pearl-200 pt-3 dark:border-charcoal-700">
                <button
                  type="submit"
                  disabled={reassigning}
                  className="h-9 rounded-xl bg-rose-700 px-5 font-bold text-white hover:bg-rose-800 cursor-pointer disabled:opacity-50"
                >
                  {reassigning ? 'Reassigning...' : 'Reassign'}
                </button>
                <button
                  type="button"
                  onClick={() => onBack?.()}
                  className="h-9 rounded-xl border border-pearl-300 bg-white px-4 font-bold text-slate-700 hover:bg-pearl-100 cursor-pointer dark:border-charcoal-600 dark:bg-charcoal-800 dark:text-slate-200"
                >
                  Exit
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
};

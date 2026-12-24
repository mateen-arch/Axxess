import React, { useState, useMemo, useEffect } from 'react';
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Printer,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

interface HomeCareScheduleSummaryPageProps {
  onNavigate?: (tabId: string) => void;
}

const STATUS_BADGE: Record<string, string> = {
  Scheduled: 'bg-sky-50 border-sky-200 text-sky-800',
  Completed: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  Missed: 'bg-rose-50 border-rose-200 text-rose-800',
  Unassigned: 'bg-slate-100 border-slate-300 text-slate-700',
  Unauthorized: 'bg-red-50 border-red-300 text-red-800',
};

const toCalendarDate = (value: unknown) => {
  const raw = String(value || '').trim();
  const iso = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const us = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return us ? `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}` : '';
};

const localDateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const HomeCareScheduleSummaryPage: React.FC<HomeCareScheduleSummaryPageProps> = ({
  onNavigate,
}) => {
  const branches = useAgencyBranches();
  const { patients, clinicians, visits } = useHealthcare();

  const [branch, setBranch] = useState('All Branches');
  const [clientFilter, setClientFilter] = useState('All Clients');
  const [statusFilter, setStatusFilter] = useState('Active');
  useEffect(() => {
    try {
      const savedId = sessionStorage.getItem('careorbit_selected_client_id');
      if (savedId && (patients || []).some((p: any) => String(p.id) === String(savedId))) {
        setClientFilter(String(savedId));
        setRowMode('Clients');
        setStatusFilter('All');
        sessionStorage.removeItem('careorbit_selected_client_id');
      }
    } catch {}
  }, [patients]);
  const [tagFilter, setTagFilter] = useState('');
  const [viewType, setViewType] = useState<'Daily' | 'Weekly'>('Weekly');
  const [rowMode, setRowMode] = useState<'Clients' | 'Employee'>('Clients');
  const [legendStatus, setLegendStatus] = useState<string>('All');
  const [groupCollapsed, setGroupCollapsed] = useState(false);
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const dayColumns = useMemo(() => {
    const start = new Date(anchorDate);
    if (viewType === 'Weekly') {
      start.setDate(start.getDate() - start.getDay());
    }
    const count = viewType === 'Weekly' ? 7 : 1;
    const cols: { iso: string; label: string }[] = [];
    for (let i = 0; i < count; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      cols.push({
        iso: localDateKey(d),
        label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }),
      });
    }
    return cols;
  }, [anchorDate, viewType]);

  const dateRangeLabel =
    dayColumns.length === 1
      ? dayColumns[0].label
      : `${dayColumns[0].label} – ${dayColumns[dayColumns.length - 1].label}`;

  const shiftPeriod = (delta: number) => {
    const next = new Date(anchorDate);
    next.setDate(next.getDate() + delta * (viewType === 'Weekly' ? 7 : 1));
    setAnchorDate(next);
  };

  const rows = useMemo(() => {
    const raw = rowMode === 'Clients' ? patients || [] : clinicians || [];
    return raw.filter((r: any) => {
      if (rowMode === 'Clients') {
        if (branch !== 'All Branches' && (r.branch || 'Standard Home Care') !== branch) return false;
        if (clientFilter !== 'All Clients' && String(r.id) !== clientFilter) return false;
        if (statusFilter !== 'All' && (r.status || 'Active') !== statusFilter) return false;
        if (tagFilter && !String(r.tags || '').toLowerCase().includes(tagFilter.toLowerCase())) return false;
      }
      return true;
    });
  }, [rowMode, patients, clinicians, branch, clientFilter, statusFilter, tagFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: 0,
      Total: 0,
      Scheduled: 0,
      Completed: 0,
      Missed: 0,
      Unassigned: 0,
      Unauthorized: 0,
    };
    const isoSet = new Set(dayColumns.map((c) => c.iso));
    (visits || []).forEach((v: any) => {
      const iso = toCalendarDate(v.scheduledDate || v.date || v.scheduledStart);
      if (!isoSet.has(iso)) return;
      const hrs = Number(v.durationHours || 1);
      counts.All += hrs;
      counts.Total += hrs;
      const st = v.status || 'Scheduled';
      if (counts[st] !== undefined) counts[st] += hrs;
      if (v.authorized === false) counts.Unauthorized += hrs;
    });
    return counts;
  }, [visits, dayColumns]);

  const printableVisits = useMemo(() => {
    const visibleDates = new Set(dayColumns.map((col) => col.iso));
    return rows.flatMap((person: any) => (visits || [])
      .filter((visit: any) => {
        const personMatches = rowMode === 'Clients'
          ? String(visit.patientId) === String(person.id)
          : String(visit.clinicianId) === String(person.id) || visit.clinicianName === person.name;
        if (!personMatches || !visibleDates.has(toCalendarDate(visit.scheduledDate || visit.date || visit.scheduledStart))) return false;
        if (legendStatus !== 'All' && legendStatus !== 'Total') {
          if (legendStatus === 'Unauthorized') return visit.authorized === false;
          return (visit.status || 'Scheduled') === legendStatus;
        }
        return true;
      })
      .map((visit: any) => ({
        ...visit,
        personLabel: person.name || `${person.lastName || ''}, ${person.firstName || ''}`,
      }))
    );
  }, [rows, visits, rowMode, dayColumns, legendStatus]);

  return (
    <div className="space-y-5 pb-12">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      <div className="homecare-organization-schedule-screen">
      {/* Header matching Alert Center */}
      <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <CalendarRange size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Organization Schedule
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Organization-wide scheduling board by client or employee across daily and weekly views.
            </p>
          </div>
        </div>

        {/* 1. TOP FILTERS */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All Branches">All Branches</option>
            {branches.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Pending">Pending</option>
            <option value="Discharged">Discharged</option>
          </select>
        </div>
      </div>

      {/* 2. TOOLBAR */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-4 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* a. Left side */}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => shiftPeriod(-1)} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-bold text-slate-900 dark:text-white min-w-[140px] text-center">
            {dateRangeLabel}
          </span>
          <button type="button" onClick={() => shiftPeriod(1)} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50">
            <ChevronRight className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => setAnchorDate(new Date())} className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold hover:bg-slate-50">
            Today
          </button>
          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 max-w-[180px]"
          >
            <option value="All Clients">All Clients</option>
            {(patients || []).map((p: any) => (
              <option key={p.id} value={String(p.id)}>
                {p.lastName ? `${p.lastName}, ${p.firstName || ''}` : p.name || p.id}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            placeholder="Filter tag..."
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-28"
          />
          {tagFilter && (
            <button type="button" onClick={() => setTagFilter('')} className="text-rose-600 font-semibold hover:underline">
              Clear Tag
            </button>
          )}
        </div>

        {/* b. Right side */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(['Daily', 'Weekly'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setViewType(v)}
                className={`px-2.5 py-1 rounded-lg font-semibold ${viewType === v ? 'bg-white dark:bg-slate-700 text-rose-600 shadow-xs' : 'text-slate-500'}`}
              >
                {v}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => window.print()} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50" title="Print">
            <Printer className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => showToast('Schedule Summary refreshed.')} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50" title="Refresh">
            <RefreshCw className="w-3.5 h-3.5 text-rose-600" />
          </button>
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(['Clients', 'Employee'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setRowMode(m)}
                className={`px-2.5 py-1 rounded-lg font-semibold ${rowMode === m ? 'bg-white dark:bg-slate-700 text-rose-600 shadow-xs' : 'text-slate-500'}`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. SCHEDULE GRID */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto max-h-[540px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 min-w-[180px] font-bold text-slate-600">
                  {rowMode === 'Clients' ? 'Clients' : 'Employees'}
                </th>
                <th className="py-3 px-3 min-w-[70px] font-bold text-slate-600">Hours</th>
                {dayColumns.map((col) => (
                  <th key={col.iso} className="py-3 px-3 min-w-[140px] font-bold text-slate-600 border-l border-slate-200 dark:border-slate-800">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr
                onClick={() => setGroupCollapsed((p) => !p)}
                className="bg-slate-50/80 dark:bg-slate-800/60 cursor-pointer font-bold text-slate-800"
              >
                <td colSpan={2 + dayColumns.length} className="py-2 px-4">
                  <span className="inline-flex items-center gap-1.5">
                    {groupCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    {statusFilter} ({rows.length})
                  </span>
                </td>
              </tr>

              {!groupCollapsed &&
                rows.map((person: any) => {
                  const personVisits = (visits || []).filter((v: any) => {
                    const matchPerson =
                      rowMode === 'Clients'
                        ? String(v.patientId) === String(person.id)
                        : String(v.clinicianId) === String(person.id) || v.clinicianName === person.name;
                    if (!matchPerson) return false;
                    if (legendStatus !== 'All' && legendStatus !== 'Total') {
                      if (legendStatus === 'Unauthorized') return v.authorized === false;
                      return (v.status || 'Scheduled') === legendStatus;
                    }
                    return true;
                  });
                  const totalHrs = personVisits.reduce((acc: number, v: any) => acc + Number(v.durationHours || 1), 0);

                  return (
                    <tr key={person.id} className="hover:bg-slate-50/50 align-top">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onNavigate && onNavigate(rowMode === 'Clients' ? 'client-center' : 'schedule-center')}
                          className="font-bold text-rose-600 hover:underline text-left block"
                        >
                          {person.name || `${person.lastName}, ${person.firstName}`}
                        </button>
                        <span className="text-[11px] text-slate-400">{person.phone || '—'}</span>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700 dark:text-slate-200">
                        {totalHrs.toFixed(1)}h
                      </td>
                      {dayColumns.map((col) => {
                        const cellTasks = personVisits.filter(
                          (v: any) => toCalendarDate(v.scheduledDate || v.date || v.scheduledStart) === col.iso
                        );
                        return (
                          <td key={col.iso} className="py-2 px-2 border-l border-slate-100 dark:border-slate-800 space-y-1.5">
                            {cellTasks.map((t: any) => (
                              <div
                                key={t.id}
                                className={`p-2 rounded-lg border text-[10px] leading-tight ${
                                  STATUS_BADGE[t.status || 'Scheduled'] || STATUS_BADGE.Scheduled
                                }`}
                              >
                                <div className="font-bold flex items-center justify-between gap-1">
                                  <span className="truncate">{t.timeSlot || '09:00 AM'}</span>
                                  {t.authorized === false && <AlertTriangle className="w-3 h-3 text-red-600 shrink-0" />}
                                </div>
                                <div className="font-semibold truncate">{t.visitType || 'Visit'}</div>
                                <div className="truncate opacity-80">
                                  {rowMode === 'Clients' ? t.clinicianName || 'Unassigned' : t.patientName || 'Client'}
                                </div>
                              </div>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        {/* 4. STATUS LEGEND / FILTER BAR */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[11px] text-slate-400">Click an item to filter tasks by status:</span>
          <div className="flex flex-wrap items-center gap-2">
            {(['All', 'Total', 'Scheduled', 'Completed', 'Missed', 'Unassigned', 'Unauthorized'] as const).map((st) => {
              const active = legendStatus === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setLegendStatus(st)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {st === 'Unauthorized' && <AlertTriangle className="w-3 h-3" />}
                  <span>{st}: {statusCounts[st] || 0}h</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      </div>

      <section className="print-only homecare-print-agenda">
        <div className="homecare-print-section-heading">
          <div>
            <p>{rowMode === 'Clients' ? 'Client schedule' : 'Employee schedule'} · {dateRangeLabel}</p>
            <h2>{viewType} organization schedule</h2>
          </div>
          <span>{printableVisits.length} scheduled item{printableVisits.length === 1 ? '' : 's'}</span>
        </div>
        <table>
          <thead><tr><th>Date</th><th>{rowMode === 'Clients' ? 'Client' : 'Employee'}</th><th>Visit / Task</th><th>{rowMode === 'Clients' ? 'Clinician' : 'Client'}</th><th>Time</th><th>Status</th></tr></thead>
          <tbody>
            {printableVisits.length === 0 ? (
              <tr><td colSpan={6}>No scheduled activity for the selected period and filters.</td></tr>
            ) : [...printableVisits].sort((a: any, b: any) => toCalendarDate(a.scheduledDate || a.date || a.scheduledStart).localeCompare(toCalendarDate(b.scheduledDate || b.date || b.scheduledStart))).map((visit: any) => (
              <tr key={visit.id}>
                <td>{toCalendarDate(visit.scheduledDate || visit.date || visit.scheduledStart)}</td>
                <td>{visit.personLabel}</td>
                <td>{visit.visitType || visit.task || 'Home Care Visit'}</td>
                <td>{rowMode === 'Clients' ? visit.clinicianName || 'Unassigned' : visit.patientName || 'Client'}</td>
                <td>{visit.timeSlot || visit.timeIn || '—'}</td>
                <td>{visit.status || 'Scheduled'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};

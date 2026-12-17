import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  CalendarX2,
  Download,
  RefreshCw,
  Printer,
  StickyNote,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

type GroupByOption = 'none' | 'client' | 'date' | 'employee' | 'task';

export const HomeCareMissedVisitsListPage: React.FC = () => {
  const branches = useAgencyBranches();
  const [visits, setVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [branch, setBranch] = useState('All Branches');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [groupBy, setGroupBy] = useState<GroupByOption>('none');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchMissedVisits = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getVisits || (api as any).getScheduleVisits;
      if (typeof fn === 'function') {
        const res = await fn();
        const list = Array.isArray(res) ? res : res?.visits || [];
        setVisits(
          list.filter((v: any) => String(v.status || '').toLowerCase() === 'missed')
        );
      } else {
        setVisits([]);
      }
    } catch (err) {
      console.error('Failed to fetch missed visits:', err);
      setVisits([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMissedVisits();
  }, [fetchMissedVisits]);

  const filtered = useMemo(() => {
    return visits.filter((v) => {
      if (branch !== 'All Branches' && (v.branch || 'Standard Home Care') !== branch) {
        return false;
      }
      const d = String(v.scheduledDate || v.eventDate || '').slice(0, 10);
      if (startDate && d && d < startDate) return false;
      if (endDate && d && d > endDate) return false;
      return true;
    });
  }, [visits, branch, startDate, endDate]);

  const grouped = useMemo(() => {
    if (groupBy === 'none') return [{ key: 'All Missed Visits', rows: filtered }];
    const map = new Map<string, any[]>();
    filtered.forEach((v) => {
      let k = 'Other';
      if (groupBy === 'client') k = v.patientName || 'Unknown Client';
      else if (groupBy === 'date') k = String(v.scheduledDate || v.eventDate || '').slice(0, 10) || 'No Date';
      else if (groupBy === 'employee') k = v.clinicianName || v.userName || 'Unassigned';
      else if (groupBy === 'task') k = v.visitType || v.task || 'Visit';
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(v);
    });
    return Array.from(map.entries()).map(([key, rows]) => ({ key, rows }));
  }, [filtered, groupBy]);

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedGroups } = usePagination(grouped, 10);

  const handleExcelExport = () => {
    const headers = ['MRN', 'Client', 'Task', 'User Name', 'Status', 'Event Date'];
    const rows = filtered.map((v) => [
      v.mrn || '—',
      v.patientName || '—',
      v.visitType || v.task || 'Visit',
      v.clinicianName || v.userName || '—',
      v.status || 'Missed',
      String(v.scheduledDate || v.eventDate || '').slice(0, 10),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'missed-visits.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-12">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* Header matching Alert Center */}
      <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <CalendarX2 size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              List Missed Visits
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Review, group, and export missed home care visits.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExcelExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" /> Excel Export
          </button>
          <button
            type="button"
            onClick={fetchMissedVisits}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Filters & Grouping */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Branch
            </label>
            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="All Branches">All Branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          {(
            [
              { id: 'client', label: 'Group by Client' },
              { id: 'date', label: 'Group by Scheduled Date' },
              { id: 'employee', label: 'Group by Employee' },
              { id: 'task', label: 'Group by Task' },
            ] as const
          ).map((g) => {
            const active = groupBy === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupBy(active ? 'none' : g.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Missed Visits Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th className="py-3 px-4">MRN</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Task</th>
                <th className="py-3 px-4">User Name</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Event Date</th>
                <th className="py-3 px-4 text-center">Note / Print</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading missed visits...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 font-medium">
                    No records to display.
                  </td>
                </tr>
              ) : (
                paginatedGroups.map((grp) => {
                  const isCollapsed = collapsedGroups[grp.key];
                  return (
                    <React.Fragment key={grp.key}>
                      {groupBy !== 'none' && (
                        <tr
                          onClick={() =>
                            setCollapsedGroups((p) => ({ ...p, [grp.key]: !p[grp.key] }))
                          }
                          className="bg-slate-50 dark:bg-slate-800/60 cursor-pointer font-bold text-slate-800 dark:text-slate-100"
                        >
                          <td colSpan={8} className="py-2.5 px-4">
                            <span className="inline-flex items-center gap-1.5">
                              {isCollapsed ? (
                                <ChevronRight className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                              {grp.key} ({grp.rows.length})
                            </span>
                          </td>
                        </tr>
                      )}
                      {!isCollapsed &&
                        grp.rows.map((v) => (
                          <tr key={v.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-4 font-mono text-slate-500">{v.mrn || '—'}</td>
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                              {v.patientName || '—'}
                            </td>
                            <td className="py-3 px-4">{v.visitType || v.task || 'Visit'}</td>
                            <td className="py-3 px-4">{v.clinicianName || v.userName || '—'}</td>
                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700">
                                {v.status || 'Missed'}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              {String(v.scheduledDate || v.eventDate || '').slice(0, 10) || '—'}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <div className="inline-flex items-center gap-2">
                                <button type="button" title="Note" className="text-slate-400 hover:text-rose-600">
                                  <StickyNote className="w-4 h-4" />
                                </button>
                                <button type="button" onClick={() => window.print()} title="Print" className="text-slate-400 hover:text-slate-900">
                                  <Printer className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => showToast('Missed visit reopened.')}
                                className="text-rose-600 hover:underline font-medium"
                              >
                                Reopen
                              </button>
                            </td>
                          </tr>
                        ))}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePagination page={page} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </div>
    </div>
  );
};

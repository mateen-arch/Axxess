import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Printer,
  Download,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

interface HomeCarePrintQueuePageProps {
  onCancel?: () => void;
}

type GroupByOption = 'client' | 'date' | 'task' | 'clinician';

export const HomeCarePrintQueuePage: React.FC<HomeCarePrintQueuePageProps> = ({
  onCancel,
}) => {
  const branches = useAgencyBranches();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [branch, setBranch] = useState('All Branches');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [groupBy, setGroupBy] = useState<GroupByOption>('date');
  const [searchText, setSearchText] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchQueue = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getPrintQueue || (api as any).getVisits;
      if (typeof fn === 'function') {
        const res = await fn();
        const list = Array.isArray(res) ? res : res?.items || res?.visits || [];
        setItems(list);
      } else {
        setItems([]);
      }
    } catch (err) {
      console.error('Failed to fetch print queue:', err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return items.filter((it) => {
      if (branch !== 'All Branches' && (it.branch || 'Standard Home Care') !== branch) {
        return false;
      }
      const d = String(it.eventDate || it.scheduledDate || it.date || '').slice(0, 10);
      if (startDate && d && d < startDate) return false;
      if (endDate && d && d > endDate) return false;
      if (q) {
        const hay = `${it.patientName || ''} ${it.task || it.visitType || ''} ${it.clinicianName || it.userName || ''} ${it.status || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, branch, startDate, endDate, searchText]);

  const grouped = useMemo(() => {
    const map = new Map<string, any[]>();
    filtered.forEach((it) => {
      let k = 'Other';
      if (groupBy === 'client') k = it.patientName || 'Unknown Client';
      else if (groupBy === 'date') k = String(it.eventDate || it.scheduledDate || it.date || '').slice(0, 10) || 'No Date';
      else if (groupBy === 'task') k = it.task || it.visitType || 'Task';
      else if (groupBy === 'clinician') k = it.clinicianName || it.userName || 'Unassigned';
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(it);
    });
    return Array.from(map.entries()).map(([key, rows]) => ({ key, rows }));
  }, [filtered, groupBy]);

  const allSelected = filtered.length > 0 && filtered.every((it) => selectedIds.includes(it.id));

  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(filtered.map((it) => it.id));
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExcelExport = () => {
    const headers = ['Client', 'Date', 'Task', 'Status', 'Employee'];
    const rows = filtered.map((it) => [
      it.patientName || '—',
      String(it.eventDate || it.scheduledDate || it.date || '').slice(0, 10),
      it.task || it.visitType || 'Task',
      it.status || 'Ready',
      it.clinicianName || it.userName || '—',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'print-queue.csv';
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
            <Printer size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">Print Queue</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Batch print and archive clinical documents, visit notes, and care records.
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
            onClick={fetchQueue}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Filters, Grouping & Search */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Branch</label>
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
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Start Date</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">End Date</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Search</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search client, task, employee..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-slate-200 dark:border-slate-800">
          {(
            [
              { id: 'client', label: 'Group by Client' },
              { id: 'date', label: 'Group by Date' },
              { id: 'task', label: 'Group by Task' },
              { id: 'clinician', label: 'Group by Clinician' },
            ] as const
          ).map((g) => (
            <label key={g.id} className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="radio"
                name="printQueueGroupBy"
                checked={groupBy === g.id}
                onChange={() => setGroupBy(g.id)}
                className="text-rose-600 focus:ring-rose-500"
              />
              {g.label}
            </label>
          ))}
        </div>
      </div>

      {/* Print Queue Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th className="py-3 px-4 w-10">
                  <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} className="rounded border-slate-300 text-rose-600" />
                </th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Task</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">Loading print queue...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                    No records to display.
                  </td>
                </tr>
              ) : (
                grouped.map((grp) => {
                  const isCollapsed = collapsedGroups[grp.key];
                  return (
                    <React.Fragment key={grp.key}>
                      <tr
                        onClick={() => setCollapsedGroups((p) => ({ ...p, [grp.key]: !p[grp.key] }))}
                        className="bg-slate-50 dark:bg-slate-800/60 cursor-pointer font-bold text-slate-800 dark:text-slate-100"
                      >
                        <td colSpan={7} className="py-2.5 px-4">
                          <span className="inline-flex items-center gap-1.5">
                            {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            {grp.key} ({grp.rows.length})
                          </span>
                        </td>
                      </tr>
                      {!isCollapsed &&
                        grp.rows.map((it) => (
                          <tr key={it.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-4">
                              <input type="checkbox" checked={selectedIds.includes(it.id)} onChange={() => toggleOne(it.id)} className="rounded border-slate-300 text-rose-600" />
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{it.patientName || '—'}</td>
                            <td className="py-3 px-4">{String(it.eventDate || it.scheduledDate || it.date || '').slice(0, 10) || '—'}</td>
                            <td className="py-3 px-4">{it.task || it.visitType || 'Task'}</td>
                            <td className="py-3 px-4">{it.status || 'Ready'}</td>
                            <td className="py-3 px-4">{it.clinicianName || it.userName || '—'}</td>
                            <td className="py-3 px-4 text-right">
                              <button type="button" onClick={() => window.print()} title="Print" className="text-slate-500 hover:text-rose-600">
                                <Printer className="w-4 h-4 inline" />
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
      </div>

      {/* 6. FORM ACTIONS */}
      <div className="flex items-center justify-end gap-3">
        {selectedIds.length > 0 && (
          <button
            type="button"
            onClick={() => {
              window.print();
              showToast(`Printed ${selectedIds.length} item(s).`);
            }}
            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            Print Selected ({selectedIds.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => onCancel && onCancel()}
          className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

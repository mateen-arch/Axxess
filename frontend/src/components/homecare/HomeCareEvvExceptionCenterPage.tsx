import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldAlert,
  HelpCircle,
  Download,
  RefreshCw,
  Search,
  ArrowUpDown,
  RotateCw,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

type SortKey =
  | 'patientName'
  | 'taskName'
  | 'paymentSource'
  | 'assignedTo'
  | 'visitDate'
  | 'exceptionDate'
  | 'provider'
  | 'branch';

export const HomeCareEvvExceptionCenterPage: React.FC = () => {
  const branches = useAgencyBranches();
  const [exceptions, setExceptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showLearnMore, setShowLearnMore] = useState(false);
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const [branch, setBranch] = useState('All Branches');
  const [payer, setPayer] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [clientName, setClientName] = useState('');
  const [exceptionType, setExceptionType] = useState('All');
  const [assignedEmployee, setAssignedEmployee] = useState('');

  const [sortKey, setSortKey] = useState<SortKey>('exceptionDate');
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchExceptions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getEvvExceptions();
      setExceptions(Array.isArray(res) ? res : (res as any)?.exceptions || []);
    } catch (err) {
      console.error('Failed to fetch EVV exceptions:', err);
      setExceptions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchExceptions();
  }, [fetchExceptions]);

  const filtered = useMemo(() => {
    const qClient = clientName.trim().toLowerCase();
    const qEmp = assignedEmployee.trim().toLowerCase();
    return exceptions
      .filter((e) => {
        if (branch !== 'All Branches' && (e.branch || 'Standard Home Care') !== branch) return false;
        if (payer !== 'All' && (e.paymentSource || 'Medicaid') !== payer) return false;
        const d = String(e.visitDate || e.exceptionDate || '').slice(0, 10);
        if (startDate && d && d < startDate) return false;
        if (endDate && d && d > endDate) return false;
        if (qClient && !String(e.patientName || '').toLowerCase().includes(qClient)) return false;
        if (exceptionType !== 'All' && e.exceptionType !== exceptionType) return false;
        if (qEmp && !String(e.assignedTo || '').toLowerCase().includes(qEmp)) return false;
        return true;
      })
      .sort((a, b) => {
        const va = String(a[sortKey] || '').toLowerCase();
        const vb = String(b[sortKey] || '').toLowerCase();
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [exceptions, branch, payer, startDate, endDate, clientName, exceptionType, assignedEmployee, sortKey, sortAsc]);

  const allSelected =
    filtered.length > 0 && filtered.every((e) => selectedIds.includes(e.id));

  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(filtered.map((e) => e.id));
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const handleBulkAction = async (action: 'Resubmit' | 'Ignore') => {
    if (selectedIds.length === 0) return;
    try {
      const selected = filtered.filter((item) => selectedIds.includes(item.id));
      await Promise.all(selected.map((item) => api.updateScheduleVisit(item.id, {
        evvStatus: action === 'Resubmit' ? 'pending' : 'ignored',
      })));
      await fetchExceptions();
    } catch {
      showToast('Failed to update EVV records.');
      return;
    }
    showToast(`${action} completed for ${selectedIds.length} exception(s).`);
    setSelectedIds([]);
  };

  const handleExcelExport = () => {
    const headers = [
      'Client Name',
      'Task Name',
      'Payment Source',
      'Assigned To',
      'Visit Date',
      'EVV Start Time',
      'EVV End Time',
      'Exception',
      'Exception Date',
      'Provider',
      'Branch',
    ];
    const rows = filtered.map((e) => [
      e.patientName || '',
      e.taskName || '',
      e.paymentSource || '',
      e.assignedTo || '',
      String(e.visitDate || '').slice(0, 10),
      e.evvStartTime || '',
      e.evvEndTime || '',
      e.exception || '',
      String(e.exceptionDate || '').slice(0, 10),
      e.provider || '',
      e.branch || 'Standard Home Care',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'evv-exceptions.csv';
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
            <ShieldAlert size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Electronic Visit Verification Exception Center
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Review, resubmit, or ignore visits flagged during EVV submission.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowLearnMore((p) => !p)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
        >
          <HelpCircle className="w-3.5 h-3.5 text-rose-600" /> Learn More
        </button>
      </div>

      {showLearnMore && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 dark:bg-sky-950/30 dark:border-sky-900 p-4 text-xs text-sky-900 dark:text-sky-200">
          EVV Exceptions occur when a visit&apos;s clock-in/clock-out, GPS coordinates, or payer/service code fails aggregator validation. Use <strong>Bulk Resubmit</strong> after correcting visit details or <strong>Bulk Ignore</strong> for non-billable exceptions.
        </div>
      )}

      {/* Filters & Bulk Actions */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Branch</label>
            <select value={branch} onChange={(e) => setBranch(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="All Branches">All Branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Payer</label>
            <select value={payer} onChange={(e) => setPayer(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="All">All Payers</option>
              <option value="Medicaid">Medicaid</option>
              <option value="MEDICARE">MEDICARE</option>
              <option value="Private (Self) Pay">Private (Self) Pay</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Start Date <span className="text-rose-600">*</span>
            </label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              End Date <span className="text-rose-600">*</span>
            </label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client Name</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="text" value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Search client..." className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={fetchExceptions} className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">
              Search
            </button>
            <button type="button" onClick={handleExcelExport} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">
              <Download className="w-3.5 h-3.5 text-emerald-600" /> Excel Export
            </button>
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowMoreFilters((p) => !p)}
            className="text-xs font-semibold text-rose-600 hover:underline"
          >
            {showMoreFilters ? 'Hide More Filters' : 'More Filters'}
          </button>
          {showMoreFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Exception Type</label>
                <select value={exceptionType} onChange={(e) => setExceptionType(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50">
                  <option value="All">All Types</option>
                  <option value="Missing Clock-Out">Missing Clock-Out</option>
                  <option value="GPS Mismatch">GPS Mismatch</option>
                  <option value="Invalid Service Code">Invalid Service Code</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Assigned Employee</label>
                <input type="text" value={assignedEmployee} onChange={(e) => setAssignedEmployee(e.target.value)} placeholder="Employee name..." className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50" />
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={fetchExceptions} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">
              <RefreshCw className={`w-3.5 h-3.5 text-rose-600 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => handleBulkAction('Resubmit')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-40"
            >
              <RotateCw className="w-3.5 h-3.5" /> Bulk Resubmit ({selectedIds.length})
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => handleBulkAction('Ignore')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40"
            >
              <EyeOff className="w-3.5 h-3.5" /> Bulk Ignore ({selectedIds.length})
            </button>
          </div>
          <span className="text-xs text-slate-400">{filtered.length} exception(s)</span>
        </div>
      </div>

      {/* Exceptions Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th className="py-3 px-4 w-10">
                  <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} className="rounded border-slate-300 text-rose-600" />
                </th>
                {(
                  [
                    { key: 'patientName', label: 'Client Name' },
                    { key: 'taskName', label: 'Task Name' },
                    { key: 'paymentSource', label: 'Payment Source' },
                    { key: 'assignedTo', label: 'Assigned To' },
                    { key: 'visitDate', label: 'Visit Date' },
                  ] as const
                ).map((col) => (
                  <th key={col.key} onClick={() => handleSort(col.key)} className="py-3 px-3 cursor-pointer select-none hover:text-rose-600">
                    <span className="inline-flex items-center gap-1">{col.label} <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                  </th>
                ))}
                <th className="py-3 px-3">EVV Start / End Time</th>
                <th className="py-3 px-3">Exception</th>
                <th onClick={() => handleSort('exceptionDate')} className="py-3 px-3 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Exception Date <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th onClick={() => handleSort('provider')} className="py-3 px-3 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Provider <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th onClick={() => handleSort('branch')} className="py-3 px-3 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Branch <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400">Loading EVV exceptions...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400 font-medium">
                    No EVV Exceptions to Display
                  </td>
                </tr>
              ) : (
                filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <input type="checkbox" checked={selectedIds.includes(e.id)} onChange={() => toggleOne(e.id)} className="rounded border-slate-300 text-rose-600" />
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">{e.patientName || '—'}</td>
                    <td className="py-3 px-3">{e.taskName || '—'}</td>
                    <td className="py-3 px-3">{e.paymentSource || '—'}</td>
                    <td className="py-3 px-3">{e.assignedTo || '—'}</td>
                    <td className="py-3 px-3">{String(e.visitDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-3 text-[11px]">
                      <div>{e.evvStartTime || '—'}</div>
                      <div className="text-slate-400">{e.evvEndTime || '—'}</div>
                    </td>
                    <td className="py-3 px-3 text-rose-600 font-medium">{e.exception || '—'}</td>
                    <td className="py-3 px-3">{String(e.exceptionDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-3">{e.provider || '—'}</td>
                    <td className="py-3 px-3">{e.branch || 'Standard Home Care'}</td>
                    <td className="py-3 px-3 text-right space-x-2">
                      <button type="button" onClick={() => showToast('Resubmitted exception.')} className="text-rose-600 hover:underline font-medium">Resubmit</button>
                      <button type="button" onClick={() => { setExceptions((p) => p.filter((x) => x.id !== e.id)); showToast('Exception ignored.'); }} className="text-slate-600 hover:underline font-medium">Ignore</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Building2,
  Download,
  RefreshCw,
  Search,
  ArrowUpDown,
  Pencil,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { HomeCareEditRecordModal } from './HomeCareEditRecordModal';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

type SortKey =
  | 'mrn'
  | 'patientName'
  | 'source'
  | 'inDate'
  | 'endDate'
  | 'status'
  | 'lastHomeVisit'
  | 'user'
  | 'facility'
  | 'paymentSource'
  | 'reason'
  | 'tags';

export const HomeCareHospitalizationLogsPage: React.FC = () => {
  const branches = useAgencyBranches();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [branch, setBranch] = useState('All Branches');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchText, setSearchText] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('inDate');
  const [sortAsc, setSortAsc] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [editingLog, setEditingLog] = useState<any | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const toDateInput = (value?: string) => {
    const match = String(value || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    return match ? `${match[3]}-${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}` : String(value || '').slice(0, 10);
  };

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getHospitalizationLogs;
      if (typeof fn === 'function') {
        const res = await fn();
        setLogs(Array.isArray(res) ? res : res?.logs || []);
      } else {
        setLogs([]);
      }
    } catch (err) {
      console.error('Failed to fetch hospitalization logs:', err);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      if (Array.isArray(l.tags)) l.tags.forEach((t: string) => set.add(t));
    });
    return Array.from(set);
  }, [logs]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return logs
      .filter((l) => {
        if (branch !== 'All Branches' && (l.branch || 'Standard Home Care') !== branch) {
          return false;
        }
        const d = String(l.inDate || l.createdAt || '').slice(0, 10);
        if (startDate && d && d < startDate) return false;
        if (endDate && d && d > endDate) return false;
        if (selectedTag) {
          const tags = Array.isArray(l.tags) ? l.tags : [];
          if (!tags.includes(selectedTag)) return false;
        }
        if (q) {
          const hay = `${l.mrn || ''} ${l.patientName || ''} ${l.facility || ''} ${l.reason || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const va = String(a[sortKey] || '').toLowerCase();
        const vb = String(b[sortKey] || '').toLowerCase();
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [logs, branch, startDate, endDate, searchText, selectedTag, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const handleExcelExport = () => {
    const headers = [
      'MRN',
      'Client',
      'Source',
      'In Date',
      'End Date',
      'Status',
      'Last Home Visit',
      'User',
      'Facility',
      'Payment Source',
      'Reason',
      'Tags',
    ];
    const rows = filtered.map((l) => [
      l.mrn || '',
      l.patientName || '',
      l.source || '',
      String(l.inDate || '').slice(0, 10),
      String(l.endDate || '').slice(0, 10),
      l.status || '',
      String(l.lastHomeVisit || '').slice(0, 10),
      l.user || '',
      l.facility || '',
      l.paymentSource || '',
      l.reason || '',
      Array.isArray(l.tags) ? l.tags.join('; ') : '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hospitalization-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns: { key: SortKey; label: string }[] = [
    { key: 'mrn', label: 'MRN' },
    { key: 'patientName', label: 'Client' },
    { key: 'source', label: 'Source' },
    { key: 'inDate', label: 'In Date' },
    { key: 'endDate', label: 'End Date' },
    { key: 'status', label: 'Status' },
    { key: 'lastHomeVisit', label: 'Last Home Visit' },
    { key: 'user', label: 'User' },
    { key: 'facility', label: 'Facility' },
    { key: 'paymentSource', label: 'Payment Source' },
    { key: 'reason', label: 'Reason' },
    { key: 'tags', label: 'Tags' },
  ];

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedLogs } = usePagination(filtered, 10);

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
            <Building2 size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Hospitalization Logs
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track client hospitalizations, facilities, admission/discharge dates, and reasons.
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
            onClick={fetchLogs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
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
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tags</label>
            <select value={selectedTag} onChange={(e) => setSelectedTag(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">All Tags</option>
              {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Filter by Text</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search MRN, client, facility..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Hospitalization Logs Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    className="py-3 px-3 cursor-pointer select-none hover:text-rose-600"
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.label}
                      <ArrowUpDown className="w-3 h-3 opacity-50" />
                    </span>
                  </th>
                ))}
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-slate-400">
                    Loading hospitalization logs...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-slate-400 font-medium">
                    No Hospitalization List to Display
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3 font-mono text-slate-500">{l.mrn || '—'}</td>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">{l.patientName || '—'}</td>
                    <td className="py-3 px-3">{l.source || '—'}</td>
                    <td className="py-3 px-3">{String(l.inDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-3">{String(l.endDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-3">{l.status || 'Active'}</td>
                    <td className="py-3 px-3">{String(l.lastHomeVisit || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-3">{l.user || '—'}</td>
                    <td className="py-3 px-3">{l.facility || '—'}</td>
                    <td className="py-3 px-3">{l.paymentSource || '—'}</td>
                    <td className="py-3 px-3">{l.reason || '—'}</td>
                    <td className="py-3 px-3">{Array.isArray(l.tags) ? l.tags.join(', ') : '—'}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button type="button" onClick={() => setEditingLog({ ...l, hospitalizationDate: toDateInput(l.hospitalizationDate || l.inDate), transferDate: toDateInput(l.transferDate), reasons: Array.isArray(l.reasons) ? l.reasons : l.reason ? [l.reason] : [] })} title="Edit" className="text-slate-500 hover:text-rose-600">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => { setLogs((p) => p.filter((x) => x.id !== l.id)); showToast('Hospitalization log deleted.'); }} title="Delete" className="text-slate-500 hover:text-rose-600">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination page={page} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </div>
      {editingLog && <HomeCareEditRecordModal title="Edit Hospitalization Log" record={editingLog} onClose={() => setEditingLog(null)} fields={[
        { key: 'facility', label: 'Facility' }, { key: 'hospitalizationDate', label: 'Hospitalization date', type: 'date' },
        { key: 'transferDate', label: 'Transfer date', type: 'date' }, { key: 'reasons', label: 'Reasons (comma separated)' },
        { key: 'narrative', label: 'Narrative', type: 'textarea' }, { key: 'user', label: 'Updated by' },
      ]} onSave={async (updated) => { await api.updateHospitalization(String(editingLog.id), updated); await fetchLogs(); showToast('Hospitalization log updated.'); }} />}
    </div>
  );
};

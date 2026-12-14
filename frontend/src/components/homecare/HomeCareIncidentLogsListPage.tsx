import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertOctagon,
  Download,
  RefreshCw,
  Search,
  Plus,
  ArrowUpDown,
  X,
  Pencil,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import { HomeCareEditRecordModal } from './HomeCareEditRecordModal';

interface HomeCareIncidentLogsListPageProps {
  onNavigate?: (tabId: string) => void;
}

type SortKey =
  | 'branch'
  | 'patientName'
  | 'employeeName'
  | 'physician'
  | 'incidentType'
  | 'incidentDate'
  | 'status'
  | 'assignedTo'
  | 'followUpCompletedBy'
  | 'clientTags';

export const HomeCareIncidentLogsListPage: React.FC<
  HomeCareIncidentLogsListPageProps
> = ({ onNavigate }) => {
  const { incidentLogs, refreshDashboardData } = useHealthcare();
  const [editingLog, setEditingLog] = useState<any | null>(null);
  const [branches, setBranches] = useState<string[]>([]);
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchText, setSearchText] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('incidentDate');
  const [sortAsc, setSortAsc] = useState(false);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    api.getAgencyBranches().then((result) => setBranches((result.branches || []).filter((b) => b.isActive).map((b) => b.name))).catch(() => setBranches([]));
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const allTags = useMemo(() => {
    const set = new Set<string>();
    (incidentLogs || []).forEach((log: any) => {
      if (Array.isArray(log.clientTags)) log.clientTags.forEach((t: string) => set.add(t));
    });
    return Array.from(set);
  }, [incidentLogs]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return (incidentLogs || [])
      .filter((log: any) => !removedIds.includes(log.id))
      .filter((log: any) => {
        if (
          selectedBranches.length > 0 &&
          !selectedBranches.includes(log.branch || 'Standard Home Care')
        ) {
          return false;
        }
        const d = String(log.incidentDate || log.date || log.createdAt || '').slice(0, 10);
        if (startDate && d && d < startDate) return false;
        if (endDate && d && d > endDate) return false;
        if (selectedTag) {
          const tags = Array.isArray(log.clientTags) ? log.clientTags : [];
          if (!tags.includes(selectedTag)) return false;
        }
        if (q) {
          const hay = `${log.patientName || ''} ${log.employeeName || ''} ${log.incidentType || ''} ${log.physician || ''} ${log.status || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a: any, b: any) => {
        const va = String(a[sortKey] || '').toLowerCase();
        const vb = String(b[sortKey] || '').toLowerCase();
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [incidentLogs, removedIds, selectedBranches, startDate, endDate, searchText, selectedTag, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedIncidents } = usePagination(filtered, 10);

  const handleExcelExport = () => {
    const headers = [
      'Branch',
      'Client Name',
      'Employee Name',
      'Physician',
      'Type of Incident',
      'Incident Date',
      'Incident Status',
      'Assigned To',
      'Follow-Up Completed By',
      'Client Tags',
    ];
    const rows = filtered.map((l: any) => [
      l.branch || 'Standard Home Care',
      l.patientName || '—',
      l.employeeName || '—',
      l.physician || '—',
      l.incidentType || '—',
      String(l.incidentDate || l.date || '').slice(0, 10),
      l.status || 'Open',
      l.assignedTo || '—',
      l.followUpCompletedBy || '—',
      Array.isArray(l.clientTags) ? l.clientTags.join('; ') : '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'incident-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns: { key: SortKey; label: string }[] = [
    { key: 'branch', label: 'Branch' },
    { key: 'patientName', label: 'Client Name' },
    { key: 'employeeName', label: 'Employee Name' },
    { key: 'physician', label: 'Physician' },
    { key: 'incidentType', label: 'Type of Incident' },
    { key: 'incidentDate', label: 'Incident Date' },
    { key: 'status', label: 'Incident Status' },
    { key: 'assignedTo', label: 'Assigned To' },
    { key: 'followUpCompletedBy', label: 'Follow-Up Completed By' },
    { key: 'clientTags', label: 'Client Tags' },
  ];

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
            <AlertOctagon size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">Incident Logs</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Monitor, filter, and follow up on client and employee incident reports.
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
            onClick={() => onNavigate && onNavigate('create-incident-log')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> New Incident
          </button>
          <button
            type="button"
            onClick={() => showToast('Incident logs refreshed.')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5 text-rose-600" /> Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Branches</label>
            <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 min-h-[38px]">
              {selectedBranches.map((b) => (
                <span key={b} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 text-xs font-medium">
                  {b}
                  <button type="button" onClick={() => setSelectedBranches((p) => p.filter((x) => x !== b))}>
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value && !selectedBranches.includes(e.target.value)) {
                    setSelectedBranches((p) => [...p, e.target.value]);
                  }
                }}
                className="bg-transparent text-xs focus:outline-none flex-1 min-w-[80px]"
              >
                <option value="">+ Branch</option>
                {branches.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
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
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client Tags</label>
            <select value={selectedTag} onChange={(e) => setSelectedTag(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">All Client Tags</option>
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
                placeholder="Search incidents..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Incident Logs Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    className="py-3 px-3 cursor-pointer select-none hover:text-rose-600 whitespace-nowrap"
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
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400 font-medium">
                    No Incident Logs to Display
                  </td>
                </tr>
              ) : (
                paginatedIncidents.map((log: any) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3">{log.branch || 'Standard Home Care'}</td>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">{log.patientName || '—'}</td>
                    <td className="py-3 px-3">{log.employeeName || '—'}</td>
                    <td className="py-3 px-3">{log.physician || '—'}</td>
                    <td className="py-3 px-3">{log.incidentType || '—'}</td>
                    <td className="py-3 px-3">{String(log.incidentDate || log.date || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700">
                        {log.status || 'Open'}
                      </span>
                    </td>
                    <td className="py-3 px-3">{log.assignedTo || '—'}</td>
                    <td className="py-3 px-3">{log.followUpCompletedBy || '—'}</td>
                    <td className="py-3 px-3">{Array.isArray(log.clientTags) ? log.clientTags.join(', ') : '—'}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button type="button" onClick={() => setEditingLog(log)} title="Edit" className="text-slate-500 hover:text-rose-600">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => { setRemovedIds((p) => [...p, log.id]); showToast('Incident log deleted.'); }} title="Delete" className="text-slate-500 hover:text-rose-600">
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
      {editingLog && <HomeCareEditRecordModal title="Edit Incident Log" record={editingLog} onClose={() => setEditingLog(null)} fields={[
        { key: 'incidentDate', label: 'Incident date', type: 'date' }, { key: 'incidentTime', label: 'Incident time' },
        { key: 'incidentType', label: 'Incident type' }, { key: 'location', label: 'Location' },
        { key: 'injurySustained', label: 'Injury sustained', type: 'checkbox' }, { key: 'injuryDescription', label: 'Injury description', type: 'textarea' },
        { key: 'narrative', label: 'Narrative', type: 'textarea' }, { key: 'actionTaken', label: 'Action taken', type: 'textarea' },
        { key: 'physicianNotified', label: 'Physician notified', type: 'checkbox' }, { key: 'supervisorNotified', label: 'Supervisor notified', type: 'checkbox' },
        { key: 'reporterName', label: 'Reporter name' }, { key: 'reporterRole', label: 'Reporter role' }, { key: 'status', label: 'Status' },
      ]} onSave={async (updated) => { await api.updateIncidentLog(String(editingLog.id), updated); await refreshDashboardData(); }} />}
    </div>
  );
};

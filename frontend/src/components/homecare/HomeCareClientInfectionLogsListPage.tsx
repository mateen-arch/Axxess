import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldAlert,
  Download,
  Plus,
  ArrowUpDown,
  X,
  Pencil,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { HomeCareEditRecordModal } from './HomeCareEditRecordModal';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

interface HomeCareClientInfectionLogsListPageProps {
  onNavigate?: (tabId: string) => void;
}

type SortKey =
  | 'patientName'
  | 'physician'
  | 'infectionType'
  | 'infectionDate'
  | 'status'
  | 'tags';

export const HomeCareClientInfectionLogsListPage: React.FC<
  HomeCareClientInfectionLogsListPageProps
> = ({ onNavigate }) => {
  const branches = useAgencyBranches();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [branch, setBranch] = useState('All Branches');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('infectionDate');
  const [sortAsc, setSortAsc] = useState(false);
  const [pageSize, setPageSize] = useState(10);
  const [toast, setToast] = useState<string | null>(null);
  const [editingLog, setEditingLog] = useState<any | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getInfectionLogs;
      if (typeof fn === 'function') {
        const res = await fn();
        setLogs(Array.isArray(res) ? res : res?.infectionLogs || []);
      } else {
        setLogs([]);
      }
    } catch (err) {
      console.error('Failed to fetch client infection logs:', err);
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
    return logs
      .filter((l) => {
        if (branch && branch !== 'All Branches' && (l.branch || 'Standard Home Care') !== branch) {
          return false;
        }
        const d = String(l.infectionDate || l.date || l.createdAt || '').slice(0, 10);
        if (startDate && d && d < startDate) return false;
        if (endDate && d && d > endDate) return false;
        if (selectedTag) {
          const tags = Array.isArray(l.tags) ? l.tags : [];
          if (!tags.includes(selectedTag)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const va = String(a[sortKey] || '').toLowerCase();
        const vb = String(b[sortKey] || '').toLowerCase();
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [logs, branch, startDate, endDate, selectedTag, sortKey, sortAsc]);

  const visibleRows = filtered.slice(0, pageSize);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const handleExcelExport = () => {
    const headers = [
      'Client',
      'Physician',
      'Type of Client Infection',
      'Client Infection Date',
      'Status',
      'Assigned To',
      'Follow-Up Completed By',
      'Tags',
    ];
    const rows = filtered.map((l) => [
      l.patientName || '—',
      l.physician || '—',
      Array.isArray(l.infectionTypes) ? l.infectionTypes.join('; ') : l.infectionType || '—',
      String(l.infectionDate || l.date || '').slice(0, 10),
      l.status || 'Open',
      l.assignedTo || '—',
      l.followUpCompletedBy || '—',
      Array.isArray(l.tags) ? l.tags.join('; ') : '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'client-infection-logs.csv';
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
              Client Infection Logs
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track and review client infection surveillance records and follow-ups.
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
            onClick={() => onNavigate && onNavigate('create-client-infection-log')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Add Infection
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Branch
            </label>
            <div className="flex gap-1.5">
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
              {branch !== 'All Branches' && (
                <button
                  type="button"
                  onClick={() => setBranch('All Branches')}
                  className="px-2.5 rounded-xl border border-slate-200 text-slate-500"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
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

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tags
            </label>
            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">All Tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Infection Logs Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th onClick={() => handleSort('patientName')} className="py-3 px-3 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Client <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th onClick={() => handleSort('physician')} className="py-3 px-3 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Physician <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th onClick={() => handleSort('infectionType')} className="py-3 px-3 cursor-pointer select-none hover:text-rose-600 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1">Type of Client Infection <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th onClick={() => handleSort('infectionDate')} className="py-3 px-3 cursor-pointer select-none hover:text-rose-600 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1">Client Infection Date <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th onClick={() => handleSort('status')} className="py-3 px-3 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Status <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th className="py-3 px-3">Assigned To</th>
                <th className="py-3 px-3 whitespace-nowrap">Follow-Up Completed By</th>
                <th onClick={() => handleSort('tags')} className="py-3 px-3 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Tags <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    {Array.from({ length: 9 }).map((__, cIdx) => (
                      <td key={cIdx} className="py-3.5 px-3">
                        <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 font-medium">
                    No client infection logs match the selected filters.
                  </td>
                </tr>
              ) : (
                visibleRows.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">{l.patientName || '—'}</td>
                    <td className="py-3 px-3">{l.physician || '—'}</td>
                    <td className="py-3 px-3">
                      {Array.isArray(l.infectionTypes) ? l.infectionTypes.join(', ') : l.infectionType || '—'}
                    </td>
                    <td className="py-3 px-3">{String(l.infectionDate || l.date || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700">
                        {l.status || 'Open'}
                      </span>
                    </td>
                    <td className="py-3 px-3">{l.assignedTo || '—'}</td>
                    <td className="py-3 px-3">{l.followUpCompletedBy || '—'}</td>
                    <td className="py-3 px-3">{Array.isArray(l.tags) ? l.tags.join(', ') : '—'}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button type="button" onClick={() => setEditingLog(l)} title="Edit" className="text-slate-500 hover:text-rose-600">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => { setLogs((p) => p.filter((x) => x.id !== l.id)); showToast('Infection log deleted.'); }} title="Delete" className="text-slate-500 hover:text-rose-600">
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

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold">{filtered.length} total results</span>
          <div className="flex items-center gap-2">
            <span>Show</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>entries</span>
          </div>
        </div>
      </div>
      {editingLog && <HomeCareEditRecordModal title="Edit Client Infection Log" record={editingLog} onClose={() => setEditingLog(null)} fields={[
        { key: 'dateOfInfection', label: 'Date of infection', type: 'date' }, { key: 'episodePeriod', label: 'Care period' },
        { key: 'infectionSite', label: 'Infection site' }, { key: 'infectionType', label: 'Infection type' },
        { key: 'pathogen', label: 'Pathogen' }, { key: 'treatment', label: 'Treatment' },
        { key: 'precautions', label: 'Precautions', type: 'textarea' }, { key: 'physicianNotified', label: 'Physician notified', type: 'checkbox' },
        { key: 'physicianName', label: 'Physician name' }, { key: 'resolved', label: 'Resolved', type: 'checkbox' },
        { key: 'resolutionDate', label: 'Resolution date', type: 'date' }, { key: 'surveillanceNotes', label: 'Surveillance notes', type: 'textarea' },
        { key: 'createdBy', label: 'Recorded by' },
      ]} onSave={async (updated) => { await api.updateInfectionLog(String(editingLog.id), updated); await fetchLogs(); showToast('Client infection log updated.'); }} />}
    </div>
  );
};

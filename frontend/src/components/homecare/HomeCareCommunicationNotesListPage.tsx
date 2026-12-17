import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileText,
  Download,
  RefreshCw,
  Search,
  Plus,
  Printer,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { HomeCareEditRecordModal } from './HomeCareEditRecordModal';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

interface HomeCareCommunicationNotesListPageProps {
  onNavigate?: (tabId: string) => void;
}

export const HomeCareCommunicationNotesListPage: React.FC<
  HomeCareCommunicationNotesListPageProps
> = ({ onNavigate }) => {
  const branches = useAgencyBranches();
  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [branch, setBranch] = useState('All Branches');
  const [clientStatus, setClientStatus] = useState('Active');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchText, setSearchText] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [editingNote, setEditingNote] = useState<any | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getCommunicationNotes;
      if (typeof fn === 'function') {
        const res = await fn();
        setNotes(Array.isArray(res) ? res : res?.notes || []);
      } else {
        setNotes([]);
      }
    } catch (err) {
      console.error('Failed to fetch communication notes:', err);
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return notes.filter((n) => {
      if (branch !== 'All Branches' && (n.branch || 'Standard Home Care') !== branch) {
        return false;
      }
      if (clientStatus !== 'All' && (n.clientStatus || 'Active') !== clientStatus) {
        return false;
      }
      const d = String(n.date || n.createdAt || '').slice(0, 10);
      if (startDate && d && d < startDate) return false;
      if (endDate && d && d > endDate) return false;
      if (q) {
        const hay = `${n.patientName || ''} ${n.employeeName || ''} ${n.subject || ''} ${n.text || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, branch, clientStatus, startDate, endDate, searchText]);

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedNotes } = usePagination(filtered, 10);

  const handleExcelExport = () => {
    const headers = ['Client Name', 'Employee Name', 'Subject Line', 'Date', 'Status'];
    const rows = filtered.map((n) => [
      n.patientName || '—',
      n.employeeName || '—',
      n.subject || '—',
      String(n.date || n.createdAt || '').slice(0, 10),
      n.status || 'Saved',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'communication-notes.csv';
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
            <FileText size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Communication Notes
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              View, filter, print, and manage clinical communication notes.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('create-communication-note')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> New Comm. Note
          </button>
          <button
            type="button"
            onClick={handleExcelExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" /> Excel Export
          </button>
          <button
            type="button"
            onClick={fetchNotes}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-rose-600 ${loading ? 'animate-spin' : ''}`} /> Refresh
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
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client Status</label>
            <select value={clientStatus} onChange={(e) => setClientStatus(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="All">All</option>
              <option value="Active">Active</option>
              <option value="Discharged">Discharged</option>
              <option value="Pending">Pending</option>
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
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Filter by Text</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search notes..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Communication Notes Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th className="py-3 px-4">Client Name</th>
                <th className="py-3 px-4">Employee Name</th>
                <th className="py-3 px-4">Subject Line</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Print</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">Loading communication notes...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                    No communication notes match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedNotes.map((n) => (
                  <tr key={n.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{n.patientName || '—'}</td>
                    <td className="py-3 px-4">{n.employeeName || '—'}</td>
                    <td className="py-3 px-4">{n.subject || '—'}</td>
                    <td className="py-3 px-4">{String(n.date || n.createdAt || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                        {n.status || 'Saved'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button type="button" onClick={() => window.print()} title="Print" className="text-slate-500 hover:text-slate-900">
                        <Printer className="w-4 h-4 inline" />
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right space-x-3">
                      <button
                        type="button"
                        onClick={() => setEditingNote(n)}
                        className="text-rose-600 hover:underline font-medium"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => { setNotes((p) => p.filter((x) => x.id !== n.id)); showToast('Communication note deleted.'); }}
                        className="text-slate-600 hover:text-rose-600 hover:underline font-medium"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination page={page} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
          Total: {filtered.length}
        </div>
      </div>
      {editingNote && <HomeCareEditRecordModal title="Edit Communication Note" record={editingNote} onClose={() => setEditingNote(null)} fields={[
        { key: 'subject', label: 'Subject' }, { key: 'noteDate', label: 'Note date', type: 'date' },
        { key: 'episodeAssociated', label: 'Care period' }, { key: 'physician', label: 'Physician' },
        { key: 'communicationText', label: 'Communication note', type: 'textarea' },
        { key: 'staffSignature', label: 'Staff signature' }, { key: 'signatureDate', label: 'Signature date', type: 'date' },
        { key: 'signatureTime', label: 'Signature time' }, { key: 'status', label: 'Status' },
      ]} onSave={async (updated) => { await api.updateCommunicationNote(String(editingNote.id), updated); await fetchNotes(); }} />}
    </div>
  );
};

import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ClipboardCheck,
  RefreshCw,
  Search,
  Plus,
  ArrowUpDown,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { HomeCareEditRecordModal } from './HomeCareEditRecordModal';

interface HomeCareTreatmentListPageProps {
  onNavigate?: (tabId: string) => void;
}

export const HomeCareTreatmentListPage: React.FC<HomeCareTreatmentListPageProps> = ({
  onNavigate,
}) => {
  const [treatments, setTreatments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [sortAsc, setSortAsc] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [editingTreatment, setEditingTreatment] = useState<any | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchTreatments = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getTreatments;
      if (typeof fn === 'function') {
        const res = await fn();
        setTreatments(Array.isArray(res) ? res : res?.treatments || []);
      } else {
        setTreatments([]);
      }
    } catch (err) {
      console.error('Failed to fetch treatments:', err);
      setTreatments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTreatments();
  }, [fetchTreatments]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return treatments
      .filter((t) => {
        if (!q) return true;
        return `${t.title || ''} ${t.instruction || ''}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const ta = String(a.title || '').toLowerCase();
        const tb = String(b.title || '').toLowerCase();
        return sortAsc ? ta.localeCompare(tb) : tb.localeCompare(ta);
      });
  }, [treatments, searchText, sortAsc]);

  const handleDelete = async (id: string) => {
    try {
      await api.deleteTreatment(id);
    } catch {
      showToast('Failed to delete treatment.');
      return;
    }
    setTreatments((p) => p.filter((x) => x.id !== id));
    showToast('Treatment deleted.');
  };

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedTreatments } = usePagination(filtered, 10);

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
            <ClipboardCheck size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">List Treatments</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Browse, search, and manage standardized treatment templates.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('create-treatment')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> New Treatment
          </button>
          <button
            type="button"
            onClick={fetchTreatments}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-rose-600 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Filter */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="max-w-md">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Filter by Text
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search treatment title or instruction..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Treatments Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th
                  onClick={() => setSortAsc((p) => !p)}
                  className="py-3 px-4 cursor-pointer select-none hover:text-rose-600"
                >
                  <span className="inline-flex items-center gap-1">
                    Title <ArrowUpDown className="w-3 h-3 opacity-50" />
                  </span>
                </th>
                <th className="py-3 px-4">Instruction</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4">Modified</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    Loading treatments...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 font-medium">
                    No treatments match the filter.
                  </td>
                </tr>
              ) : (
                paginatedTreatments.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {t.title || '—'}
                    </td>
                    <td className="py-3 px-4 max-w-[320px] truncate">{t.instruction || '—'}</td>
                    <td className="py-3 px-4">{String(t.createdAt || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-4">{String(t.updatedAt || t.createdAt || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-4 text-right space-x-3">
                      <button
                        type="button"
                        onClick={() => setEditingTreatment(t)}
                        className="text-rose-600 hover:underline font-medium"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(t.id)}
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
      </div>
      {editingTreatment && <HomeCareEditRecordModal title="Edit Treatment" record={editingTreatment} onClose={() => setEditingTreatment(null)} fields={[
        { key: 'title', label: 'Treatment title' }, { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Pending', 'Completed', 'Discontinued', 'Inactive'] },
        { key: 'instruction', label: 'Instructions', type: 'textarea' },
      ]} onSave={async (updated) => { await api.updateAgencyCatalogRecord('treatment', String(editingTreatment.id), { name: String(updated.title || ''), status: updated.status, data: { instruction: updated.instruction || '' } }); await fetchTreatments(); }} />}
    </div>
  );
};

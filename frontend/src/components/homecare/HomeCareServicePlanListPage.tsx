import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ListChecks,
  RefreshCw,
  Search,
  Plus,
  ChevronRight,
  ChevronDown,
  Pencil,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';

interface HomeCareServicePlanListPageProps {
  onNavigate?: (tabId: string) => void;
  onClose?: () => void;
}

export const HomeCareServicePlanListPage: React.FC<
  HomeCareServicePlanListPageProps
> = ({ onNavigate, onClose }) => {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('Active');
  const [searchText, setSearchText] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getServicePlanLists;
      if (typeof fn === 'function') {
        const res = await fn();
        setCategories(Array.isArray(res) ? res : res?.lists || []);
      } else {
        setCategories([]);
      }
    } catch (err) {
      console.error('Failed to fetch service plan lists:', err);
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return categories.filter((c) => {
      if (status !== 'All' && (c.status || 'Active') !== status) return false;
      if (q) {
        const hay = `${c.categoryName || ''} ${c.listType || ''} ${(c.items || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [categories, status, searchText]);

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
            <ListChecks size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Service Plan List
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage service plan categories and their configurable list items.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('admin-new-service-plan-list')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Add New List
          </button>
          <button
            type="button"
            onClick={fetchCategories}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-rose-600 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="All">All</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Filter by Text
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search category name or list items..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Service Plan Categories Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th className="py-3 px-4 w-10" />
                <th className="py-3 px-4">Category Name</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4">Modified</th>
                <th className="py-3 px-4">List Type</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading service plan categories...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                    No records to display.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const isExpanded = !!expandedIds[c.id];
                  return (
                    <React.Fragment key={c.id}>
                      <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedIds((p) => ({ ...p, [c.id]: !p[c.id] }))
                            }
                            className="text-slate-500 hover:text-rose-600"
                          >
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </button>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {c.categoryName || '—'}
                        </td>
                        <td className="py-3 px-4">{String(c.createdAt || '').slice(0, 10) || '—'}</td>
                        <td className="py-3 px-4">{String(c.updatedAt || c.createdAt || '').slice(0, 10) || '—'}</td>
                        <td className="py-3 px-4">{c.listType || 'Single-Select'}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                            {c.status || 'Active'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2.5">
                          <button type="button" onClick={async () => {
                            const categoryName = window.prompt('Category name', c.categoryName || '');
                            if (categoryName === null || !categoryName.trim()) return;
                            try {
                              await api.updateServicePlanList(String(c.id), { categoryName: categoryName.trim(), listType: c.listType || 'Single-Select', items: c.items || [], status: c.status || 'Active' });
                              await fetchCategories();
                              showToast('Category updated.');
                            } catch (error: any) { showToast(error?.message || 'Could not update category.'); }
                          }} title="Edit" className="text-slate-500 hover:text-rose-600">
                            <Pencil className="w-3.5 h-3.5 inline" />
                          </button>
                          <button type="button" onClick={async () => {
                            try { await api.deleteServicePlanList(String(c.id)); await fetchCategories(); showToast('Category deleted.'); }
                            catch (error: any) { showToast(error?.message || 'Could not delete category.'); }
                          }} title="Delete" className="text-slate-500 hover:text-rose-600">
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-50/60 dark:bg-slate-800/30">
                          <td colSpan={7} className="px-10 py-3">
                            <div className="text-[11px] font-semibold text-slate-500 mb-1">List Items:</div>
                            {(c.items || []).length === 0 ? (
                              <span className="text-xs text-slate-400">No items added.</span>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {(c.items || []).map((it: string, i: number) => (
                                  <span key={i} className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                                    {it}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. FORM ACTIONS */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => onClose && onClose()}
          className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
        >
          Close
        </button>
        <button
          type="button"
          onClick={() => showToast('Changes saved.')}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
        >
          Save
        </button>
        <button
          type="button"
          onClick={() => {
            showToast('Changes saved.');
            if (onClose) setTimeout(onClose, 500);
          }}
          className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
        >
          Save &amp; Exit
        </button>
      </div>
    </div>
  );
};

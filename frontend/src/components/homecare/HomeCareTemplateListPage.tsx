import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileText,
  Download,
  RefreshCw,
  Search,
  Plus,
  ArrowUpDown,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';

type SortKey = 'name' | 'createdAt' | 'updatedAt';
const MAX_TEMPLATE_CHARS = 2000;

export const HomeCareTemplateListPage: React.FC = () => {
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortAsc, setSortAsc] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplText, setTplText] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getTemplates;
      if (typeof fn === 'function') {
        const res = await fn();
        setTemplates(Array.isArray(res) ? res : res?.templates || []);
      } else {
        setTemplates([]);
      }
    } catch (err) {
      console.error('Failed to fetch templates:', err);
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return templates
      .filter((t) => {
        if (!q) return true;
        return `${t.title || t.name || ''} ${t.text || t.content || ''}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const getVal = (item: any) => {
          if (sortKey === 'name') return String(item.title || item.name || '').toLowerCase();
          return String(item[sortKey] || '').toLowerCase();
        };
        const va = getVal(a);
        const vb = getVal(b);
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [templates, searchText, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const openNewModal = () => {
    setEditingId(null);
    setTplName('');
    setTplText('');
    setShowModal(true);
  };

  const openEditModal = (tpl: any) => {
    setEditingId(tpl.id);
    setTplName(tpl.title || tpl.name || '');
    setTplText(tpl.text || tpl.content || '');
    setShowModal(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) return;
    setSaving(true);
    try {
      if (editingId) await api.updateTemplate(editingId, { title: tplName.trim(), text: tplText });
      else await api.createTemplate({ title: tplName.trim(), text: tplText });
      showToast(editingId ? 'Template updated!' : 'Template created!');
      setShowModal(false);
      await fetchTemplates();
    } catch {
      showToast('Failed to save template.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try { await api.deleteTemplate(id); }
    catch { showToast('Failed to delete template.'); return; }
    setTemplates((p) => p.filter((x) => x.id !== id));
    showToast('Template deleted.');
  };

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedTemplates } = usePagination(filtered, 10);

  const handleExcelExport = () => {
    const headers = ['Name', 'Created', 'Modified', 'Text'];
    const rows = filtered.map((t) => [
      t.title || t.name || '',
      String(t.createdAt || '').slice(0, 10),
      String(t.updatedAt || t.createdAt || '').slice(0, 10),
      t.text || t.content || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template-list.csv';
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
            <h1 className="text-lg font-black text-slate-950 dark:text-white">Template List</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create and manage reusable clinical and documentation text templates.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> New Template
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
            onClick={fetchTemplates}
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
              placeholder="Search template name or content..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Templates Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th onClick={() => handleSort('name')} className="py-3 px-4 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Name <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th onClick={() => handleSort('createdAt')} className="py-3 px-4 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Created <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th onClick={() => handleSort('updatedAt')} className="py-3 px-4 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Modified <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">Loading templates...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400 font-medium">
                    No templates match the filter.
                  </td>
                </tr>
              ) : (
                paginatedTemplates.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {t.title || t.name}
                    </td>
                    <td className="py-3 px-4">{String(t.createdAt || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-4">{String(t.updatedAt || t.createdAt || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2.5">
                        <button type="button" onClick={() => openEditModal(t)} title="Edit" className="text-slate-500 hover:text-rose-600">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDelete(t.id)} title="Delete" className="text-slate-500 hover:text-rose-600">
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

      {/* New Template Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingId ? 'Edit Template' : 'New Template'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTemplate} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Name <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Enter template name..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Text
                </label>
                <textarea
                  rows={5}
                  maxLength={MAX_TEMPLATE_CHARS}
                  value={tplText}
                  onChange={(e) => setTplText(e.target.value)}
                  placeholder="Enter template text..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <div className="text-right text-[11px] text-slate-400 mt-1">
                  {MAX_TEMPLATE_CHARS - tplText.length} characters remaining
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

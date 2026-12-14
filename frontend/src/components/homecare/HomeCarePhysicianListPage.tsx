import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Stethoscope,
  Download,
  RefreshCw,
  Search,
  Plus,
  ArrowUpDown,
  Pencil,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { HomeCareEditRecordModal } from './HomeCareEditRecordModal';

interface HomeCarePhysicianListPageProps {
  onNavigate?: (tabId: string) => void;
}

type SortKey = 'npi' | 'name' | 'email';

export const HomeCarePhysicianListPage: React.FC<HomeCarePhysicianListPageProps> = ({
  onNavigate,
}) => {
  const [physicians, setPhysicians] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('Active');
  const [searchText, setSearchText] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortAsc, setSortAsc] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [editingPhysician, setEditingPhysician] = useState<any | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchPhysicians = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getPhysicians;
      if (typeof fn === 'function') {
        const res = await fn();
        setPhysicians(Array.isArray(res) ? res : res?.physicians || []);
      } else {
        setPhysicians([]);
      }
    } catch (err) {
      console.error('Failed to fetch physicians:', err);
      setPhysicians([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPhysicians();
  }, [fetchPhysicians]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return physicians
      .filter((p) => {
        if (status !== 'All' && (p.status || 'Active') !== status) return false;
        if (q) {
          const hay = `${p.npi || ''} ${p.name || ''} ${p.firstName || ''} ${p.lastName || ''} ${p.email || ''} ${p.address || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const getVal = (item: any) => {
          if (sortKey === 'name') {
            return String(item.name || `${item.firstName || ''} ${item.lastName || ''}`).toLowerCase();
          }
          return String(item[sortKey] || '').toLowerCase();
        };
        const va = getVal(a);
        const vb = getVal(b);
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [physicians, status, searchText, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deletePhysician(id);
    } catch {
      showToast('Failed to deactivate physician.');
      return;
    }
    setPhysicians((p) => p.filter((x) => x.id !== id));
    showToast('Physician deleted.');
  };

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedPhysicians } = usePagination(filtered, 10);

  const handleExcelExport = () => {
    const headers = ['NPI', 'Name', 'Email', 'Address', 'Phone Number', 'PECOS'];
    const rows = filtered.map((p) => [
      p.npi || '',
      p.name || `${p.firstName || ''} ${p.lastName || ''}`.trim(),
      p.email || 'N/A',
      p.address || '',
      p.phone || '',
      p.pecosVerified ? 'Verified' : 'Not Verified',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'physician-list.csv';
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
            <Stethoscope size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">Physician List</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Browse and manage referring and attending physicians, NPI numbers, and PECOS status.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('create-physician')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> New Physician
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
            onClick={fetchPhysicians}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-rose-600 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Status</label>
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
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Filter by Text
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search by NPI, name, email, or address..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Physicians Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th onClick={() => handleSort('npi')} className="py-3 px-4 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">NPI <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th onClick={() => handleSort('name')} className="py-3 px-4 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Name <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th onClick={() => handleSort('email')} className="py-3 px-4 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">Email <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th className="py-3 px-4">Address</th>
                <th className="py-3 px-4">Phone Number</th>
                <th className="py-3 px-4 text-center">PECOS</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">Loading physicians...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                    No physicians match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedPhysicians.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-slate-500">{p.npi || '—'}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {p.name || `${p.firstName || ''} ${p.lastName || ''}`.trim()}
                    </td>
                    <td className="py-3 px-4">{p.email || 'N/A'}</td>
                    <td className="py-3 px-4 max-w-[220px] truncate">{p.address || '—'}</td>
                    <td className="py-3 px-4">{p.phone || '—'}</td>
                    <td className="py-3 px-4 text-center">
                      {p.pecosVerified ? (
                        <span title="PECOS Verified" className="inline-flex text-emerald-600">
                          <ShieldCheck className="w-4 h-4" />
                        </span>
                      ) : (
                        <span title="Not PECOS Verified" className="inline-flex text-amber-500">
                          <ShieldAlert className="w-4 h-4" />
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setEditingPhysician(p)}
                          title="Edit"
                          className="text-slate-500 hover:text-rose-600"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          title="Delete"
                          className="text-slate-500 hover:text-rose-600"
                        >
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
      {editingPhysician && <HomeCareEditRecordModal title="Edit Physician" record={{ ...editingPhysician, specialty: editingPhysician.profileDetails?.specialty || '', otherProviderId: editingPhysician.profileDetails?.otherProviderId || '' }} onClose={() => setEditingPhysician(null)} fields={[
        { key: 'firstName', label: 'First name' }, { key: 'middleInitial', label: 'Middle initial' }, { key: 'lastName', label: 'Last name' },
        { key: 'credentials', label: 'Credentials' }, { key: 'npi', label: 'NPI' }, { key: 'taxonomyCode', label: 'Taxonomy code' },
        { key: 'medicaidProviderId', label: 'Medicaid provider ID' }, { key: 'otherProviderId', label: 'Other provider ID' },
        { key: 'specialty', label: 'Specialty' }, { key: 'addressLine1', label: 'Address' }, { key: 'addressLine2', label: 'Address line 2' },
        { key: 'city', label: 'City' }, { key: 'state', label: 'State' }, { key: 'zip', label: 'ZIP' },
        { key: 'phone', label: 'Phone' }, { key: 'fax', label: 'Fax' }, { key: 'email', label: 'Email' },
        { key: 'orderDeliveryMethod', label: 'Order delivery method' }, { key: 'status', label: 'Status' }, { key: 'comments', label: 'Comments', type: 'textarea' },
      ]} onSave={async (updated) => { await api.updatePhysician(String(editingPhysician.id), { ...updated, profileDetails: { ...(editingPhysician.profileDetails || {}), otherProviderId: updated.otherProviderId, specialty: updated.specialty } }); await fetchPhysicians(); }} />}
    </div>
  );
};

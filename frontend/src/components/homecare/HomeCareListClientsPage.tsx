import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Users,
  Download,
  RefreshCw,
  Search,
  Plus,
  ChevronDown,
  ArrowUpDown,
  CheckCircle2,
} from 'lucide-react';
import { TablePagination, usePagination } from './TablePagination';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';
import { HomeCareEditClientModal } from './HomeCareEditClientModal';

interface HomeCareListClientsPageProps {
  onNavigate?: (tabId: string, recordId?: string) => void;
}

export const HomeCareListClientsPage: React.FC<HomeCareListClientsPageProps> = ({
  onNavigate,
}) => {
  const branches = useAgencyBranches();
  const { patients: contextPatients } = useHealthcare();
  const [patients, setPatients] = useState<any[]>(contextPatients || []);
  const [loading, setLoading] = useState(true);
  const [branch, setBranch] = useState('All Branches');
  const [clientType, setClientType] = useState('All');
  const [status, setStatus] = useState('Active');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchText, setSearchText] = useState('');
  const [sortAsc, setSortAsc] = useState(true);
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [editingClient, setEditingClient] = useState<any | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.getPatients('home_care');
      const rows = Array.isArray(response) ? response : [];
      setPatients(rows.filter((patient: any) => ['home_care', 'home care', 'homecare'].includes(String(patient.serviceLine || '').toLowerCase()))
        .map((patient: any) => ({
        ...patient,
        address: typeof patient.address === 'string'
          ? patient.address
          : [patient.address?.street, patient.address?.city, patient.address?.state, patient.address?.zipCode].filter(Boolean).join(', '),
      })));
    } catch (error) {
      console.error('Failed to fetch Home Care clients:', error);
      showToast('Failed to load clients from the database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchPatients(); }, [fetchPatients]);

  const handleRefresh = async () => {
    await fetchPatients();
    showToast('Client list refreshed.');
  };

  const allTags = useMemo(() => {
    const set = new Set<string>();
    (patients || []).forEach((p: any) => {
      if (Array.isArray(p.tags)) p.tags.forEach((t: string) => set.add(t));
      else if (typeof p.tags === 'string' && p.tags.trim()) {
        p.tags.split(',').forEach((t: string) => set.add(t.trim()));
      }
    });
    return Array.from(set);
  }, [patients]);

  const filteredClients = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return (patients || [])
      .filter((p: any) => !deletedIds.includes(p.id))
      .filter((p: any) => {
        if (branch !== 'All Branches' && (p.branch || 'Standard Home Care') !== branch) {
          return false;
        }
        const isMed = p.clientType === 'medical';
        if (clientType === 'Medical' && !isMed) return false;
        if (clientType === 'Non-Medical' && isMed) return false;
        if (status !== 'All' && String(p.status || 'Active').toLowerCase() !== status.toLowerCase()) return false;
        if (selectedTags.length > 0) {
          const pTags = Array.isArray(p.tags)
            ? p.tags
            : typeof p.tags === 'string'
            ? p.tags.split(',').map((t: string) => t.trim())
            : [];
          if (!selectedTags.some((t) => pTags.includes(t))) return false;
        }
        if (q) {
          const hay = `${p.mrn || ''} ${p.firstName || ''} ${p.lastName || ''} ${p.address || ''} ${p.phone || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a: any, b: any) => {
        const na = `${a.lastName || ''}, ${a.firstName || ''}`.toLowerCase();
        const nb = `${b.lastName || ''}, ${b.firstName || ''}`.toLowerCase();
        return sortAsc ? na.localeCompare(nb) : nb.localeCompare(na);
      });
  }, [patients, deletedIds, branch, clientType, status, selectedTags, searchText, sortAsc]);

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedClients } = usePagination(filteredClients, 10);

  const handleExcelExport = () => {
    const headers = ['MRN', 'Client', 'Address', 'Date of Birth', 'Sex', 'Phone', 'Status', 'Medical'];
    const rows = filteredClients.map((p: any) => [
      p.mrn || '',
      `${p.lastName || ''}, ${p.firstName || ''}`,
      p.address || '',
      p.dob || '',
      p.gender || '',
      p.phone || '',
      p.status || 'Active',
      p.clientType === 'medical' ? 'Yes' : 'No',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clients-list.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id: string) => {
    try {
      const fn = (api as any).deletePatient;
      if (typeof fn === 'function') await fn(id);
      setDeletedIds((p) => [...p, id]);
      showToast('Client deleted.');
    } catch {
      showToast('Failed to delete client.');
    }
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
            <Users size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">List Clients</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              View, filter, and manage all medical and non-medical home care clients.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNewMenu((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> New Client <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {showNewMenu && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-30 py-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewMenu(false);
                    onNavigate && onNavigate('create-non-medical-client');
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-rose-50 dark:hover:bg-slate-800 font-medium"
                >
                  Non-Medical Client
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewMenu(false);
                    onNavigate && onNavigate('create-medical-client');
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-rose-50 dark:hover:bg-slate-800 font-medium"
                >
                  Medical Client
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleExcelExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" /> Excel Export
          </button>
          <button
            type="button"
            onClick={handleRefresh}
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
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Branch</label>
            <select value={branch} onChange={(e) => setBranch(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="All Branches">All Branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client Type</label>
            <select value={clientType} onChange={(e) => setClientType(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="All">All</option>
              <option value="Non-Medical">Non-Medical</option>
              <option value="Medical">Medical</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="All">All</option>
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Discharged">Discharged</option>
              <option value="NonAdmit">Non-Admit</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tags</label>
            <select
              value={selectedTags[0] || ''}
              onChange={(e) => setSelectedTags(e.target.value ? [e.target.value] : [])}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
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
                placeholder="Search name, MRN, address..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Clients Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th className="py-3 px-4">MRN</th>
                <th onClick={() => setSortAsc((p) => !p)} className="py-3 px-4 cursor-pointer select-none hover:text-rose-600">
                  <span className="inline-flex items-center gap-1">
                    Clients <ArrowUpDown className="w-3 h-3 opacity-50" />
                  </span>
                </th>
                <th className="py-3 px-4">Address</th>
                <th className="py-3 px-4">Date of Birth</th>
                <th className="py-3 px-4">Sex</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Medical</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr><td colSpan={9} className="py-12 text-center text-slate-400">Loading clients...</td></tr>
              ) : filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 font-medium">
                    No clients match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedClients.map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-slate-500">{p.mrn || '—'}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {p.lastName}, {p.firstName}
                    </td>
                    <td className="py-3 px-4 max-w-[220px] truncate">{p.address || '—'}</td>
                    <td className="py-3 px-4">{p.dob || '—'}</td>
                    <td className="py-3 px-4">{p.gender || '—'}</td>
                    <td className="py-3 px-4">{p.phone || '—'}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                        {p.status || 'Active'}
                      </span>
                    </td>
                    <td className="py-3 px-4">{p.clientType === 'medical' ? 'Yes' : 'No'}</td>
                    <td className="py-3 px-4 text-right space-x-3">
                      <button
                        type="button"
                        onClick={() => setEditingClient(p)}
                        className="text-rose-600 hover:underline font-medium"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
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
          Total: {filteredClients.length}
        </div>
      </div>

      {editingClient && (
        <HomeCareEditClientModal
          client={editingClient}
          onClose={() => setEditingClient(null)}
          onSaved={(updated) => {
            setPatients((prev) =>
              prev.map((item) => (String(item.id) === String(updated.id) ? { ...item, ...updated } : item))
            );
            showToast('Client updated successfully.');
          }}
        />
      )}
    </div>
  );
};

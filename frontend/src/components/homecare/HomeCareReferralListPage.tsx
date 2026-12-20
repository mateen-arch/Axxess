import React, { useState, useMemo } from 'react';
import {
  UserCheck,
  Download,
  RefreshCw,
  Search,
  Plus,
  ChevronDown,
  ArrowUpDown,
  Paperclip,
  Pencil,
  Printer,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { TablePagination, usePagination } from './TablePagination';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import { HomeCareEditRecordModal } from './HomeCareEditRecordModal';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

interface HomeCareReferralListPageProps {
  onNavigate?: (tabId: string) => void;
}

type SortKey =
  | 'referralDate'
  | 'name'
  | 'admissionSource'
  | 'dob'
  | 'gender'
  | 'status'
  | 'createdBy'
  | 'clientType'
  | 'tags';

export const HomeCareReferralListPage: React.FC<HomeCareReferralListPageProps> = ({
  onNavigate,
}) => {
  const branches = useAgencyBranches();
  const { referrals, updateReferral } = useHealthcare();
  const [editingReferral, setEditingReferral] = useState<any | null>(null);
  const [branch, setBranch] = useState('All Branches');
  const [clientType, setClientType] = useState('All');
  const [selectedTag, setSelectedTag] = useState('');
  const [searchText, setSearchText] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('referralDate');
  const [sortAsc, setSortAsc] = useState(false);
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const allTags = useMemo(() => {
    const set = new Set<string>();
    (referrals || []).forEach((r: any) => {
      if (Array.isArray(r.tags)) r.tags.forEach((t: string) => set.add(t));
      else if (typeof r.tags === 'string' && r.tags.trim()) {
        r.tags.split(',').forEach((t: string) => set.add(t.trim()));
      }
    });
    return Array.from(set);
  }, [referrals]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return (referrals || [])
      .filter((r: any) => !removedIds.includes(r.id))
      .filter((r: any) => {
        if (branch !== 'All Branches' && (r.branch || 'Standard Home Care') !== branch) {
          return false;
        }
        const isMed = r.clientType === 'medical';
        if (clientType === 'Medical' && !isMed) return false;
        if (clientType === 'Non-Medical' && isMed) return false;
        if (selectedTag) {
          const rTags = Array.isArray(r.tags)
            ? r.tags
            : typeof r.tags === 'string'
            ? r.tags.split(',').map((t: string) => t.trim())
            : [];
          if (!rTags.includes(selectedTag)) return false;
        }
        if (q) {
          const hay = `${r.firstName || ''} ${r.lastName || ''} ${r.admissionSource || ''} ${r.status || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a: any, b: any) => {
        const getVal = (item: any) => {
          if (sortKey === 'name') return `${item.lastName || ''}, ${item.firstName || ''}`.toLowerCase();
          return String(item[sortKey] || '').toLowerCase();
        };
        const va = getVal(a);
        const vb = getVal(b);
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [referrals, removedIds, branch, clientType, selectedTag, searchText, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedReferrals } = usePagination(filtered, 10);

  const handleExcelExport = () => {
    const headers = ['Referral Date', 'Name', 'Admission Source', 'Date of Birth', 'Sex', 'Status', 'Created By', 'Medical', 'Tags'];
    const rows = filtered.map((r: any) => [
      String(r.referralDate || r.createdAt || '').slice(0, 10),
      `${r.lastName || ''}, ${r.firstName || ''}`,
      r.admissionSource || '',
      r.dob || '',
      r.gender || '',
      r.status || 'Pending',
      r.createdBy || 'Admin',
      r.clientType === 'medical' ? 'Yes' : 'No',
      Array.isArray(r.tags) ? r.tags.join('; ') : r.tags || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'referral-list.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteReferral(id);
    } catch {
      showToast('Failed to delete referral.');
      return;
    }
    setRemovedIds((p) => [...p, id]);
    showToast('Referral deleted.');
  };

  const columns: { key: SortKey; label: string }[] = [
    { key: 'referralDate', label: 'Referral Date' },
    { key: 'name', label: 'Name' },
    { key: 'admissionSource', label: 'Admission Source' },
    { key: 'dob', label: 'Date of Birth' },
    { key: 'gender', label: 'Sex' },
    { key: 'status', label: 'Status' },
    { key: 'createdBy', label: 'Created By' },
    { key: 'clientType', label: 'Medical' },
    { key: 'tags', label: 'Tags' },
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
            <UserCheck size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">Referral List</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage incoming medical and non-medical referrals, admissions, and non-admissions.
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
              <Plus className="w-3.5 h-3.5" /> New Referral <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {showNewMenu && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-30 py-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewMenu(false);
                    onNavigate && onNavigate('create-non-medical-referral');
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-rose-50 dark:hover:bg-slate-800 font-medium"
                >
                  Non-Medical Referral
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewMenu(false);
                    onNavigate && onNavigate('create-medical-referral');
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-rose-50 dark:hover:bg-slate-800 font-medium"
                >
                  Medical Referral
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
            onClick={() => showToast('Referral list refreshed.')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5 text-rose-600" /> Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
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
                placeholder="Search referral name, source..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Referrals Table */}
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
                  <td colSpan={10} className="py-12 text-center text-slate-400 font-medium">
                    No referrals match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedReferrals.map((r: any) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3">{String(r.referralDate || r.createdAt || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                      {r.lastName}, {r.firstName}
                    </td>
                    <td className="py-3 px-3">{r.admissionSource || '—'}</td>
                    <td className="py-3 px-3">{r.dob || '—'}</td>
                    <td className="py-3 px-3">{r.gender || '—'}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700">
                        {r.status || 'Pending'}
                      </span>
                    </td>
                    <td className="py-3 px-3">{r.createdBy || 'Admin'}</td>
                    <td className="py-3 px-3">{r.clientType === 'medical' ? 'Yes' : 'No'}</td>
                    <td className="py-3 px-3">{Array.isArray(r.tags) ? r.tags.join(', ') : r.tags || '—'}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              sessionStorage.setItem('careorbit_admit_referral', JSON.stringify(r));
                            } catch {}
                            onNavigate && onNavigate(r.clientType === 'medical' ? 'create-medical-client' : 'create-non-medical-client');
                          }}
                          className="text-emerald-600 hover:underline font-semibold"
                        >
                          Admit
                        </button>
                        <button
                          type="button"
                          onClick={() => showToast('Marked as Non-Admit.')}
                          className="text-rose-600 hover:underline font-semibold"
                        >
                          Non-Admit
                        </button>
                        <button type="button" title="Attachment" className="text-slate-500 hover:text-slate-900">
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => setEditingReferral(r)} title="Edit" className="text-slate-500 hover:text-rose-600">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => window.print()} title="Print" className="text-slate-500 hover:text-slate-900">
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDelete(r.id)} title="Delete" className="text-slate-500 hover:text-rose-600">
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

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
          Total Count: {filtered.length}
        </div>
      </div>
      {editingReferral && <HomeCareEditRecordModal title="Edit Referral" record={editingReferral} onClose={() => setEditingReferral(null)} fields={[
        { key: 'firstName', label: 'First name' }, { key: 'lastName', label: 'Last name' },
        { key: 'patientPhone', label: 'Phone' }, { key: 'dob', label: 'Date of birth', type: 'date' },
        { key: 'sex', label: 'Sex' }, { key: 'branch', label: 'Branch' }, { key: 'lineOfService', label: 'Service line' },
        { key: 'referralType', label: 'Referral source' }, { key: 'requestedSoc', label: 'Requested start of care', type: 'date' },
        { key: 'tags', label: 'Services / tags' }, { key: 'status', label: 'Status' }, { key: 'notes', label: 'Notes', type: 'textarea' },
      ]} onSave={async (updated) => { await updateReferral(String(editingReferral.id), updated); }} />}
    </div>
  );
};

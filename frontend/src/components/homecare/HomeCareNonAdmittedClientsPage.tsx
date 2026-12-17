import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useMemo } from 'react';
import {
  UserX,
  Download,
  RefreshCw,
  Search,
  Plus,
  ChevronDown,
  StickyNote,
  CheckCircle2,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

interface HomeCareNonAdmittedClientsPageProps {
  onNavigate?: (tabId: string) => void;
}

export const HomeCareNonAdmittedClientsPage: React.FC<
  HomeCareNonAdmittedClientsPageProps
> = ({ onNavigate }) => {
  const branches = useAgencyBranches();
  const { patients } = useHealthcare();
  const [branch, setBranch] = useState('All Branches');
  const [searchText, setSearchText] = useState('');
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return (patients || []).filter((p: any) => {
      if (!['home_care', 'home care', 'homecare'].includes(String(p.serviceLine || '').toLowerCase())) {
        return false;
      }
      const st = String(p.status || '').toLowerCase();
      if (st !== 'nonadmit' && st !== 'non-admit' && st !== 'non-admitted') return false;
      if (branch !== 'All Branches' && (p.branch || 'Standard Home Care') !== branch) {
        return false;
      }
      if (q) {
        const hay = `${p.mrn || ''} ${p.firstName || ''} ${p.lastName || ''} ${p.nonAdmitReason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [patients, branch, searchText]);

  const handleExcelExport = () => {
    const headers = ['MRN', 'Client', 'Insurance', 'DOB', 'Phone', 'Phone Type', 'Sex', 'Non-Admit Reason', 'Non-Admit Date', 'Medical'];
    const rows = filtered.map((p: any) => [
      p.mrn || '',
      `${p.lastName || ''}, ${p.firstName || ''}`,
      p.primaryInsurance || 'Private (Self) Pay',
      p.dob || '',
      p.phone || '',
      p.phoneType || 'Mobile',
      p.gender || '',
      p.nonAdmitReason || '—',
      p.nonAdmitDate || '—',
      p.clientType === 'medical' ? 'Yes' : 'No',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'non-admitted-clients.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedNonAdmitted } = usePagination(filtered, 10);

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
            <UserX size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Non-Admitted Clients
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              View clients who were not admitted, along with reasons and insurance details.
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
                  className="w-full text-left px-3.5 py-2 hover:bg-rose-50 font-medium"
                >
                  Non-Medical Client
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewMenu(false);
                    onNavigate && onNavigate('create-medical-client');
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-rose-50 font-medium"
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
            onClick={() => showToast('Non-admitted clients refreshed.')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5 text-rose-600" /> Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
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
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Filter by Text</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search MRN, client, reason..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th className="py-3 px-3">MRN</th>
                <th className="py-3 px-3">Client</th>
                <th className="py-3 px-3">Insurance</th>
                <th className="py-3 px-3">DOB</th>
                <th className="py-3 px-3">Phone</th>
                <th className="py-3 px-3">Phone Type</th>
                <th className="py-3 px-3">Sex</th>
                <th className="py-3 px-3">Non-Admit Reason</th>
                <th className="py-3 px-3">Non-Admit Date</th>
                <th className="py-3 px-3">Medical</th>
                <th className="py-3 px-3 text-center">Comments</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400 font-medium">
                    No non-admitted clients match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedNonAdmitted.map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3 font-mono text-slate-500">{p.mrn || '—'}</td>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                      {p.lastName}, {p.firstName}
                    </td>
                    <td className="py-3 px-3">{p.primaryInsurance || 'Private (Self) Pay'}</td>
                    <td className="py-3 px-3">{p.dob || '—'}</td>
                    <td className="py-3 px-3">{p.phone || '—'}</td>
                    <td className="py-3 px-3">{p.phoneType || 'Mobile'}</td>
                    <td className="py-3 px-3">{p.gender || '—'}</td>
                    <td className="py-3 px-3">{p.nonAdmitReason || '—'}</td>
                    <td className="py-3 px-3">{p.nonAdmitDate || '—'}</td>
                    <td className="py-3 px-3">{p.clientType === 'medical' ? 'Yes' : 'No'}</td>
                    <td className="py-3 px-3 text-center">
                      {p.comments ? (
                        <span title={p.comments} className="inline-flex text-amber-500">
                          <StickyNote className="w-4 h-4" />
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => showToast('Client admitted.')}
                        className="text-emerald-600 hover:underline font-semibold"
                      >
                        Admit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination page={page} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
          Total: {filtered.length}
        </div>
      </div>
    </div>
  );
};

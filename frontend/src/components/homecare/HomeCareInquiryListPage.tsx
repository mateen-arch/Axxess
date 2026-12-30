import React, { useState, useMemo, useEffect } from 'react';
import {
  ClipboardList,
  Download,
  Plus,
  ArrowUpDown,
  X,
  Trash2,
  Pencil,
  CheckCircle2,
} from 'lucide-react';
import { TablePagination, usePagination } from './TablePagination';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import { HomeCareEditRecordModal } from './HomeCareEditRecordModal';

interface HomeCareInquiryListPageProps {
  onNavigate?: (tabId: string) => void;
}

type SortKey = 'inquiryDate' | 'createdBy' | 'createdAt';

export const HomeCareInquiryListPage: React.FC<HomeCareInquiryListPageProps> = ({
  onNavigate,
}) => {
  const { inquiries: inquiryRecords, updateInquiry } = useHealthcare();
  const [editingInquiry, setEditingInquiry] = useState<any | null>(null);
  const [convertingInquiry, setConvertingInquiry] = useState<any | null>(null);
  const [branches, setBranches] = useState<string[]>([]);
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('inquiryDate');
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

  const inquiries = useMemo(() => {
    return (inquiryRecords || [])
      .filter((r: any) => !removedIds.includes(r.id))
      .map((r: any) => ({ ...r, firstName: r.firstName || r.clientFirstName, lastName: r.lastName || r.clientLastName }))
      .filter((r: any) => {
        if (
          selectedBranches.length > 0 &&
          !selectedBranches.includes(r.branch || '')
        ) {
          return false;
        }
        const d = String(r.inquiryDate || r.referralDate || r.createdAt || '').slice(0, 10);
        if (startDate && d && d < startDate) return false;
        if (endDate && d && d > endDate) return false;
        return true;
      })
      .sort((a: any, b: any) => {
        const va = String(a[sortKey] || a.referralDate || '').toLowerCase();
        const vb = String(b[sortKey] || b.referralDate || '').toLowerCase();
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [inquiryRecords, removedIds, selectedBranches, startDate, endDate, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedInquiries } = usePagination(inquiries, 10);

  const handleExcelExport = () => {
    const headers = [
      'Inquiry Date',
      'Contact Name',
      'Contact Phone Number',
      'Client Name',
      'Client Phone Number',
      'Created By',
      'Created Date',
      'Comment',
    ];
    const rows = inquiries.map((inq: any) => [
      String(inq.inquiryDate || inq.referralDate || '').slice(0, 10),
      inq.contactName || `${inq.firstName || ''} ${inq.lastName || ''}`.trim(),
      inq.contactPhone || inq.phone || '',
      `${inq.firstName || ''} ${inq.lastName || ''}`.trim(),
      inq.phone || '',
      inq.createdBy || 'Admin',
      String(inq.createdAt || '').slice(0, 10),
      inq.comments || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'inquiry-list.csv';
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
            <ClipboardList size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">Inquiry List</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              View and manage prospective client inquiries across agency branches.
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
            onClick={() => onNavigate && onNavigate('create-inquiry')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Add Inquiry
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Branches</label>
              {selectedBranches.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedBranches([])}
                  className="text-[11px] text-rose-600 hover:underline font-medium"
                >
                  Clear All
                </button>
              )}
            </div>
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
                className="bg-transparent text-xs focus:outline-none flex-1 min-w-[100px]"
              >
                <option value="">+ Add Branch</option>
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
        </div>
      </div>

      {/* Inquiries Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th onClick={() => handleSort('inquiryDate')} className="py-3 px-4 cursor-pointer select-none hover:text-rose-600 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1">Inquiry Date <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th className="py-3 px-4">Contact Name</th>
                <th className="py-3 px-4">Contact Phone Number</th>
                <th className="py-3 px-4">Client Name</th>
                <th className="py-3 px-4">Client Phone Number</th>
                <th onClick={() => handleSort('createdBy')} className="py-3 px-4 cursor-pointer select-none hover:text-rose-600 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1">Created By <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th onClick={() => handleSort('createdAt')} className="py-3 px-4 cursor-pointer select-none hover:text-rose-600 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1">Created Date <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                </th>
                <th className="py-3 px-4">Comment</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {inquiries.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 font-medium">
                    No Inquiries to Display
                  </td>
                </tr>
              ) : (
                paginatedInquiries.map((inq: any) => (
                  <tr key={inq.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">{String(inq.inquiryDate || inq.referralDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {inq.contactName || `${inq.firstName || ''} ${inq.lastName || ''}`.trim() || '—'}
                    </td>
                    <td className="py-3 px-4">{inq.contactPhone || inq.phone || '—'}</td>
                    <td className="py-3 px-4">{`${inq.firstName || ''} ${inq.lastName || ''}`.trim() || '—'}</td>
                    <td className="py-3 px-4">{inq.phone || '—'}</td>
                    <td className="py-3 px-4">{inq.createdBy || 'Admin'}</td>
                    <td className="py-3 px-4">{String(inq.createdAt || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-4 max-w-[200px] truncate">{inq.comments || '—'}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConvertingInquiry(inq)}
                          className="px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded"
                        >
                          Convert to Referral
                        </button>
                        <button type="button" onClick={() => setEditingInquiry(inq)} title="Edit" className="text-slate-500 hover:text-rose-600">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => { setRemovedIds((p) => [...p, inq.id]); showToast('Inquiry deleted.'); }} title="Delete" className="text-slate-500 hover:text-rose-600">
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
      {convertingInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-charcoal-900 rounded-xl shadow-xl border border-slate-200 dark:border-charcoal-700 w-full max-w-sm p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Convert to Referral</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Select the referral type for{' '}
              <span className="font-semibold">
                {convertingInquiry.contactName || `${convertingInquiry.firstName || ''} ${convertingInquiry.lastName || ''}`.trim()}
              </span>:
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.setItem('careorbit_prefill_referral', JSON.stringify(convertingInquiry));
                  } catch {}
                  setConvertingInquiry(null);
                  onNavigate?.('create-medical-referral');
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
              >
                Medical
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.setItem('careorbit_prefill_referral', JSON.stringify(convertingInquiry));
                  } catch {}
                  setConvertingInquiry(null);
                  onNavigate?.('create-non-medical-referral');
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                Non-Medical
              </button>
              <button
                type="button"
                onClick={() => setConvertingInquiry(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {editingInquiry && <HomeCareEditRecordModal title="Edit Inquiry" record={editingInquiry} onClose={() => setEditingInquiry(null)} fields={[
        { key: 'clientFirstName', label: 'Client first name' }, { key: 'clientLastName', label: 'Client last name' },
        { key: 'clientPhone', label: 'Client phone' }, { key: 'contactFirstName', label: 'Contact first name' },
        { key: 'contactLastName', label: 'Contact last name' }, { key: 'contactPhone', label: 'Contact phone' },
        { key: 'branch', label: 'Branch' }, { key: 'serviceRequested', label: 'Service requested' },
        { key: 'assignedTeamMember', label: 'Assigned team member' }, { key: 'followUpDate', label: 'Follow-up date', type: 'date' },
        { key: 'status', label: 'Status' }, { key: 'urgency', label: 'Urgency' }, { key: 'comments', label: 'Notes', type: 'textarea' },
      ]} onSave={async (updated) => { await updateInquiry(String(editingInquiry.id), updated); }} />}
    </div>
  );
};

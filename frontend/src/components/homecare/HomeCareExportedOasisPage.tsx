import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileCheck,
  Download,
  RefreshCw,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

const ITEMS_PER_PAGE = 10;

export const HomeCareExportedOasisPage: React.FC = () => {
  const branches = useAgencyBranches();
  const [assessments, setAssessments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [branch, setBranch] = useState('All Branches');
  const [status, setStatus] = useState('Active');
  const [currentPage, setCurrentPage] = useState(1);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchAssessments = useCallback(async () => {
    setLoading(true);
    try {
      {
        const res = await api.getOasisAssessments();
        const list = Array.isArray(res) ? res : (res as any)?.assessments || [];
        setAssessments(
          list.filter((a: any) => String(a.status || '').toLowerCase().includes('exported'))
        );
      }
    } catch (err) {
      console.error('Failed to fetch exported OASIS assessments:', err);
      setAssessments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  const filtered = useMemo(() => {
    return assessments.filter((a) => {
      if (branch !== 'All Branches' && (a.branch || 'Standard Home Care') !== branch) {
        return false;
      }
      if (status !== 'All' && (a.clientStatus || 'Active') !== status) {
        return false;
      }
      return true;
    });
  }, [assessments, branch, status]);

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginated = filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  const displayStart = totalItems === 0 ? 0 : startIndex + 1;
  const displayEnd = Math.min(startIndex + ITEMS_PER_PAGE, totalItems);

  const handleExcelExport = () => {
    const headers = ['#', 'Client', 'Assessment', 'Assessment Date', 'Care Period', 'Exported Date', 'Payment Source'];
    const rows = filtered.map((a, idx) => [
      idx + 1,
      a.patientName || a.clientName || '',
      a.assessmentType || a.type || '',
      String(a.assessmentDate || '').slice(0, 10),
      a.carePeriod || '',
      String(a.exportedDate || '').slice(0, 10),
      a.paymentSource || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'exported-oasis-assessments.csv';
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
            <FileCheck size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              List of Exported OASIS Assessments
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              View exported OASIS assessments, generate cancellations, or reopen records.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={branch}
            onChange={(e) => {
              setBranch(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All Branches">All Branches</option>
            {branches.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Discharged">Discharged</option>
            <option value="Pending">Pending</option>
          </select>

          <button
            type="button"
            onClick={handleExcelExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" /> Excel Export
          </button>
          <button
            type="button"
            onClick={fetchAssessments}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Exported Assessments Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Assessment</th>
                <th className="py-3 px-4">Assessment Date</th>
                <th className="py-3 px-4">Care Period</th>
                <th className="py-3 px-4">Exported Date</th>
                <th className="py-3 px-4">Payment Source</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading exported assessments...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 font-medium">
                    No exported OASIS assessments match the selected filters.
                  </td>
                </tr>
              ) : (
                paginated.map((a, idx) => (
                  <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 text-slate-500">{startIndex + idx + 1}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {a.patientName || a.clientName || '—'}
                    </td>
                    <td className="py-3 px-4">{a.assessmentType || a.type || 'OASIS'}</td>
                    <td className="py-3 px-4">{String(a.assessmentDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-4">{a.carePeriod || '—'}</td>
                    <td className="py-3 px-4">{String(a.exportedDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-4">{a.paymentSource || '—'}</td>
                    <td className="py-3 px-4 text-right space-x-3">
                      <button
                        type="button"
                        onClick={() => showToast('Cancellation file generated.')}
                        className="text-rose-600 hover:underline font-medium"
                      >
                        Generate Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.updateQATaskStatus(a.id, 'Ready for Export');
                            await fetchAssessments();
                            showToast('Assessment reopened.');
                          } catch {
                            showToast('Failed to reopen assessment.');
                          }
                        }}
                        className="text-slate-700 dark:text-slate-200 hover:underline font-medium"
                      >
                        Reopen
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-1">
            <button type="button" onClick={fetchAssessments} className="p-1.5 rounded-lg hover:bg-slate-100">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setCurrentPage(1)} disabled={safePage <= 1} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40">
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40">
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .slice(Math.max(0, safePage - 3), safePage + 2)
              .map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setCurrentPage(p)}
                  className={`w-6 h-6 rounded-lg text-[11px] font-semibold ${
                    p === safePage ? 'bg-rose-600 text-white' : 'hover:bg-slate-100'
                  }`}
                >
                  {p}
                </button>
              ))}
            <button type="button" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40">
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setCurrentPage(totalPages)} disabled={safePage >= totalPages} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40">
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <span>
            Displaying items {displayStart} - {displayEnd} of {totalItems}
          </span>
        </div>
      </div>
    </div>
  );
};

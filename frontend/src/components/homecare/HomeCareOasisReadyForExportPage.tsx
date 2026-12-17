import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileOutput,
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

export const HomeCareOasisReadyForExportPage: React.FC = () => {
  const branches = useAgencyBranches();
  const [assessments, setAssessments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [branch, setBranch] = useState('All Branches');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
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
          list.filter((a: any) => {
            const st = String(a.status || '').toLowerCase();
            return st.includes('ready') || st === 'completed' || !st;
          })
        );
      }
    } catch (err) {
      console.error('Failed to fetch OASIS assessments:', err);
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
      return true;
    });
  }, [assessments, branch]);

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginated = filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  const displayStart = totalItems === 0 ? 0 : startIndex + 1;
  const displayEnd = Math.min(startIndex + ITEMS_PER_PAGE, totalItems);

  const exportablePageRows = paginated.filter((a) => a.canExport !== false);
  const allPageSelected =
    exportablePageRows.length > 0 &&
    exportablePageRows.every((a) => selectedIds.includes(a.id));

  const toggleSelectAll = () => {
    if (allPageSelected) {
      const pageIds = new Set(exportablePageRows.map((a) => a.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...exportablePageRows.map((a) => a.id)])));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const editCorrectionNumber = async (assessment: any) => {
    const current = Number(assessment.correctionNumber) || 0;
    const entered = assessment.needsCorrectionRefresh ? String(current + 1) : window.prompt('Correction number', String(current));
    if (entered === null || entered === undefined || !/^\d+$/.test(entered.trim())) return;
    try {
      await api.updatePatientTask(String(assessment.patientId), String(assessment.id), {
        details: { ...(assessment.details || {}), correctionNumber: Number(entered) },
      });
      await fetchAssessments();
      showToast('Correction number saved.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not save correction number.');
    }
  };

  const handleExcelExport = () => {
    const headers = ['#', 'Client Name', 'Assessment Type', 'Assessment Date', 'Care Period', 'Payment Source', 'Correction #'];
    const rows = filtered.map((a, idx) => [
      idx + 1,
      a.patientName || a.clientName || '',
      a.assessmentType || a.type || '',
      String(a.assessmentDate || '').slice(0, 10),
      a.carePeriod || '',
      a.paymentSource || '',
      a.correctionNumber ?? '0',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'oasis-ready-for-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBulkAction = async (actionLabel: string) => {
    if (selectedIds.length === 0) return;
    if (actionLabel === 'Generate OASIS File') {
      const content = `OASIS-EXPORT|COUNT=${selectedIds.length}|DATE=${new Date().toISOString()}\n`;
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'oasis-export.txt';
      a.click();
      URL.revokeObjectURL(url);
    } else {
      try {
        const status = actionLabel.includes('Exported') ? 'Exported' : 'Completed Not Exported';
        await Promise.all(selectedIds.map((id) => api.updateQATaskStatus(id, status)));
        await fetchAssessments();
        setSelectedIds([]);
      } catch {
        showToast('Failed to update assessment records.');
        return;
      }
    }
    showToast(`${actionLabel} completed for ${selectedIds.length} assessment(s).`);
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
            <FileOutput size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              OASIS Ready for Export
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Generate OASIS export files and manage completed assessments ready for submission.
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

      {/* Assessments Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300 text-rose-600"
                  />
                </th>
                <th className="py-3 px-3">#</th>
                <th className="py-3 px-4">Client Name</th>
                <th className="py-3 px-4">Assessment Type</th>
                <th className="py-3 px-4">Assessment Date</th>
                <th className="py-3 px-4">Care Period</th>
                <th className="py-3 px-4">Payment Source</th>
                <th className="py-3 px-4">Correction #</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading assessments...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 font-medium">
                    No OASIS assessments are ready for export.
                  </td>
                </tr>
              ) : (
                paginated.map((a, idx) => (
                  <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      {a.canExport !== false && (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(a.id)}
                          onChange={() => toggleOne(a.id)}
                          className="rounded border-slate-300 text-rose-600"
                        />
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-500">{startIndex + idx + 1}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {a.patientName || a.clientName || '—'}
                    </td>
                    <td className="py-3 px-4">{a.assessmentType || a.type || 'OASIS'}</td>
                    <td className="py-3 px-4">{String(a.assessmentDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-4">{a.carePeriod || '—'}</td>
                    <td className="py-3 px-4">{a.paymentSource || '—'}</td>
                    <td className="py-3 px-4">
                      <span className="mr-2">{a.correctionNumber ?? 0}</span>
                      <button
                        type="button"
                        onClick={() => void editCorrectionNumber(a)}
                        className="text-rose-600 hover:underline font-medium"
                      >
                        {a.needsCorrectionRefresh ? 'Refresh' : 'Edit'}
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

      {/* 5. BULK ACTIONS */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => handleBulkAction('Generate OASIS File')}
          className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Generate OASIS File
        </button>
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => handleBulkAction('Mark Selected As Exported')}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Mark Selected As Exported
        </button>
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => handleBulkAction('Mark Selected As Completed (Not Exported)')}
          className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Mark Selected As Completed (Not Exported)
        </button>
      </div>
    </div>
  );
};

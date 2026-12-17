import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileSignature,
  RefreshCw,
  Download,
  Search,
  ArrowUpDown,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

interface HomeCareOrdersPendingCoSignaturePageProps {
  onNavigate?: (tabId: string) => void;
}

type SortKey =
  | 'title'
  | 'orderDate'
  | 'patientName'
  | 'mrn'
  | 'type'
  | 'physicianName'
  | 'clinicianName'
  | 'signDate';

export const HomeCareOrdersPendingCoSignaturePage: React.FC<
  HomeCareOrdersPendingCoSignaturePageProps
> = ({ onNavigate }) => {
  const branches = useAgencyBranches();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [branch, setBranch] = useState('All Branches');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchText, setSearchText] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('orderDate');
  const [sortAsc, setSortAsc] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getOrders;
      if (typeof fn === 'function') {
        const res = await fn();
        const list = Array.isArray(res) ? res : res?.orders || [];
        setOrders(
          list.filter(
            (o: any) =>
              String(o.status || '').toLowerCase().includes('co-sign') ||
              String(o.status || '').toLowerCase() === 'pending co-signature' ||
              String(o.status || '').toLowerCase() === 'saved'
          )
        );
      } else {
        setOrders([]);
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return orders
      .filter((o) => {
        if (branch !== 'All Branches' && (o.branch || 'Standard Home Care') !== branch) {
          return false;
        }
        const d = String(o.orderDate || o.createdAt || '').slice(0, 10);
        if (startDate && d && d < startDate) return false;
        if (endDate && d && d > endDate) return false;
        if (q) {
          const hay = `${o.title || ''} ${o.patientName || ''} ${o.mrn || ''} ${o.physicianName || ''} ${o.clinicianName || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const va = String(a[sortKey] || '').toLowerCase();
        const vb = String(b[sortKey] || '').toLowerCase();
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [orders, branch, startDate, endDate, searchText, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const handleExportExcel = () => {
    const headers = ['Order', 'Order Date', 'Client', 'MRN', 'Type', 'Physician', 'Clinician', 'Sign Date'];
    const rows = filteredOrders.map((o) => [
      o.title || o.summary || 'Order',
      String(o.orderDate || o.createdAt || '').slice(0, 10),
      o.patientName || '',
      o.mrn || '',
      o.type || 'Physician Order',
      o.physicianName || '',
      o.clinicianName || '',
      o.signDate || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orders-pending-co-signature.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns: { key: SortKey; label: string }[] = [
    { key: 'title', label: 'Order' },
    { key: 'orderDate', label: 'Order Date' },
    { key: 'patientName', label: 'Client' },
    { key: 'mrn', label: 'MRN' },
    { key: 'type', label: 'Type' },
    { key: 'physicianName', label: 'Physician' },
    { key: 'clinicianName', label: 'Clinician' },
    { key: 'signDate', label: 'Sign Date' },
  ];

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedOrders } = usePagination(filteredOrders, 10);

  return (
    <div className="space-y-5 pb-12">
      {/* Header matching Alert Center */}
      <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <FileSignature size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Orders Pending Co Signature
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Review and co-sign pending clinical orders.
            </p>
          </div>
        </div>

        {/* Quick links */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('orders-to-be-sent')}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 hover:bg-rose-50"
          >
            Orders To Be Sent
          </button>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('orders-history')}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 hover:bg-rose-50"
          >
            Orders History
          </button>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('orders-pending-physician-signature')}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 hover:bg-rose-50"
          >
            Orders Pending Physician Signature
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Branch
            </label>
            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="All Branches">All Branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Start Date <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              End Date <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Filter by Text
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search order, client, MRN..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" /> Excel Export
            </button>
            <button
              type="button"
              onClick={fetchOrders}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    className="py-3 px-4 cursor-pointer select-none hover:text-rose-600 whitespace-nowrap"
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.label}
                      <ArrowUpDown className="w-3 h-3 opacity-50" />
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading orders...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 font-medium">
                    No Order Pending Co Signature to Display
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {o.title || o.summary || 'Order'}
                    </td>
                    <td className="py-3 px-4">{String(o.orderDate || o.createdAt || '').slice(0, 10)}</td>
                    <td className="py-3 px-4">{o.patientName || '—'}</td>
                    <td className="py-3 px-4">{o.mrn || '—'}</td>
                    <td className="py-3 px-4">{o.type || 'Physician Order'}</td>
                    <td className="py-3 px-4">{o.physicianName || '—'}</td>
                    <td className="py-3 px-4">{o.clinicianName || '—'}</td>
                    <td className="py-3 px-4">{o.signDate || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination page={page} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </div>
    </div>
  );
};

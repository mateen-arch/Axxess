import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileCheck2,
  Download,
  Search,
  ArrowUpDown,
  Printer,
  MoreVertical,
  StickyNote,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

interface HomeCareOrdersPendingPhysicianSignaturePageProps {
  onNavigate?: (tabId: string) => void;
}

type SortKey =
  | 'title'
  | 'patientName'
  | 'type'
  | 'physicianName'
  | 'deliveryMethod'
  | 'orderDate'
  | 'sentDate';

const DELIVERY_METHODS = [
  'All Delivery Methods',
  'Axxess Physician Portal',
  'Fax',
  'Mail',
  'Courier',
  'Other',
];

export const HomeCareOrdersPendingPhysicianSignaturePage: React.FC<
  HomeCareOrdersPendingPhysicianSignaturePageProps
> = ({ onNavigate }) => {
  const branches = useAgencyBranches();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [deliveryMethod, setDeliveryMethod] = useState('All Delivery Methods');
  const [branch, setBranch] = useState('All Branches');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchText, setSearchText] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('orderDate');
  const [sortAsc, setSortAsc] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getOrders;
      if (typeof fn === 'function') {
        const res = await fn();
        const list = Array.isArray(res) ? res : res?.orders || [];
        setOrders(
          list.filter((o: any) => {
            const st = String(o.status || '').toLowerCase();
            return st.includes('physician') || st.includes('sent') || st === 'pending signature';
          })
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
        if (deliveryMethod !== 'All Delivery Methods' && (o.deliveryMethod || 'Fax') !== deliveryMethod) {
          return false;
        }
        if (branch !== 'All Branches' && (o.branch || 'Standard Home Care') !== branch) {
          return false;
        }
        const d = String(o.orderDate || o.createdAt || '').slice(0, 10);
        if (startDate && d && d < startDate) return false;
        if (endDate && d && d > endDate) return false;
        if (q) {
          const hay = `${o.title || ''} ${o.patientName || ''} ${o.physicianName || ''} ${o.type || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const va = String(a[sortKey] || '').toLowerCase();
        const vb = String(b[sortKey] || '').toLowerCase();
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [orders, deliveryMethod, branch, startDate, endDate, searchText, sortKey, sortAsc]);

  const allSelected =
    filteredOrders.length > 0 && filteredOrders.every((o) => selectedIds.includes(o.id));

  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(filteredOrders.map((o) => o.id));
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleMarkSelectedReceived = async () => {
    if (selectedIds.length === 0) return;
    setOrders((prev) => prev.filter((o) => !selectedIds.includes(o.id)));
    showToast(`Marked ${selectedIds.length} order(s) as received.`);
    setSelectedIds([]);
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedOrders } = usePagination(filteredOrders, 10);

  const handleExport = () => {
    const headers = ['Order', 'Client', 'Type', 'Physician', 'Delivery Method', 'Order Date', 'Sent Date'];
    const rows = filteredOrders.map((o) => [
      o.title || o.summary || 'Order',
      o.patientName || '',
      o.type || 'Physician Order',
      o.physicianName || '',
      o.deliveryMethod || 'Fax',
      String(o.orderDate || o.createdAt || '').slice(0, 10),
      String(o.sentDate || '').slice(0, 10),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orders-pending-physician-signature.csv';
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
            <FileCheck2 size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Orders Pending Physician Signature
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track sent orders awaiting physician signature and mark received.
            </p>
          </div>
        </div>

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
            onClick={() => onNavigate && onNavigate('orders-pending-co-signature')}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 hover:bg-rose-50"
          >
            Orders Pending Co-Signature
          </button>
        </div>
      </div>

      {/* Filters & Bulk Actions */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Delivery Method
            </label>
            <select
              value={deliveryMethod}
              onChange={(e) => setDeliveryMethod(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {DELIVERY_METHODS.map((dm) => (
                <option key={dm} value={dm}>{dm}</option>
              ))}
            </select>
          </div>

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
              Start Date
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
              End Date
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
              Search
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search orders..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" /> Export
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={handleMarkSelectedReceived}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Mark Selected as Received ({selectedIds.length})
          </button>
          <span className="text-xs text-slate-400">
            {filteredOrders.length} order(s)
          </span>
        </div>
      </div>

      {/* Orders Table */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300 text-rose-600"
                  />
                </th>
                {(
                  [
                    { key: 'title', label: 'Order' },
                    { key: 'patientName', label: 'Client' },
                    { key: 'type', label: 'Type' },
                    { key: 'physicianName', label: 'Physician' },
                    { key: 'deliveryMethod', label: 'Delivery Method' },
                    { key: 'orderDate', label: 'Order Date' },
                    { key: 'sentDate', label: 'Sent Date' },
                  ] as const
                ).map((col) => (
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
                <th className="py-3 px-4">Notes</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    Loading orders...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400 font-medium">
                    No orders pending physician signature match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(o.id)}
                        onChange={() => toggleOne(o.id)}
                        className="rounded border-slate-300 text-rose-600"
                      />
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {o.title || o.summary || 'Order'}
                    </td>
                    <td className="py-3 px-4">{o.patientName || '—'}</td>
                    <td className="py-3 px-4">{o.type || 'Physician Order'}</td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onNavigate && onNavigate('list-physicians')}
                        className="text-rose-600 hover:underline font-medium"
                      >
                        {o.physicianName || '—'}
                      </button>
                    </td>
                    <td className="py-3 px-4">{o.deliveryMethod || 'Fax'}</td>
                    <td className="py-3 px-4">{String(o.orderDate || o.createdAt || '').slice(0, 10)}</td>
                    <td className="py-3 px-4">{String(o.sentDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-4">
                      <button type="button" title="View Notes" className="text-slate-400 hover:text-rose-600">
                        <StickyNote className="w-4 h-4" />
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => window.print()}
                          title="Print"
                          className="text-slate-500 hover:text-slate-900"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="More Actions"
                          className="text-slate-500 hover:text-slate-900"
                        >
                          <MoreVertical className="w-4 h-4" />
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
    </div>
  );
};

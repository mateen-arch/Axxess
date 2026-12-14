import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  History,
  Download,
  ArrowUpDown,
  StickyNote,
  Paperclip,
  Pencil,
} from 'lucide-react';
import { api } from '../../services/api';
import { HomeCareEditRecordModal } from './HomeCareEditRecordModal';

interface HomeCareOrdersHistoryPageProps {
  onNavigate?: (tabId: string) => void;
}

type SortKey =
  | 'title'
  | 'patientName'
  | 'type'
  | 'physicianName'
  | 'deliveryMethod'
  | 'orderDate'
  | 'sentDate'
  | 'receivedDate'
  | 'mdSignDate';

const DELIVERY_METHODS = [
  'All Delivery Methods',
  'Axxess Physician Portal',
  'Fax',
  'Mail',
  'Courier',
  'Other',
];

export const HomeCareOrdersHistoryPage: React.FC<HomeCareOrdersHistoryPageProps> = ({
  onNavigate,
}) => {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingOrder, setEditingOrder] = useState<any | null>(null);
  const [notesOrder, setNotesOrder] = useState<any | null>(null);
  const [attachmentOrder, setAttachmentOrder] = useState<any | null>(null);

  const [deliveryMethod, setDeliveryMethod] = useState('All Delivery Methods');
  const [branch, setBranch] = useState('All Branches');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('orderDate');
  const [sortAsc, setSortAsc] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const fn = (api as any).getOrders;
      if (typeof fn === 'function') {
        const res = await fn();
        const list = Array.isArray(res) ? res : res?.orders || [];
        setOrders(list);
      } else {
        setOrders([]);
      }
    } catch (err) {
      console.error('Failed to fetch orders history:', err);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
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
        return true;
      })
      .sort((a, b) => {
        const va = String(a[sortKey] || '').toLowerCase();
        const vb = String(b[sortKey] || '').toLowerCase();
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [orders, deliveryMethod, branch, startDate, endDate, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems: paginatedOrders } = usePagination(filteredOrders, 10);

  const handleExport = () => {
    const headers = [
      'Order',
      'Client',
      'Type',
      'Physician',
      'Delivery Method',
      'Order Date',
      'Sent Date',
      'Received Date',
      'Received By',
      'MD Sign Date',
    ];
    const rows = filteredOrders.map((o) => [
      o.title || o.summary || 'Order',
      o.patientName || '',
      o.type || 'Physician Order',
      o.physicianName || '',
      o.deliveryMethod || 'Fax',
      String(o.orderDate || o.createdAt || '').slice(0, 10),
      String(o.sentDate || '').slice(0, 10),
      String(o.receivedDate || '').slice(0, 10),
      o.receivedBy || '',
      String(o.mdSignDate || '').slice(0, 10),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orders-history.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Header matching Alert Center */}
      <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <History size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">Orders History</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete historical log of all physician orders, delivery dates, and signatures.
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
            onClick={() => onNavigate && onNavigate('orders-pending-physician-signature')}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 hover:bg-rose-50"
          >
            Orders Pending Physician Signature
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

      {/* Filters */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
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
              <option value="Standard Home Care">Standard Home Care</option>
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
            <button
              type="button"
              onClick={handleExport}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" /> Export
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
                {(
                  [
                    { key: 'title', label: 'Order' },
                    { key: 'patientName', label: 'Client' },
                    { key: 'type', label: 'Type' },
                    { key: 'physicianName', label: 'Physician' },
                    { key: 'deliveryMethod', label: 'Delivery Method' },
                    { key: 'orderDate', label: 'Order Date' },
                    { key: 'sentDate', label: 'Sent Date' },
                    { key: 'receivedDate', label: 'Received Date' },
                  ] as const
                ).map((col) => (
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
                <th className="py-3 px-3 whitespace-nowrap">Received By</th>
                <th
                  onClick={() => handleSort('mdSignDate')}
                  className="py-3 px-3 cursor-pointer select-none hover:text-rose-600 whitespace-nowrap"
                >
                  <span className="inline-flex items-center gap-1">
                    MD Sign Date
                    <ArrowUpDown className="w-3 h-3 opacity-50" />
                  </span>
                </th>
                <th className="py-3 px-3">Notes</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400">
                    Loading orders history...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400 font-medium">
                    No orders match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                      {o.title || o.summary || 'Order'}
                    </td>
                    <td className="py-3 px-3">{o.patientName || '—'}</td>
                    <td className="py-3 px-3">{o.type || 'Physician Order'}</td>
                    <td className="py-3 px-3">{o.physicianName || '—'}</td>
                    <td className="py-3 px-3">{o.deliveryMethod || 'Fax'}</td>
                    <td className="py-3 px-3">{String(o.orderDate || o.createdAt || '').slice(0, 10)}</td>
                    <td className="py-3 px-3">{String(o.sentDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-3">{String(o.receivedDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-3">{o.receivedBy || '—'}</td>
                    <td className="py-3 px-3">{String(o.mdSignDate || '').slice(0, 10) || '—'}</td>
                    <td className="py-3 px-3">
                      <button type="button" title="View Notes" onClick={() => setNotesOrder(o)} className="text-slate-400 hover:text-rose-600">
                        <StickyNote className="w-4 h-4" />
                      </button>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button type="button" title="Attachment" onClick={() => setAttachmentOrder(o)} className="text-slate-500 hover:text-slate-900">
                          <Paperclip className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => setEditingOrder(o)} title="Edit" className="text-slate-500 hover:text-rose-600">
                          <Pencil className="w-4 h-4" />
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
      {editingOrder && <HomeCareEditRecordModal title="Edit Physician Order" record={editingOrder} onClose={() => setEditingOrder(null)} fields={[
        { key: 'summaryTitle', label: 'Order title' }, { key: 'orderType', label: 'Order type' },
        { key: 'attendingPhysician', label: 'Attending physician' }, { key: 'sendTo', label: 'Send to' }, { key: 'copyTo', label: 'Copy to' },
        { key: 'date', label: 'Order date', type: 'date' }, { key: 'time', label: 'Order time' },
        { key: 'effectiveDate', label: 'Effective date', type: 'date' }, { key: 'orderIsForNextEpisode', label: 'For next episode', type: 'checkbox' },
        { key: 'orderContent', label: 'Order details', type: 'textarea' }, { key: 'orderReadBackAndVerified', label: 'Read back verified', type: 'checkbox' },
        { key: 'clinicianSignature', label: 'Clinician signature' }, { key: 'signatureDate', label: 'Signature date', type: 'date' },
        { key: 'signatureTime', label: 'Signature time' }, { key: 'status', label: 'Status' },
      ]} onSave={async (updated) => { await api.updateOrder(String(editingOrder.id), updated); await fetchOrders(); }} />}
      {notesOrder && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setNotesOrder(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="order-note-title" className="relative w-full max-w-lg rotate-[-1deg] rounded-sm bg-amber-100 p-7 shadow-2xl ring-1 ring-amber-300/80">
            <button type="button" aria-label="Close notes" onClick={() => setNotesOrder(null)} className="absolute right-3 top-3 rounded-full px-2 py-1 text-amber-900/70 hover:bg-amber-200">✕</button>
            <div className="mb-4 inline-block -rotate-2 rounded bg-rose-400 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow">Order note</div>
            <h2 id="order-note-title" className="mb-1 text-xl font-bold text-slate-900">{notesOrder.title || notesOrder.summary || 'Physician Order'}</h2>
            <p className="mb-5 text-xs text-slate-600">{notesOrder.patientName || 'Client'} · {String(notesOrder.orderDate || notesOrder.createdAt || '').slice(0, 10) || 'Date not recorded'}</p>
            <div className="min-h-32 whitespace-pre-wrap border-t border-amber-300/80 pt-4 font-medium leading-7 text-slate-800">{notesOrder.orderContent || notesOrder.notes || notesOrder.comments || notesOrder.description || 'No note was recorded for this order.'}</div>
          </div>
        </div>
      )}
      {attachmentOrder && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setAttachmentOrder(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="order-attachment-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-charcoal-850">
            <div className="mb-4 flex items-center justify-between"><h2 id="order-attachment-title" className="text-lg font-bold text-slate-900 dark:text-white">Order attachment</h2><button type="button" onClick={() => setAttachmentOrder(null)} className="rounded-lg px-3 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-charcoal-700">Close</button></div>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">{attachmentOrder.title || attachmentOrder.summary || 'Physician Order'} · {attachmentOrder.patientName || 'Client'}</p>
            {Array.isArray(attachmentOrder.attachments) && attachmentOrder.attachments.length ? (
              <ul className="space-y-2">{attachmentOrder.attachments.map((file: any, i: number) => <li key={file.id || i}><a className="font-semibold text-rose-600 underline" href={file.url || file.dataUrl} target="_blank" rel="noreferrer" download={file.name || undefined}>{file.name || ('Attachment ' + (i + 1))}</a></li>)}</ul>
            ) : attachmentOrder.attachmentUrl || attachmentOrder.attachmentData ? (
              <a className="font-semibold text-rose-600 underline" href={attachmentOrder.attachmentUrl || attachmentOrder.attachmentData} target="_blank" rel="noreferrer" download={attachmentOrder.attachmentName || undefined}>{attachmentOrder.attachmentName || 'Open attachment'}</a>
            ) : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-charcoal-900">There is no file attached to this order.</p>}
          </div>
        </div>
      )}
    </div>
  );
};

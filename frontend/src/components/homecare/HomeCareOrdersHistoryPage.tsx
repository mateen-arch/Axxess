import { TablePagination, usePagination } from './TablePagination';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  History,
  Download,
  ArrowUpDown,
  StickyNote,
  Paperclip,
  Pencil,
  FilePlus2,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { HomeCareEditRecordModal } from './HomeCareEditRecordModal';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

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
  const branches = useAgencyBranches();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingOrder, setEditingOrder] = useState<any | null>(null);
  const [notesOrder, setNotesOrder] = useState<any | null>(null);
  const [attachmentOrder, setAttachmentOrder] = useState<any | null>(null);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState('');
  const attachmentInputRef = useRef<HTMLInputElement>(null);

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

  const addOrderAttachment = async (file?: File) => {
    if (!file || !attachmentOrder) return;
    if (file.size > 10 * 1024 * 1024) {
      setAttachmentError('Choose a file smaller than 10 MB.');
      return;
    }
    setUploadingAttachment(true);
    setAttachmentError('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this file.'));
        reader.onerror = () => reject(new Error('Could not read this file.'));
        reader.readAsDataURL(file);
      });
      const attachment = {
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl,
        uploadedAt: new Date().toISOString(),
      };
      const attachments = [...(Array.isArray(attachmentOrder.attachments) ? attachmentOrder.attachments : []), attachment];
      await api.updateOrder(String(attachmentOrder.id), { attachments });
      setAttachmentOrder({ ...attachmentOrder, attachments });
      await fetchOrders();
    } catch (error) {
      setAttachmentError(error instanceof Error ? error.message : 'Could not save attachment.');
    } finally {
      setUploadingAttachment(false);
      if (attachmentInputRef.current) attachmentInputRef.current.value = '';
    }
  };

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
          <div role="dialog" aria-modal="true" aria-labelledby="order-note-title" className="relative w-full max-w-lg rounded-xl bg-amber-100 p-7 shadow-2xl ring-1 ring-amber-300/80 space-y-4">
            <button type="button" aria-label="Close notes" onClick={() => setNotesOrder(null)} className="absolute right-3 top-3 rounded-full px-2 py-1 text-amber-900/70 hover:bg-amber-200">✕</button>
            <div className="inline-block rounded bg-rose-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow">Order note</div>
            <div>
              <h2 id="order-note-title" className="text-xl font-bold text-slate-900">{notesOrder.title || notesOrder.summary || 'Physician Order'}</h2>
              <p className="text-xs text-slate-600">{notesOrder.patientName || 'Client'} · {String(notesOrder.orderDate || notesOrder.createdAt || '').slice(0, 10) || 'Date not recorded'}</p>
            </div>
            <div className="min-h-24 max-h-48 overflow-y-auto whitespace-pre-wrap border-t border-amber-300/80 pt-3 font-medium leading-6 text-slate-800 text-xs">
              {notesOrder.orderContent || notesOrder.notes || notesOrder.comments || notesOrder.description || 'No note was recorded for this order.'}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const newNote = String(formData.get('newNote') || '').trim();
                if (!newNote) return;
                const existing = String(notesOrder.notes || notesOrder.orderContent || '').trim();
                const combined = existing ? `${existing}\n\n[${new Date().toLocaleString()}]\n${newNote}` : `[${new Date().toLocaleString()}]\n${newNote}`;
                try {
                  await api.updateOrder(String(notesOrder.id), { ...notesOrder, notes: combined, orderContent: combined });
                } catch {}
                setNotesOrder({ ...notesOrder, notes: combined, orderContent: combined });
                await fetchOrders();
                (e.currentTarget as HTMLFormElement).reset();
              }}
              className="space-y-2 border-t border-amber-300/80 pt-3"
            >
              <label className="block text-xs font-bold text-amber-950">Note</label>
              <textarea
                name="newNote"
                rows={3}
                placeholder="Write a new note..."
                className="w-full rounded-lg border border-amber-300 bg-white p-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setNotesOrder(null)} className="px-4 py-1.5 rounded-lg border border-amber-400 bg-white text-xs font-bold text-slate-700 hover:bg-amber-50">
                  Close
                </button>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-rose-600 text-xs font-bold text-white hover:bg-rose-700">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {attachmentOrder && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setAttachmentOrder(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="order-attachment-title" className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-charcoal-850">
            <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50 px-6 py-5 dark:border-charcoal-700 dark:bg-charcoal-900">
              <div><p className="text-[10px] font-black uppercase tracking-wider text-rose-600">Physician order</p><h2 id="order-attachment-title" className="mt-1 text-lg font-bold text-slate-900 dark:text-white">Attachments</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{attachmentOrder.summaryTitle || attachmentOrder.title || attachmentOrder.summary || 'Physician Order'} · {attachmentOrder.patientName || 'Client'}</p></div>
              <button type="button" onClick={() => { setAttachmentOrder(null); setAttachmentError(''); }} aria-label="Close" className="rounded-lg p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-charcoal-700 dark:hover:text-white"><X size={18} /></button>
            </div>
            <div className="space-y-4 p-6">
            {Array.isArray(attachmentOrder.attachments) && attachmentOrder.attachments.length ? (
              <ul className="max-h-56 space-y-2 overflow-y-auto">{attachmentOrder.attachments.map((file: any, i: number) => <li key={file.id || i} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-charcoal-700 dark:bg-charcoal-800"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{file.name || ('Attachment ' + (i + 1))}</p><p className="text-[11px] text-slate-500">{file.size ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : 'Order attachment'}</p></div>{(file.url || file.dataUrl) && <a className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50" href={file.url || file.dataUrl} target="_blank" rel="noreferrer" download={file.name || undefined}>Open file</a>}</li>)}</ul>
            ) : attachmentOrder.attachmentUrl || attachmentOrder.attachmentData ? (
              <a className="font-semibold text-rose-600 underline" href={attachmentOrder.attachmentUrl || attachmentOrder.attachmentData} target="_blank" rel="noreferrer" download={attachmentOrder.attachmentName || undefined}>{attachmentOrder.attachmentName || 'Open attachment'}</a>
            ) : <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-900">No attachments have been added to this order yet.</p>}
            {attachmentError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-700">{attachmentError}</p>}
            <input ref={attachmentInputRef} type="file" className="hidden" onChange={(event) => { void addOrderAttachment(event.currentTarget.files?.[0]); }} />
            <button type="button" disabled={uploadingAttachment} onClick={() => attachmentInputRef.current?.click()} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-60">
              <FilePlus2 size={17} /> {uploadingAttachment ? 'Saving attachment…' : 'Add Attachment'}
            </button>
            <p className="text-center text-[11px] text-slate-400">Maximum file size: 10 MB</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

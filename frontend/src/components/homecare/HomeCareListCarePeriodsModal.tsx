import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Minus,
  Maximize2,
  Minimize2,
  RefreshCw,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../../services/api';

interface HomeCareListCarePeriodsModalProps {
  client: any;
  onClose: () => void;
  onNewCarePeriod?: () => void;
}

interface CarePeriodItem {
  id: string;
  startDate: string;
  endDate: string;
  status: 'active' | 'inactive';
}

const fmtMDDYYYY = (raw?: string) => {
  if (!raw) return '—';
  const m = String(raw).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${Number(m[2])}/${m[3]}/${m[1]}` : String(raw);
};

export const HomeCareListCarePeriodsModal: React.FC<HomeCareListCarePeriodsModalProps> = ({
  client,
  onClose,
  onNewCarePeriod,
}) => {
  const clientName = client ? `${client.lastName || ''}, ${client.firstName || ''}`.replace(/^,\s*/, '') || 'Client' : 'Client';

  const [maximized, setMaximized] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showFilter, setShowFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [clientLookup, setClientLookup] = useState(clientName);
  const [periods, setPeriods] = useState<CarePeriodItem[]>([]);
  const [editingPeriod, setEditingPeriod] = useState<CarePeriodItem | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3000);
  };

  const storageKey = `careorbit_care_periods_${client?.id || 'none'}`;

  const loadPeriods = useCallback(async () => {
    if (!client?.id) {
      setPeriods([]);
      return;
    }
    setLoading(true);
    try {
      let rows: CarePeriodItem[] = [];
      try {
        const res = await api.getEpisodes(String(client.id));
        if (Array.isArray(res) && res.length > 0) {
          rows = res.map((ep: any) => ({
            id: String(ep.id),
            startDate: String(ep.episodeStartDate || ep.startDate || '').slice(0, 10),
            endDate: String(ep.episodeEndDate || ep.endDate || '').slice(0, 10),
            status: String(ep.status || 'active').toLowerCase() === 'inactive' ? 'inactive' : 'active',
          }));
        }
      } catch {}

      if (rows.length === 0) {
        try {
          const cached = localStorage.getItem(storageKey);
          if (cached) rows = JSON.parse(cached);
        } catch {}
      }

      if (rows.length === 0 && (client.episodeStart || client.startOfCare || client.startOfCareDate)) {
        rows = [
          {
            id: `cp-${client.id}-1`,
            startDate: String(client.episodeStart || client.startOfCare || client.startOfCareDate).slice(0, 10),
            endDate: String(client.episodeEnd || '').slice(0, 10) || '',
            status: 'active',
          },
        ];
      }

      setPeriods(rows);
    } finally {
      setLoading(false);
    }
  }, [client, storageKey]);

  useEffect(() => {
    void loadPeriods();
  }, [loadPeriods]);

  const persist = (next: CarePeriodItem[]) => {
    setPeriods(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
  };

  const activePeriods = useMemo(() => periods.filter((p) => p.status === 'active'), [periods]);
  const inactivePeriods = useMemo(() => periods.filter((p) => p.status === 'inactive'), [periods]);

  const handleToggleStatus = (id: string, nextStatus: 'active' | 'inactive') => {
    const next = periods.map((p) => (p.id === id ? { ...p, status: nextStatus } : p));
    persist(next);
    showToast('success', nextStatus === 'inactive' ? 'Care period deactivated.' : 'Care period reactivated.');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPeriod) return;
    const next = periods.map((p) => (p.id === editingPeriod.id ? editingPeriod : p));
    persist(next);
    setEditingPeriod(null);
    showToast('success', 'Care period updated.');
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 sm:p-5 backdrop-blur-[2px]">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-[130] flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white shadow-xl ${
            toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{toast.text}</span>
        </div>
      )}

      <div
        className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 transition-all ${
          maximized ? 'h-[98vh] w-[98vw]' : minimized ? 'h-auto w-full max-w-md' : 'max-h-[88vh] w-full max-w-4xl'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-rose-700 to-rose-800 px-5 py-3 text-white shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-black truncate">List Care Periods — {clientName}</h2>
            <p className="text-[11px] text-rose-100">MRN: {client?.mrn || '—'}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onNewCarePeriod?.()}
              className="inline-flex items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1 text-[11px] font-bold hover:bg-white/30 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Care Period
            </button>
            <button
              type="button"
              onClick={() => void loadPeriods()}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold hover:bg-white/25 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button type="button" onClick={() => setMinimized((m) => !m)} className="rounded p-1 hover:bg-white/20 cursor-pointer">
              <Minus className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => { setMinimized(false); setMaximized((m) => !m); }} className="rounded p-1 hover:bg-white/20 cursor-pointer">
              {maximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/20 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!minimized && (
          <>
            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs dark:border-slate-700 dark:bg-slate-800/60 shrink-0">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Client</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={clientLookup}
                    onChange={(e) => setClientLookup(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Show</label>
                <select
                  value={showFilter}
                  onChange={(e) => setShowFilter(e.target.value as any)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="All">All</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* Active Care Periods */}
              {(showFilter === 'All' || showFilter === 'Active') && (
                <section className="space-y-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-emerald-700">
                    Active Care Periods ({activePeriods.length})
                  </h3>
                  <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-100 text-[11px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <tr>
                          <th className="py-2.5 px-4">Start Date</th>
                          <th className="py-2.5 px-4">End Date</th>
                          <th className="py-2.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {loading ? (
                          <tr><td colSpan={3} className="py-6 text-center text-slate-400">Loading care periods...</td></tr>
                        ) : activePeriods.length === 0 ? (
                          <tr><td colSpan={3} className="py-6 text-center text-slate-400">No Active Care Periods</td></tr>
                        ) : (
                          activePeriods.map((cp) => (
                            <tr key={cp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                              <td className="py-2.5 px-4 font-semibold">{fmtMDDYYYY(cp.startDate)}</td>
                              <td className="py-2.5 px-4 font-semibold">{fmtMDDYYYY(cp.endDate)}</td>
                              <td className="py-2.5 px-4 text-right space-x-3">
                                <button
                                  type="button"
                                  onClick={() => setEditingPeriod({ ...cp })}
                                  className="font-bold text-rose-600 hover:underline cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(cp.id, 'inactive')}
                                  className="font-bold text-slate-600 hover:text-rose-600 hover:underline cursor-pointer"
                                >
                                  Deactivate
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Inactive Care Periods */}
              {(showFilter === 'All' || showFilter === 'Inactive') && (
                <section className="space-y-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Inactive Care Periods ({inactivePeriods.length})
                  </h3>
                  <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-100 text-[11px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <tr>
                          <th className="py-2.5 px-4">Start Date</th>
                          <th className="py-2.5 px-4">End Date</th>
                          <th className="py-2.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {inactivePeriods.length === 0 ? (
                          <tr><td colSpan={3} className="py-6 text-center text-slate-400">No Inactive Care Periods</td></tr>
                        ) : (
                          inactivePeriods.map((cp) => (
                            <tr key={cp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                              <td className="py-2.5 px-4">{fmtMDDYYYY(cp.startDate)}</td>
                              <td className="py-2.5 px-4">{fmtMDDYYYY(cp.endDate)}</td>
                              <td className="py-2.5 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(cp.id, 'active')}
                                  className="font-bold text-emerald-700 hover:underline cursor-pointer"
                                >
                                  Reactivate
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-700 dark:bg-slate-800/70 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-xl border border-slate-300 bg-white px-5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
          </>
        )}
      </div>

      {/* Edit Care Period Sub-modal */}
      {editingPeriod && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between bg-rose-700 px-4 py-3 text-white">
              <h3 className="text-sm font-black">Edit Care Period</h3>
              <button type="button" onClick={() => setEditingPeriod(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold">Start Date</label>
                <input type="date" required value={editingPeriod.startDate} onChange={(e) => setEditingPeriod({ ...editingPeriod, startDate: e.target.value })} className="h-9 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block font-bold">End Date</label>
                <input type="date" required value={editingPeriod.endDate} onChange={(e) => setEditingPeriod({ ...editingPeriod, endDate: e.target.value })} className="h-9 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="submit" className="h-8 rounded-lg bg-rose-700 px-4 font-bold text-white cursor-pointer">Save</button>
                <button type="button" onClick={() => setEditingPeriod(null)} className="h-8 rounded-lg border border-slate-300 px-3 font-bold cursor-pointer">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};

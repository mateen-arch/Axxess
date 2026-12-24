import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  Save,
} from 'lucide-react';
import { api } from '../../services/api';

interface HomeCareVisitLogModalProps {
  client: any;
  onClose: () => void;
  onSaved?: () => void;
}

interface VisitLogRow {
  id: string;
  source: 'visit' | 'task';
  task: string;
  eventDate: string;
  assignedTo: string;
  status: string;
  visitStartDate: string;
  timeIn: string;
  visitEndDate: string;
  timeOut: string;
  travelTime: string;
  dirty?: boolean;
  original?: any;
}

const STATUS_OPTIONS = [
  'Scheduled',
  'Not Yet Started',
  'Not Yet Due',
  'In Progress',
  'Completed',
  'Submitted With Signature',
  'Missed',
  'Returned',
  'No Access',
  'Cancelled',
];

const toIsoDate = (raw?: unknown): string => {
  if (!raw) return '';
  const s = String(raw).trim();
  const iso = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (us) return `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`;
  return '';
};

const fmtMMDDYYYY = (raw?: string): string => {
  const iso = toIsoDate(raw);
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${m}/${d}/${y}`;
};

const toTimeInput = (raw?: unknown): string => {
  if (!raw) return '';
  const s = String(raw).trim();
  const h24 = s.match(/^(\d{1,2}):(\d{2})/);
  if (h24 && !/am|pm/i.test(s)) {
    return `${h24[1].padStart(2, '0')}:${h24[2]}`;
  }
  const h12 = s.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (h12) {
    let hh = Number(h12[1]);
    const mm = h12[2];
    const ap = h12[3].toUpperCase();
    if (ap === 'PM' && hh < 12) hh += 12;
    if (ap === 'AM' && hh === 12) hh = 0;
    return `${String(hh).padStart(2, '0')}:${mm}`;
  }
  return '';
};

const normalizeStatus = (raw?: string): string => {
  const s = String(raw || '').trim();
  if (!s) return 'Scheduled';
  const match = STATUS_OPTIONS.find((opt) => opt.toLowerCase() === s.toLowerCase());
  if (match) return match;
  if (s.toLowerCase().includes('complete')) return 'Completed';
  if (s.toLowerCase().includes('progress')) return 'In Progress';
  if (s.toLowerCase().includes('miss')) return 'Missed';
  if (s.toLowerCase().includes('cancel')) return 'Cancelled';
  if (s.toLowerCase().includes('sched')) return 'Scheduled';
  return s;
};

export const HomeCareVisitLogModal: React.FC<HomeCareVisitLogModalProps> = ({
  client,
  onClose,
  onSaved,
}) => {
  const clientName = client
    ? `${client.lastName || ''}, ${client.firstName || ''}`.replace(/^,\s*/, '') || client.name || 'Client'
    : 'Client';

  const [rows, setRows] = useState<VisitLogRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  const [filterText, setFilterText] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const loadVisits = useCallback(async () => {
    if (!client?.id) {
      setRows([]);
      return;
    }
    setLoading(true);
    try {
      const [visitsRes, tasksRes] = await Promise.allSettled([
        api.getScheduleVisits(),
        api.getPatientTasks(String(client.id)),
      ]);

      const merged: VisitLogRow[] = [];
      const seenKeys = new Set<string>();
      const clientIdStr = String(client.id);
      const clientMrnStr = String(client.mrn || '');
      const fullNameLower = `${client.firstName || ''} ${client.lastName || ''}`.trim().toLowerCase();
      const revNameLower = `${client.lastName || ''}, ${client.firstName || ''}`.trim().toLowerCase();

      if (visitsRes.status === 'fulfilled' && Array.isArray(visitsRes.value)) {
        visitsRes.value.forEach((v: any) => {
          const vPatId = String(v.patientId || v.clientId || '');
          const vMrn = String(v.patientMrn || v.mrn || '');
          const vPatName = String(v.patientName || v.clientName || '').trim().toLowerCase();
          const belongs =
            (vPatId && vPatId === clientIdStr) ||
            (clientMrnStr && vMrn && vMrn === clientMrnStr) ||
            (fullNameLower && vPatName === fullNameLower) ||
            (revNameLower && vPatName === revNameLower);
          if (!belongs) return;

          const eventDate = toIsoDate(v.scheduledDate || v.date || v.visitDate || v.startDate);
          const taskName = String(v.task || v.visitType || v.type || 'Visit');
          const key = `visit-${v.id}`;
          seenKeys.add(`${taskName.toLowerCase()}|${eventDate}`);
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            merged.push({
              id: String(v.id),
              source: 'visit',
              task: taskName,
              eventDate,
              assignedTo: String(v.clinicianName || v.assignedTo || v.employee || 'Unassigned'),
              status: normalizeStatus(v.status),
              visitStartDate: toIsoDate(v.visitStartDate || v.actualStartDate || eventDate),
              timeIn: toTimeInput(v.timeIn || v.actualTimeIn || v.startTime),
              visitEndDate: toIsoDate(v.visitEndDate || v.actualEndDate || eventDate),
              timeOut: toTimeInput(v.timeOut || v.actualTimeOut || v.endTime),
              travelTime: v.travelTime != null ? String(v.travelTime) : '',
              dirty: false,
              original: v,
            });
          }
        });
      }

      if (tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value)) {
        tasksRes.value.forEach((t: any) => {
          const eventDate = toIsoDate(t.scheduleStart || t.scheduledDate || t.date);
          const taskName = String(t.task || t.taskName || 'Task');
          const dedupKey = `${taskName.toLowerCase()}|${eventDate}`;
          if (seenKeys.has(dedupKey)) return;
          seenKeys.add(dedupKey);
          merged.push({
            id: String(t.id),
            source: 'task',
            task: taskName,
            eventDate,
            assignedTo: String(t.assignedTo || t.clinicianName || 'Unassigned'),
            status: normalizeStatus(t.status),
            visitStartDate: toIsoDate(t.visitStartDate || eventDate),
            timeIn: toTimeInput(t.timeIn || t.startTime),
            visitEndDate: toIsoDate(t.visitEndDate || t.scheduleEnd || eventDate),
            timeOut: toTimeInput(t.timeOut || t.endTime),
            travelTime: t.travelTime != null ? String(t.travelTime) : '',
            dirty: false,
            original: t,
          });
        });
      }

      merged.sort((a, b) => (b.eventDate || '').localeCompare(a.eventDate || ''));
      setRows(merged);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to load visit log.');
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void loadVisits();
  }, [loadVisits]);

  const updateRow = (id: string, source: 'visit' | 'task', field: keyof VisitLogRow, value: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.id === id && row.source === source ? { ...row, [field]: value, dirty: true } : row
      )
    );
  };

  const filteredRows = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return rows.filter((row) => {
      if (dateStart && row.eventDate && row.eventDate < dateStart) return false;
      if (dateEnd && row.eventDate && row.eventDate > dateEnd) return false;
      if (q) {
        const hay = `${row.task} ${row.assignedTo} ${row.status} ${row.eventDate}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, dateStart, dateEnd, filterText]);

  const dirtyCount = useMemo(() => rows.filter((r) => r.dirty).length, [rows]);

  const handleSave = async () => {
    const changed = rows.filter((r) => r.dirty);
    if (changed.length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    let savedOk = 0;
    let failed = 0;
    try {
      await Promise.all(
        changed.map(async (row) => {
          try {
            if (row.source === 'visit') {
              await api.updateScheduleVisit(row.id, {
                ...row.original,
                status: row.status,
                visitStartDate: row.visitStartDate,
                timeIn: row.timeIn,
                visitEndDate: row.visitEndDate,
                timeOut: row.timeOut,
                travelTime: row.travelTime ? Number(row.travelTime) : 0,
              });
            } else {
              await api.updatePatientTask(String(client.id), row.id, {
                ...row.original,
                status: row.status,
                scheduleStart: row.visitStartDate || row.eventDate,
                scheduleEnd: row.visitEndDate || row.eventDate,
                timeIn: row.timeIn,
                timeOut: row.timeOut,
                travelTime: row.travelTime ? Number(row.travelTime) : 0,
              });
            }
            savedOk += 1;
          } catch {
            failed += 1;
          }
        })
      );
      if (failed > 0) {
        showToast('error', `Saved ${savedOk} record(s), ${failed} failed.`);
      } else {
        showToast('success', `Saved ${savedOk} visit log record(s).`);
        setRows((prev) => prev.map((r) => ({ ...r, dirty: false })));
        onSaved?.();
        setTimeout(() => onClose(), 500);
      }
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex flex-col w-full max-w-[96vw] xl:max-w-[1360px] max-h-[90vh] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-rose-700 to-rose-800 text-white shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-black tracking-wide truncate">
              Visit Log — {clientName}
            </h2>
            <p className="text-[11px] text-rose-100/90">
              Update visit statuses, actual start/end dates, time in/out, and travel duration.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadVisits()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-lg hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div
            className={`mx-5 mt-3 px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Filters */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex flex-wrap items-end gap-3 shrink-0">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Date Range: Start
            </label>
            <input
              type="date"
              value={dateStart}
              onChange={(e) => setDateStart(e.target.value)}
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Date Range: End
            </label>
            <input
              type="date"
              value={dateEnd}
              onChange={(e) => setDateEnd(e.target.value)}
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1 flex-1 min-w-[200px] max-w-sm">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Filter by Text
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Start Typing"
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
          <div className="ml-auto text-[11px] font-semibold text-slate-500 self-center">
            {filteredRows.length} visit{filteredRows.length === 1 ? '' : 's'}
            {dirtyCount > 0 && (
              <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                {dirtyCount} unsaved
              </span>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto min-h-[240px]">
          <table className="w-full text-left border-collapse min-w-[1080px]">
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
              <tr className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <th className="px-3 py-2.5">Task</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Event Date</th>
                <th className="px-3 py-2.5">Assigned To</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Visit Start Date</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Time In</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Visit End Date</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Time Out</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Travel Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-400">
                    Loading visit log...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-400">
                    No visits found for {clientName}.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const statusOpts = STATUS_OPTIONS.includes(row.status)
                    ? STATUS_OPTIONS
                    : [row.status, ...STATUS_OPTIONS];
                  return (
                    <tr
                      key={`${row.source}-${row.id}`}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                        row.dirty ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''
                      }`}
                    >
                      <td className="px-3 py-2 font-semibold text-slate-800 dark:text-slate-100">
                        {row.task}
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {fmtMMDDYYYY(row.eventDate)}
                      </td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {row.assignedTo}
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={row.status}
                          onChange={(e) => updateRow(row.id, row.source, 'status', e.target.value)}
                          className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 min-w-[140px]"
                        >
                          {statusOpts.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="date"
                          value={row.visitStartDate}
                          onChange={(e) => updateRow(row.id, row.source, 'visitStartDate', e.target.value)}
                          className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="time"
                          value={row.timeIn}
                          onChange={(e) => updateRow(row.id, row.source, 'timeIn', e.target.value)}
                          className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="date"
                          value={row.visitEndDate}
                          onChange={(e) => updateRow(row.id, row.source, 'visitEndDate', e.target.value)}
                          className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="time"
                          value={row.timeOut}
                          onChange={(e) => updateRow(row.id, row.source, 'timeOut', e.target.value)}
                          className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            value={row.travelTime}
                            onChange={(e) => updateRow(row.id, row.source, 'travelTime', e.target.value)}
                            placeholder="0"
                            className="h-8 w-16 px-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                          />
                          <span className="text-[11px] font-semibold text-slate-500">mins</span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl bg-rose-700 hover:bg-rose-800 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

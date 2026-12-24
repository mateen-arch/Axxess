import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Minus,
  Maximize2,
  Minimize2,
  RefreshCw,
  Trash2,
  Repeat2,
  AlertTriangle,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { api } from '../../services/api';
import { useHealthcare } from '../../context/HealthcareContext';

interface HomeCareTaskManagerModalProps {
  client: any;
  onClose: () => void;
  onTasksChanged?: () => void;
}

interface TaskRow {
  id: string;
  source: 'visit' | 'task';
  rawId: string;
  task: string;
  dateIso: string;
  dateDisplay: string;
  day: string;
  time: string;
  status: string;
  employee: string;
}

const CONFLICT_FILTERS = [
  'Time Overlap',
  'Overtime Warning',
  'Credential Mismatch',
  'Outside Service Area',
  'Inactive Employee',
];

const TRACKING_TYPES = [
  'Missed Visit - Client Refused',
  'Missed Visit - Hospitalized',
  'Missed Visit - Not Home',
  'Missed Visit - Clinician Unavailable',
  'Missed Visit - Weather / Emergency',
  'Other',
];

const MISSED_REASONS = [
  'Client hospitalized',
  'Client refused visit',
  'Client not home',
  'Client requested reschedule',
  'Employee illness / emergency',
  'Scheduling conflict',
  'Weather / safety hazard',
  'Physician hold',
  'Other',
];

const fmtMMDDYYYY = (iso: string) => {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[2]}/${m[3]}/${m[1]}` : iso || '—';
};

const getDayName = (iso: string) => {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '—';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-US', { weekday: 'long' });
};

export const HomeCareTaskManagerModal: React.FC<HomeCareTaskManagerModalProps> = ({
  client,
  onClose,
  onTasksChanged,
}) => {
  const { clinicians } = useHealthcare();
  const clientName = client ? `${client.lastName || ''}, ${client.firstName || ''}`.replace(/^,\s*/, '') || 'Client' : 'Client';

  const [maximized, setMaximized] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tasks, setTasks] = useState<TaskRow[]>([]);

  // Filters
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  const [searchText, setSearchText] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Popups
  const [showReassign, setShowReassign] = useState(false);
  const [conflictFilters, setConflictFilters] = useState<string[]>([]);
  const [newEmployee, setNewEmployee] = useState('');
  const [reassignReason, setReassignReason] = useState('');
  const [reassignSaving, setReassignSaving] = useState(false);

  const [showMissed, setShowMissed] = useState(false);
  const [orderGenerated, setOrderGenerated] = useState('');
  const [physicianNotified, setPhysicianNotified] = useState('');
  const [trackingType, setTrackingType] = useState('');
  const [missedReason, setMissedReason] = useState('');
  const [missedComments, setMissedComments] = useState('');
  const [att1, setAtt1] = useState<File | null>(null);
  const [att2, setAtt2] = useState<File | null>(null);
  const [att3, setAtt3] = useState<File | null>(null);
  const [signature, setSignature] = useState('');
  const [signatureDate, setSignatureDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [missedSaving, setMissedSaving] = useState(false);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3200);
  };

  const loadTasks = useCallback(async () => {
    if (!client?.id) {
      setTasks([]);
      return;
    }
    setLoading(true);
    try {
      const [visitsRes, ptTasksRes] = await Promise.allSettled([
        api.getScheduleVisits(),
        api.getPatientTasks(String(client.id)),
      ]);
      const combined: TaskRow[] = [];
      const cid = String(client.id);
      const mrn = String(client.mrn || '').trim();
      const lname = String(client.lastName || '').trim().toLowerCase();
      const fname = String(client.firstName || '').trim().toLowerCase();

      if (visitsRes.status === 'fulfilled' && Array.isArray(visitsRes.value)) {
        visitsRes.value.forEach((v: any) => {
          const pName = String(v.patientName || '').toLowerCase();
          const matchesClient =
            String(v.patientId || '') === cid ||
            (mrn && String(v.mrn || '') === mrn) ||
            (lname && fname && pName.includes(lname) && pName.includes(fname));
          if (!matchesClient) return;
          const iso = String(v.scheduledDate || v.rawDate || '').slice(0, 10);
          combined.push({
            id: `visit-${v.id}`,
            source: 'visit',
            rawId: String(v.id),
            task: v.visitType || v.task || 'Home Care Visit',
            dateIso: iso,
            dateDisplay: fmtMMDDYYYY(iso),
            day: getDayName(iso),
            time: v.timeSlot || (v.visitTimeIn ? `${v.visitTimeIn}${v.visitTimeOut ? ` - ${v.visitTimeOut}` : ''}` : 'N/A'),
            status: v.status || 'Scheduled',
            employee: v.employeeName || v.clinicianName || 'Unassigned',
          });
        });
      }

      if (ptTasksRes.status === 'fulfilled' && Array.isArray(ptTasksRes.value)) {
        ptTasksRes.value.forEach((t: any) => {
          const iso = String(t.scheduleStart || t.scheduleEnd || '').slice(0, 10);
          combined.push({
            id: `task-${t.id}`,
            source: 'task',
            rawId: String(t.id),
            task: t.task || t.taskName || 'Client Task',
            dateIso: iso,
            dateDisplay: fmtMMDDYYYY(iso),
            day: getDayName(iso),
            time: t.timeSlot || 'N/A',
            status: t.status || 'Not Started',
            employee: t.assignedTo || client.assignedNurseName || 'Unassigned',
          });
        });
      }

      combined.sort((a, b) => (b.dateIso || '').localeCompare(a.dateIso || ''));
      setTasks(combined);
    } catch (err) {
      console.error('Failed to load client tasks:', err);
      showToast('error', 'Failed to load client tasks.');
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const filteredTasks = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return tasks.filter((t) => {
      if (dateStart && (!t.dateIso || t.dateIso < dateStart)) return false;
      if (dateEnd && (!t.dateIso || t.dateIso > dateEnd)) return false;
      if (q) {
        return (
          t.task.toLowerCase().includes(q) ||
          t.status.toLowerCase().includes(q) ||
          t.employee.toLowerCase().includes(q) ||
          t.day.toLowerCase().includes(q) ||
          t.dateDisplay.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tasks, dateStart, dateEnd, searchText]);

  const selectedTasks = useMemo(
    () => filteredTasks.filter((t) => selectedIds.has(t.id)),
    [filteredTasks, selectedIds]
  );

  const toggleAll = () => {
    if (selectedIds.size === filteredTasks.length && filteredTasks.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredTasks.map((t) => t.id)));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteSelected = async () => {
    if (selectedTasks.length === 0) {
      showToast('error', 'Select at least one task to delete.');
      return;
    }
    if (!window.confirm(`Delete ${selectedTasks.length} selected task(s) for ${clientName}?`)) return;
    await Promise.allSettled(
      selectedTasks.map((t) =>
        t.source === 'visit' ? api.deleteScheduleVisit(t.rawId) : Promise.resolve()
      )
    );
    const removed = new Set(selectedTasks.map((t) => t.id));
    setTasks((prev) => prev.filter((t) => !removed.has(t.id)));
    setSelectedIds(new Set());
    showToast('success', `Deleted ${selectedTasks.length} task(s).`);
    onTasksChanged?.();
  };

  const handleBulkReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmployee) {
      showToast('error', 'Select a new User/Employee.');
      return;
    }
    setReassignSaving(true);
    try {
      const empObj = (clinicians || []).find((c: any) => String(c.name) === newEmployee);
      await Promise.allSettled(
        selectedTasks.map((t) =>
          t.source === 'visit'
            ? api.updateScheduleVisit(t.rawId, {
                employeeId: empObj?.id,
                employeeName: newEmployee,
              })
            : api.updatePatientTask(String(client.id), t.rawId, { assignedTo: newEmployee })
        )
      );
      setTasks((prev) =>
        prev.map((t) => (selectedIds.has(t.id) ? { ...t, employee: newEmployee } : t))
      );
      showToast('success', `Reassigned ${selectedTasks.length} task(s) to ${newEmployee}.`);
      setShowReassign(false);
      setNewEmployee('');
      setReassignReason('');
      setConflictFilters([]);
      setSelectedIds(new Set());
      onTasksChanged?.();
    } finally {
      setReassignSaving(false);
    }
  };

  const handleSubmitMissedVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingType || !missedReason || !signature.trim() || !signatureDate) {
      showToast('error', 'Please complete all required fields marked with *.');
      return;
    }
    setMissedSaving(true);
    try {
      const target = selectedTasks[0];
      if (target) {
        if (target.source === 'visit') {
          await api.updateScheduleVisit(target.rawId, {
            status: 'missed',
            clinicalNotes: `Missed Visit (${trackingType}) — ${missedReason}. ${missedComments}`.trim(),
          });
        } else {
          await api.updatePatientTask(String(client.id), target.rawId, {
            status: 'Missed',
            comments: `${trackingType} - ${missedReason}. ${missedComments}`.trim(),
          });
        }
        setTasks((prev) =>
          prev.map((t) => (t.id === target.id ? { ...t, status: 'Missed' } : t))
        );
      }
      showToast('success', `Missed Visit Form submitted for ${clientName}.`);
      setShowMissed(false);
      setOrderGenerated('');
      setPhysicianNotified('');
      setTrackingType('');
      setMissedReason('');
      setMissedComments('');
      setAtt1(null);
      setAtt2(null);
      setAtt3(null);
      setSignature('');
      onTasksChanged?.();
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to submit missed visit form.');
    } finally {
      setMissedSaving(false);
    }
  };

  const firstSelected = selectedTasks[0];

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
          maximized ? 'h-[98vh] w-[98vw]' : minimized ? 'h-auto w-full max-w-md' : 'h-[88vh] w-full max-w-6xl'
        }`}
      >
        {/* Title bar */}
        <div className="flex items-center justify-between bg-gradient-to-r from-rose-700 to-rose-800 px-5 py-3 text-white shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-black truncate">Task Manager — {clientName}</h2>
            <p className="text-[11px] text-rose-100">MRN: {client?.mrn || '—'}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadTasks()}
              title="Refresh"
              className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold hover:bg-white/25 inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button type="button" onClick={() => setMinimized((m) => !m)} title="Minimize" className="rounded p-1 hover:bg-white/20 cursor-pointer">
              <Minus className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => { setMinimized(false); setMaximized((m) => !m); }} title="Maximize" className="rounded p-1 hover:bg-white/20 cursor-pointer">
              {maximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button type="button" onClick={onClose} title="Close" className="rounded p-1 hover:bg-white/20 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!minimized && (
          <>
            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs dark:border-slate-700 dark:bg-slate-800/60 shrink-0">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Date Range: Start</label>
                <input
                  type="date"
                  value={dateStart}
                  onChange={(e) => setDateStart(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Date Range: End</label>
                <input
                  type="date"
                  value={dateEnd}
                  onChange={(e) => setDateEnd(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Filter by Text</label>
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Start Typing"
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-auto">
              <table className="w-full min-w-[760px] text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <tr>
                    <th className="py-2.5 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={filteredTasks.length > 0 && selectedIds.size === filteredTasks.length}
                        onChange={toggleAll}
                        className="accent-rose-600"
                      />
                    </th>
                    <th className="py-2.5 px-3">Task/Document</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Day</th>
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr><td colSpan={8} className="py-12 text-center text-slate-400">Loading tasks for {clientName}...</td></tr>
                  ) : filteredTasks.length === 0 ? (
                    <tr><td colSpan={8} className="py-12 text-center text-slate-400">No tasks found for {clientName}.</td></tr>
                  ) : (
                    filteredTasks.map((t) => (
                      <tr key={t.id} className={selectedIds.has(t.id) ? 'bg-rose-50/50 dark:bg-rose-950/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}>
                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(t.id)}
                            onChange={() => toggleRow(t.id)}
                            className="accent-rose-600"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{t.task}</td>
                        <td className="py-2.5 px-3">{t.dateDisplay}</td>
                        <td className="py-2.5 px-3">{t.day}</td>
                        <td className="py-2.5 px-3">{t.time}</td>
                        <td className="py-2.5 px-3">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {t.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">{t.employee}</td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedIds(new Set([t.id]));
                              setShowMissed(true);
                            }}
                            className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                          >
                            Missed Visit
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs dark:border-slate-700 dark:bg-slate-800/70 shrink-0">
              <div className="font-semibold text-slate-500">
                {selectedIds.size} of {filteredTasks.length} selected
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedIds.size === 0) {
                      showToast('error', 'Select at least one task to reassign.');
                      return;
                    }
                    setShowReassign(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-4 font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Repeat2 className="w-3.5 h-3.5" /> Reassign
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedIds.size === 0) {
                      showToast('error', 'Select a visit/task first.');
                      return;
                    }
                    setShowMissed(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 px-4 font-bold text-white hover:bg-rose-800 cursor-pointer"
                >
                  Missed Visit Form
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* BULK REASSIGN TASK POPUP */}
      {showReassign && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between bg-rose-700 px-5 py-3 text-white">
              <h3 className="text-sm font-black">Bulk Reassign Task</h3>
              <button type="button" onClick={() => setShowReassign(false)} className="rounded p-1 hover:bg-white/20 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleBulkReassign} className="p-5 space-y-4 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                  New User/Employee: Conflict Filter
                </label>
                <div className="flex flex-wrap gap-1.5 mb-1.5">
                  {conflictFilters.map((cf) => (
                    <span key={cf} className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                      {cf}
                      <button type="button" onClick={() => setConflictFilters((p) => p.filter((x) => x !== cf))}><X className="w-3 h-3" /></button>
                    </span>
                  ))}
                  {conflictFilters.length > 0 && (
                    <button type="button" onClick={() => setConflictFilters([])} className="text-[11px] font-bold text-slate-500 underline">
                      Clear all
                    </button>
                  )}
                </div>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value && !conflictFilters.includes(e.target.value)) {
                      setConflictFilters((p) => [...p, e.target.value]);
                    }
                  }}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">+ Add conflict filter...</option>
                  {CONFLICT_FILTERS.map((cf) => <option key={cf} value={cf}>{cf}</option>)}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                  New User/Employee <span className="text-rose-600">*</span>
                </label>
                <div className="flex gap-2">
                  <select
                    required
                    value={newEmployee}
                    onChange={(e) => setNewEmployee(e.target.value)}
                    className="h-9 flex-1 rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">Select New User/Employee</option>
                    {(clinicians || []).map((c: any) => (
                      <option key={c.id} value={c.name}>{c.name}{c.credentials ? ` (${c.credentials})` : ''}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const suggested = (clinicians || [])[0];
                      if (suggested) {
                        setNewEmployee(suggested.name);
                        showToast('success', `Suggested best match: ${suggested.name}`);
                      } else {
                        showToast('error', 'No employees available.');
                      }
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 font-bold text-rose-700 hover:bg-rose-100 whitespace-nowrap cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> Find a Match
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Reason</label>
                <select
                  value={reassignReason}
                  onChange={(e) => setReassignReason(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">Select Type</option>
                  <option value="Employee">Employee</option>
                  <option value="Client">Client</option>
                  <option value="Office">Office</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                <button type="submit" disabled={reassignSaving} className="h-9 rounded-xl bg-rose-700 px-5 font-bold text-white hover:bg-rose-800 cursor-pointer">
                  {reassignSaving ? 'Saving...' : 'Save'}
                </button>
                <button type="button" onClick={() => setShowReassign(false)} className="h-9 rounded-xl border border-slate-300 px-4 font-bold cursor-pointer">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MISSED VISIT POPUP */}
      {showMissed && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between bg-rose-700 px-5 py-3 text-white shrink-0">
              <h3 className="text-sm font-black">Missed Visit</h3>
              <button type="button" onClick={() => setShowMissed(false)} className="rounded p-1 hover:bg-white/20 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitMissedVisit} className="p-5 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <div><div className="text-[10px] font-bold uppercase text-slate-400">Clients</div><div className="font-bold">{clientName}</div></div>
                <div><div className="text-[10px] font-bold uppercase text-slate-400">Type of Visits</div><div className="font-bold">{firstSelected?.task || '—'}</div></div>
                <div><div className="text-[10px] font-bold uppercase text-slate-400">Date of Visits</div><div className="font-bold">{firstSelected?.dateDisplay || '—'}</div></div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold">Order Generated</label>
                  <select value={orderGenerated} onChange={(e) => setOrderGenerated(e.target.value)} className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800">
                    <option value=""></option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Physician Office Notified</label>
                  <select value={physicianNotified} onChange={(e) => setPhysicianNotified(e.target.value)} className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800">
                    <option value=""></option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Tracking Type <span className="text-rose-600">*</span></label>
                  <select required value={trackingType} onChange={(e) => setTrackingType(e.target.value)} className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800">
                    <option value="">-- Select Tracking Type --</option>
                    {TRACKING_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Reason <span className="text-rose-600">*</span></label>
                  <select required value={missedReason} onChange={(e) => setMissedReason(e.target.value)} className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800">
                    <option value="">-- Select Reason --</option>
                    {MISSED_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold">Comments</label>
                <textarea rows={3} value={missedComments} onChange={(e) => setMissedComments(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white p-2.5 resize-y dark:border-slate-700 dark:bg-slate-800" />
              </div>

              <div className="space-y-2">
                <div className="font-bold text-slate-700 dark:text-slate-300">Attachments</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input type="file" onChange={(e) => setAtt1(e.target.files?.[0] || null)} className="text-[11px]" />
                  <input type="file" onChange={(e) => setAtt2(e.target.files?.[0] || null)} className="text-[11px]" />
                  <input type="file" onChange={(e) => setAtt3(e.target.files?.[0] || null)} className="text-[11px]" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-200 pt-3 dark:border-slate-700">
                <div>
                  <label className="mb-1 block font-bold">Signature <span className="text-rose-600">*</span></label>
                  <input type="text" required value={signature} onChange={(e) => setSignature(e.target.value)} placeholder="Type full name to sign" className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Signature Date <span className="text-rose-600">*</span></label>
                  <input type="date" required value={signatureDate} onChange={(e) => setSignatureDate(e.target.value)} className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                <button type="submit" disabled={missedSaving} className="h-9 rounded-xl bg-rose-700 px-5 font-bold text-white hover:bg-rose-800 cursor-pointer">
                  {missedSaving ? 'Submitting...' : 'Submit'}
                </button>
                <button type="button" onClick={() => setShowMissed(false)} className="h-9 rounded-xl border border-slate-300 px-4 font-bold cursor-pointer">
                  Close
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};

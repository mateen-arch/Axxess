import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Pencil, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';
import { api } from '../../services/api';

const toDateInput = (value: unknown) => {
  const raw = String(value || '').trim();
  const iso = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const us = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return us ? `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}` : '';
};

export const HomeCareEvvLegacyVisitMaintenancePage: React.FC = () => {
  const [visits, setVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [editing, setEditing] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const loadVisits = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.getScheduleVisits();
      setVisits(Array.isArray(result) ? result : []);
    } catch (error) {
      console.error('Failed to load legacy Home Care visits:', error);
      setVisits([]);
      setMessage('Could not load visit records. Refresh to try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadVisits(); }, [loadVisits]);

  const homeCareVisits = useMemo(() => visits.filter((visit) => {
    const line = String(visit.serviceLine || '').toLowerCase().replace(/[-\s]/g, '_');
    return !line || line.includes('home_care');
  }), [visits]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return homeCareVisits.filter((visit) => {
      const haystack = [visit.patientName, visit.patientMrn, visit.visitType, visit.employeeName, visit.evvStatus, visit.status]
        .filter(Boolean).join(' ').toLowerCase();
      const evv = String(visit.evvStatus || 'pending').toLowerCase();
      return (!q || haystack.includes(q)) && (statusFilter === 'All' || evv === statusFilter.toLowerCase());
    }).sort((a, b) => toDateInput(b.date || b.scheduledDate || b.scheduledStart).localeCompare(toDateInput(a.date || a.scheduledDate || a.scheduledStart)));
  }, [homeCareVisits, query, statusFilter]);

  const saveVisit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await api.updateScheduleVisit(editing.id, {
        date: editing.date,
        timeSlot: editing.timeSlot,
        status: editing.status,
        evvStatus: editing.evvStatus,
        notes: editing.notes,
      });
      setEditing(null);
      setMessage('Legacy visit record updated.');
      await loadVisits();
    } catch (error: any) {
      setMessage(error?.message || 'Could not update this visit.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="homecare-legacy-evv-page space-y-5 pb-12">
      {message && <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">{message}<button className="ml-3 font-bold text-rose-700" onClick={() => setMessage('')}>Dismiss</button></div>}

      <section className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600"><CalendarClock size={20} /></div>
            <div>
              <h1 className="text-lg font-black text-slate-950 dark:text-white">EVV Legacy Visit Maintenance Center</h1>
              <p className="text-xs text-slate-500">Review and correct historical Home Care visit and verification records.</p>
            </div>
          </div>
          <button type="button" onClick={() => void loadVisits()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:border-rose-300">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-pearl-200/90 bg-white p-4 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_220px]">
          <label className="relative block">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search client, MRN, visit, or clinician" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs" />
          </label>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
            <option value="All">All EVV statuses</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
            <option value="ignored">Ignored</option>
          </select>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-pearl-200/90 bg-white shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead><tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-600"><th className="px-4 py-3">Visit date</th><th className="px-4 py-3">Client</th><th className="px-4 py-3">Visit / task</th><th className="px-4 py-3">Clinician</th><th className="px-4 py-3">Time</th><th className="px-4 py-3">EVV status</th><th className="px-4 py-3">Visit status</th><th className="px-4 py-3">Action</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={8} className="py-12 text-center text-slate-400">Loading Home Care visit records…</td></tr>
                : filtered.length === 0 ? <tr><td colSpan={8} className="py-12 text-center text-slate-400">No Home Care visit records match these filters.</td></tr>
                  : filtered.map((visit) => <tr key={visit.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">{toDateInput(visit.date || visit.scheduledDate || visit.scheduledStart) || '—'}</td>
                    <td className="px-4 py-3 font-semibold">{visit.patientName || '—'}{visit.patientMrn && <span className="ml-1 text-slate-400">({visit.patientMrn})</span>}</td>
                    <td className="px-4 py-3">{visit.visitType || 'Home Care Visit'}</td>
                    <td className="px-4 py-3">{visit.employeeName || 'Unassigned'}</td>
                    <td className="px-4 py-3">{visit.timeSlot || '—'}</td>
                    <td className="px-4 py-3"><span className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2 py-1 capitalize"><ShieldCheck size={12} />{visit.evvStatus || 'pending'}</span></td>
                    <td className="px-4 py-3">{visit.status || 'Scheduled'}</td>
                    <td className="px-4 py-3"><button type="button" onClick={() => setEditing({ id: visit.id, date: toDateInput(visit.date || visit.scheduledDate || visit.scheduledStart), timeSlot: visit.timeSlot || '', status: visit.status || 'Scheduled', evvStatus: visit.evvStatus || 'pending', notes: visit.notes || '' })} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold hover:border-rose-300"><Pencil size={12} /> Edit</button></td>
                  </tr>)}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">{filtered.length} of {homeCareVisits.length} Home Care visits</div>
      </section>

      {editing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
        <form onSubmit={saveVisit} className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
          <div className="flex items-center justify-between"><div><h2 className="text-base font-black">Maintain legacy visit</h2><p className="text-xs text-slate-500">Updates are saved to the Home Care visit record.</p></div><button type="button" onClick={() => setEditing(null)} aria-label="Close"><X size={18} /></button></div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold">Visit date<input required type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal" /></label>
            <label className="space-y-1 text-xs font-semibold">Time<input value={editing.timeSlot} onChange={(e) => setEditing({ ...editing, timeSlot: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal" /></label>
            <label className="space-y-1 text-xs font-semibold">Visit status<select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal">{['Scheduled', 'Completed', 'Missed', 'Cancelled', 'Returned'].map((v) => <option key={v}>{v}</option>)}</select></label>
            <label className="space-y-1 text-xs font-semibold">EVV status<select value={editing.evvStatus} onChange={(e) => setEditing({ ...editing, evvStatus: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal">{['pending', 'verified', 'rejected', 'ignored'].map((v) => <option key={v}>{v}</option>)}</select></label>
          </div>
          <label className="block space-y-1 text-xs font-semibold">Maintenance notes<textarea value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} rows={3} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal" /></label>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Cancel</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white"><CheckCircle2 size={14} />{saving ? 'Saving…' : 'Save visit'}</button></div>
        </form>
      </div>}
    </div>
  );
};

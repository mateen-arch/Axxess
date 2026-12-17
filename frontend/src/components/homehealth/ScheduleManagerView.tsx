import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Calendar, ExternalLink, Printer, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import { useHealthcare } from '../../context/HealthcareContext';

interface ScheduleManagerViewProps {
  onBack?: () => void;
  onNavigateToChart?: (patientId: string) => void;
}

export const ScheduleManagerView: React.FC<ScheduleManagerViewProps> = ({ onBack, onNavigateToChart }) => {
  const { patients, setHomeHealthTab } = useHealthcare();
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [visits, setVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [missedOnly, setMissedOnly] = useState(false);
  const selectedPatient = patients.find((patient: any) => patient.id === selectedPatientId) || null;

  useEffect(() => {
    setSelectedPatientId((current) => patients.some((patient: any) => patient.id === current) ? current : (patients[0]?.id || ''));
  }, [patients]);

  const loadSchedule = useCallback(async () => {
    if (!selectedPatient) { setVisits([]); return; }
    setLoading(true);
    setError('');
    try {
      const result = await api.getScheduleCenterData(selectedPatient.mrn || selectedPatient.id);
      setVisits(Array.isArray(result?.visits) ? result.visits : []);
    } catch (err: any) {
      setVisits([]);
      setError(err?.message || 'Could not load this patient’s schedule.');
    } finally { setLoading(false); }
  }, [selectedPatient]);

  useEffect(() => { void loadSchedule(); }, [loadSchedule]);

  const shownVisits = useMemo(() => visits.filter((visit) => !missedOnly || String(visit.status || '').toLowerCase().includes('missed')), [visits, missedOnly]);
  const patientName = selectedPatient ? `${selectedPatient.firstName || ''} ${selectedPatient.lastName || ''}`.trim() : '';

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-pearl-100 dark:bg-charcoal-900">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-pearl-200 bg-white/90 px-4 py-3 dark:border-charcoal-700 dark:bg-charcoal-900/90 sm:px-6">
        <div className="flex min-w-0 items-center gap-3"><button type="button" onClick={onBack} aria-label="Back" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-600 shadow-2xs transition hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300 cursor-pointer"><ArrowLeft size={15} /></button><div className="min-w-0"><div className="flex items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">CareOrbit Home Health</span><span className="text-slate-300 dark:text-charcoal-600 font-light">/</span><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Schedule</span><span className="text-slate-300 dark:text-charcoal-600 font-light">/</span><span className="truncate text-xs font-black text-slate-950 dark:text-white">Schedule Manager</span></div><div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Patient visit schedule and clinician assignments</div></div></div>
        <div className="flex flex-wrap items-center gap-2"><select aria-label="Select patient" value={selectedPatientId} onChange={(event) => setSelectedPatientId(event.target.value)} className="h-9 max-w-64 rounded-xl border border-pearl-200 bg-white px-3 text-xs dark:border-charcoal-700 dark:bg-charcoal-800"><option value="">Select patient</option>{patients.map((patient: any) => <option key={patient.id} value={patient.id}>{patient.lastName}, {patient.firstName} · {patient.mrn}</option>)}</select><button type="button" onClick={loadSchedule} disabled={loading || !selectedPatient} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold disabled:opacity-50 dark:border-charcoal-700 dark:bg-charcoal-800"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} />Refresh</button><button type="button" onClick={() => window.print()} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold dark:border-charcoal-700 dark:bg-charcoal-800"><Printer size={14} />Print</button></div>
      </header>
      <main className="mx-auto w-full max-w-7xl space-y-4 p-4 sm:p-6">
        {selectedPatient && <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pearl-200 bg-white p-4 dark:border-charcoal-700 dark:bg-charcoal-850"><div><h2 className="font-black">{patientName} <span className="ml-2 rounded-md bg-pearl-100 px-2 py-1 font-mono text-xs text-slate-500 dark:bg-charcoal-800">MRN {selectedPatient.mrn}</span></h2><p className="mt-1 text-xs text-slate-500">{selectedPatient.attendingPhysician || 'Attending physician not recorded'}</p></div><div className="flex gap-2"><button type="button" onClick={() => onNavigateToChart ? onNavigateToChart(selectedPatient.id) : setHomeHealthTab('patient-charts')} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700"><ExternalLink size={13} />Patient Chart</button><label className="inline-flex items-center gap-2 rounded-xl border border-pearl-200 px-3 py-2 text-xs font-semibold dark:border-charcoal-700"><input type="checkbox" checked={missedOnly} onChange={(event) => setMissedOnly(event.target.checked)} />Missed only</label></div></section>}
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <section className="overflow-hidden rounded-2xl border border-pearl-200 bg-white dark:border-charcoal-700 dark:bg-charcoal-850">
          <div className="border-b border-pearl-200 px-4 py-3 text-sm font-black dark:border-charcoal-700">Scheduled visits <span className="ml-1 text-xs font-semibold text-slate-500">{shownVisits.length}</span></div>
          {loading ? <p className="p-8 text-center text-sm text-slate-500">Loading schedule…</p> : !selectedPatient ? <p className="p-10 text-center text-sm text-slate-500">No patients are available in this agency.</p> : shownVisits.length === 0 ? <p className="p-10 text-center text-sm text-slate-500">No scheduled visits found for this patient.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-xs"><thead className="bg-pearl-50 text-[10px] uppercase text-slate-500 dark:bg-charcoal-800"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Visit</th><th className="px-4 py-3">Clinician</th><th className="px-4 py-3">Discipline</th><th className="px-4 py-3">Status</th></tr></thead><tbody>{shownVisits.map((visit) => <tr key={visit.id} className="border-t border-pearl-100 dark:border-charcoal-700"><td className="px-4 py-3">{visit.scheduledDate || '—'} {visit.timeSlot || ''}</td><td className="px-4 py-3 font-semibold">{visit.task || visit.visitType || '—'}</td><td className="px-4 py-3">{visit.assignedTo || visit.employeeName || 'Unassigned'}</td><td className="px-4 py-3">{visit.discipline || '—'}</td><td className="px-4 py-3">{visit.status || '—'}</td></tr>)}</tbody></table></div>}
        </section>
      </main>
    </div>
  );
};

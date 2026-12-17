import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, ExternalLink, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import { useHealthcare } from '../../context/HealthcareContext';

interface ThirtyDayCalendarViewProps {
  onBack?: () => void;
  onNavigateToChart?: (patientId: string) => void;
  onNavigateToEpisodeManager?: () => void;
}

export const ThirtyDayCalendarView: React.FC<ThirtyDayCalendarViewProps> = ({ onBack, onNavigateToChart, onNavigateToEpisodeManager }) => {
  const { patients, setHomeHealthTab } = useHealthcare();
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [visits, setVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [error, setError] = useState('');
  const patient = patients.find((item: any) => item.id === selectedPatientId) || null;

  useEffect(() => { setSelectedPatientId((current) => patients.some((item: any) => item.id === current) ? current : (patients[0]?.id || '')); }, [patients]);

  const loadSchedule = useCallback(async () => {
    if (!patient) { setVisits([]); return; }
    setLoading(true); setError('');
    try {
      const result = await api.getScheduleCenterData(patient.mrn || patient.id);
      setVisits(Array.isArray(result?.visits) ? result.visits : []);
    } catch (err: any) { setVisits([]); setError(err?.message || 'Could not load this patient’s calendar.'); }
    finally { setLoading(false); }
  }, [patient]);
  useEffect(() => { void loadSchedule(); }, [loadSchedule]);

  const days = useMemo(() => {
    const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(firstDay);
    start.setDate(1 - firstDay.getDay());
    return Array.from({ length: 42 }, (_, index) => { const date = new Date(start); date.setDate(start.getDate() + index); return date; });
  }, [month]);
  const visitsByDate = useMemo(() => visits.reduce((map: Record<string, any[]>, visit) => {
    const raw = visit.rawDate || visit.scheduledDate;
    if (!raw) return map;
    const date = new Date(raw).toISOString().slice(0, 10);
    (map[date] ||= []).push(visit);
    return map;
  }, {}), [visits]);
  const title = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-pearl-100 dark:bg-charcoal-900">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-pearl-200 bg-white/90 px-4 py-3 dark:border-charcoal-700 dark:bg-charcoal-900/90 sm:px-6"><div className="flex min-w-0 items-center gap-3"><button type="button" onClick={onBack} aria-label="Back" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-600 shadow-2xs transition hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300 cursor-pointer"><ArrowLeft size={15} /></button><div className="min-w-0"><div className="flex items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">CareOrbit Home Health</span><span className="text-slate-300 dark:text-charcoal-600 font-light">/</span><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Schedule</span><span className="text-slate-300 dark:text-charcoal-600 font-light">/</span><span className="truncate text-xs font-black text-slate-950 dark:text-white">30-Day Calendar</span></div><div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Visits scheduled for the selected agency patient</div></div></div><div className="flex flex-wrap items-center gap-2"><select aria-label="Select patient" value={selectedPatientId} onChange={(event) => setSelectedPatientId(event.target.value)} className="h-9 max-w-64 rounded-xl border border-pearl-200 bg-white px-3 text-xs dark:border-charcoal-700 dark:bg-charcoal-800"><option value="">Select patient</option>{patients.map((item: any) => <option key={item.id} value={item.id}>{item.lastName}, {item.firstName} · {item.mrn}</option>)}</select><button type="button" onClick={loadSchedule} disabled={loading || !patient} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold disabled:opacity-50 dark:border-charcoal-700 dark:bg-charcoal-800"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} />Refresh</button></div></header>
      <main className="mx-auto w-full max-w-7xl space-y-4 p-4 sm:p-6">
        {patient && <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pearl-200 bg-white p-4 dark:border-charcoal-700 dark:bg-charcoal-850"><div><h2 className="font-black">{patient.firstName} {patient.lastName} <span className="ml-2 rounded-md bg-pearl-100 px-2 py-1 font-mono text-xs text-slate-500 dark:bg-charcoal-800">MRN {patient.mrn}</span></h2></div><div className="flex gap-2"><button type="button" onClick={() => onNavigateToChart ? onNavigateToChart(patient.id) : setHomeHealthTab('patient-charts')} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700"><ExternalLink size={13} />Patient Chart</button>{onNavigateToEpisodeManager && <button type="button" onClick={onNavigateToEpisodeManager} className="rounded-xl border border-pearl-200 px-3 py-2 text-xs font-bold dark:border-charcoal-700">Episode Manager</button>}</div></section>}
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <section className="overflow-hidden rounded-2xl border border-pearl-200 bg-white dark:border-charcoal-700 dark:bg-charcoal-850"><div className="flex items-center justify-between border-b border-pearl-200 px-4 py-3 dark:border-charcoal-700"><button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month" className="rounded-lg p-2 hover:bg-pearl-100 dark:hover:bg-charcoal-800"><ChevronLeft size={17} /></button><h2 className="text-sm font-black">{title}</h2><button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month" className="rounded-lg p-2 hover:bg-pearl-100 dark:hover:bg-charcoal-800"><ChevronRight size={17} /></button></div><div className="grid grid-cols-7">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day) => <div key={day} className="border-b border-pearl-200 bg-pearl-50 px-2 py-2 text-center text-[10px] font-black uppercase text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-800">{day}</div>)}{days.map((day) => { const key = `${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`; const list = visitsByDate[key] || []; const inMonth = day.getMonth() === month.getMonth(); return <div key={key} className={`min-h-24 border-b border-r border-pearl-100 p-2 dark:border-charcoal-700 ${inMonth ? '' : 'bg-pearl-50/50 text-slate-300 dark:bg-charcoal-900/40'}`}><span className="text-xs font-bold">{day.getDate()}</span><div className="mt-1 space-y-1">{list.map((visit) => <div key={visit.id} title={visit.task || visit.visitType} className="truncate rounded-md bg-rose-50 px-1.5 py-1 text-[9px] font-semibold text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{visit.task || visit.visitType || 'Visit'}{visit.timeSlot ? ` · ${visit.timeSlot}` : ''}</div>)}</div></div>; })}</div>{loading && <p className="p-4 text-center text-xs text-slate-500">Loading schedule…</p>}{!loading && !patient && <p className="p-10 text-center text-sm text-slate-500">No patients are available in this agency.</p>}{!loading && patient && visits.length === 0 && <p className="border-t border-pearl-100 p-4 text-center text-xs text-slate-500 dark:border-charcoal-700">No scheduled visits in this agency patient record.</p>}</section>
      </main>
    </div>
  );
};

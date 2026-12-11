import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  List,
  Printer,
  RefreshCw,
  User,
  X,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

type CalendarMode = 'Month' | 'Week' | 'Day';

interface ScheduleTaskItem {
  id: string;
  date: string;
  title: string;
  clientName: string;
  status: 'scheduled' | 'completed' | 'missed' | 'returned';
  timeSlot: string;
}

function normalizeStatus(raw: string): 'scheduled' | 'completed' | 'missed' | 'returned' {
  const s = String(raw || '').toLowerCase();
  if (s.includes('complete') || s.includes('verified')) return 'completed';
  if (s.includes('miss')) return 'missed';
  if (s.includes('return')) return 'returned';
  return 'scheduled';
}

function toCalendarDate(value: unknown): string {
  if (!value) return '';
  const raw = String(value).trim();
  const isoDate = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoDate) return isoDate[1];
  const usDate = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (usDate) return `${usDate[3]}-${usDate[1].padStart(2, '0')}-${usDate[2].padStart(2, '0')}`;
  return '';
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const STATUS_BADGE: Record<ScheduleTaskItem['status'], string> = {
  scheduled: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  missed: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  returned: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
};

export const HomeCareMyScheduleView: React.FC = () => {
  const { authUser, clinicians, patients } = useHealthcare();
  const [selectedTask, setSelectedTask] = useState<ScheduleTaskItem | null>(null);
  const [dayModalDate, setDayModalDate] = useState<string | null>(null);

  const savedProfile = useMemo(() => {
    try {
      const raw = localStorage.getItem(`homecare_profile_${authUser?.id || 'user'}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, [authUser?.id]);

  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [mode, setMode] = useState<CalendarMode>('Month');
  const [showListView, setShowListView] = useState(false);
  const [tasks, setTasks] = useState<ScheduleTaskItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const matchedClinician = useMemo(() => {
    if (!authUser) return clinicians[0];
    return (
      clinicians.find(
        (c) => c.name?.toLowerCase() === authUser.fullName?.toLowerCase()
      ) || clinicians[0]
    );
  }, [authUser, clinicians]);

  const loadSchedule = useCallback(async () => {
    try {
      setIsLoading(true);
      const visitsRes = await api.getScheduleVisits();
      const items: ScheduleTaskItem[] = [];

      if (Array.isArray(visitsRes)) {
        visitsRes.forEach((v: any) => {
          items.push({
            id: `visit-${v.id}`,
            date: toCalendarDate(v.scheduledDate || v.date || v.scheduledStart),
            title: v.visitType || 'Scheduled Shift',
            clientName: v.patientName || 'Client',
            status: normalizeStatus(v.status),
            timeSlot: v.timeSlot || '09:00 AM',
          });
        });
      }

      const taskResults = await Promise.allSettled(
        patients.map(async (pat) => {
          const rows = await api.getPatientTasks(pat.id);
          return { pat, rows: Array.isArray(rows) ? rows : [] };
        })
      );

      taskResults.forEach((res) => {
        if (res.status !== 'fulfilled') return;
        const { pat, rows } = res.value;
        rows.forEach((t: any) => {
          items.push({
            id: `task-${t.id}`,
            date: toCalendarDate(t.scheduleStart || t.scheduleEnd),
            title: t.task || t.taskName || 'Client Task',
            clientName: `${pat.lastName}, ${pat.firstName}`,
            status: normalizeStatus(t.status),
            timeSlot: 'Scheduled',
          });
        });
      });

      setTasks(items.filter((i) => i.date));
    } catch (err) {
      console.error('Failed to load schedule:', err);
      showToast('Could not load schedule from database.');
    } finally {
      setIsLoading(false);
    }
  }, [patients]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  const handleNavigate = (dir: -1 | 1) => {
    setCurrentDate((prev) => {
      const next = new Date(prev);
      if (mode === 'Month') next.setMonth(next.getMonth() + dir);
      else if (mode === 'Week') next.setDate(next.getDate() + dir * 7);
      else next.setDate(next.getDate() + dir);
      return next;
    });
  };

  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    if (mode === 'Day') {
      return [new Date(currentDate)];
    }

    if (mode === 'Week') {
      const start = new Date(currentDate);
      start.setDate(start.getDate() - start.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return d;
      });
    }

    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    return Array.from({ length: totalCells }, (_, idx) => {
      return new Date(year, month, 1 - startOffset + idx);
    });
  }, [currentDate, mode]);

  const handleExportExcel = () => {
    const headers = ['Date', 'Client', 'Task', 'Time', 'Status'];
    const csv = [
      headers.join(','),
      ...tasks.map((t) =>
        [`"${t.date}"`, `"${t.clientName}"`, `"${t.title}"`, `"${t.timeSlot}"`, `"${t.status}"`].join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HomeCare_My_Schedule_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${tasks.length} schedule item(s) to Excel.`);
  };

  const monthLabel = currentDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="homecare-schedule-screen">
      {/* Clinician Profile Header */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white/95 p-4 sm:p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <User size={20} />
            </div>
            <div>
              <h1 className="text-base font-black text-slate-950 dark:text-white">
                {authUser?.fullName || matchedClinician?.name || 'Staff Member'}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span><strong>Gender:</strong> {(matchedClinician as any)?.gender || (authUser as any)?.gender || '—'}</span>
                <span><strong>Address:</strong> {(matchedClinician as any)?.address || (savedProfile?.addressLine1 ? `${savedProfile.addressLine1}${savedProfile.city ? `, ${savedProfile.city}` : ''}${savedProfile.stateProvince ? `, ${savedProfile.stateProvince}` : ''}` : '—')}</span>
                <span><strong>Phone:</strong> {matchedClinician?.phone || savedProfile?.primaryPhoneNumber || (authUser as any)?.phone || '—'}</span>
                <span><strong>Birthday:</strong> {(matchedClinician as any)?.dob || (authUser as any)?.dob || '—'}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 text-xs font-bold text-white hover:bg-rose-800 cursor-pointer"
            >
              <FileSpreadsheet size={14} />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
            >
              <Printer size={14} />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={() => void loadSchedule()}
              disabled={isLoading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
            >
              <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setShowListView((prev) => !prev)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition cursor-pointer ${
                showListView
                  ? 'bg-slate-800 text-white'
                  : 'border border-pearl-200 bg-white text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200'
              }`}
            >
              <List size={14} />
              <span>{showListView ? 'Calendar View' : 'List Tasks'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Controls & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pearl-200/90 bg-white/95 px-4 py-3 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNavigate(-1)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-pearl-200 bg-pearl-50 text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="min-w-[140px] text-center text-xs font-black text-slate-900 dark:text-white">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => handleNavigate(1)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-pearl-200 bg-pearl-50 text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <ChevronRight size={15} />
          </button>
          <button
            type="button"
            onClick={() => setCurrentDate(new Date())}
            className="ml-1 h-8 rounded-lg border border-pearl-200 bg-white px-3 text-xs font-bold text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            Today
          </button>
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
          <span className="flex items-center gap-1.5 text-sky-700 dark:text-sky-300">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> Scheduled
          </span>
          <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Completed
          </span>
          <span className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Missed
          </span>
          <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Returned
          </span>
        </div>

        {/* Month / Week / Day Toggler */}
        <div className="flex items-center gap-1 rounded-xl border border-pearl-200 bg-pearl-50 p-1 dark:border-charcoal-700 dark:bg-charcoal-800">
          {(['Month', 'Week', 'Day'] as CalendarMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setShowListView(false);
              }}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition cursor-pointer ${
                mode === m && !showListView
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Calendar Grid or List Tasks */}
      {showListView ? (
        <div className="overflow-hidden rounded-2xl border border-pearl-200/90 bg-white shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-pearl-200 bg-pearl-100/70 text-[11px] font-black uppercase tracking-wider text-slate-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Task</th>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-750">
                {tasks.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      No scheduled tasks found.
                    </td>
                  </tr>
                ) : (
                  tasks.map((t) => (
                    <tr key={t.id} className="hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/50">
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{t.date}</td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{t.clientName}</td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-200">{t.title}</td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400">{t.timeSlot}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold capitalize ${STATUS_BADGE[t.status]}`}>
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-pearl-200/90 bg-white shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
          {mode !== 'Day' && (
            <div className="grid grid-cols-7 border-b border-pearl-200 bg-pearl-100/70 text-center text-[11px] font-black uppercase tracking-wider text-slate-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-2.5">{d}</div>
              ))}
            </div>
          )}

          <div className={`grid ${mode === 'Day' ? 'grid-cols-1' : 'grid-cols-7'} divide-x divide-y divide-pearl-100 dark:divide-charcoal-750`}>
            {calendarDays.map((day) => {
              const iso = localDateKey(day);
              const isCurrentMonth = day.getMonth() === currentDate.getMonth();
              const isToday = iso === localDateKey(new Date());
              const dayTasks = tasks.filter((t) => t.date === iso);

              return (
                <div
                  key={iso}
                  className={`min-h-[105px] p-2 transition ${
                    !isCurrentMonth && mode === 'Month'
                      ? 'bg-pearl-50/50 text-slate-400 dark:bg-charcoal-900/40'
                      : 'bg-white dark:bg-charcoal-850'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentDate(new Date(day.getFullYear(), day.getMonth(), day.getDate()));
                        setMode('Day');
                        setShowListView(false);
                      }}
                      aria-label={`Show schedule for ${day.toLocaleDateString()}`}
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold cursor-pointer hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950/60 ${
                        isToday
                          ? 'bg-rose-600 text-white'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {day.getDate()}
                    </button>
                    {dayTasks.length > 0 && (
                      <span className="text-[10px] font-bold text-slate-400">
                        {dayTasks.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    {dayTasks.slice(0, mode === 'Day' ? 20 : 3).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTask(t)}
                        className={`w-full text-left rounded-lg border px-1.5 py-1 text-[10px] font-semibold truncate cursor-pointer hover:opacity-85 transition ${STATUS_BADGE[t.status]}`}
                        title={`${t.clientName} — ${t.title} (${t.status})`}
                      >
                        {t.clientName}: {t.title}
                      </button>
                    ))}
                    {mode !== 'Day' && dayTasks.length > 3 && (
                      <button
                        type="button"
                        onClick={() => setDayModalDate(iso)}
                        className="text-[10px] font-bold text-rose-600 hover:underline pl-1 cursor-pointer"
                      >
                        +{dayTasks.length - 3} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      </div>

      <section className="print-only homecare-print-agenda">
        <div className="homecare-print-section-heading">
          <div>
            <p>Care team schedule</p>
            <h2>Schedule details</h2>
          </div>
          <span>{tasks.length} scheduled item{tasks.length === 1 ? '' : 's'}</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Client</th>
              <th>Task / Visit</th>
              <th>Time</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr><td colSpan={5}>No scheduled items for this period.</td></tr>
            ) : [...tasks].sort((a, b) => a.date.localeCompare(b.date) || a.timeSlot.localeCompare(b.timeSlot)).map((task) => (
              <tr key={task.id}>
                <td>{task.date}</td>
                <td>{task.clientName}</td>
                <td>{task.title}</td>
                <td>{task.timeSlot}</td>
                <td>{task.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Day Tasks Modal (+N more) */}
      {dayModalDate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-pearl-200 bg-white p-5 shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
            <div className="flex items-center justify-between border-b border-pearl-200 pb-3 dark:border-charcoal-700">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Scheduled Tasks — {dayModalDate}
              </h3>
              <button
                type="button"
                onClick={() => setDayModalDate(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto space-y-2">
              {tasks
                .filter((t) => t.date === dayModalDate)
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setDayModalDate(null);
                      setSelectedTask(t);
                    }}
                    className={`w-full text-left rounded-xl border p-3 text-xs transition hover:opacity-85 cursor-pointer ${STATUS_BADGE[t.status]}`}
                  >
                    <div className="font-black">{t.clientName}</div>
                    <div className="mt-0.5 flex items-center justify-between">
                      <span>{t.title}</span>
                      <span className="font-bold capitalize">{t.status} • {t.timeSlot}</span>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Task Details Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-pearl-200 bg-white p-5 shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
            <div className="flex items-center justify-between border-b border-pearl-200 pb-3 dark:border-charcoal-700">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Task Details
              </h3>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="block text-slate-400">Client</span>
                <strong className="text-slate-900 dark:text-white">{selectedTask.clientName}</strong>
              </div>
              <div>
                <span className="block text-slate-400">Task</span>
                <strong className="text-slate-900 dark:text-white">{selectedTask.title}</strong>
              </div>
              <div>
                <span className="block text-slate-400">Date</span>
                <strong className="text-slate-900 dark:text-white">{selectedTask.date}</strong>
              </div>
              <div>
                <span className="block text-slate-400">Time</span>
                <strong className="text-slate-900 dark:text-white">{selectedTask.timeSlot}</strong>
              </div>
              <div className="col-span-2">
                <span className="block text-slate-400 mb-1">Status</span>
                <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${STATUS_BADGE[selectedTask.status]}`}>
                  {selectedTask.status}
                </span>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="h-9 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

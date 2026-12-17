import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, Plus, Search, Users, X, Check } from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';

type CalendarFilterMode = 'Month' | 'Week' | 'Day';

interface ConnectEvent {
  id: string;
  title: string;
  participants: string;
  date: string;
  startTime: string;
  endTime: string;
  repeat: 'Does not repeat' | 'Repeats';
  description: string;
}

function getLocalIso(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const ConnectCalendarView: React.FC = () => {
  const { clinicians } = useHealthcare();
  const [filterMode, setFilterMode] = useState<CalendarFilterMode>('Month');
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [events, setEvents] = useState<ConnectEvent[]>([
    {
      id: 'evt-1',
      title: 'Care Team Morning Huddle',
      participants: 'Alexandria Nelson, RN; Sarah Jenkins, RN',
      date: getLocalIso(),
      startTime: '09:00',
      endTime: '09:30',
      repeat: 'Repeats',
      description: 'Daily care coordination and visit handoff.',
    },
  ]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [participants, setParticipants] = useState('');
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [participantSearch, setParticipantSearch] = useState('');
  const [isParticipantDropdownOpen, setIsParticipantDropdownOpen] = useState(false);
  const participantDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (participantDropdownRef.current && !participantDropdownRef.current.contains(e.target as Node)) {
        setIsParticipantDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const availableParticipants = useMemo(() => {
    const q = participantSearch.trim().toLowerCase();
    return (clinicians || [])
      .filter((c: any) => c && c.name)
      .filter((c: any) => {
        if (!q) return true;
        const label = `${c.name} ${c.credentials || ''} ${c.role || ''}`.toLowerCase();
        return label.includes(q);
      });
  }, [clinicians, participantSearch]);

  const toggleParticipant = (label: string) => {
    setSelectedParticipants((prev) => {
      const next = prev.includes(label) ? prev.filter((p) => p !== label) : [...prev, label];
      setParticipants(next.join('; '));
      return next;
    });
  };
  const [date, setDate] = useState(() => getLocalIso());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [repeat, setRepeat] = useState<'Does not repeat' | 'Repeats'>('Does not repeat');
  const [description, setDescription] = useState('');

  const handleNavigate = (dir: -1 | 1) => {
    const next = new Date(currentDate);
    if (filterMode === 'Month') next.setMonth(next.getMonth() + dir);
    else if (filterMode === 'Week') next.setDate(next.getDate() + dir * 7);
    else next.setDate(next.getDate() + dir);
    setCurrentDate(next);
  };

  const calendarDays = useMemo(() => {
    if (filterMode === 'Day') return [new Date(currentDate)];
    if (filterMode === 'Week') {
      const start = new Date(currentDate);
      start.setDate(start.getDate() - start.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return d;
      });
    }
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [currentDate, filterMode]);

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    setEvents((prev) => [
      ...prev,
      {
        id: `evt-${Date.now()}`,
        title: title.trim(),
        participants: participants.trim() || 'Care Team',
        date,
        startTime,
        endTime,
        repeat,
        description: description.trim(),
      },
    ]);
    setTitle('');
    setParticipants('');
    setSelectedParticipants([]);
    setParticipantSearch('');
    setIsParticipantDropdownOpen(false);
    setDescription('');
    setRepeat('Does not repeat');
    setIsModalOpen(false);
  };

  const periodLabel = currentDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    ...(filterMode === 'Day' ? { day: 'numeric' } : {}),
  });

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pearl-200 bg-white p-4 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <CalendarIcon size={20} />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white">Connect Calendar</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Schedule care team meetings and events.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleNavigate(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="min-w-[140px] text-center text-xs font-black text-slate-900 dark:text-white">
            {periodLabel}
          </span>
          <button
            type="button"
            onClick={() => handleNavigate(1)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <ChevronRight size={15} />
          </button>
          <button
            type="button"
            onClick={() => setCurrentDate(new Date())}
            className="h-9 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            Today
          </button>

          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value as CalendarFilterMode)}
            className="h-9 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold text-slate-800 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
          >
            <option value="Month">Month</option>
            <option value="Week">Week</option>
            <option value="Day">Day</option>
          </select>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 cursor-pointer"
          >
            <Plus size={14} />
            <span>New Event</span>
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="overflow-hidden rounded-2xl border border-pearl-200 bg-white shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        {filterMode !== 'Day' && (
          <div className="grid grid-cols-7 border-b border-pearl-200 bg-pearl-100/70 text-center text-[11px] font-black uppercase tracking-wider text-slate-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2.5">{d}</div>
            ))}
          </div>
        )}

        <div className={`grid ${filterMode === 'Day' ? 'grid-cols-1' : 'grid-cols-7'} divide-x divide-y divide-pearl-100 dark:divide-charcoal-750`}>
          {calendarDays.map((day) => {
            const iso = getLocalIso(day);
            const isToday = iso === getLocalIso();
            const isCurrentMonth = day.getMonth() === currentDate.getMonth();
            const dayEvents = events.filter((ev) => ev.date === iso);

            return (
              <div
                key={iso}
                className={`min-h-[110px] p-2 ${
                  !isCurrentMonth && filterMode === 'Month'
                    ? 'bg-pearl-50/50 text-slate-400 dark:bg-charcoal-900/40'
                    : 'bg-white dark:bg-charcoal-850'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      isToday ? 'bg-rose-600 text-white' : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </div>
                <div className="space-y-1">
                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
                      title={`${ev.title} (${ev.startTime} - ${ev.endTime})`}
                    >
                      <div className="truncate">{ev.title}</div>
                      <div className="text-[9px] font-medium opacity-80">{ev.startTime} - {ev.endTime}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* New Event Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreateEvent}
            className="w-full max-w-lg rounded-2xl border border-pearl-200 bg-white p-5 shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-pearl-200 pb-3 dark:border-charcoal-700">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">New Event</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Event title"
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
              </div>

              <div ref={participantDropdownRef} className="relative">
                <label className="mb-1 flex items-center gap-1 font-bold text-slate-700 dark:text-slate-300">
                  <Users size={12} className="text-rose-600" />
                  <span>Participants</span>
                </label>
                {selectedParticipants.length > 0 && (
                  <div className="mb-1.5 flex flex-wrap gap-1.5">
                    {selectedParticipants.map((p) => (
                      <span
                        key={p}
                        className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                      >
                        {p}
                        <button
                          type="button"
                          onClick={() => toggleParticipant(p)}
                          className="hover:text-rose-900 dark:hover:text-white cursor-pointer"
                          aria-label={`Remove ${p}`}
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="relative">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={participantSearch}
                    onFocus={() => setIsParticipantDropdownOpen(true)}
                    onChange={(e) => {
                      setParticipantSearch(e.target.value);
                      setIsParticipantDropdownOpen(true);
                    }}
                    placeholder="Search and select staff participants..."
                    className="h-9 w-full rounded-xl border border-pearl-200 bg-white pl-8 pr-3 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                  />
                </div>
                {isParticipantDropdownOpen && (
                  <div className="absolute z-30 mt-1 max-h-44 w-full overflow-y-auto rounded-xl border border-pearl-200 bg-white shadow-lg dark:border-charcoal-700 dark:bg-charcoal-800">
                    {availableParticipants.length === 0 ? (
                      <div className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                        No matching staff found.
                      </div>
                    ) : (
                      availableParticipants.map((c: any) => {
                        const label = c.credentials ? `${c.name}, ${c.credentials}` : c.name;
                        const isSelected = selectedParticipants.includes(label);
                        return (
                          <button
                            key={c.id || label}
                            type="button"
                            onClick={() => toggleParticipant(label)}
                            className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-pearl-50 dark:hover:bg-charcoal-700 cursor-pointer"
                          >
                            <div>
                              <p className="font-semibold text-slate-800 dark:text-slate-100">{label}</p>
                              {c.role && <p className="text-[10px] text-slate-500 dark:text-slate-400">{c.role}</p>}
                            </div>
                            {isSelected && <Check size={14} className="text-rose-600 shrink-0" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Date *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-2.5 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 font-bold text-slate-700 dark:text-slate-300">
                    <Clock size={12} className="text-rose-600" />
                    <span>Start Time</span>
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-2.5 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 font-bold text-slate-700 dark:text-slate-300">
                    <Clock size={12} className="text-rose-600" />
                    <span>End Time</span>
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-2.5 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Repeat</label>
                <select
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value as 'Does not repeat' | 'Repeats')}
                  className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                >
                  <option value="Does not repeat">Does not repeat</option>
                  <option value="Repeats">Repeats</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Event description..."
                  className="w-full rounded-xl border border-pearl-200 bg-white p-3 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-pearl-200 pt-3 dark:border-charcoal-700">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="h-9 rounded-xl border border-pearl-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-pearl-50 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
              >
                Save Event
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

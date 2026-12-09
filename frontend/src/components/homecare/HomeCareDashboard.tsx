import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  Cake,
  CalendarClock,
  ChevronRight,
  Mail,
  Megaphone,
  AlertTriangle,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface HomeCareDashboardProps {
  onNavigate: (tabId: string) => void;
}

export const HomeCareDashboard: React.FC<HomeCareDashboardProps> = ({ onNavigate }) => {
  const { authUser, organization, messages, patients, announcements, incidentLogs, orders } =
    useHealthcare();

  const [now, setNow] = useState<Date>(() => new Date());
  const [scheduledVisits, setScheduledVisits] = useState<any[]>([]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getScheduleVisits()
      .then((rows) => {
        if (active && Array.isArray(rows)) setScheduledVisits(rows);
      })
      .catch((err) => console.error('Failed to load scheduled visits for dashboard:', err));
    return () => {
      active = false;
    };
  }, []);

  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const formattedDateTime = now.toLocaleString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const clientBirthdays = useMemo(() => {
    const currentMonth = now.getMonth() + 1;
    return patients
      .filter((p) => {
        if (!p.dob) return false;
        const parts = String(p.dob).split(/[-/]/);
        if (parts.length < 2) return false;
        const m = parts[0].length === 4 ? Number(parts[1]) : Number(parts[0]);
        return m === currentMonth;
      })
      .slice(0, 6);
  }, [patients, now]);

  const recentAlerts = useMemo(() => {
    const list: Array<{ id: string; title: string; subtitle: string; date: string }> = [];
    incidentLogs.slice(0, 3).forEach((inc) => {
      list.push({
        id: `inc-${inc.id}`,
        title: `Incident: ${inc.incidentType || 'Safety Report'}`,
        subtitle: inc.patientName || 'Client',
        date: String(inc.incidentDate || '').slice(0, 10),
      });
    });
    orders.slice(0, 3).forEach((ord) => {
      list.push({
        id: `ord-${ord.id}`,
        title: `Order: ${ord.summaryTitle || ord.orderType}`,
        subtitle: ord.patientName || 'Client',
        date: String(ord.date || '').slice(0, 10),
      });
    });
    return list.slice(0, 5);
  }, [incidentLogs, orders]);

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Greeting Banner */}
      <div className="rounded-2xl border border-pearl-200/90 bg-gradient-to-r from-white via-white to-rose-50/60 p-6 shadow-xs dark:border-charcoal-700 dark:from-charcoal-850 dark:via-charcoal-850 dark:to-rose-950/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
              {organization.name || 'Standards Home Care'}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-black text-slate-950 dark:text-white">
              {greeting}, {authUser?.fullName || 'Team Member'}
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {formattedDateTime}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('alert-center')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-2xs hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
            >
              <Bell size={14} className="text-rose-600" />
              <span>Alert Center</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('my-schedule')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-sm hover:bg-rose-700 cursor-pointer"
            >
              <CalendarClock size={14} />
              <span>My Schedule</span>
            </button>
          </div>
        </div>
      </div>

      {/* 5 Dashboard Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Messages */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
              <Mail size={16} className="text-rose-600" />
              <span>Messages</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('my-messages')}
              className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
            >
              <span>View All</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {messages.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No messages in inbox.</p>
            ) : (
              messages.slice(0, 4).map((msg) => (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => onNavigate('my-messages')}
                  className="w-full text-left py-2.5 px-2 -mx-2 rounded-xl flex items-start justify-between gap-3 hover:bg-slate-50 dark:hover:bg-charcoal-800 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate hover:text-rose-600">
                      {msg.subject}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {msg.senderName} • {(msg.snippet || msg.body || '').replace(/<[^>]*>/g, '')}
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                    {msg.date}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>

        {/* 2. My Scheduled Tasks */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
              <CalendarClock size={16} className="text-rose-600" />
              <span>My Scheduled Tasks</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('my-schedule')}
              className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
            >
              <span>Open Schedule</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {scheduledVisits.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No scheduled tasks found.</p>
            ) : (
              scheduledVisits.slice(0, 4).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onNavigate('my-schedule')}
                  className="w-full text-left py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-charcoal-800 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate hover:text-rose-600">
                      {v.patientName || 'Client'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {v.visitType || 'Scheduled Shift'} • {v.timeSlot || '09:00 AM'}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-950/40 dark:text-sky-300">
                    {String(v.scheduledDate || '').slice(0, 10)}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>

        {/* 3. Alerts */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
              <AlertTriangle size={16} className="text-rose-600" />
              <span>Alerts</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alert-center')}
              className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
            >
              <span>Alert Center</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {recentAlerts.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No active alerts.</p>
            ) : (
              recentAlerts.map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {a.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {a.subtitle}
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                    {a.date}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* 4. News & Updates */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
            <Megaphone size={16} className="text-rose-600" />
            <span>News &amp; Updates</span>
          </div>

          <div className="divide-y divide-pearl-100 dark:divide-charcoal-750">
            {announcements.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No announcements posted.</p>
            ) : (
              announcements.slice(0, 4).map((ann) => (
                <div key={ann.id} className="py-2.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {ann.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                    {ann.summary}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* 5. Client Birthdays */}
        <section className="lg:col-span-2 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
            <Cake size={16} className="text-rose-600" />
            <span>Client Birthdays ({now.toLocaleDateString('en-US', { month: 'long' })})</span>
          </div>

          {clientBirthdays.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              No client birthdays recorded for this month.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {clientBirthdays.map((pat) => (
                <div
                  key={pat.id}
                  className="flex items-center justify-between rounded-xl border border-pearl-200 bg-pearl-50/70 p-3 dark:border-charcoal-700 dark:bg-charcoal-800/60"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {pat.lastName}, {pat.firstName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      DOB: {pat.dob}
                    </div>
                  </div>
                  <Cake size={15} className="shrink-0 text-rose-500" />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

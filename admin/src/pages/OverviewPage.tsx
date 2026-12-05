import React, { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Building2, CheckCircle2, Clock3, Layers3, Users } from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import { DashboardStats, AdminAuditLog, ModuleConfig, SystemModuleKey } from '../types/admin';

export const OverviewPage: React.FC = () => {
  const { setActiveTab, setSelectedModule, refreshTrigger, showToast } = useAdmin();
  const [stats, setStats] = useState<(DashboardStats & { platformBusiness?: any; recentTickets?: any[]; recentInquiries?: any[]; upcomingDemos?: any[] }) | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => { void loadDashboard(); }, [refreshTrigger]);

  const loadDashboard = async () => {
    try {
      setIsLoading(true);
      const response = await adminApi.getDashboard();
      if (response.success && response.data) setStats(response.data);
    } catch {
      showToast('Could not load platform overview.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const moduleIcon = (id: SystemModuleKey) => id === 'central'
    ? <Building2 size={17} className="text-sky-500" />
    : id === 'home_health'
      ? <Activity size={17} className="text-emerald-500" />
      : <Layers3 size={17} className="text-violet-500" />;

  const overview = stats?.agencyOverview;
  const metrics = [
    { label: 'Registered agencies', value: overview?.agency_count ?? 0, icon: Building2 },
    { label: 'Active agencies', value: overview?.active_agencies ?? 0, icon: CheckCircle2 },
    { label: 'Agency accounts', value: overview?.total_users ?? 0, icon: Users },
    { label: 'Patients across agencies', value: overview?.total_patients ?? 0, icon: Activity },
  ];

  return <div className="mx-auto max-w-7xl space-y-6 pb-10">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <div className="text-[10px] font-black uppercase tracking-[0.18em] text-rose-600">Platform Control</div>
        <h2 className="mt-1 text-2xl font-black text-slate-950 dark:text-white">Platform overview</h2>
        <p className="mt-1 text-sm text-slate-500">Agency status and aggregate usage across CareOrbit. Patient records remain agency-owned.</p>
      </div>
      <button type="button" onClick={() => setActiveTab('agencies')} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-4 py-2.5 text-xs font-black text-white hover:bg-rose-800">Manage agencies <ArrowUpRight size={14} /></button>
    </header>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map(metric => {
        const Icon = metric.icon;
        return <article key={metric.label} className="rounded-2xl border border-pearl-200 bg-white p-4 dark:border-charcoal-700 dark:bg-charcoal-850">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500"><span>{metric.label}</span><Icon size={16} className="text-rose-600" /></div>
          <div className="mt-2 text-2xl font-black text-slate-950 dark:text-white">{isLoading ? '—' : metric.value.toLocaleString()}</div>
        </article>;
      })}
    </section>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[["Agency branches",stats?.platformBusiness?.branches],["Active subscriptions",stats?.platformBusiness?.active_subscriptions],["Subscriptions expiring in 30 days",stats?.platformBusiness?.expiring_subscriptions],["Month-to-date revenue",stats?.platformBusiness?.month_revenue],["Open support tickets",stats?.platformBusiness?.open_support_tickets],["New website inquiries",stats?.platformBusiness?.new_inquiries],["Upcoming demos",stats?.platformBusiness?.upcoming_demos]].map(([label,value])=><article key={String(label)} className="rounded-2xl border border-pearl-200 bg-white p-4 dark:border-charcoal-700 dark:bg-charcoal-850"><div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</div><div className="mt-2 text-2xl font-black">{isLoading?'—':value??0}</div></article>)}
    </section>

    <section className="grid gap-4 xl:grid-cols-3">
      {[["Recent support tickets",stats?.recentTickets?.map(t=>`${t.agency_name}: ${t.subject} · ${t.status}`)],["Recent website inquiries",stats?.recentInquiries?.map(i=>`${i.first_name} ${i.last_name} · ${i.company_name} · ${i.status}`)],["Upcoming demos",stats?.upcomingDemos?.map(d=>`${d.first_name} ${d.last_name} · ${new Date(d.scheduled_at).toLocaleString()}`)]].map(([title,items])=><article key={String(title)} className="rounded-2xl border border-pearl-200 bg-white p-4 dark:border-charcoal-700 dark:bg-charcoal-850"><h3 className="text-sm font-black">{title}</h3><div className="mt-3 space-y-2">{(items as string[]|undefined)?.length?(items as string[]).map((item,index)=><p key={index} className="border-t border-pearl-100 pt-2 text-xs text-slate-600 dark:border-charcoal-700 dark:text-slate-300">{item}</p>):<p className="text-xs text-slate-500">No records.</p>}</div></article>)}
    </section>

    <section className="overflow-hidden rounded-2xl border border-pearl-200 bg-white dark:border-charcoal-700 dark:bg-charcoal-850">
      <div className="flex items-center justify-between border-b border-pearl-100 px-5 py-4 dark:border-charcoal-700">
        <div><h3 className="text-sm font-black text-slate-900 dark:text-white">Agency operations</h3><p className="mt-1 text-xs text-slate-500">Aggregate counts only; no patient-level details appear here.</p></div>
        <button type="button" onClick={() => setActiveTab('agencies')} className="text-xs font-bold text-rose-700">Open registry</button>
      </div>
      {isLoading ? <div className="p-8 text-center text-xs text-slate-500">Loading agency totals…</div> : !overview?.agencies.length ? <div className="p-8 text-center text-xs text-slate-500">No agencies registered yet.</div> : <div className="divide-y divide-pearl-100 dark:divide-charcoal-700">
        {overview.agencies.map(agency => <div key={agency.id} className="grid gap-2 px-5 py-4 sm:grid-cols-[minmax(180px,1.5fr)_repeat(3,minmax(90px,0.7fr))_auto] sm:items-center">
          <div className="flex min-w-0 items-center gap-2.5"><Building2 size={16} className="shrink-0 text-rose-600" /><div className="min-w-0"><div className="truncate text-xs font-extrabold text-slate-900 dark:text-white">{agency.name}</div><div className="text-[10px] text-slate-400">{agency.code}</div></div></div>
          <div className="text-xs text-slate-600 dark:text-slate-300">Accounts <strong>{agency.active_users}/{agency.total_users}</strong></div>
          <div className="text-xs text-slate-600 dark:text-slate-300">Patients <strong>{agency.active_patients}/{agency.total_patients}</strong></div>
          <div className="text-xs text-slate-600 dark:text-slate-300">Clinicians <strong>{agency.active_clinicians}</strong></div>
          <span className={`w-fit rounded-full px-2.5 py-1 text-[9px] font-black ${agency.is_active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'}`}>{agency.is_active ? 'ACTIVE' : 'SUSPENDED'}</span>
        </div>)}
      </div>}
    </section>

    <div className="grid gap-5 xl:grid-cols-2">
      <section className="overflow-hidden rounded-2xl border border-pearl-200 bg-white dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-2 border-b border-pearl-100 px-5 py-4 dark:border-charcoal-700"><Layers3 size={16} className="text-rose-600" /><div><h3 className="text-sm font-black text-slate-900 dark:text-white">Platform modules</h3><p className="mt-1 text-xs text-slate-500">Availability and maintenance state</p></div></div>
        <div className="divide-y divide-pearl-100 dark:divide-charcoal-700">{(stats?.modules || []).map((module: ModuleConfig) => <button key={module.id} type="button" onClick={() => { setSelectedModule(module.id); setActiveTab('modules'); }} className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-pearl-50 dark:hover:bg-charcoal-800"><span className="flex items-center gap-2 text-xs font-bold">{moduleIcon(module.id)}{module.name}</span><span className={`rounded-full px-2 py-1 text-[9px] font-black ${module.status === 'operational' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{module.status.toUpperCase()}</span></button>)}</div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-pearl-200 bg-white dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center justify-between border-b border-pearl-100 px-5 py-4 dark:border-charcoal-700"><div className="flex items-center gap-2"><Clock3 size={16} className="text-slate-500" /><div><h3 className="text-sm font-black text-slate-900 dark:text-white">Recent platform actions</h3><p className="mt-1 text-xs text-slate-500">Agency lifecycle and platform administration events</p></div></div><button type="button" onClick={() => setActiveTab('audit')} className="text-xs font-bold text-rose-700">Audit trail</button></div>
        <div className="divide-y divide-pearl-100 px-5 dark:divide-charcoal-700">{(stats?.recentAuditLogs || []).slice(0, 6).map((log: AdminAuditLog) => <div key={log.id} className="flex items-center justify-between gap-3 py-3 text-xs"><div className="min-w-0"><div className="truncate font-bold text-slate-900 dark:text-white">{log.action.replaceAll('_', ' ')}</div><div className="mt-0.5 truncate text-[10px] text-slate-500">{log.admin_name} · {log.module}</div></div><time className="shrink-0 text-[10px] text-slate-400">{new Date(log.created_at).toLocaleString()}</time></div>)}</div>
      </section>
    </div>
  </div>;
};

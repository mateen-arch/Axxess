import React, { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, CircleAlert, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

type Health = { status?: string; database?: string; timestamp?: string; version?: string };

const configuredApiBase = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://axxess-production-fb61b11f.up.railway.app' : '')
).trim().replace(/\/+$/, '');

export const SystemSettingsPage: React.FC = () => {
  const { adminUser } = useAdmin();
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  const checkHealth = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${configuredApiBase}/api/health`, { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error('Backend health endpoint returned an error.');
      setHealth(data);
      setCheckedAt(new Date());
    } catch {
      setHealth(null);
      setCheckedAt(new Date());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void checkHealth(); }, [checkHealth]);

  const healthy = health?.status === 'healthy' && health.database === 'connected';

  return <div className="mx-auto max-w-4xl space-y-5 pb-10">
    <header><div className="text-[10px] font-black uppercase tracking-[0.18em] text-rose-600">Platform Operations</div><h2 className="mt-1 text-2xl font-black text-slate-950 dark:text-white">System health</h2><p className="mt-1 text-sm text-slate-500">Live service status and the currently authenticated platform administrator.</p></header>

    <section className="rounded-2xl border border-pearl-200 bg-white p-5 dark:border-charcoal-700 dark:bg-charcoal-850">
      <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><div className={`flex h-10 w-10 items-center justify-center rounded-xl ${healthy ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40'}`}>{healthy ? <CheckCircle2 size={19} /> : <CircleAlert size={19} />}</div><div><h3 className="text-sm font-black text-slate-900 dark:text-white">Backend and database</h3><p className="mt-1 text-xs text-slate-500">{loading ? 'Checking service health…' : healthy ? 'Backend reachable; database connected.' : 'Health check failed or has not completed.'}</p></div></div><button type="button" onClick={() => void checkHealth()} disabled={loading} className="inline-flex items-center gap-1.5 rounded-xl border border-pearl-200 px-3 py-2 text-xs font-bold dark:border-charcoal-700"><RefreshCw size={13} className={loading ? 'animate-spin' : ''} />Check again</button></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-pearl-50 p-3 dark:bg-charcoal-800"><div className="text-[10px] font-bold uppercase text-slate-400">Service</div><div className="mt-1 text-xs font-bold text-slate-800 dark:text-slate-200">{health?.status || 'Unavailable'}</div></div><div className="rounded-xl bg-pearl-50 p-3 dark:bg-charcoal-800"><div className="text-[10px] font-bold uppercase text-slate-400">Database</div><div className="mt-1 text-xs font-bold text-slate-800 dark:text-slate-200">{health?.database || 'Unknown'}</div></div></div>
      {checkedAt && <p className="mt-3 text-[10px] text-slate-400">Last checked {checkedAt.toLocaleString()}</p>}
    </section>

    <section className="rounded-2xl border border-pearl-200 bg-white p-5 dark:border-charcoal-700 dark:bg-charcoal-850"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"><ShieldCheck size={19} /></div><div><h3 className="text-sm font-black text-slate-900 dark:text-white">Platform administrator session</h3><p className="mt-1 text-xs text-slate-500">The signed-in platform identity for this session.</p></div></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-pearl-50 p-3 dark:bg-charcoal-800"><div className="text-[10px] font-bold uppercase text-slate-400">Name</div><div className="mt-1 text-xs font-bold text-slate-800 dark:text-slate-200">{adminUser?.fullName || 'Unknown'}</div></div><div className="rounded-xl bg-pearl-50 p-3 dark:bg-charcoal-800"><div className="text-[10px] font-bold uppercase text-slate-400">Email</div><div className="mt-1 text-xs font-bold text-slate-800 dark:text-slate-200">{adminUser?.email || 'Unknown'}</div></div></div><p className="mt-3 flex items-center gap-1 text-[10px] text-slate-500"><Activity size={12} />Secrets and database credentials are managed in the deployment environment, not displayed here.</p></section>
  </div>;
};

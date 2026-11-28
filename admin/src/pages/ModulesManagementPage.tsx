import React, { useEffect, useState } from 'react';
import { Building2, Layers3, MessageSquare, RefreshCw, Save, Stethoscope } from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import { ModuleConfig, SystemModuleKey } from '../types/admin';

const icons: Record<SystemModuleKey, React.ElementType> = { central: Building2, home_health: Stethoscope, connect: MessageSquare };

export const ModulesManagementPage: React.FC = () => {
  const { refreshTrigger, showToast } = useAdmin();
  const [modules, setModules] = useState<ModuleConfig[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ModuleConfig['status']>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadModules = async () => {
    setLoading(true);
    try {
      const response = await adminApi.getModules();
      if (response.success) {
        setModules(response.modules);
        setDrafts(Object.fromEntries(response.modules.map(module => [module.id, module.status])));
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not load platform modules.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadModules(); }, [refreshTrigger]);

  const saveStatus = async (module: ModuleConfig) => {
    setSavingId(module.id);
    try {
      const result = await adminApi.updateModuleConfig(module.id, { status: drafts[module.id], settings: module.settings });
      if (result.success) {
        setModules(current => current.map(item => item.id === module.id ? result.module : item));
        showToast(`${module.name} availability updated.`, 'success');
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not update module availability.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return <div className="mx-auto max-w-5xl space-y-5 pb-10">
    <header><div className="text-[10px] font-black uppercase tracking-[0.18em] text-rose-600">Platform Configuration</div><h2 className="mt-1 text-2xl font-black text-slate-950 dark:text-white">Module availability</h2><p className="mt-1 text-sm text-slate-500">Set each CareOrbit module to operational, maintenance, or restricted. Clinical workflows and staff permissions stay under agency administration.</p></header>
    {loading ? <div className="flex items-center justify-center gap-2 rounded-2xl border border-pearl-200 bg-white p-10 text-sm text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-850"><RefreshCw size={15} className="animate-spin" />Loading module status…</div> : <div className="space-y-3">
      {modules.map(module => {
        const Icon = icons[module.id];
        return <article key={module.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-pearl-200 bg-white p-5 dark:border-charcoal-700 dark:bg-charcoal-850">
          <div className="flex min-w-0 items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pearl-100 text-rose-600 dark:bg-charcoal-800"><Icon size={18} /></div><div className="min-w-0"><h3 className="truncate text-sm font-black text-slate-900 dark:text-white">{module.name}</h3><p className="mt-1 text-xs text-slate-500">{module.description}</p><p className="mt-1 text-[10px] text-slate-400">Version {module.version}</p></div></div>
          <div className="flex items-center gap-2"><select aria-label={`${module.name} availability`} value={drafts[module.id] || module.status} onChange={event => setDrafts(current => ({ ...current, [module.id]: event.target.value as ModuleConfig['status'] }))} className="rounded-xl border border-pearl-200 bg-pearl-50 px-3 py-2 text-xs font-bold dark:border-charcoal-700 dark:bg-charcoal-800"><option value="operational">Operational</option><option value="maintenance">Maintenance</option><option value="restricted">Restricted</option></select><button type="button" disabled={savingId === module.id || drafts[module.id] === module.status} onClick={() => void saveStatus(module)} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"><Save size={13} />{savingId === module.id ? 'Saving…' : 'Save'}</button></div>
        </article>;
      })}
      {modules.length === 0 && <div className="rounded-2xl border border-pearl-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-850"><Layers3 className="mx-auto mb-2" size={20} />No module configurations found.</div>}
    </div>}
  </div>;
};

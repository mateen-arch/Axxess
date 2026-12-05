import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, RefreshCw, Users, Mail } from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';

type Agency = {
  id: string;
  name: string;
  code: string;
  is_active: boolean;
  user_count: number;
  branch_count: number;
  patient_count: number;
  first_admin_id?: string | null;
  first_admin_email?: string | null;
  first_admin_status?: string | null;
};

export const AgencyManagementPage: React.FC = () => {
  const { showToast } = useAdmin();
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', adminName: '', email: '', legalName: '', website: '', businessRegistrationNumber: '', taxId: '', phone: '', country: '', state: '', city: '', address: '', zipCode: '', agencyType: '', businessLicenseNumber: '', licenseExpiryDate: '', panelAccess: ['central', 'home_health'] as string[] });

  const loadAgencies = useCallback(async () => {
    setLoading(true);
    try {
      const result = await adminApi.getAgencies();
      setAgencies(result.agencies || []);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not load agencies.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { void loadAgencies(); }, [loadAgencies]);

  const createAgency = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await adminApi.createAgency(form);
      setCreating(false);
      setForm({ name: '', code: '', adminName: '', email: '', legalName: '', website: '', businessRegistrationNumber: '', taxId: '', phone: '', country: '', state: '', city: '', address: '', zipCode: '', agencyType: '', businessLicenseNumber: '', licenseExpiryDate: '', panelAccess: ['central', 'home_health'] });
      showToast(result.invitationSent ? 'Agency created and administrator invitation emailed.' : 'Agency created. Invitation email could not be sent.', result.invitationSent ? 'success' : 'error');
      await loadAgencies();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not create agency.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const resendInvite = async (agency: Agency) => {
    try {
      await adminApi.resendAgencyAdminInvitation(agency.id);
      showToast(`Administrator invitation sent to ${agency.first_admin_email}.`, 'success');
      await loadAgencies();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not resend administrator invitation.', 'error');
    }
  };

  const toggleStatus = async (agency: Agency) => {
    try {
      await adminApi.setAgencyStatus(agency.id, !agency.is_active);
      showToast(`${agency.name} ${agency.is_active ? 'suspended' : 'activated'}.`, 'success');
      await loadAgencies();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not update agency status.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-rose-600"><Building2 size={19} /><span className="text-xs font-black uppercase tracking-widest">Platform Control</span></div>
          <h1 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">Agency Registry</h1>
          <p className="mt-1 text-sm text-slate-500">Provision agencies and invite their first administrator by email.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void loadAgencies()} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50 dark:border-charcoal-700 dark:text-slate-300 dark:hover:bg-charcoal-800" aria-label="Refresh agency list"><RefreshCw size={16} /></button>
          <button onClick={() => setCreating(true)} className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-700"><Plus size={16} /> Add Agency</button>
        </div>
      </header>

      {creating && <form onSubmit={createAgency} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-black">Register an agency</h2><button type="button" onClick={() => setCreating(false)} className="text-sm font-bold text-slate-500">Cancel</button></div>
        <div className="grid gap-4 sm:grid-cols-2">
          {([
            ['name', 'Agency name', 'e.g. Northside Care'],
            ['code', 'Agency code', 'e.g. NORTHSIDE'],
            ['adminName', 'First admin full name', 'Full name'],
            ['email', 'First admin email', 'admin@agency.org'],
          ] as const).map(([key, label, placeholder]) => <label key={key} className="space-y-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
            {label}<input required type={key === 'email' ? 'email' : 'text'} value={form[key]} onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))} placeholder={placeholder} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-rose-400 dark:border-charcoal-700 dark:bg-charcoal-900 dark:text-white" />
          </label>)}
          {([
            ['legalName', 'Legal business name'], ['website', 'Website'], ['businessRegistrationNumber', 'Business registration number'], ['taxId', 'Tax ID'], ['phone', 'Business phone'], ['country', 'Country'], ['state', 'State / province'], ['city', 'City'], ['address', 'Street address'], ['zipCode', 'ZIP / postal code'], ['agencyType', 'Agency type'], ['businessLicenseNumber', 'Business license number'], ['licenseExpiryDate', 'License expiry date'],
          ] as const).map(([key, label]) => <label key={key} className="space-y-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">{label}<input type={key === 'licenseExpiryDate' ? 'date' : 'text'} value={form[key]} onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-rose-400 dark:border-charcoal-700 dark:bg-charcoal-900 dark:text-white" /></label>)}
        </div>
        <fieldset className="mt-4"><legend className="text-xs font-bold text-slate-600 dark:text-slate-300">Initial panel access</legend><div className="mt-2 flex flex-wrap gap-4 text-xs">{[['central','CareOrbit Central'],['home_health','Home Health'],['home_care','Home Care']].map(([value,label])=><label key={value} className="flex items-center gap-2"><input type="checkbox" checked={form.panelAccess.includes(value)} onChange={event=>setForm(current=>({...current,panelAccess:event.target.checked?[...current.panelAccess,value]:current.panelAccess.filter(panel=>panel!==value)}))}/>{label}</label>)}</div></fieldset>
        <p className="mt-3 text-xs text-slate-500">The first admin will receive a 24-hour, single-use email link to set their password.</p>
        <button disabled={saving} className="mt-4 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{saving ? 'Creating…' : 'Create agency and admin'}</button>
      </form>}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-charcoal-700"><h2 className="font-black">Registered agencies</h2><p className="mt-1 text-xs text-slate-500">{agencies.length} agencies in the platform registry</p></div>
        {loading ? <div className="p-8 text-center text-sm text-slate-500">Loading agencies…</div> : agencies.length === 0 ? <div className="p-10 text-center text-sm text-slate-500">No agencies registered.</div> : <div className="divide-y divide-slate-100 dark:divide-charcoal-700">
          {agencies.map(agency => <article key={agency.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/40"><Building2 size={19} /></div><div><div className="font-bold text-slate-900 dark:text-white">{agency.name}</div><div className="text-xs text-slate-500">{agency.code} · {agency.is_active ? 'Active' : 'Suspended'}</div></div></div>
            <div className="flex items-center gap-5 text-xs text-slate-500"><span className="flex items-center gap-1"><Users size={14} /> {agency.user_count} users</span><span className="flex items-center gap-1"><Building2 size={14} /> {agency.branch_count} branches</span><span>{agency.patient_count} patients</span>{agency.first_admin_email && <span className="hidden md:inline">Admin: {agency.first_admin_email}</span>}{agency.first_admin_status === 'pending_approval' && <button onClick={() => void resendInvite(agency)} className="flex items-center gap-1 rounded-lg bg-sky-50 px-3 py-2 font-bold text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"><Mail size={14} /> Resend invite</button>}<button onClick={() => void toggleStatus(agency)} className={`rounded-lg px-3 py-2 font-bold ${agency.is_active ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'}`}>{agency.is_active ? 'Suspend' : 'Activate'}</button></div>
          </article>)}
        </div>}
      </section>
    </div>
  );
};

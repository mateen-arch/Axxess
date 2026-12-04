import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, RefreshCw } from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import { UsersListView } from '../homehealth/UsersListView';

type Branch = { id: string; name: string; code: string; address?: string | null; phone?: string | null; isActive: boolean; createdAt: string };

export const AgencyAdministrationView: React.FC = () => {
  const { organization, authUser } = useHealthcare();
  const isAdmin = ['admin', 'agency_admin', 'administrator'].includes((authUser?.role || '').toLowerCase());
  const [section, setSection] = useState<'branches' | 'users' | 'forms'>('branches');
  const [formEntity, setFormEntity] = useState('patient');
  const [formConfiguration, setFormConfiguration] = useState<{ hiddenFields: string[]; requiredFields: string[] }>({ hiddenFields: [], requiredFields: [] });
  const [branches, setBranches] = useState<Branch[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', code: '', address: '', phone: '' });

  const loadBranches = useCallback(async () => {
    try { const result = await api.getAgencyBranches(); setBranches(result.branches || []); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load branches.'); }
  }, []);
  useEffect(() => { void loadBranches(); }, [loadBranches]);
  useEffect(() => { if (section === 'forms') api.getAgencyFormConfig(formEntity).then(result => { const defaults: Record<string, string[]> = { patient: ['firstName','lastName','sex','dob','ssn','mobile','clinicalManager','caseManager','assignedClinician','mrn','defaultServiceLocation'], physician: ['npiNo','addressLine1','city'], pharmacy: ['address','city','zip'], facility: ['address','city','zip'] }; setFormConfiguration({ ...result.configuration, requiredFields: result.configured ? result.configuration.requiredFields : (defaults[formEntity] || []) }); }).catch(err => setError(err instanceof Error ? err.message : 'Could not load form settings.')); }, [section, formEntity]);

  const createBranch = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError('');
    try { await api.createAgencyBranch(form); setForm({ name: '', code: '', address: '', phone: '' }); setFormOpen(false); await loadBranches(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not create branch.'); }
    finally { setSaving(false); }
  };

  const toggleBranch = async (branch: Branch) => {
    try { await api.setAgencyBranchStatus(branch.id, !branch.isActive); await loadBranches(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update branch.'); }
  };

  if (!isAdmin) return <div className="p-8 text-sm font-bold">Agency administrator access required.</div>;
  if (section === 'users') return <div className="flex h-full min-h-0 flex-col"><div className="border-b border-pearl-200 bg-white px-5 py-3 dark:border-charcoal-700 dark:bg-charcoal-850"><button onClick={() => setSection('branches')} className="text-xs font-bold text-rose-700">← Agency administration</button></div><UsersListView onBack={() => setSection('branches')} /></div>;
  if (section === 'forms') {
    const fieldSets: Record<string, Array<[string, string]>> = {
      patient: [['firstName','First name'],['lastName','Last name'],['sex','Sex'],['dob','Date of birth'],['middleInitial','Middle initial'],['ssn','Social Security number'],['maritalStatus','Marital status'],['mobile','Mobile phone'],['alternatePhone','Alternate phone'],['email','Email'],['clinicalManager','Clinical manager'],['caseManager','Case manager'],['assignedClinician','Assigned clinician'],['mrn','Patient ID / MRN'],['defaultServiceLocation','Default service location']],
      physician: [['middleInitial','Middle initial'],['credentials','Credentials'],['taxonomyCode','Taxonomy code'],['npiNo','NPI'],['medicaidProviderId','Medicaid provider ID'],['addressLine1','Address line 1'],['addressLine2','Address line 2'],['city','City'],['state','State'],['zip','ZIP'],['zip4','ZIP+4'],['phone','Phone'],['orderDeliveryMethod','Order delivery method'],['fax','Fax'],['email','Email'],['comments','Comments']],
      pharmacy: [['phone','Phone'],['fax','Fax'],['address','Address'],['city','City'],['state','State'],['zip','ZIP'],['contactPerson','Contact person'],['email','Email'],['comments','Comments']],
      facility: [['type','Type'],['phone','Phone'],['fax','Fax'],['address','Address'],['city','City'],['state','State'],['zip','ZIP'],['contactPerson','Contact person'],['email','Email'],['comments','Comments']],
      payer: [['name','Payer name'],['displayName','Display name'],['payerType','Payer type'],['sourceOfPayment','Source of payment'],['clearinghouse','Clearinghouse'],['payerId','Payer ID'],['providerIdCode','Provider ID code']],
      order: [['patient','Patient'],['physician','Physician'],['orderType','Order type'],['summaryTitle','Order title'],['dueDate','Due date'],['orderNarrative','Order notes']],
      schedule: [['patient','Patient'],['clinician','Clinician'],['title','Task title'],['visitType','Visit type'],['date','Date'],['notes','Notes']],
      report: [['name','Name'],['categoryName','Category'],['description','Description']],
      conversation: [['participants','Participants'],['subject','Subject'],['message','Message']],
    };
    const fields = fieldSets[formEntity] || [];
    const toggle = (key: string, list: 'hiddenFields' | 'requiredFields') => setFormConfiguration(current => ({ ...current, [list]: current[list].includes(key) ? current[list].filter(item => item !== key) : [...current[list], key] }));
    return <div className="h-full overflow-y-auto bg-pearl-100 p-4 dark:bg-charcoal-900 sm:p-7"><div className="mx-auto max-w-5xl space-y-5"><button onClick={() => setSection('branches')} className="text-xs font-bold text-rose-700">← Agency administration</button><header><h1 className="text-2xl font-black">Creation form fields</h1><p className="mt-1 text-sm text-slate-500">Choose which fields are shown and required for this agency.</p></header>{error && <div role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}<select value={formEntity} onChange={e => setFormEntity(e.target.value)} className="rounded-xl border border-pearl-300 bg-white px-3 py-2 text-sm"><option value="patient">Patient</option><option value="physician">Physician</option><option value="pharmacy">Pharmacy</option><option value="facility">Facility</option><option value="payer">Payer</option><option value="order">Order</option><option value="schedule">Schedule</option><option value="report">Report</option><option value="conversation">Conversation</option></select><section className="overflow-hidden rounded-2xl border border-pearl-200 bg-white dark:border-charcoal-700 dark:bg-charcoal-850"><div className="grid grid-cols-[1fr_100px_100px] gap-3 border-b p-3 text-xs font-black"><span>Field</span><span>Show</span><span>Required</span></div>{fields.map(([key,label]) => <div key={key} className="grid grid-cols-[1fr_100px_100px] items-center gap-3 border-b border-pearl-100 p-3 text-sm dark:border-charcoal-700"><span>{label}</span><input aria-label={`Show ${label}`} type="checkbox" checked={!formConfiguration.hiddenFields.includes(key)} onChange={() => toggle(key,'hiddenFields')} /><input aria-label={`Require ${label}`} type="checkbox" checked={formConfiguration.requiredFields.includes(key)} onChange={() => toggle(key,'requiredFields')} /></div>)}</section><button onClick={() => api.saveAgencyFormConfig(formEntity,formConfiguration).then(result => { setFormConfiguration(result.configuration); setError(''); }).catch(err => setError(err instanceof Error ? err.message : 'Could not save form settings.'))} className="rounded-xl bg-rose-700 px-4 py-2 text-sm font-bold text-white">Save field settings</button></div></div>;
  }

  return <div className="h-full overflow-y-auto bg-pearl-100 p-4 text-slate-900 dark:bg-charcoal-900 dark:text-slate-100 sm:p-7">
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-rose-700"><Building2 size={16} /> Agency Administration</div><h1 className="mt-1 text-2xl font-black">{organization.name}</h1><p className="mt-1 text-sm text-slate-500">Manage this agency’s branches, user access, and creation forms.</p></div><div className="flex gap-2"><button onClick={() => setSection('users')} className="rounded-xl border border-pearl-300 bg-white px-3 py-2 text-xs font-bold dark:border-charcoal-700 dark:bg-charcoal-800">Manage Users</button><button onClick={() => setSection('forms')} className="rounded-xl border border-pearl-300 bg-white px-3 py-2 text-xs font-bold dark:border-charcoal-700 dark:bg-charcoal-800">Creation Fields</button><button onClick={() => void loadBranches()} aria-label="Refresh branches" className="rounded-xl border border-pearl-300 bg-white p-2 dark:border-charcoal-700 dark:bg-charcoal-800"><RefreshCw size={16} /></button><button onClick={() => setFormOpen(v => !v)} className="flex items-center gap-1.5 rounded-xl bg-rose-700 px-3 py-2 text-xs font-bold text-white"><Plus size={15} /> Add Branch</button></div></header>
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {formOpen && <form onSubmit={createBranch} className="grid gap-3 rounded-2xl border border-pearl-200 bg-white p-4 dark:border-charcoal-700 dark:bg-charcoal-850 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs font-bold">Branch name<input required maxLength={150} value={form.name} onChange={e => setForm(v => ({ ...v, name: e.target.value }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 dark:border-charcoal-600 dark:bg-charcoal-900" /></label>
        <label className="space-y-1 text-xs font-bold">Branch code<input required maxLength={30} value={form.code} onChange={e => setForm(v => ({ ...v, code: e.target.value.toUpperCase() }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 dark:border-charcoal-600 dark:bg-charcoal-900" /></label>
        <label className="space-y-1 text-xs font-bold">Address<input value={form.address} onChange={e => setForm(v => ({ ...v, address: e.target.value }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 dark:border-charcoal-600 dark:bg-charcoal-900" /></label>
        <label className="space-y-1 text-xs font-bold">Phone<input value={form.phone} onChange={e => setForm(v => ({ ...v, phone: e.target.value }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 dark:border-charcoal-600 dark:bg-charcoal-900" /></label>
        <button disabled={saving} className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50 sm:col-span-2 lg:col-span-4">{saving ? 'Saving…' : 'Create Branch'}</button>
      </form>}
      <section className="overflow-hidden rounded-2xl border border-pearl-200 bg-white dark:border-charcoal-700 dark:bg-charcoal-850"><div className="border-b border-pearl-200 px-4 py-3 text-xs font-black dark:border-charcoal-700">Agency branches · {branches.length}</div>{branches.length === 0 ? <div className="p-8 text-center text-sm text-slate-500">No branches have been added yet.</div> : <div className="divide-y divide-pearl-100 dark:divide-charcoal-700">{branches.map(branch => <div key={branch.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><div><div className="text-sm font-bold">{branch.name}</div><div className="text-xs text-slate-500">{branch.code}{branch.address ? ` · ${branch.address}` : ''}{branch.phone ? ` · ${branch.phone}` : ''}</div></div><button onClick={() => void toggleBranch(branch)} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${branch.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{branch.isActive ? 'Active · Deactivate' : 'Inactive · Activate'}</button></div>)}</div>}</section>
    </div>
  </div>;
};

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Save, UserRound } from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import type { Patient } from '../../types';

interface HomeCareEditClientPageProps {
  patientId: string;
  onCancel: () => void;
  onSaved: () => void;
}

type ClientForm = {
  firstName: string; middleInitial: string; lastName: string; dob: string; gender: string;
  phone: string; secondaryPhone: string; email: string; street: string; city: string;
  state: string; zipCode: string; branch: string; clientType: string; startOfCareDate: string;
  caseManager: string; clinicalManager: string; assignedClinician: string; attendingPhysician: string;
  insuranceName: string; policyNumber: string; primaryContact: string; secondaryContact: string;
};

const toDateInput = (value?: string) => {
  if (!value) return '';
  const iso = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const us = String(value).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return us ? `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}` : '';
};

export const HomeCareEditClientPage: React.FC<HomeCareEditClientPageProps> = ({ patientId, onCancel, onSaved }) => {
  const { patients, refreshDashboardData } = useHealthcare();
  const patient = useMemo(() => patients.find((item) => String(item.id) === String(patientId) || String(item.mrn) === String(patientId)), [patients, patientId]);
  const [form, setForm] = useState<ClientForm | null>(null);
  const [extraDetails, setExtraDetails] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!patient) return;
    const rawPatient = patient as any;
    const address: Record<string, string> = typeof rawPatient.address === 'string' ? { street: rawPatient.address } : rawPatient.address || {};
    const savedDetails = (patient.admissionDetails || {}) as Record<string, any>;
    setExtraDetails(savedDetails);
    setForm({
      firstName: patient.firstName || '', middleInitial: savedDetails.middleInitial || '', lastName: patient.lastName || '',
      dob: toDateInput(patient.dob), gender: String(patient.gender || '').toLowerCase(), phone: patient.phone || '',
      secondaryPhone: patient.secondaryPhone || patient.altPhone || '', email: patient.email || '',
      street: address.street || patient.street || '', city: address.city || patient.city || '',
      state: address.state || patient.state || '', zipCode: address.zipCode || patient.zipCode || '',
      branch: patient.branch || '', clientType: savedDetails.clientType || rawPatient.clientType || 'non-medical',
      startOfCareDate: toDateInput(patient.startOfCareDate || rawPatient.startOfCare),
      caseManager: rawPatient.caseManager || '', clinicalManager: rawPatient.clinicalManager || '',
      assignedClinician: rawPatient.assignedClinician || patient.assignedNurseName || '',
      attendingPhysician: patient.attendingPhysician || '', insuranceName: patient.insuranceName || '',
      policyNumber: patient.policyNumber || '', primaryContact: patient.primaryContact || '',
      secondaryContact: patient.secondaryContact || '',
    });
  }, [patient]);

  const setField = (field: keyof ClientForm, value: string) => setForm((current) => current ? { ...current, [field]: value } : current);
  const detailFields = (value: Record<string, any>, prefix = ''): Array<{ path: string; value: any }> => Object.entries(value).flatMap(([key, item]) => {
    if (!prefix && ['middleInitial', 'clientType'].includes(key)) return [];
    const path = prefix ? `${prefix}.${key}` : key;
    if (item && typeof item === 'object' && !Array.isArray(item)) return detailFields(item, path);
    return [{ path, value: item }];
  });
  const updateDetail = (path: string, value: any) => setExtraDetails((current) => {
    const next = structuredClone(current);
    const parts = path.split('.');
    let target = next;
    for (const part of parts.slice(0, -1)) target = target[part] ||= {};
    target[parts[parts.length - 1]] = value;
    return next;
  });

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!patient || !form) return;
    if (!form.firstName.trim() || !form.lastName.trim()) {
      setError('First and last name are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.updatePatient(String(patient.id), {
        firstName: form.firstName.trim(), lastName: form.lastName.trim(), gender: form.gender,
        dob: form.dob || null, phone: form.phone, secondaryPhone: form.secondaryPhone || null,
        email: form.email || null, street: form.street, city: form.city, state: form.state,
        zipCode: form.zipCode, branch: form.branch, clientType: form.clientType,
        startOfCareDate: form.startOfCareDate || null, caseManager: form.caseManager,
        clinicalManager: form.clinicalManager, assignedClinician: form.assignedClinician,
        attendingPhysician: form.attendingPhysician, insuranceName: form.insuranceName,
        policyNumber: form.policyNumber, primaryContact: form.primaryContact,
        secondaryContact: form.secondaryContact, fallRisk: patient.fallRisk,
        hospitalizationRisk: patient.hospitalizationRisk, infectionRisk: patient.infectionRisk,
        fullCode: patient.fullCode,
        admissionDetails: { ...extraDetails, middleInitial: form.middleInitial, clientType: form.clientType },
      });
      await refreshDashboardData();
      onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save client changes.');
    } finally {
      setSaving(false);
    }
  };

  if (!patient || !form) return <div className="rounded-2xl border border-pearl-200 bg-white p-8 text-center text-sm text-slate-500">Client details are loading or this client is no longer available.</div>;

  const field = (label: string, key: keyof ClientForm, type = 'text') => (
    <label className="block space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300" key={key}>
      <span>{label}</span>
      <input type={type} value={form[key]} onChange={(event) => setField(key, event.target.value)} className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white" />
    </label>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-10">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pearl-200 bg-white p-5 dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600"><UserRound size={21} /></div><div><p className="text-[11px] font-black uppercase tracking-wider text-rose-600">Home Care / Clients</p><h1 className="text-xl font-black">Edit Client</h1><p className="text-xs text-slate-500">Update the existing client record. MRN {patient.mrn || '—'}</p></div></div>
        <button type="button" onClick={onCancel} className="inline-flex items-center gap-2 rounded-xl border border-pearl-200 px-3 py-2 text-xs font-bold"><ArrowLeft size={14} />Back</button>
      </header>
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</div>}
      <form onSubmit={handleSave} className="space-y-5">
        <section className="space-y-4 rounded-2xl border border-pearl-200 bg-white p-5 dark:border-charcoal-700 dark:bg-charcoal-850"><div><h2 className="font-black">Client information</h2><p className="mt-1 text-xs text-slate-500">Fields are prefilled from this client’s saved record.</p></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{field('First name', 'firstName')}{field('Middle initial', 'middleInitial')}{field('Last name', 'lastName')}{field('Date of birth', 'dob', 'date')}<label className="block space-y-1 text-xs font-semibold"><span>Sex</span><select value={form.gender} onChange={(event) => setField('gender', event.target.value)} className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-sm dark:border-charcoal-700 dark:bg-charcoal-800"><option value="">Select</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></label><label className="block space-y-1 text-xs font-semibold"><span>Client type</span><select value={form.clientType} onChange={(event) => setField('clientType', event.target.value)} className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-sm dark:border-charcoal-700 dark:bg-charcoal-800"><option value="non-medical">Non-medical</option><option value="medical">Medical</option></select></label>{field('Primary phone', 'phone', 'tel')}{field('Alternate phone', 'secondaryPhone', 'tel')}{field('Email', 'email', 'email')}</div></section>
        <section className="space-y-4 rounded-2xl border border-pearl-200 bg-white p-5 dark:border-charcoal-700 dark:bg-charcoal-850"><h2 className="font-black">Address</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{field('Street address', 'street')}{field('City', 'city')}{field('State', 'state')}{field('ZIP code', 'zipCode')}</div></section>
        <section className="space-y-4 rounded-2xl border border-pearl-200 bg-white p-5 dark:border-charcoal-700 dark:bg-charcoal-850"><h2 className="font-black">Care and contacts</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{field('Branch', 'branch')}{field('Start of care', 'startOfCareDate', 'date')}{field('Case manager', 'caseManager')}{field('Clinical manager', 'clinicalManager')}{field('Assigned clinician', 'assignedClinician')}{field('Attending physician', 'attendingPhysician')}{field('Insurance', 'insuranceName')}{field('Policy number', 'policyNumber')}{field('Primary contact', 'primaryContact')}{field('Secondary contact', 'secondaryContact')}</div></section>
        {detailFields(extraDetails).length > 0 && <section className="space-y-4 rounded-2xl border border-pearl-200 bg-white p-5 dark:border-charcoal-700 dark:bg-charcoal-850"><div><h2 className="font-black">Additional client details</h2><p className="mt-1 text-xs text-slate-500">Other saved admission and care details are prefilled below.</p></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{detailFields(extraDetails).map(({ path, value }) => <label key={path} className="block space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300"><span>{path.split('.').map(part => part.replace(/([A-Z])/g, ' $1')).join(' / ')}</span>{typeof value === 'boolean' ? <input type="checkbox" checked={value} onChange={(event) => updateDetail(path, event.target.checked)} className="h-4 w-4 accent-rose-600" /> : <input value={Array.isArray(value) ? value.join(', ') : String(value ?? '')} onChange={(event) => updateDetail(path, Array.isArray(value) ? event.target.value.split(',').map(item => item.trim()).filter(Boolean) : event.target.value)} className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-sm font-normal text-slate-900 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white" />}</label>)}</div></section>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onCancel} className="rounded-xl border border-pearl-200 px-4 py-2.5 text-xs font-bold">Cancel</button><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"><Save size={14} />{saving ? 'Saving…' : 'Save Changes'}</button></div>
      </form>
    </div>
  );
};

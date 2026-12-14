import React, { useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';

export interface HomeCareEditField {
  key: string;
  label: string;
  type?: 'text' | 'date' | 'textarea' | 'select' | 'checkbox';
  options?: string[];
}

interface HomeCareEditRecordModalProps {
  title: string;
  record: Record<string, any>;
  fields: HomeCareEditField[];
  onClose: () => void;
  onSave: (updated: Record<string, any>) => Promise<void>;
}

export const HomeCareEditRecordModal: React.FC<HomeCareEditRecordModalProps> = ({ title, record, fields, onClose, onSave }) => {
  const [values, setValues] = useState<Record<string, any>>(record);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => setValues(record), [record]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try { await onSave(values); onClose(); }
    catch (saveError) { setError(saveError instanceof Error ? saveError.message : 'Could not save changes.'); }
    finally { setSaving(false); }
  };
  const textInput = (field: HomeCareEditField) => Array.isArray(values[field.key]) ? values[field.key].join(', ') : values[field.key] ?? '';
  const changeText = (field: HomeCareEditField, value: string) => setValues((current) => ({ ...current, [field.key]: Array.isArray(current[field.key]) ? value.split(',').map((item) => item.trim()).filter(Boolean) : value }));
  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/40 p-4"><form onSubmit={submit} className="max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl border border-pearl-200 bg-white p-5 shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850"><header className="flex items-center justify-between"><div><p className="text-[10px] font-black uppercase tracking-wider text-rose-600">Home Care / Edit</p><h2 className="text-lg font-black">{title}</h2></div><button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 hover:bg-pearl-100"><X size={17} /></button></header><div className="grid gap-3 sm:grid-cols-2">{fields.map((field) => <label key={field.key} className={`block space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300 ${field.type === 'textarea' ? 'sm:col-span-2' : ''}`}><span>{field.label}</span>{field.type === 'checkbox' ? <input type="checkbox" checked={Boolean(values[field.key])} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.checked }))} className="h-4 w-4 accent-rose-600" /> : field.type === 'textarea' ? <textarea rows={4} value={textInput(field)} onChange={(event) => changeText(field, event.target.value)} className="w-full rounded-xl border border-pearl-200 bg-white p-3 text-sm font-normal dark:border-charcoal-700 dark:bg-charcoal-800" /> : field.type === 'select' ? <select value={textInput(field)} onChange={(event) => changeText(field, event.target.value)} className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-sm font-normal dark:border-charcoal-700 dark:bg-charcoal-800">{(field.options || []).map((option) => <option key={option} value={option}>{option}</option>)}</select> : <input type={field.type || 'text'} value={textInput(field)} onChange={(event) => changeText(field, event.target.value)} className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-sm font-normal dark:border-charcoal-700 dark:bg-charcoal-800" />}</label>)}</div>{error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-700">{error}</p>}<footer className="flex justify-end gap-2 border-t border-pearl-100 pt-3 dark:border-charcoal-700"><button type="button" onClick={onClose} className="rounded-xl border border-pearl-200 px-4 py-2 text-xs font-bold">Cancel</button><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"><Save size={14} />{saving ? 'Saving…' : 'Save Changes'}</button></footer></form></div>;
};

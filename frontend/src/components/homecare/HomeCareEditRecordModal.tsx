import React, { useEffect, useState } from 'react';
import { CalendarDays, Save, X } from 'lucide-react';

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
    try {
      await onSave(values);
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  const textInput = (field: HomeCareEditField) => Array.isArray(values[field.key]) ? values[field.key].join(', ') : values[field.key] ?? '';
  const changeText = (field: HomeCareEditField, value: string) => setValues((current) => ({
    ...current,
    [field.key]: Array.isArray(current[field.key]) ? value.split(',').map((item) => item.trim()).filter(Boolean) : value,
  }));
  const inputClass = 'h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-normal text-slate-900 outline-none transition focus:border-rose-400 focus:bg-white focus:ring-4 focus:ring-rose-100 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white dark:focus:bg-charcoal-850 dark:focus:ring-rose-950/40';

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <form onSubmit={submit} className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850">
        <header className="flex shrink-0 items-start justify-between border-b border-slate-100 bg-gradient-to-r from-rose-50 via-white to-white px-6 py-5 dark:border-charcoal-700 dark:from-rose-950/25 dark:via-charcoal-850 dark:to-charcoal-850 sm:px-8">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300"><CalendarDays size={20} /></span>
            <div>
              <p className="mb-1 text-[10px] font-black uppercase tracking-[0.16em] text-rose-600">Home Care <span className="px-1 text-slate-300">/</span> Edit</p>
              <h2 className="text-xl font-black tracking-tight text-slate-950 dark:text-white">{title}</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Update the order information below. Your changes will be saved to this record.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close" className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:hover:bg-charcoal-700 dark:hover:text-white"><X size={19} /></button>
        </header>

        <div className="grid flex-1 grid-cols-1 gap-x-5 gap-y-4 overflow-y-auto p-6 sm:grid-cols-2 sm:p-8">
          {fields.map((field) => (
            field.type === 'checkbox' ? (
              <label key={field.key} className="flex min-h-14 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50/50 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 dark:hover:bg-rose-950/20">
                <input type="checkbox" checked={Boolean(values[field.key])} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.checked }))} className="h-4 w-4 rounded accent-rose-600" />
                <span>{field.label}</span>
              </label>
            ) : (
              <label key={field.key} className={`block space-y-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 ${field.type === 'textarea' ? 'sm:col-span-2' : ''}`}>
                <span>{field.label}</span>
                {field.type === 'textarea' ? (
                  <textarea rows={4} value={textInput(field)} onChange={(event) => changeText(field, event.target.value)} className="min-h-28 w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm font-normal text-slate-900 outline-none transition focus:border-rose-400 focus:bg-white focus:ring-4 focus:ring-rose-100 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white dark:focus:bg-charcoal-850 dark:focus:ring-rose-950/40" />
                ) : field.type === 'select' ? (
                  <select value={textInput(field)} onChange={(event) => changeText(field, event.target.value)} className={inputClass}>
                    {(field.options || []).map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                ) : (
                  <input type={field.type || 'text'} value={textInput(field)} onChange={(event) => changeText(field, event.target.value)} className={inputClass} />
                )}
              </label>
            )
          ))}
        </div>

        {error && <p role="alert" className="mx-6 mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 sm:mx-8">{error}</p>}
        <footer className="flex shrink-0 justify-end gap-2.5 border-t border-slate-100 bg-slate-50/80 px-6 py-4 dark:border-charcoal-700 dark:bg-charcoal-900/60 sm:px-8">
          <button type="button" disabled={saving} onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"><Save size={14} />{saving ? 'Saving changes…' : 'Save Changes'}</button>
        </footer>
      </form>
    </div>
  );
};

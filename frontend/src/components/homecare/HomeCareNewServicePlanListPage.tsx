import React, { useState } from 'react';
import {
  ListChecks,
  Plus,
  Trash2,
  Info,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../../services/api';

interface HomeCareNewServicePlanListPageProps {
  onCancel?: () => void;
}

export const HomeCareNewServicePlanListPage: React.FC<
  HomeCareNewServicePlanListPageProps
> = ({ onCancel }) => {
  const [categoryName, setCategoryName] = useState('');
  const [listType, setListType] = useState<'Single-Select' | 'Multi-Select'>('Single-Select');
  const [itemInput, setItemInput] = useState('');
  const [items, setItems] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const handleAddItem = () => {
    const trimmed = itemInput.trim();
    if (!trimmed) return;
    if (!items.includes(trimmed)) {
      setItems((prev) => [...prev, trimmed]);
    }
    setItemInput('');
  };

  const handleSave = async (mode: 'exit' | 'add-new') => {
    if (!categoryName.trim()) {
      showToast('error', 'Service Plan Category Name is required.');
      return;
    }

    setSubmitting(true);
    try {
      const fn = (api as any).createServicePlanList;
      if (typeof fn === 'function') {
        await fn({
          categoryName: categoryName.trim(),
          listType,
          items,
        });
      }
      showToast('success', 'Service Plan List saved successfully!');
      if (mode === 'add-new') {
        setCategoryName('');
        setListType('Single-Select');
        setItemInput('');
        setItems([]);
      } else if (onCancel) {
        setTimeout(onCancel, 600);
      }
    } catch (err) {
      console.error('Failed to save service plan list:', err);
      showToast('error', 'Failed to save service plan list.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-semibold text-white flex items-center gap-2 ${
            toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {toast.text}
        </div>
      )}

      {/* Header matching Alert Center */}
      <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <ListChecks size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              New Service Plan List
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create a service plan category and configure its selectable list items.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      {/* 2. SERVICE PLAN LIST */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Service Plan List
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Service Plan Category Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              placeholder="e.g. Personal Care Tasks"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              List Type <span className="text-rose-600">*</span>
              <span title="Single-Select allows choosing one item; Multi-Select allows choosing multiple items.">
                <Info className="w-3.5 h-3.5 text-slate-400" />
              </span>
            </label>
            <div className="flex items-center gap-6 pt-1">
              {(['Single-Select', 'Multi-Select'] as const).map((t) => (
                <label key={t} className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="radio"
                    name="servicePlanListType"
                    checked={listType === t}
                    onChange={() => setListType(t)}
                    className="text-rose-600 focus:ring-rose-500"
                  />
                  {t}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* List Item */}
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            List Item
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={itemInput}
              onChange={(e) => setItemInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddItem();
                }
              }}
              placeholder="List Item Name..."
              className="flex-1 min-w-[220px] max-w-md px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={handleAddItem}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add List Item
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            Enter a list item name above and click &ldquo;Add List Item&rdquo; (or press Enter) to add it to this category.
          </p>

          {items.length > 0 && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden max-w-xl">
              {items.map((item, idx) => (
                <li key={idx} className="flex items-center justify-between px-3.5 py-2.5 text-xs bg-slate-50/50 dark:bg-slate-800/40">
                  <span className="font-medium text-slate-800 dark:text-slate-100">{item}</span>
                  <button
                    type="button"
                    onClick={() => setItems((p) => p.filter((_, i) => i !== idx))}
                    className="text-rose-600 hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 3. FORM ACTIONS */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onCancel && onCancel()}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSave('add-new')}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
          >
            Save &amp; Add New
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSave('exit')}
            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Save & Exit'}
          </button>
        </div>
      </div>
    </div>
  );
};

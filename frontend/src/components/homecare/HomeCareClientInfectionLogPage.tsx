import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Search,
  Plus,
  PenTool,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface HomeCareClientInfectionLogPageProps {
  onExit?: () => void;
  onNavigate?: (tabId: string) => void;
}

const INFECTION_TYPES = [
  'Gastrointestinal',
  'Respiratory',
  'Skin',
  'Wound',
  'Urinary',
  'Other',
];

const MAX_CHARS = 2000;

export const HomeCareClientInfectionLogPage: React.FC<HomeCareClientInfectionLogPageProps> = ({
  onExit,
  onNavigate,
}) => {
  const { patients } = useHealthcare();
  const [physicians, setPhysicians] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);

  useEffect(() => {
    const pFn = (api as any).getPhysicians;
    if (typeof pFn === 'function') {
      pFn().then((res: any) => setPhysicians(Array.isArray(res) ? res : res?.physicians || [])).catch(() => {});
    }
    const tFn = (api as any).getTemplates;
    if (typeof tFn === 'function') {
      tFn().then((res: any) => setTemplates(Array.isArray(res) ? res : res?.templates || [])).catch(() => {});
    }
  }, []);

  // a. Details
  const [clientSearch, setClientSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [carePeriod, setCarePeriod] = useState('');
  const [infectionDate, setInfectionDate] = useState(new Date().toISOString().slice(0, 10));
  const [physician, setPhysician] = useState('');

  // b. Status (required radio groups)
  const [treatmentPrescribed, setTreatmentPrescribed] = useState<'Yes' | 'No' | 'N/A' | ''>('');
  const [mdNotified, setMdNotified] = useState<'Yes' | 'No' | 'N/A' | ''>('');
  const [newOrdersReceived, setNewOrdersReceived] = useState<'Yes' | 'No' | 'N/A' | ''>('');

  // c. Type of Infection
  const [infectionTypes, setInfectionTypes] = useState<string[]>([]);
  const [otherInfectionText, setOtherInfectionText] = useState('');

  // d. Notes
  const [treatmentAntibiotic, setTreatmentAntibiotic] = useState('');
  const [narrative, setNarrative] = useState('');
  const [followUp, setFollowUp] = useState('');

  // 3. Electronic Signature
  const [signature, setSignature] = useState('');
  const [signatureDate, setSignatureDate] = useState(new Date().toISOString().slice(0, 10));
  const [signatureTime, setSignatureTime] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (q.length < 3) return patients || [];
    return (patients || []).filter((p: any) =>
      `${p.firstName || ''} ${p.lastName || ''} ${p.mrn || ''}`.toLowerCase().includes(q)
    );
  }, [patients, clientSearch]);

  const carePeriodOptions = useMemo(() => {
    const client = (patients || []).find((p: any) => String(p.id) === selectedClientId) as any;
    if (!client) return [];
    const list: string[] = [];
    if (client.startOfCare) list.push(`${client.startOfCare} - Open`);
    if (client.socDate && !list.some((x) => x.startsWith(client.socDate))) {
      list.push(`${client.socDate} - Open`);
    }
    if (list.length === 0) list.push('Current Care Period');
    return list;
  }, [patients, selectedClientId]);

  useEffect(() => {
    if (carePeriodOptions.length > 0) setCarePeriod(carePeriodOptions[0]);
    else setCarePeriod('');
  }, [carePeriodOptions]);

  const toggleInfectionType = (val: string) => {
    setInfectionTypes((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]
    );
  };

  const applyTemplate = (
    tplId: string,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const tpl = templates.find((t) => String(t.id) === tplId);
    if (tpl) {
      const content = tpl.text || tpl.content || tpl.title || '';
      setter((prev) => (prev ? `${prev}\n${content}` : content));
    }
  };

  const handleAction = async (mode: 'save-close' | 'complete') => {
    if (!selectedClientId || !carePeriod || !infectionDate || !treatmentPrescribed || !mdNotified || !newOrdersReceived) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }

    setSubmitting(true);
    try {
      const fn = (api as any).createInfectionLog;
      if (typeof fn === 'function') {
        await fn({
          patientId: selectedClientId,
          carePeriod,
          infectionDate,
          physician,
          treatmentPrescribed,
          mdNotified,
          newOrdersReceived,
          infectionTypes,
          otherInfectionText,
          treatmentAntibiotic,
          narrative,
          followUp,
          signature,
          signatureDate,
          signatureTime,
          status: mode === 'complete' ? 'Completed' : 'Saved',
        });
      }

      showToast('success', mode === 'complete' ? 'Client Infection Log completed!' : 'Client Infection Log saved!');
      if (onExit) setTimeout(onExit, 600);
    } catch (err) {
      console.error('Failed to save infection log:', err);
      showToast('error', 'Failed to save client infection log.');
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
            <ShieldAlert size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Client Infection Log
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Record and monitor client infections, treatments, and physician notifications.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      {/* 2. INFECTION */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-6">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Infection
        </h2>

        {/* a. Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Client <span className="text-rose-600">*</span>
            </label>
            <div className="relative mb-1.5">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Search client..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <select
              required
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">-- Select Client --</option>
              {filteredClients.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.lastName}, {p.firstName} {p.mrn ? `(${p.mrn})` : ''}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-slate-400">Enter at least 3 characters to search</span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Care Period <span className="text-rose-600">*</span>
            </label>
            <select
              required
              value={carePeriod}
              onChange={(e) => setCarePeriod(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {carePeriodOptions.length === 0 ? (
                <option value="">Select a client first</option>
              ) : (
                carePeriodOptions.map((cp) => <option key={cp} value={cp}>{cp}</option>)
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Date of Infection <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              required
              value={infectionDate}
              onChange={(e) => setInfectionDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Physician
            </label>
            <input
              type="text"
              list="inf-physicians-list"
              placeholder="Search physician..."
              value={physician}
              onChange={(e) => setPhysician(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <datalist id="inf-physicians-list">
              {physicians.map((ph: any) => (
                <option key={ph.id} value={ph.name || `${ph.firstName} ${ph.lastName}`} />
              ))}
            </datalist>
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('create-physician')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> New Physician
            </button>
          </div>
        </div>

        {/* b. Status */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          {[
            { label: 'Treatment Prescribed', value: treatmentPrescribed, setter: setTreatmentPrescribed },
            { label: 'M.D. Notified', value: mdNotified, setter: setMdNotified },
            { label: 'New Orders Received', value: newOrdersReceived, setter: setNewOrdersReceived },
          ].map((item) => (
            <div key={item.label} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                {item.label} <span className="text-rose-600">*</span>
              </span>
              <div className="flex items-center gap-4">
                {(['Yes', 'No', 'N/A'] as const).map((opt) => (
                  <label key={opt} className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="radio"
                      name={`inf-${item.label}`}
                      checked={item.value === opt}
                      onChange={() => item.setter(opt)}
                      className="text-rose-600"
                    />
                    {opt}
                  </label>
                ))}
              </div>
              {item.label === 'New Orders Received' && (
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate('create-order')}
                  className="mt-2.5 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> New Order
                </button>
              )}
            </div>
          ))}
        </div>

        {/* c. Type of Infection */}
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Type of Infection
          </span>
          <div className="flex flex-wrap items-center gap-6">
            {INFECTION_TYPES.map((t) => (
              <label key={t} className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={infectionTypes.includes(t)}
                  onChange={() => toggleInfectionType(t)}
                  className="rounded border-slate-300 text-rose-600"
                />
                {t}
              </label>
            ))}
          </div>
          {infectionTypes.includes('Other') && (
            <input
              type="text"
              value={otherInfectionText}
              onChange={(e) => setOtherInfectionText(e.target.value)}
              placeholder="Specify other infection type..."
              className="w-full max-w-md px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 mt-2"
            />
          )}
        </div>

        {/* d. Notes */}
        <div className="space-y-5 pt-2 border-t border-slate-200 dark:border-slate-800">
          {[
            { label: 'Treatment/Antibiotic', value: treatmentAntibiotic, setter: setTreatmentAntibiotic },
            { label: 'Narrative', value: narrative, setter: setNarrative },
            { label: 'Follow Up', value: followUp, setter: setFollowUp },
          ].map((field) => (
            <div key={field.label} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">{field.label}</label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    applyTemplate(e.target.value, field.setter);
                    e.target.value = '';
                  }}
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="">Search for Template</option>
                  {templates.map((tpl: any) => (
                    <option key={tpl.id} value={tpl.id}>{tpl.title || tpl.name}</option>
                  ))}
                </select>
              </div>
              <textarea
                rows={3}
                maxLength={MAX_CHARS}
                value={field.value}
                onChange={(e) => field.setter(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <div className="text-right text-[11px] text-slate-400">
                {MAX_CHARS - field.value.length} characters remaining
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. ELECTRONIC SIGNATURE */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
          <PenTool className="w-4 h-4" /> Electronic Signature
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Signature</label>
            <input type="text" value={signature} onChange={(e) => setSignature(e.target.value)} placeholder="Enter electronic signature..." className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Signature Date</label>
            <input type="date" value={signatureDate} onChange={(e) => setSignatureDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Signature Time</label>
            <input type="time" value={signatureTime} onChange={(e) => setSignatureTime(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
        </div>
      </section>

      {/* 4. FORM ACTIONS */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        <button type="button" onClick={() => onExit && onExit()} className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold">
          Exit
        </button>
        <button type="button" disabled={submitting} onClick={() => handleAction('save-close')} className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
          Save and Close
        </button>
        <button type="button" disabled={submitting} onClick={() => handleAction('complete')} className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">
          {submitting ? 'Saving...' : 'Complete'}
        </button>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useMemo } from 'react';
import {
  FilePlus2,
  CheckCircle2,
  AlertTriangle,
  Search,
  Stethoscope,
  PenTool,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface HomeCareNewOrderPageProps {
  onExit?: () => void;
}

export const HomeCareNewOrderPage: React.FC<HomeCareNewOrderPageProps> = ({ onExit }) => {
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

  // 2. Regarding
  const [clientSearch, setClientSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [carePeriod, setCarePeriod] = useState('');
  const [forNextCarePeriod, setForNextCarePeriod] = useState(false);
  const [orderDate, setOrderDate] = useState(new Date().toISOString().slice(0, 10));
  const [orderTime, setOrderTime] = useState('');

  // 3. Physician
  const [physician, setPhysician] = useState('');
  const [doNotSend, setDoNotSend] = useState(false);
  const [noSignatureRequired, setNoSignatureRequired] = useState(false);

  // 4. Order Text
  const [summaryTitle, setSummaryTitle] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [orderDescription, setOrderDescription] = useState('');
  const [readBackVerified, setReadBackVerified] = useState(false);

  // 5. Electronic Signature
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

  const handleAction = async (mode: 'save-exit' | 'complete') => {
    if (!selectedClientId || !carePeriod || !orderDate || !orderTime || !physician || !summaryTitle.trim() || !orderDescription.trim()) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }

    setSubmitting(true);
    try {
      const fn = (api as any).createOrder;
      if (typeof fn === 'function') {
        await fn({
          patientId: selectedClientId,
          carePeriod,
          forNextCarePeriod,
          orderDate,
          orderTime,
          physicianName: physician,
          doNotSend,
          noSignatureRequired,
          title: summaryTitle.trim(),
          description: orderDescription.trim(),
          readBackVerified,
          signature: signature.trim(),
          signatureDate,
          signatureTime,
          status: mode === 'complete' ? 'Completed' : 'Saved',
        });
      }

      showToast('success', mode === 'complete' ? 'Order completed!' : 'Order saved!');
      if (onExit) setTimeout(onExit, 600);
    } catch (err) {
      console.error('Failed to save order:', err);
      showToast('error', 'Failed to save order. Please try again.');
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
            <FilePlus2 size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">New Order</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create a new physician order for a home care client.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      {/* 2. REGARDING */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Regarding
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Client Name <span className="text-rose-600">*</span>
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
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 mt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={forNextCarePeriod}
                onChange={(e) => setForNextCarePeriod(e.target.checked)}
                className="rounded border-slate-300 text-rose-600"
              />
              This order is for the next care period
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Date <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              required
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Time <span className="text-rose-600">*</span>
            </label>
            <input
              type="time"
              required
              value={orderTime}
              onChange={(e) => setOrderTime(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
      </section>

      {/* 3. PHYSICIAN */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
          <Stethoscope className="w-4 h-4" /> Physician
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Physician <span className="text-rose-600">*</span>
            </label>
            <select
              required
              value={physician}
              onChange={(e) => setPhysician(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">-- Select Physician --</option>
              {physicians.map((ph: any) => {
                const name = ph.name || `${ph.firstName} ${ph.lastName}`;
                return <option key={ph.id} value={name}>{name}</option>;
              })}
            </select>
          </div>
          <div className="flex flex-col gap-2 pt-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={doNotSend}
                onChange={(e) => setDoNotSend(e.target.checked)}
                className="rounded border-slate-300 text-rose-600"
              />
              Do not send
            </label>
            {!doNotSend && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={noSignatureRequired}
                  onChange={(e) => setNoSignatureRequired(e.target.checked)}
                  className="rounded border-slate-300 text-rose-600"
                />
                No physician signature required
              </label>
            )}
          </div>
        </div>
      </section>

      {/* 4. ORDER TEXT */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Order Text
        </h2>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Summary/Title <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            required
            value={summaryTitle}
            onChange={(e) => setSummaryTitle(e.target.value)}
            placeholder="Enter order summary or title..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Order Description <span className="text-rose-600">*</span>
            </label>
            <select
              value={selectedTemplateId}
              onChange={(e) => {
                setSelectedTemplateId(e.target.value);
                const tpl = templates.find((t) => String(t.id) === e.target.value);
                if (tpl) {
                  const content = tpl.text || tpl.content || tpl.title || '';
                  setOrderDescription((prev) => (prev ? `${prev}\n${content}` : content));
                }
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
            rows={5}
            required
            value={orderDescription}
            onChange={(e) => setOrderDescription(e.target.value)}
            placeholder="Enter full order description..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-1.5">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Order Read Back and Verified
          </div>
          <p className="text-[11px] text-slate-500">
            Confirm that verbal or telephone orders have been read back and verified with the ordering physician.
          </p>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={readBackVerified}
              onChange={(e) => setReadBackVerified(e.target.checked)}
              className="rounded border-slate-300 text-rose-600"
            />
            Order read back and verified
          </label>
        </div>
      </section>

      {/* 5. ELECTRONIC SIGNATURE */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
          <PenTool className="w-4 h-4" /> Electronic Signature
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Signature</label>
            <input
              type="text"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="Enter electronic signature..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Signature Date</label>
            <input
              type="date"
              value={signatureDate}
              onChange={(e) => setSignatureDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Signature Time</label>
            <input
              type="time"
              value={signatureTime}
              onChange={(e) => setSignatureTime(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
      </section>

      {/* 6. FORM ACTIONS */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={() => onExit && onExit()}
          className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
        >
          Exit
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => handleAction('save-exit')}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
        >
          Save and Exit
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => handleAction('complete')}
          className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
        >
          {submitting ? 'Saving...' : 'Complete'}
        </button>
      </div>
    </div>
  );
};

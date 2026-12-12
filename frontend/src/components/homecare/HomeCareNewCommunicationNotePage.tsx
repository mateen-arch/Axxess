import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  Search,
  Send,
  PenTool,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface HomeCareNewCommunicationNotePageProps {
  onExit?: () => void;
}

const MAX_SUBJECT_CHARS = 100;

export const HomeCareNewCommunicationNotePage: React.FC<HomeCareNewCommunicationNotePageProps> = ({
  onExit,
}) => {
  const { clinicians, patients, authUser } = useHealthcare();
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
  const [noteDate, setNoteDate] = useState(new Date().toISOString().slice(0, 10));

  // 3. Physician
  const [physician, setPhysician] = useState('');

  // 4. Communication Text
  const [subject, setSubject] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [text, setText] = useState('');

  // 5. Messaging
  const [sendAsMessage, setSendAsMessage] = useState(false);
  const [recipientType, setRecipientType] = useState<'Recipient' | 'Employee Tags'>('Recipient');
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [recipientSearch, setRecipientSearch] = useState('');

  // 6. Electronic Signature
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

  const handleAction = async (mode: 'save' | 'save-exit' | 'complete') => {
    if (!selectedClientId || !carePeriod || !noteDate || !subject.trim() || !text.trim()) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }

    setSubmitting(true);
    try {
      const fn = (api as any).createCommunicationNote;
      if (typeof fn === 'function') {
        await fn({
          patientId: selectedClientId,
          carePeriod,
          date: noteDate,
          physician,
          subject: subject.trim(),
          text: text.trim(),
          signature: signature.trim(),
          signatureDate,
          signatureTime,
          status: mode === 'complete' ? 'Completed' : 'Saved',
        });
      }

      if (mode === 'complete' && sendAsMessage) {
        const senderName =
          (authUser as any)?.fullName || (authUser as any)?.name || authUser?.email || 'Agency User';
        await api.createMessage({
          to: physician || 'Care Team',
          toName: physician || 'Care Team',
          from: authUser?.email || senderName,
          fromName: senderName,
          subject: `Communication Note: ${subject.trim()}`,
          body: text.trim(),
          patientId: selectedClientId,
          folder: 'inbox',
          serviceLine: 'home_care',
        });
      }

      showToast(
        'success',
        mode === 'complete' ? 'Communication Note completed!' : 'Communication Note saved!'
      );
      if (mode === 'save-exit' || mode === 'complete') {
        if (onExit) setTimeout(onExit, 600);
      }
    } catch (err) {
      console.error('Failed to save communication note:', err);
      showToast('error', 'Failed to save communication note.');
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
            <FileText size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              New Communication Note
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Document clinical or care-coordination communications for a client.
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                carePeriodOptions.map((cp) => (
                  <option key={cp} value={cp}>{cp}</option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Date <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              required
              value={noteDate}
              onChange={(e) => setNoteDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
      </section>

      {/* 3. PHYSICIAN */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Physician
        </h2>
        <div className="max-w-md">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Physician
          </label>
          <select
            value={physician}
            onChange={(e) => setPhysician(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="">-- Select Physician --</option>
            {physicians.map((ph: any) => {
              const name = ph.name || `${ph.firstName} ${ph.lastName}`;
              return (
                <option key={ph.id} value={name}>{name}</option>
              );
            })}
          </select>
        </div>
      </section>

      {/* 4. COMMUNICATION TEXT */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Communication Text
        </h2>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Subject Line <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={MAX_SUBJECT_CHARS}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Enter subject line..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <div className="text-right text-[11px] text-slate-400 mt-1">
            {MAX_SUBJECT_CHARS - subject.length} characters remaining
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Text <span className="text-rose-600">*</span>
            </label>
            <select
              value={selectedTemplateId}
              onChange={(e) => {
                setSelectedTemplateId(e.target.value);
                const tpl = templates.find((t) => String(t.id) === e.target.value);
                if (tpl) {
                  const content = tpl.text || tpl.content || tpl.title || '';
                  setText((prev) => (prev ? `${prev}\n${content}` : content));
                }
              }}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">Search for Template</option>
              {templates.map((tpl: any) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.title || tpl.name}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={5}
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Enter communication note details..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>
      </section>

      {/* 5. MESSAGING */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
          <Send className="w-4 h-4" /> Messaging
        </h2>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
          <input
            type="radio"
            checked={sendAsMessage}
            onClick={() => setSendAsMessage((p) => !p)}
            onChange={() => {}}
            className="text-rose-600 focus:ring-rose-500"
          />
          Send note as a message when completed
        </label>

        {sendAsMessage && (
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-6 text-xs text-slate-700 dark:text-slate-300">
              {(['Recipient', 'Employee Tags'] as const).map((rt) => (
                <label key={rt} className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="radio"
                    name="commRecipientType"
                    checked={recipientType === rt}
                    onChange={() => setRecipientType(rt)}
                    className="text-rose-600 focus:ring-rose-500"
                  />
                  <span>{rt}</span>
                </label>
              ))}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Recipients <span className="text-rose-600">*</span>
              </label>
              {selectedRecipients.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedRecipients.map((r) => (
                    <span key={r} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                      {r}
                      <button type="button" onClick={() => setSelectedRecipients((p) => p.filter((x) => x !== r))} className="hover:text-rose-900">×</button>
                    </span>
                  ))}
                </div>
              )}
              <input
                type="text"
                value={recipientSearch}
                onChange={(e) => setRecipientSearch(e.target.value)}
                placeholder="Select Recipient(s)"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
              />
              {recipientSearch.trim().length >= 3 && (
                <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 space-y-0.5">
                  {(clinicians || [])
                    .filter((c: any) => String(c.name || '').toLowerCase().includes(recipientSearch.toLowerCase()))
                    .map((c: any) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          if (!selectedRecipients.includes(c.name)) {
                            setSelectedRecipients((p) => [...p, c.name]);
                          }
                          setRecipientSearch('');
                        }}
                        className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {c.name}
                      </button>
                    ))}
                </div>
              )}
              <p className="text-[11px] italic text-slate-400">Please enter at least 3 characters to search</p>
            </div>
          </div>
        )}
      </section>

      {/* 6. ELECTRONIC SIGNATURE */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
          <PenTool className="w-4 h-4" /> Electronic Signature
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Signature
            </label>
            <input
              type="text"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="Enter electronic signature..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Signature Date
            </label>
            <input
              type="date"
              value={signatureDate}
              onChange={(e) => setSignatureDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Signature Time
            </label>
            <input
              type="time"
              value={signatureTime}
              onChange={(e) => setSignatureTime(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
      </section>

      {/* 7. FORM ACTIONS */}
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
          onClick={() => handleAction('save')}
          className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
        >
          Save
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

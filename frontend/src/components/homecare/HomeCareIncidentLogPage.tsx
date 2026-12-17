import React, { useState, useEffect } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Send,
  PenTool,
  Users,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

interface HomeCareIncidentLogPageProps {
  onExit?: () => void;
  onNavigate?: (tabId: string) => void;
}

const INCIDENT_TYPES = [
  'Abuse/Neglect',
  'Client Care Error',
  'Complaint',
  'DME Malfunction',
  'Fall with injury',
  'Fall without injury',
  'Medication Issue',
  'Missing/Damaged Property',
  'Near fall',
  'Physical Altercation',
  'Protected Health Information Breach',
  'Service Failure',
  'Verbal Altercation',
  'Other',
];

const INDIVIDUAL_OPTIONS = ['Client', 'Caregiver', 'Employee/Contractor', 'Other'];
const MAX_CHARS = 2000;

export const HomeCareIncidentLogPage: React.FC<HomeCareIncidentLogPageProps> = ({
  onExit,
  onNavigate,
}) => {
  const branches = useAgencyBranches();
  const { patients, clinicians, authUser } = useHealthcare();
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

  // 2. Information
  const [involvesClient, setInvolvesClient] = useState(false);
  const [involvesEmployee, setInvolvesEmployee] = useState(false);
  const [incidentClientId, setIncidentClientId] = useState('');
  const [incidentCarePeriod, setIncidentCarePeriod] = useState('');
  const [incidentEmployee, setIncidentEmployee] = useState('');
  const [incidentBranch, setIncidentBranch] = useState('Standard Home Care');
  const [incidentType, setIncidentType] = useState('');
  const [otherIncidentTypeText, setOtherIncidentTypeText] = useState('');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [physician, setPhysician] = useState('');
  const [mdNotified, setMdNotified] = useState<'N/A' | 'Yes' | 'No'>('N/A');
  const [familyNotified, setFamilyNotified] = useState<'N/A' | 'Yes' | 'No'>('N/A');
  const [newOrdersReceived, setNewOrdersReceived] = useState<'N/A' | 'Yes' | 'No'>('N/A');

  // 3. Individuals Involved
  const [individuals, setIndividuals] = useState<string[]>([]);
  const [individualOtherText, setIndividualOtherText] = useState('');

  // 4. Description
  const [description, setDescription] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [ordersText, setOrdersText] = useState('');
  const [followUp, setFollowUp] = useState('');

  // 5. Messaging
  const [sendAsMessage, setSendAsMessage] = useState(false);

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

  const toggleIndividual = (val: string) => {
    setIndividuals((prev) =>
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

  const handleAction = async (mode: 'save' | 'complete') => {
    if ((!involvesClient && !involvesEmployee) || !incidentType || !incidentDate) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }

    setSubmitting(true);
    try {
      const fn = (api as any).createIncidentLog;
      if (typeof fn === 'function') {
        await fn({
          involvesClient,
          involvesEmployee,
          incidentType,
          incidentDate,
          physician,
          mdNotified,
          familyNotified,
          newOrdersReceived,
          individuals,
          individualOtherText,
          description,
          actionTaken,
          ordersText,
          followUp,
          signature,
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
          subject: `Incident Log: ${incidentType}`,
          body: description || `Incident reported on ${incidentDate}.`,
          folder: 'inbox',
          serviceLine: 'home_care',
        });
      }

      showToast('success', mode === 'complete' ? 'Incident Log completed!' : 'Incident Log saved!');
      if (mode === 'complete' && onExit) {
        setTimeout(onExit, 600);
      }
    } catch (err) {
      console.error('Failed to save incident log:', err);
      showToast('error', 'Failed to save incident log.');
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
            <AlertOctagon size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">Incident Log</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Document and track client or employee incidents, interventions, and follow-up.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      {/* 2. INFORMATION */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Information
        </h2>

        <div>
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Does this incident involve a client or employee? <span className="text-rose-600">*</span>
          </span>
          <div className="flex items-center gap-6">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={involvesClient} onChange={(e) => setInvolvesClient(e.target.checked)} className="rounded border-slate-300 text-rose-600" />
              Client
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={involvesEmployee} onChange={(e) => setInvolvesEmployee(e.target.checked)} className="rounded border-slate-300 text-rose-600" />
              Employee
            </label>
          </div>
          {(involvesClient || involvesEmployee) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
              {involvesClient && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Client <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={incidentClientId}
                      onChange={(e) => {
                        setIncidentClientId(e.target.value);
                        const c = (patients || []).find((p: any) => String(p.id) === e.target.value) as any;
                        setIncidentCarePeriod(c?.startOfCare ? `${c.startOfCare} - Open` : 'Current Care Period');
                      }}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="">Select Client</option>
                      {(patients || []).map((p: any) => (
                        <option key={p.id} value={p.id}>{p.lastName}, {p.firstName}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Care Period <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={incidentCarePeriod}
                      onChange={(e) => setIncidentCarePeriod(e.target.value)}
                      placeholder="Select Care Period"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                </>
              )}
              {involvesEmployee && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Employee <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={incidentEmployee}
                      onChange={(e) => setIncidentEmployee(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="">Select Employee</option>
                      {(clinicians || []).map((c: any) => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Branch
                    </label>
                    <select
                      value={incidentBranch}
                      onChange={(e) => setIncidentBranch(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      {branches.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Type of Incident <span className="text-rose-600">*</span>
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {INCIDENT_TYPES.map((t) => (
              <label key={t} className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="radio"
                  name="incidentType"
                  value={t}
                  checked={incidentType === t}
                  onChange={(e) => setIncidentType(e.target.value)}
                  className="text-rose-600 focus:ring-rose-500"
                />
                {t}
              </label>
            ))}
          </div>
          {incidentType === 'Other' && (
            <div className="mt-3 space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Specify Other Type of Incident
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={otherIncidentTypeText}
                onChange={(e) => setOtherIncidentTypeText(e.target.value)}
                placeholder="Describe other type of incident (max 500 characters)..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <div className="text-right text-[11px] text-slate-400">
                {500 - otherIncidentTypeText.length} characters remaining
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Date of Incident <span className="text-rose-600">*</span>
            </label>
            <input type="date" required value={incidentDate} onChange={(e) => setIncidentDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Physician</label>
            <select value={physician} onChange={(e) => setPhysician(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">-- Select Physician --</option>
              {physicians.map((ph: any) => {
                const name = ph.name || `${ph.firstName} ${ph.lastName}`;
                return <option key={ph.id} value={name}>{name}</option>;
              })}
            </select>
          </div>
          <div>
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('create-physician')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add New Physician
            </button>
          </div>
        </div>

        {/* Notification Status */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          {[
            { label: 'MD Notified', value: mdNotified, setter: setMdNotified },
            { label: 'Family/Caregiver Notified', value: familyNotified, setter: setFamilyNotified },
            { label: 'New Orders Received', value: newOrdersReceived, setter: setNewOrdersReceived },
          ].map((item) => (
            <div key={item.label} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">{item.label}</span>
              <div className="flex items-center gap-4">
                {(['N/A', 'Yes', 'No'] as const).map((opt) => (
                  <label key={opt} className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="radio"
                      name={item.label}
                      checked={item.value === opt}
                      onChange={() => item.setter(opt)}
                      className="text-rose-600"
                    />
                    {opt}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. INDIVIDUALS INVOLVED */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
          <Users className="w-4 h-4" /> Individuals Involved
        </h2>
        <div className="flex flex-wrap items-center gap-6">
          {INDIVIDUAL_OPTIONS.map((opt) => (
            <label key={opt} className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={individuals.includes(opt)}
                onChange={() => toggleIndividual(opt)}
                className="rounded border-slate-300 text-rose-600"
              />
              {opt}
            </label>
          ))}
        </div>
        {individuals.includes('Other') && (
          <input
            type="text"
            value={individualOtherText}
            onChange={(e) => setIndividualOtherText(e.target.value)}
            placeholder="Specify other individual(s) involved..."
            className="w-full max-w-md px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 mt-2"
          />
        )}
      </section>

      {/* 4. DESCRIPTION */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Description
        </h2>
        {[
          { label: 'Description (Describe Incident)', value: description, setter: setDescription },
          { label: 'Action Taken/Interventions Performed', value: actionTaken, setter: setActionTaken },
          { label: 'Orders', value: ordersText, setter: setOrdersText },
          { label: 'Follow-Up', value: followUp, setter: setFollowUp },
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
      </section>

      {/* 5. MESSAGING */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
          <Send className="w-4 h-4" /> Messaging
        </h2>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={sendAsMessage}
            onChange={(e) => setSendAsMessage(e.target.checked)}
            className="rounded border-slate-300 text-rose-600"
          />
          Send as Message (send this incident log as a message when completed)
        </label>
      </section>

      {/* 6. ELECTRONIC SIGNATURE */}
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

      {/* 7. FORM ACTIONS */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        <button type="button" onClick={() => onExit && onExit()} className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold">
          Exit
        </button>
        <button type="button" disabled={submitting} onClick={() => handleAction('save')} className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
          Save
        </button>
        <button type="button" disabled={submitting} onClick={() => handleAction('complete')} className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">
          {submitting ? 'Saving...' : 'Complete'}
        </button>
      </div>
    </div>
  );
};

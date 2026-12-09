import React, { useState, useEffect, useMemo } from 'react';
import {
  Stethoscope,
  CheckCircle2,
  AlertTriangle,
  Search,
  Plus,
  FileText,
  Info,
  Activity,
  PenTool,
  X,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface HomeCareFaceToFacePageProps {
  onCancel?: () => void;
  onNavigate?: (tabId: string) => void;
}

const SERVICES_REQUIRED = [
  'Home Health Aide',
  'Medical Social Worker',
  'Occupational Therapy',
  'Pediatric Service',
  'Physical Therapy',
  'Skilled Nurse',
  'Speech Therapy',
  'Other',
];

const MAX_CHARS = 2000;

export const HomeCareFaceToFacePage: React.FC<HomeCareFaceToFacePageProps> = ({
  onCancel,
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

  // 2. Client Information
  const [selectedClientId, setSelectedClientId] = useState('');
  const [carePeriod, setCarePeriod] = useState('');

  // 3. Physician
  const [physician, setPhysician] = useState('');

  // 4. Face to Face
  const [encounterDate, setEncounterDate] = useState(new Date().toISOString().slice(0, 10));
  const [physicianType, setPhysicianType] = useState<
    'plan-of-care' | 'non-plan-of-care'
  >('plan-of-care');

  // 5. Medical Reason
  const [medicalReason, setMedicalReason] = useState('');

  // 6. Clinical Findings
  const [clinicalFindings, setClinicalFindings] = useState('');

  // 7. Services Required
  const [servicesRequired, setServicesRequired] = useState<string[]>([]);

  // 8. Electronic Signature
  const [clinicianSignature, setClinicianSignature] = useState('');
  const [signatureDate, setSignatureDate] = useState(new Date().toISOString().slice(0, 10));

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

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

  const toggleService = (srv: string) => {
    setServicesRequired((prev) =>
      prev.includes(srv) ? prev.filter((x) => x !== srv) : [...prev, srv]
    );
  };

  const handleAction = async (mode: 'save' | 'complete') => {
    if (!selectedClientId || !carePeriod || !physician.trim() || !encounterDate) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }

    setSubmitting(true);
    try {
      const fn = (api as any).createFaceToFaceEncounter;
      if (typeof fn === 'function') {
        await fn({
          patientId: selectedClientId,
          carePeriod,
          physician: physician.trim(),
          encounterDate,
          physicianType,
          medicalReason,
          clinicalFindings,
          servicesRequired,
          clinicianSignature,
          signatureDate,
          status: mode === 'complete' ? 'Completed' : 'Saved',
        });
      }

      showToast(
        'success',
        mode === 'complete'
          ? 'Face-to-Face Encounter created and completed!'
          : 'Face-to-Face Encounter saved!'
      );
      if (mode === 'complete' && onCancel) {
        setTimeout(onCancel, 600);
      }
    } catch (err) {
      console.error('Failed to save Face-to-Face Encounter:', err);
      showToast('error', 'Failed to save Face-to-Face Encounter.');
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
            <Stethoscope size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              Physician Face-to-Face Encounter
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create and submit a face-to-face encounter request to certify homebound status and medical necessity.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      {/* 2. CLIENT INFORMATION */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Client Information
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Client Name <span className="text-rose-600">*</span>
            </label>
            <select
              required
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">-- Select Client --</option>
              {(patients || []).map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.lastName}, {p.firstName} {p.mrn ? `(${p.mrn})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Care Period Associated <span className="text-rose-600">*</span>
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
        </div>
      </section>

      {/* 3. PHYSICIAN */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600">Physician</h2>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('create-physician')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> New Physician
          </button>
        </div>
        <div className="max-w-md">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Physician <span className="text-rose-600">*</span>
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              list="f2f-physicians-list"
              placeholder="Search physician by name or NPI..."
              value={physician}
              onChange={(e) => setPhysician(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <datalist id="f2f-physicians-list">
              {physicians.map((ph: any) => (
                <option key={ph.id} value={ph.name || `${ph.firstName} ${ph.lastName}`} />
              ))}
            </datalist>
          </div>
        </div>
      </section>

      {/* 4. FACE TO FACE */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Face to Face
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Face to Face Encounter Date <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              required
              value={encounterDate}
              onChange={(e) => setEncounterDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Physician Type
            </span>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="radio"
                name="f2fPhysicianType"
                checked={physicianType === 'plan-of-care'}
                onChange={() => setPhysicianType('plan-of-care')}
                className="text-rose-600"
              />
              Plan of Care Certifying Physician or Allowed Practitioner
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="radio"
                name="f2fPhysicianType"
                checked={physicianType === 'non-plan-of-care'}
                onChange={() => setPhysicianType('non-plan-of-care')}
                className="text-rose-600"
              />
              Non-Plan of Care Certifying Physician or Allowed Practitioner
            </label>
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 flex items-start gap-2.5 text-xs text-sky-800 dark:text-sky-200">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Completing this document creates a face-to-face encounter request to be submitted to, signed by, and returned from the physician to certify homebound status and medical necessity.
          </span>
        </div>
      </section>

      {/* 5. MEDICAL REASON */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
          <h2 className="text-xs font-bold text-rose-600">
            The medical reason, diagnosis, or condition related to the primary reason for homecare for the encounter was
          </h2>
          <button
            type="button"
            onClick={() => setShowTemplateModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50"
          >
            <FileText className="w-3.5 h-3.5 text-rose-600" /> Load Template
          </button>
        </div>
        <textarea
          rows={4}
          maxLength={MAX_CHARS}
          value={medicalReason}
          onChange={(e) => setMedicalReason(e.target.value)}
          placeholder="Enter medical reason, diagnosis, or condition..."
          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
        />
        <div className="text-right text-[11px] text-slate-400">
          {MAX_CHARS - medicalReason.length} characters remaining
        </div>
      </section>

      {/* 6. CLINICAL FINDINGS */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
        <h2 className="text-xs font-bold text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
          Clinical findings that support the medical need for homecare are as follows
        </h2>
        <textarea
          rows={4}
          maxLength={MAX_CHARS}
          value={clinicalFindings}
          onChange={(e) => setClinicalFindings(e.target.value)}
          placeholder="Enter clinical findings..."
          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
        />
        <div className="text-right text-[11px] text-slate-400">
          {MAX_CHARS - clinicalFindings.length} characters remaining
        </div>
      </section>

      {/* 7. SERVICES REQUIRED */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
          <Activity className="w-4 h-4" /> Services Required
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {SERVICES_REQUIRED.map((srv) => (
            <label key={srv} className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={servicesRequired.includes(srv)}
                onChange={() => toggleService(srv)}
                className="rounded border-slate-300 text-rose-600"
              />
              {srv}
            </label>
          ))}
        </div>
      </section>

      {/* 8. ELECTRONIC SIGNATURE */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
          <PenTool className="w-4 h-4" /> Electronic Signature
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Clinician Signature
            </label>
            <input
              type="text"
              value={clinicianSignature}
              onChange={(e) => setClinicianSignature(e.target.value)}
              placeholder="Enter clinician signature..."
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
        </div>
      </section>

      {/* 9. FORM ACTIONS */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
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
          onClick={() => handleAction('save')}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
        >
          Create &amp; Save
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => handleAction('complete')}
          className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
        >
          {submitting ? 'Saving...' : 'Create & Complete'}
        </button>
      </div>

      {showTemplateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold">Select Template</h3>
              <button type="button" onClick={() => setShowTemplateModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 max-h-72 overflow-y-auto space-y-2">
              {templates.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">No templates found in database.</p>
              ) : (
                templates.map((tpl: any) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      const content = tpl.text || tpl.content || tpl.title || '';
                      setMedicalReason((p) => (p ? `${p}\n${content}` : content));
                      setShowTemplateModal(false);
                    }}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-rose-500 text-xs"
                  >
                    <div className="font-semibold">{tpl.title || tpl.name}</div>
                    <div className="text-slate-500 truncate mt-0.5">{tpl.text || tpl.content}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

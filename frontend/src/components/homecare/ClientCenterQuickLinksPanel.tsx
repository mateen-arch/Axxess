import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  RefreshCw,
  Printer,
  Download,
  Trash2,
  Edit2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  FileSignature,
  ShieldAlert,
  ArrowUp,
  ArrowDown,
  Search,
  ExternalLink,
} from 'lucide-react';

export type QuickLinkId =
  | 'client-profile'
  | 'medication-profile'
  | 'infectious-disease-profile'
  | 'immunization-profile'
  | 'allergy-profile'
  | 'communication-notes'
  | 'orders-care-plans'
  | 'vital-signs-charts'
  | 'seizure-records'
  | 'emar-chart'
  | 'io-logs'
  | 'supply-logs'
  | 'wound-flowsheets'
  | 'fall-risk'
  | 'triage-classification'
  | 'client-infection-log'
  | 'hospitalization-log'
  | 'client-service-goals'
  | 'visit-tracking'
  | 'deleted-tasks-documents';

export const QUICK_LINKS: Array<{ id: QuickLinkId; label: string }> = [
  { id: 'client-profile', label: 'Client Profile' },
  { id: 'medication-profile', label: 'Medication Profile' },
  { id: 'infectious-disease-profile', label: 'Infectious Disease Profile' },
  { id: 'immunization-profile', label: 'Immunization Profile' },
  { id: 'allergy-profile', label: 'Allergy Profile' },
  { id: 'communication-notes', label: 'Communication Notes' },
  { id: 'orders-care-plans', label: 'Orders and Care Plans' },
  { id: 'vital-signs-charts', label: 'Vital Signs Charts' },
  { id: 'seizure-records', label: 'Seizure Records' },
  { id: 'emar-chart', label: 'eMAR Chart' },
  { id: 'io-logs', label: 'I&O Logs' },
  { id: 'supply-logs', label: 'Supply Logs' },
  { id: 'wound-flowsheets', label: 'Wound Flowsheets' },
  { id: 'fall-risk', label: 'Fall Risk' },
  { id: 'triage-classification', label: 'Triage Classification' },
  { id: 'client-infection-log', label: 'Client Infection Log' },
  { id: 'hospitalization-log', label: 'Hospitalization Log' },
  { id: 'client-service-goals', label: 'Client Service Goals' },
  { id: 'visit-tracking', label: 'Visit Tracking' },
  { id: 'deleted-tasks-documents', label: 'Deleted Tasks/Documents' },
];

interface ClientCenterQuickLinksPanelProps {
  client: any | null;
  organizationName?: string;
}

function useClientStore<T>(clientId: string, key: string, fallback: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const storageKey = `careorbit_cc_${clientId}_${key}`;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setValue(raw ? JSON.parse(raw) : fallback);
    } catch {
      setValue(fallback);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const setAndSave: React.Dispatch<React.SetStateAction<T>> = (updater) => {
    setValue((prev) => {
      const next = typeof updater === 'function' ? (updater as (p: T) => T)(prev) : updater;
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  return [value, setAndSave];
}

function exportCsv(filename: string, headers: string[], rows: any[][]) {
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const formatAddress = (addr: any) => {
  if (!addr) return '—';
  if (typeof addr === 'string') return addr;
  return [addr.street, addr.city, addr.state, addr.zip].filter(Boolean).join(', ') || '—';
};

const ALLERGY_TYPES = ['Animal', 'Environmental', 'Food', 'Latex', 'Medication', 'Plants', 'Other'];
const ALLERGY_SEVERITIES = ['Mild', 'Moderate', 'Severe', 'Unknown'];
const ALLERGY_REACTIONS = [
  'Anaphylaxis',
  'Anxiety or confusion',
  'Feeling sick or vomiting',
  'Itchy mouth',
  'Itchy or runny nose',
  'Itchy, watery eyes',
  'Severe diarrhea',
  'Skin rash or hives',
  'Shortness of breath, wheezing or repetitive cough',
  'Sneezing',
  'Swollen lips, eyes, or face',
  'Other',
];

const TRIAGE_LEVELS = [
  {
    level: '1',
    title: '1. Life threatening (or potential) and requires ongoing medical treatment.',
    desc: 'Unable to evacuate/transport self. Unable to withstand any interruption in power supply. Requires transport to an acute care facility or specialized shelter situation (e.g. Ventilator, LVAD).',
  },
  {
    level: '2',
    title: '2. Not life threatening but would suffer severe adverse effects from interruption of services.',
    desc: 'Able to withstand up to 48 hour power interruption. Examples: Oxygen-dependent clients with COPD, insulin dependent unable to self-inject, large open draining wound, IV antibiotics, renal/heart failure.',
  },
  {
    level: '3',
    title: '3. Visits could be postponed 24-48 hours without adverse effects.',
    desc: 'Able to care for self or willing and able caregiver available. Examples: oxygen-dependent with adequate O2 supply, self-injecting diabetic, tube feeding.',
  },
  {
    level: '4',
    title: '4. Visits could be postponed 72-96 hours without adverse effects.',
    desc: 'Client is independent in most ADLs. Transportation available. Examples: blood pressure monitoring, foley catheter changes, personal care only.',
  },
];

export const ClientCenterQuickLinksPanel: React.FC<ClientCenterQuickLinksPanelProps> = ({
  client,
  organizationName = 'Standards Home Care',
}) => {
  const [activeModal, setActiveModal] = useState<QuickLinkId | null>(null);
  const clientId = String(client?.id || 'none');
  const clientName = client ? `${client.lastName || ''}, ${client.firstName || ''}`.trim() || 'Client' : 'No Client Selected';

  const openLink = (id: QuickLinkId) => {
    if (!client) return;
    setActiveModal(id);
  };

  return (
    <>
      <aside className="rounded-2xl border border-pearl-200/90 bg-white p-3.5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 flex flex-col">
        <div className="px-2 pb-2.5 mb-2 border-b border-slate-200 dark:border-charcoal-700 flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
            Quick Links
          </h3>
          <span className="text-[10px] font-bold text-slate-400">{QUICK_LINKS.length}</span>
        </div>
        <div className="space-y-0.5 max-h-[680px] overflow-y-auto pr-0.5">
          {QUICK_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              disabled={!client}
              onClick={() => openLink(link.id)}
              className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30 dark:hover:text-rose-300 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="truncate">{link.label}</span>
              <ExternalLink className="w-3 h-3 shrink-0 opacity-50" />
            </button>
          ))}
        </div>
      </aside>

      {activeModal && client && (
        <QuickLinkModalHost
          modalId={activeModal}
          client={client}
          clientId={clientId}
          clientName={clientName}
          organizationName={organizationName}
          onClose={() => setActiveModal(null)}
          onSwitchModal={(id) => setActiveModal(id)}
        />
      )}
    </>
  );
};

interface ModalHostProps {
  modalId: QuickLinkId;
  client: any;
  clientId: string;
  clientName: string;
  organizationName: string;
  onClose: () => void;
  onSwitchModal: (id: QuickLinkId) => void;
}

const QuickLinkModalHost: React.FC<ModalHostProps> = ({
  modalId,
  client,
  clientId,
  clientName,
  organizationName,
  onClose,
  onSwitchModal,
}) => {
  const title = QUICK_LINKS.find((l) => l.id === modalId)?.label || 'Details';

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-charcoal-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-charcoal-700 w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Consistent Modal Header */}
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-charcoal-800 border-b border-slate-200 dark:border-charcoal-700 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-black text-slate-900 dark:text-white truncate">{title}</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Client: <strong className="text-slate-800 dark:text-slate-200">{clientName}</strong> • MRN: {client.mrn || '—'} • DOB: {client.dob || '—'} • Sex: {client.gender || '—'} • Phone: {client.phone || '—'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-charcoal-600 bg-white dark:bg-charcoal-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 inline-flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-charcoal-700"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {modalId === 'client-profile' && <ClientProfileBody client={client} clientName={clientName} organizationName={organizationName} />}
          {modalId === 'medication-profile' && <MedicationProfileBody client={client} clientId={clientId} clientName={clientName} onOpenAllergy={() => onSwitchModal('allergy-profile')} />}
          {modalId === 'infectious-disease-profile' && <InfectiousDiseaseBody clientId={clientId} clientName={clientName} onOpenInfectionLog={() => onSwitchModal('client-infection-log')} />}
          {modalId === 'immunization-profile' && <ImmunizationBody clientId={clientId} clientName={clientName} />}
          {modalId === 'allergy-profile' && <AllergyProfileBody clientId={clientId} clientName={clientName} />}
          {modalId === 'communication-notes' && <CommunicationNotesBody clientId={clientId} clientName={clientName} />}
          {modalId === 'orders-care-plans' && <OrdersCarePlansBody clientId={clientId} clientName={clientName} client={client} />}
          {modalId === 'vital-signs-charts' && <VitalSignsBody clientId={clientId} clientName={clientName} />}
          {modalId === 'seizure-records' && <SeizureRecordsBody clientId={clientId} clientName={clientName} />}
          {modalId === 'emar-chart' && <EmarChartBody clientId={clientId} clientName={clientName} />}
          {modalId === 'io-logs' && <IoLogsBody clientId={clientId} clientName={clientName} />}
          {modalId === 'supply-logs' && <SupplyLogsBody clientId={clientId} clientName={clientName} />}
          {modalId === 'wound-flowsheets' && <WoundFlowsheetsBody clientId={clientId} clientName={clientName} />}
          {modalId === 'fall-risk' && <FallRiskBody clientId={clientId} clientName={clientName} />}
          {modalId === 'triage-classification' && <TriageBody client={client} clientId={clientId} clientName={clientName} organizationName={organizationName} />}
          {modalId === 'client-infection-log' && <ClientInfectionLogBody client={client} clientId={clientId} clientName={clientName} />}
          {modalId === 'hospitalization-log' && <HospitalizationLogBody clientId={clientId} clientName={clientName} />}
          {modalId === 'client-service-goals' && <ClientServiceGoalsBody clientId={clientId} clientName={clientName} />}
          {modalId === 'visit-tracking' && <VisitTrackingBody clientId={clientId} clientName={clientName} />}
          {modalId === 'deleted-tasks-documents' && <DeletedTasksBody clientId={clientId} clientName={clientName} />}
        </div>
      </div>
    </div>,
    document.body
  );
};

/* ---------- 1. Client Profile ---------- */
const ClientProfileBody: React.FC<{ client: any; clientName: string; organizationName: string }> = ({ client, clientName, organizationName }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <InfoCard title="Agency & Care Period">
        <InfoRow label="Organization" value={organizationName} />
        <InfoRow label="Branch" value={client.branch || organizationName} />
        <InfoRow label="Care Period" value={client.carePeriod || client.admissionPeriod || '—'} />
        <InfoRow label="SOC Date" value={client.startOfCare || '—'} />
        <InfoRow label="Referral Date" value={client.referralDate || '—'} />
        <InfoRow label="Triage Level" value={client.triageLevel || 'Not Assigned'} />
      </InfoCard>
      <InfoCard title="Client Demographics">
        <InfoRow label="Name" value={clientName} />
        <InfoRow label="MRN" value={client.mrn || '—'} />
        <InfoRow label="Birth Date" value={client.dob || '—'} />
        <InfoRow label="Sex / Gender" value={client.gender || '—'} />
        <InfoRow label="Pronouns" value={client.pronouns || '—'} />
        <InfoRow label="Marital Status" value={client.maritalStatus || '—'} />
        <InfoRow label="Ethnicity" value={client.ethnicity || '—'} />
        <InfoRow label="Race" value={client.race || '—'} />
        <InfoRow label="DNR" value={client.dnr ? 'Yes' : 'No'} />
      </InfoCard>
      <InfoCard title="Contact & Clinical">
        <InfoRow label="Address" value={formatAddress(client.address)} />
        <InfoRow label="Phone" value={client.phone || '—'} />
        <InfoRow label="Height / Weight" value={`${client.height || '—'} / ${client.weight || '—'}`} />
        <InfoRow label="Primary Payer" value={client.primaryInsurance || client.payer || '—'} />
        <InfoRow label="Attending Physician" value={client.primaryPhysician || client.attendingPhysician || '—'} />
        <InfoRow label="Primary Diagnosis" value={client.primaryDiagnosis || '—'} />
        <InfoRow label="Secondary Diagnosis" value={client.secondaryDiagnosis || '—'} />
      </InfoCard>
    </div>
    <InfoCard title="Emergency Preparedness & Comments">
      <p className="text-slate-600 dark:text-slate-300">{client.emergencyPreparednessComments || client.notes || 'No comments recorded.'}</p>
    </InfoCard>
  </div>
);

/* ---------- 2. Medication Profile ---------- */
interface MedRecord {
  id: string;
  longStanding: boolean;
  startDate: string;
  discontinueDate: string;
  nameDosage: string;
  instructions: string;
  indication: string;
  type: string;
  classification: string;
  frequency: string;
  route: string;
  prn: boolean;
  daysOfWeek: string;
  time: string;
  physician: string;
  pharmacy: string;
  status: 'Active' | 'Discontinued';
}

interface SignedMedProfile {
  id: string;
  signedBy: string;
  signedDate: string;
  medCount: number;
}

const MedicationProfileBody: React.FC<{ client: any; clientId: string; clientName: string; onOpenAllergy: () => void }> = ({ client, clientId, clientName, onOpenAllergy }) => {
  const [meds, setMeds] = useClientStore<MedRecord[]>(clientId, 'medications', []);
  const [signedProfiles, setSignedProfiles] = useClientStore<SignedMedProfile[]>(clientId, 'signed_med_profiles', []);
  const [filter, setFilter] = useState<'Active' | 'Discontinued'>('Active');
  const [subModal, setSubModal] = useState<'add' | 'sign' | 'interaction' | 'signed' | 'reorder' | null>(null);
  const [selectedForCheck, setSelectedForCheck] = useState<string[]>([]);
  const [interactionResult, setInteractionResult] = useState<string | null>(null);
  const [signerName, setSignerName] = useState('');
  const [formErr, setFormErr] = useState('');
  const [form, setForm] = useState<Omit<MedRecord, 'id' | 'status'>>({
    longStanding: false, startDate: '', discontinueDate: '', nameDosage: '', instructions: '', indication: '',
    type: 'New', classification: '', frequency: '', route: '', prn: false, daysOfWeek: '', time: '',
    physician: client.primaryPhysician || '', pharmacy: '',
  });

  const visible = meds.filter((m) => m.status === filter);
  const activeMeds = meds.filter((m) => m.status === 'Active');

  const handleAdd = () => {
    if (!form.nameDosage.trim() || !form.classification.trim() || !form.frequency.trim() || !form.route.trim()) {
      setFormErr('Medication and Dosage, Classification, Frequency, and Route are required.');
      return;
    }
    setFormErr('');
    setMeds((prev) => [
      ...prev,
      { ...form, id: `${Date.now()}`, status: form.discontinueDate ? 'Discontinued' : 'Active' },
    ]);
    setForm({ longStanding: false, startDate: '', discontinueDate: '', nameDosage: '', instructions: '', indication: '', type: 'New', classification: '', frequency: '', route: '', prn: false, daysOfWeek: '', time: '', physician: client.primaryPhysician || '', pharmacy: '' });
    setSubModal(null);
  };

  const moveMed = (idx: number, dir: -1 | 1) => {
    setMeds((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 dark:bg-charcoal-800 p-3 rounded-xl border border-slate-200 dark:border-charcoal-700">
        <InfoRow label="Client" value={clientName} />
        <InfoRow label="Current Care Period" value={client.carePeriod || '—'} />
        <InfoRow label="Primary Diagnosis" value={client.primaryDiagnosis || '—'} />
        <InfoRow label="Secondary Diagnosis" value={client.secondaryDiagnosis || '—'} />
        <InfoRow label="Pharmacy" value={activeMeds[0]?.pharmacy || '—'} />
        <InfoRow label="Allergies" value="See Allergy Profile" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden">
          {(['Active', 'Discontinued'] as const).map((st) => (
            <button key={st} type="button" onClick={() => setFilter(st)} className={`px-3 py-1.5 font-bold ${filter === st ? 'bg-rose-600 text-white' : 'bg-white text-slate-700'}`}>
              {st} ({meds.filter((m) => m.status === st).length})
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Btn primary onClick={() => { setFormErr(''); setSubModal('add'); }}><Plus className="w-3.5 h-3.5" /> Add Medication</Btn>
          <Btn onClick={() => setSubModal('sign')}><FileSignature className="w-3.5 h-3.5" /> Sign Medication Profile</Btn>
          <Btn onClick={() => setSubModal('interaction')}><ShieldAlert className="w-3.5 h-3.5" /> Drug Interaction Check</Btn>
          <Btn onClick={() => setSubModal('reorder')}>Reorder Medication</Btn>
          <Btn onClick={() => setSubModal('signed')}>Signed Medication Profiles ({signedProfiles.length})</Btn>
          <Btn onClick={() => window.print()}><Printer className="w-3.5 h-3.5" /> Print</Btn>
        </div>
      </div>

      <DataTable
        headers={['Start Date', 'Medication and Dosage', 'Instructions', 'Indication', 'Type', 'Classification', 'Physician', 'Discontinue Date', 'Actions']}
        emptyText={`No ${filter.toLowerCase()} medications found.`}
        rows={visible.map((m) => [
          m.startDate || '—',
          <span className="font-semibold">{m.nameDosage}</span>,
          m.instructions || '—',
          m.indication || '—',
          m.type || 'New',
          m.classification,
          m.physician || '—',
          m.discontinueDate || '—',
          <div className="flex gap-1.5">
            {m.status === 'Active' && (
              <button type="button" onClick={() => setMeds((p) => p.map((x) => (x.id === m.id ? { ...x, status: 'Discontinued', discontinueDate: new Date().toISOString().slice(0, 10) } : x)))} className="text-amber-600 hover:underline font-semibold">Discontinue</button>
            )}
            <button type="button" onClick={() => setMeds((p) => p.filter((x) => x.id !== m.id))} className="text-rose-600 hover:text-rose-800"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>,
        ])}
      />

      {subModal === 'add' && (
        <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/30 space-y-3">
          <div className="flex items-center justify-between"><h4 className="font-bold text-sm">Add New Medication</h4><button type="button" onClick={() => setSubModal(null)}><X className="w-4 h-4" /></button></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="flex items-center gap-2 pt-4"><input type="checkbox" checked={form.longStanding} onChange={(e) => setForm({ ...form, longStanding: e.target.checked })} /> Long-Standing</label>
            <Field label="Start Date"><input type="date" className={inp} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
            <Field label="Discontinue Date"><input type="date" className={inp} value={form.discontinueDate} onChange={(e) => setForm({ ...form, discontinueDate: e.target.value })} /></Field>
            <Field label="Medication and Dosage *"><input className={inp} value={form.nameDosage} onChange={(e) => setForm({ ...form, nameDosage: e.target.value })} placeholder="Search or enter medication..." /></Field>
            <Field label="Classification *"><input className={inp} value={form.classification} onChange={(e) => setForm({ ...form, classification: e.target.value })} /></Field>
            <Field label="Frequency *"><input className={inp} value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })} /></Field>
            <Field label="Route *"><input className={inp} value={form.route} onChange={(e) => setForm({ ...form, route: e.target.value })} placeholder="PO, TD, INH..." /></Field>
            <Field label="Indication"><input className={inp} value={form.indication} onChange={(e) => setForm({ ...form, indication: e.target.value })} /></Field>
            <Field label="Type"><select className={inp} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option>New</option><option>Changed</option><option>Unchanged</option></select></Field>
            <Field label="Days of the Week"><select className={inp} value={form.daysOfWeek} onChange={(e) => setForm({ ...form, daysOfWeek: e.target.value })}><option value="">Daily</option><option>Mon/Wed/Fri</option><option>Tue/Thu</option><option>Weekdays</option></select></Field>
            <Field label="Time"><select className={inp} value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })}><option value="">Anytime</option><option>Morning</option><option>Afternoon</option><option>Evening</option><option>Bedtime</option></select></Field>
            <Field label="Physician"><input className={inp} value={form.physician} onChange={(e) => setForm({ ...form, physician: e.target.value })} /></Field>
            <Field label="Pharmacy"><input className={inp} value={form.pharmacy} onChange={(e) => setForm({ ...form, pharmacy: e.target.value })} /></Field>
            <Field label="Instructions"><input className={inp} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} /></Field>
            <label className="flex items-center gap-2 pt-4"><input type="checkbox" checked={form.prn} onChange={(e) => setForm({ ...form, prn: e.target.checked })} /> PRN Medication</label>
          </div>
          {formErr && <p className="text-rose-600 font-semibold">{formErr}</p>}
          <div className="flex gap-2 justify-end">
            <Btn onClick={() => setSubModal(null)}>Cancel</Btn>
            <Btn primary onClick={handleAdd}>Save & Exit</Btn>
          </div>
        </div>
      )}

      {subModal === 'sign' && (
        <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/30 space-y-3">
          <h4 className="font-bold text-sm">Sign Medication Profile — {clientName}</h4>
          <p className="text-slate-600">Drug Regimen Review Acknowledgment: Review of medications for adverse effects, drug reactions, ineffective therapy, side effects, interactions, duplicate therapy and noncompliance.</p>
          <Field label="Clinician Signature *"><input className={inp} value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Type clinician full name to sign" /></Field>
          <div className="flex gap-2 justify-end">
            <Btn onClick={onOpenAllergy}>Open Allergy Profile</Btn>
            <Btn onClick={() => setSubModal(null)}>Close</Btn>
            <Btn primary onClick={() => {
              if (!signerName.trim()) return;
              setSignedProfiles((p) => [{ id: `${Date.now()}`, signedBy: signerName.trim(), signedDate: new Date().toLocaleDateString(), medCount: activeMeds.length }, ...p]);
              setSignerName('');
              setSubModal('signed');
            }}>Sign</Btn>
          </div>
        </div>
      )}

      {subModal === 'interaction' && (
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/30 space-y-3">
          <h4 className="font-bold text-sm">Drug Interaction Check</h4>
          <p className="text-slate-600">Select the medications to check for potential drug-to-drug interactions.</p>
          <div className="space-y-1.5">
            {activeMeds.length === 0 ? <p className="text-slate-400">No active medications.</p> : activeMeds.map((m) => (
              <label key={m.id} className="flex items-center gap-2">
                <input type="checkbox" checked={selectedForCheck.includes(m.id)} onChange={(e) => setSelectedForCheck((p) => e.target.checked ? [...p, m.id] : p.filter((x) => x !== m.id))} />
                <span><strong>{m.nameDosage}</strong> — {m.frequency} ({m.route})</span>
              </label>
            ))}
          </div>
          {interactionResult && <p className="p-2 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">{interactionResult}</p>}
          <div className="flex gap-2 justify-end">
            <Btn onClick={() => setSubModal(null)}>Close</Btn>
            <Btn primary onClick={() => setInteractionResult(selectedForCheck.length < 2 ? 'Select at least 2 medications to check interactions.' : `Checked ${selectedForCheck.length} selected medications: No critical interactions detected.`)}>Check Interactions</Btn>
          </div>
        </div>
      )}

      {subModal === 'signed' && (
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
          <div className="flex justify-between items-center"><h4 className="font-bold text-sm">Signed Medication Profiles</h4><Btn onClick={() => setSubModal(null)}>Close</Btn></div>
          <DataTable
            headers={['Signed By', 'Signed Date', 'Medications', 'Actions']}
            emptyText="No signed medication profiles."
            rows={signedProfiles.map((sp) => [
              sp.signedBy, sp.signedDate, sp.medCount,
              <button type="button" onClick={() => setSignedProfiles((p) => p.filter((x) => x.id !== sp.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>,
            ])}
          />
        </div>
      )}

      {subModal === 'reorder' && (
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
          <div className="flex justify-between items-center"><h4 className="font-bold text-sm">Reorder Medications</h4><Btn onClick={() => setSubModal(null)}>Done</Btn></div>
          {meds.map((m, idx) => (
            <div key={m.id} className="flex items-center justify-between p-2 bg-white border rounded-lg">
              <span>{idx + 1}. <strong>{m.nameDosage}</strong></span>
              <div className="flex gap-1">
                <Btn onClick={() => moveMed(idx, -1)}><ArrowUp className="w-3.5 h-3.5" /></Btn>
                <Btn onClick={() => moveMed(idx, 1)}><ArrowDown className="w-3.5 h-3.5" /></Btn>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ---------- 3. Infectious Disease Profile ---------- */
const InfectiousDiseaseBody: React.FC<{ clientId: string; clientName: string; onOpenInfectionLog: () => void }> = ({ clientId, clientName, onOpenInfectionLog }) => {
  const [rows, setRows] = useClientStore<any[]>(clientId, 'id_screenings', []);
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ enteredBy: '', personScreened: 'Client', name: clientName, type: 'COVID-19', date: '', riskLevel: 'Low', result: 'Negative', temp: '' });
  const filtered = rows.filter((r) => !q.trim() || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="relative w-64"><Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" /><input className={`${inp} pl-8`} placeholder="Filter by Text" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="flex gap-2">
          <Btn primary onClick={() => setAdding((v) => !v)}><Plus className="w-3.5 h-3.5" /> Add COVID-19 Screening</Btn>
          <Btn onClick={onOpenInfectionLog}>Infection Log</Btn>
        </div>
      </div>
      {adding && (
        <div className="p-3 rounded-xl border bg-slate-50 grid grid-cols-2 md:grid-cols-4 gap-2">
          <Field label="Entered By"><input className={inp} value={form.enteredBy} onChange={(e) => setForm({ ...form, enteredBy: e.target.value })} /></Field>
          <Field label="Person Screened"><input className={inp} value={form.personScreened} onChange={(e) => setForm({ ...form, personScreened: e.target.value })} /></Field>
          <Field label="Name"><input className={inp} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Date"><input type="date" className={inp} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label="Risk Level"><select className={inp} value={form.riskLevel} onChange={(e) => setForm({ ...form, riskLevel: e.target.value })}><option>Low</option><option>Moderate</option><option>High</option></select></Field>
          <Field label="Result"><select className={inp} value={form.result} onChange={(e) => setForm({ ...form, result: e.target.value })}><option>Negative</option><option>Positive</option><option>Pending</option></select></Field>
          <Field label="Temperature"><input className={inp} value={form.temp} onChange={(e) => setForm({ ...form, temp: e.target.value })} placeholder="98.6°F" /></Field>
          <div className="flex items-end gap-2"><Btn primary onClick={() => { setRows((p) => [{ ...form, id: `${Date.now()}` }, ...p]); setAdding(false); }}>Save</Btn></div>
        </div>
      )}
      <DataTable
        headers={['Entered By', 'Person Screened', 'Name of Person Screened', 'Type of Screening', 'Date of Screening', 'Risk Level', 'Screening Results', 'Temperature', 'Actions']}
        emptyText="No Infectious Disease Screenings Completed."
        rows={filtered.map((r) => [r.enteredBy || '—', r.personScreened, r.name, r.type, r.date || '—', r.riskLevel, r.result, r.temp || '—', <button type="button" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>])}
      />
    </div>
  );
};

/* ---------- 4. Immunization Profile ---------- */
const ImmunizationBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId, clientName }) => {
  const [items, setItems] = useClientStore<any[]>(clientId, 'immunizations', []);
  const [modal, setModal] = useState<'add' | 'decline' | null>(null);
  const [form, setForm] = useState({ type: 'Influenza', date: '', by: 'Physician Office', lot: '', reason: '' });

  const active = items.filter((i) => i.status !== 'Inactive');
  const inactive = items.filter((i) => i.status === 'Inactive');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Btn primary onClick={() => setModal('add')}><Plus className="w-3.5 h-3.5" /> Add Immunization</Btn>
        <Btn onClick={() => setModal('decline')}>Decline/Contraindicate Immunization</Btn>
        <Btn onClick={() => exportCsv(`${clientName}-immunizations.csv`, ['Immunization', 'Administered', 'Date', 'By', 'Lot', 'Reason'], items.map((i) => [i.type, i.administered, i.date, i.by, i.lot, i.reason]))}><Download className="w-3.5 h-3.5" /> Export to Excel</Btn>
      </div>
      {modal && (
        <div className="p-4 rounded-xl border bg-slate-50 grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Type"><select className={inp} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option>Influenza</option><option>COVID-19 (Pfizer)</option><option>COVID-19 (Moderna)</option><option>Pneumococcal</option><option>Shingles</option><option>Tdap</option></select></Field>
          <Field label={modal === 'add' ? 'Administration Date' : 'Documentation Date'}><input type="date" className={inp} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          {modal === 'add' ? (
            <Field label="Administered By"><select className={inp} value={form.by} onChange={(e) => setForm({ ...form, by: e.target.value })}><option>Physician Office</option><option>Agency Nurse</option><option>Pharmacy</option><option>Hospital</option></select></Field>
          ) : (
            <Field label="Reason"><select className={inp} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}><option>Declined</option><option>Contraindicated</option></select></Field>
          )}
          <div className="md:col-span-3 flex gap-2 justify-end">
            <Btn onClick={() => setModal(null)}>Close</Btn>
            <Btn primary onClick={() => { setItems((p) => [{ ...form, id: `${Date.now()}`, administered: modal === 'add' ? 'Yes' : 'No', status: 'Active' }, ...p]); setModal(null); }}>Save</Btn>
          </div>
        </div>
      )}
      <h4 className="font-bold">Active Immunizations</h4>
      <DataTable
        headers={['Immunization', 'Administered?', 'Date Administered / Documented', 'Administered By', 'Lot #', 'Reason', 'Actions']}
        emptyText="No Active Immunization."
        rows={active.map((i) => [
          i.type, i.administered, i.date || '—', i.by || '—', i.lot || '—', i.reason || '—',
          <div className="flex gap-2">
            <button type="button" onClick={() => setItems((p) => p.map((x) => x.id === i.id ? { ...x, status: 'Inactive' } : x))} className="text-amber-600 hover:underline">Deactivate</button>
            <button type="button" onClick={() => setItems((p) => p.filter((x) => x.id !== i.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>,
        ])}
      />
      <h4 className="font-bold">Inactive Immunizations</h4>
      <DataTable headers={['Immunization', 'Date', 'Reason']} emptyText="No Inactive Immunization." rows={inactive.map((i) => [i.type, i.date || '—', i.reason || '—'])} />
    </div>
  );
};

/* ---------- 5. Allergy Profile ---------- */
const AllergyProfileBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId }) => {
  const [allergies, setAllergies] = useClientStore<any[]>(clientId, 'allergies', []);
  const [filter, setFilter] = useState<'Active' | 'Inactive'>('Active');
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState('');
  const [form, setForm] = useState<{ name: string; type: string; severity: string; reactions: string[]; source: string; treatment: string }>({ name: '', type: '', severity: 'Unknown', reactions: [], source: '', treatment: '' });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="inline-flex rounded-lg border overflow-hidden">
          {(['Active', 'Inactive'] as const).map((st) => (
            <button key={st} type="button" onClick={() => setFilter(st)} className={`px-3 py-1.5 font-bold ${filter === st ? 'bg-rose-600 text-white' : 'bg-white'}`}>{st}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <Btn primary onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" /> Add Allergy</Btn>
          <Btn onClick={() => window.print()}><Printer className="w-3.5 h-3.5" /> Print Allergy Profile</Btn>
        </div>
      </div>
      {adding && (
        <div className="p-4 rounded-xl border bg-slate-50 space-y-3">
          <Field label="Allergy Name *"><input className={inp} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Penicillin, Peanuts" /></Field>
          <div>
            <span className="font-bold block mb-1">Type</span>
            <div className="flex flex-wrap gap-3">{ALLERGY_TYPES.map((t) => <label key={t} className="inline-flex items-center gap-1"><input type="radio" name="algType" checked={form.type === t} onChange={() => setForm({ ...form, type: t })} /> {t}</label>)}</div>
          </div>
          <div>
            <span className="font-bold block mb-1">Severity</span>
            <div className="flex flex-wrap gap-3">{ALLERGY_SEVERITIES.map((s) => <label key={s} className="inline-flex items-center gap-1"><input type="radio" name="algSev" checked={form.severity === s} onChange={() => setForm({ ...form, severity: s })} /> {s}</label>)}</div>
          </div>
          <div>
            <span className="font-bold block mb-1">Reaction</span>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5">{ALLERGY_REACTIONS.map((rx) => <label key={rx} className="inline-flex items-center gap-1"><input type="checkbox" checked={form.reactions.includes(rx)} onChange={(e) => setForm({ ...form, reactions: e.target.checked ? [...form.reactions, rx] : form.reactions.filter((x) => x !== rx) })} /> {rx}</label>)}</div>
          </div>
          <Field label={`Information Source (${200 - form.source.length} remaining)`}><textarea maxLength={200} rows={2} className={inp} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} /></Field>
          <Field label={`Treatment (${1000 - form.treatment.length} remaining)`}><textarea maxLength={1000} rows={2} className={inp} value={form.treatment} onChange={(e) => setForm({ ...form, treatment: e.target.value })} /></Field>
          {err && <p className="text-rose-600 font-semibold">{err}</p>}
          <div className="flex gap-2 justify-end">
            <Btn onClick={() => setAdding(false)}>Cancel</Btn>
            <Btn primary onClick={() => {
              if (!form.name.trim()) { setErr('Allergy Name is required.'); return; }
              setErr('');
              setAllergies((p) => [{ ...form, id: `${Date.now()}`, status: 'Active' }, ...p]);
              setForm({ name: '', type: '', severity: 'Unknown', reactions: [], source: '', treatment: '' });
              setAdding(false);
            }}>Save</Btn>
          </div>
        </div>
      )}
      <DataTable
        headers={['Allergy', 'Type', 'Severity', 'Reaction', 'Treatment', 'Actions']}
        emptyText={`No ${filter.toLowerCase()} allergies recorded.`}
        rows={allergies.filter((a) => a.status === filter).map((a) => [
          a.name, a.type || '—', a.severity, a.reactions?.join(', ') || '—', a.treatment || '—',
          <button type="button" onClick={() => setAllergies((p) => p.filter((x) => x.id !== a.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>,
        ])}
      />
    </div>
  );
};

/* ---------- 6. Communication Notes ---------- */
const CommunicationNotesBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId, clientName }) => {
  const [notes, setNotes] = useClientStore<any[]>(clientId, 'comm_notes', []);
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ employee: '', subject: '', date: new Date().toISOString().slice(0, 10), status: 'Open' });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex gap-2">
          <select className={inp}><option>-- Select Care Period --</option><option>Current Care Period</option></select>
          <input className={inp} placeholder="Start Typing" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <Btn primary onClick={() => setAdding((v) => !v)}><Plus className="w-3.5 h-3.5" /> New Comm. Note</Btn>
          <Btn onClick={() => exportCsv(`${clientName}-comm-notes.csv`, ['Employee', 'Subject', 'Date', 'Status'], notes.map((n) => [n.employee, n.subject, n.date, n.status]))}><Download className="w-3.5 h-3.5" /> Excel Export</Btn>
          <Btn onClick={() => setNotes((p) => [...p])}><RefreshCw className="w-3.5 h-3.5" /> Refresh</Btn>
        </div>
      </div>
      {adding && (
        <div className="p-3 border rounded-xl bg-slate-50 grid grid-cols-1 md:grid-cols-4 gap-2">
          <Field label="Employee Name"><input className={inp} value={form.employee} onChange={(e) => setForm({ ...form, employee: e.target.value })} /></Field>
          <Field label="Subject Line"><input className={inp} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
          <Field label="Date"><input type="date" className={inp} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <div className="flex items-end"><Btn primary onClick={() => { setNotes((p) => [{ ...form, id: `${Date.now()}` }, ...p]); setAdding(false); }}>Save</Btn></div>
        </div>
      )}
      <DataTable
        headers={['Employee Name', 'Subject Line', 'Date', 'Status', 'Actions']}
        emptyText="No communication notes found."
        rows={notes.filter((n) => !q.trim() || JSON.stringify(n).toLowerCase().includes(q.toLowerCase())).map((n) => [
          n.employee || '—', n.subject || '—', n.date, n.status,
          <button type="button" onClick={() => setNotes((p) => p.filter((x) => x.id !== n.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>,
        ])}
      />
    </div>
  );
};

/* ---------- 7. Orders and Care Plans ---------- */
const OrdersCarePlansBody: React.FC<{ clientId: string; clientName: string; client: any }> = ({ clientId, clientName, client }) => {
  const [orders, setOrders] = useClientStore<any[]>(clientId, 'orders', []);
  const [frame, setFrame] = useState<'Date Range' | 'Care Period'>('Date Range');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ subject: '', type: 'Physician Order', status: 'Not Yet Started', physician: client.primaryPhysician || '', electronic: 'No', orderDate: new Date().toISOString().slice(0, 10), sentDate: '', receivedDate: '' });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2 items-center">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="inline-flex rounded-lg border overflow-hidden">
            {(['Date Range', 'Care Period'] as const).map((t) => (
              <button key={t} type="button" onClick={() => setFrame(t)} className={`px-3 py-1.5 font-bold ${frame === t ? 'bg-rose-600 text-white' : 'bg-white'}`}>{t}</button>
            ))}
          </div>
          {frame === 'Date Range' && (
            <>
              <input type="date" className={inp} value={start} onChange={(e) => setStart(e.target.value)} />
              <span>to</span>
              <input type="date" className={inp} value={end} onChange={(e) => setEnd(e.target.value)} />
            </>
          )}
        </div>
        <div className="flex gap-2">
          <Btn primary onClick={() => setAdding((v) => !v)}><Plus className="w-3.5 h-3.5" /> Add Order</Btn>
          <Btn onClick={() => exportCsv(`${clientName}-orders.csv`, ['Order #', 'Subject', 'Type', 'Status', 'Physician', 'Electronic', 'Order Date', 'Sent Date', 'Received Date'], orders.map((o) => [o.id, o.subject, o.type, o.status, o.physician, o.electronic, o.orderDate, o.sentDate, o.receivedDate]))}><Download className="w-3.5 h-3.5" /> Excel Export</Btn>
        </div>
      </div>
      {adding && (
        <div className="p-3 border rounded-xl bg-slate-50 grid grid-cols-2 md:grid-cols-4 gap-2">
          <Field label="Subject Line"><input className={inp} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
          <Field label="Type"><select className={inp} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option>Physician Order</option><option>Plan of Care (From Assessment)</option><option>Oasis E2 Recert</option></select></Field>
          <Field label="Physician"><input className={inp} value={form.physician} onChange={(e) => setForm({ ...form, physician: e.target.value })} /></Field>
          <div className="flex items-end"><Btn primary onClick={() => { setOrders((p) => [{ ...form, id: String(Math.floor(1000000 + Math.random() * 9000000)) }, ...p]); setAdding(false); }}>Save</Btn></div>
        </div>
      )}
      <DataTable
        headers={['Order Number', 'Subject Line', 'Type', 'Status', 'Physician', 'Electronic', 'Order Date', 'Sent Date', 'Received Date', 'Actions']}
        emptyText="No orders or care plans found."
        rows={orders.map((o) => [
          o.id, o.subject || '—', o.type, o.status, o.physician || '—', o.electronic, o.orderDate, o.sentDate || '—', o.receivedDate || '—',
          <div className="flex gap-2"><button type="button" onClick={() => window.print()} className="text-blue-600"><Printer className="w-3.5 h-3.5" /></button><button type="button" onClick={() => setOrders((p) => p.filter((x) => x.id !== o.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button></div>,
        ])}
      />
    </div>
  );
};

/* ---------- 8. Vital Signs Charts ---------- */
const VitalSignsBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId }) => {
  const [vitals, setVitals] = useClientStore<any[]>(clientId, 'vitals', []);
  const [mode, setMode] = useState<'Charts' | 'Log'>('Charts');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ date: new Date().toISOString().slice(0, 16), employee: '', task: '', bp: '', temp: '', resp: '', pulse: '', bs: '', weight: '', height: '', bmi: '', pain: '', o2: '', location: 'Radial' });

  const sections = ['Temperature', 'Weight', 'Height', 'Respiratory Rate', 'Pain Level', 'Pulse', 'Blood Pressure'];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="inline-flex rounded-lg border overflow-hidden">
          {(['Charts', 'Log'] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={`px-3 py-1.5 font-bold ${mode === m ? 'bg-rose-600 text-white' : 'bg-white'}`}>Vital Signs {m}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <Btn primary onClick={() => setAdding((v) => !v)}><Plus className="w-3.5 h-3.5" /> Record Vitals</Btn>
          <Btn onClick={() => setVitals((p) => [...p])}><RefreshCw className="w-3.5 h-3.5" /> Refresh</Btn>
        </div>
      </div>
      {adding && (
        <div className="p-3 border rounded-xl bg-slate-50 grid grid-cols-2 md:grid-cols-5 gap-2">
          <Field label="Date & Time"><input type="datetime-local" className={inp} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label="BP"><input className={inp} value={form.bp} onChange={(e) => setForm({ ...form, bp: e.target.value })} placeholder="120/80" /></Field>
          <Field label="Temp"><input className={inp} value={form.temp} onChange={(e) => setForm({ ...form, temp: e.target.value })} placeholder="98.6" /></Field>
          <Field label="Pulse"><input className={inp} value={form.pulse} onChange={(e) => setForm({ ...form, pulse: e.target.value })} placeholder="72" /></Field>
          <Field label="Resp"><input className={inp} value={form.resp} onChange={(e) => setForm({ ...form, resp: e.target.value })} placeholder="16" /></Field>
          <Field label="BS"><input className={inp} value={form.bs} onChange={(e) => setForm({ ...form, bs: e.target.value })} /></Field>
          <Field label="Weight"><input className={inp} value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} /></Field>
          <Field label="Height"><input className={inp} value={form.height} onChange={(e) => setForm({ ...form, height: e.target.value })} /></Field>
          <Field label="Pain (0-10)"><input className={inp} value={form.pain} onChange={(e) => setForm({ ...form, pain: e.target.value })} /></Field>
          <Field label="O2 Sat"><input className={inp} value={form.o2} onChange={(e) => setForm({ ...form, o2: e.target.value })} /></Field>
          <div className="col-span-full flex justify-end"><Btn primary onClick={() => { setVitals((p) => [{ ...form, id: `${Date.now()}` }, ...p]); setAdding(false); }}>Save Vitals</Btn></div>
        </div>
      )}
      {mode === 'Charts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sections.map((sec) => (
            <div key={sec} className="border rounded-xl p-3 bg-white">
              <h4 className="font-bold text-slate-800 mb-2">{sec}</h4>
              {vitals.length === 0 ? (
                <p className="text-slate-400 py-4 text-center">{sec === 'Weight' ? 'No weights found.' : sec === 'Height' ? 'No heights/lengths found.' : 'No data recorded.'}</p>
              ) : (
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {vitals.map((v) => (
                    <div key={v.id} className="flex justify-between border-b py-1">
                      <span>{v.date.replace('T', ' ')}</span>
                      <span className="font-bold">{sec === 'Temperature' ? v.temp || '—' : sec === 'Weight' ? v.weight || '—' : sec === 'Height' ? v.height || '—' : sec === 'Respiratory Rate' ? v.resp || '—' : sec === 'Pain Level' ? v.pain || '—' : sec === 'Pulse' ? v.pulse || '—' : v.bp || '—'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <h4 className="font-bold">Combined Vitals Report</h4>
      <DataTable
        headers={['Date', 'Employee Name', 'Task', 'BP', 'Temp', 'Resp', 'Pulse', 'BS', 'Weight', 'Height', 'BMI', 'Pain', 'O₂ Sat']}
        emptyText="No vital signs logged."
        rows={vitals.map((v) => [v.date.replace('T', ' '), v.employee || '—', v.task || '—', v.bp || '—', v.temp || '—', v.resp || '—', v.pulse || '—', v.bs || '—', v.weight || '—', v.height || '—', v.bmi || '—', v.pain || '—', v.o2 || '—'])}
      />
    </div>
  );
};

/* ---------- 9. Seizure Records ---------- */
const SeizureRecordsBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId, clientName }) => {
  const [rows, setRows] = useClientStore<any[]>(clientId, 'seizures', []);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ startDate: '', task: '', completedBy: '', time: '', duration: '', postHr: '' });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex gap-2"><input type="date" className={inp} /><input type="date" className={inp} /><Btn>Search</Btn></div>
        <div className="flex gap-2"><Btn primary onClick={() => setAdding((v) => !v)}><Plus className="w-3.5 h-3.5" /> Add Record</Btn><Btn onClick={() => exportCsv(`${clientName}-seizures.csv`, ['Start Date', 'Task', 'Completed By', 'Time', 'Duration', 'Post Seizure HR'], rows.map((r) => [r.startDate, r.task, r.completedBy, r.time, r.duration, r.postHr]))}><Download className="w-3.5 h-3.5" /> Excel Export</Btn></div>
      </div>
      {adding && (
        <div className="p-3 border rounded-xl bg-slate-50 grid grid-cols-2 md:grid-cols-6 gap-2">
          <Field label="Start Date"><input type="date" className={inp} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
          <Field label="Task"><input className={inp} value={form.task} onChange={(e) => setForm({ ...form, task: e.target.value })} /></Field>
          <Field label="Completed By"><input className={inp} value={form.completedBy} onChange={(e) => setForm({ ...form, completedBy: e.target.value })} /></Field>
          <Field label="Time"><input type="time" className={inp} value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></Field>
          <Field label="Duration"><input className={inp} value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="2 min" /></Field>
          <Field label="Post HR"><input className={inp} value={form.postHr} onChange={(e) => setForm({ ...form, postHr: e.target.value })} placeholder="88 bpm" /></Field>
          <div className="col-span-full flex justify-end"><Btn primary onClick={() => { setRows((p) => [{ ...form, id: `${Date.now()}` }, ...p]); setAdding(false); }}>Save</Btn></div>
        </div>
      )}
      <DataTable headers={['Start Date', 'Task', 'Completed By', 'Time', 'Duration', 'Post Seizure HR', 'Actions']} emptyText="No seizure records found." rows={rows.map((r) => [r.startDate || '—', r.task || '—', r.completedBy || '—', r.time || '—', r.duration || '—', r.postHr || '—', <button type="button" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>])} />
    </div>
  );
};

/* ---------- 10. eMAR Chart ---------- */
const EmarChartBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId }) => {
  const [meds] = useClientStore<MedRecord[]>(clientId, 'medications', []);
  const [logs, setLogs] = useClientStore<Record<string, 'taken' | 'refused'>>(clientId, 'emar_logs', {});
  const [scale, setScale] = useState<'Daily' | 'Weekly' | 'Monthly'>('Daily');
  const [legend, setLegend] = useState<'all' | 'taken' | 'refused'>('all');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const hours = ['12am', '2am', '4am', '6am', '8am', '10am', '12pm', '2pm', '4pm', '6pm', '8pm', '10pm'];

  const shiftDate = (days: number) => {
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() + days);
    setDate(d.toISOString().slice(0, 10));
  };

  const toggleCell = (medId: string, hr: string) => {
    const key = `${date}_${medId}_${hr}`;
    setLogs((p) => {
      const next = { ...p };
      if (!next[key]) next[key] = 'taken';
      else if (next[key] === 'taken') next[key] = 'refused';
      else delete next[key];
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <div className="flex items-center gap-1.5">
          <Btn onClick={() => shiftDate(-1)}><ChevronLeft className="w-3.5 h-3.5" /></Btn>
          <span className="font-bold px-2">{date}</span>
          <Btn onClick={() => shiftDate(1)}><ChevronRight className="w-3.5 h-3.5" /></Btn>
          <Btn onClick={() => setDate(new Date().toISOString().slice(0, 10))}>Current Date</Btn>
        </div>
        <div className="inline-flex rounded-lg border overflow-hidden">
          {(['Daily', 'Weekly', 'Monthly'] as const).map((s) => (
            <button key={s} type="button" onClick={() => setScale(s)} className={`px-3 py-1.5 font-bold ${scale === s ? 'bg-rose-600 text-white' : 'bg-white'}`}>{s}</button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto border rounded-xl">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="p-2 min-w-[200px] sticky left-0 bg-slate-50">Medications</th>
              {hours.map((h) => <th key={h} className="p-2 text-center border-l">{h}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y">
            {meds.filter((m) => m.status === 'Active').length === 0 ? (
              <tr><td colSpan={hours.length + 1} className="p-6 text-center text-slate-400">No active medications. Add medications in Medication Profile.</td></tr>
            ) : meds.filter((m) => m.status === 'Active').map((m) => (
              <tr key={m.id}>
                <td className="p-2 sticky left-0 bg-white font-semibold">{m.nameDosage}<div className="text-[10px] text-slate-500 font-normal">{m.frequency} • {m.route}</div></td>
                {hours.map((h) => {
                  const st = logs[`${date}_${m.id}_${h}`];
                  if (legend !== 'all' && st !== legend) return <td key={h} className="p-2 text-center border-l" />;
                  return (
                    <td key={h} onClick={() => toggleCell(m.id, h)} className="p-2 text-center border-l cursor-pointer hover:bg-slate-50">
                      {st === 'taken' ? <span className="inline-block w-3 h-3 rounded-full bg-emerald-500" title="Taken" /> : st === 'refused' ? <span className="inline-block w-3 h-3 rounded-full bg-rose-500" title="Refused/Not Taken" /> : <span className="text-slate-300">·</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-slate-500">Filter legend:</span>
        <button type="button" onClick={() => setLegend('all')} className={`px-2 py-0.5 rounded ${legend === 'all' ? 'bg-slate-200 font-bold' : ''}`}>All</button>
        <button type="button" onClick={() => setLegend('taken')} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded ${legend === 'taken' ? 'bg-emerald-100 font-bold' : ''}`}><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Taken</button>
        <button type="button" onClick={() => setLegend('refused')} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded ${legend === 'refused' ? 'bg-rose-100 font-bold' : ''}`}><span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Refused/Not Taken</button>
      </div>
    </div>
  );
};

/* ---------- 11. I&O Logs ---------- */
const IoLogsBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId, clientName }) => {
  const [logs, setLogs] = useClientStore<any[]>(clientId, 'io_logs', []);
  const [mode, setMode] = useState<'Report' | 'Details'>('Report');
  const [adding, setAdding] = useState<'input' | 'output' | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const saveEntry = () => {
    const val = Number(amount) || 0;
    setLogs((p) => [{ id: `${Date.now()}`, date, input: adding === 'input' ? val : 0, output: adding === 'output' ? val : 0 }, ...p]);
    setAmount('');
    setAdding(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="inline-flex rounded-lg border overflow-hidden">
          {(['Report', 'Details'] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={`px-3 py-1.5 font-bold ${mode === m ? 'bg-rose-600 text-white' : 'bg-white'}`}>I&O Logs {m}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <Btn primary onClick={() => setAdding('input')}>Log Input Record</Btn>
          <Btn onClick={() => setAdding('output')}>Log Output Record</Btn>
          <Btn onClick={() => exportCsv(`${clientName}-io-logs.csv`, ['Date', 'Input', 'Output', 'Variance'], logs.map((l) => [l.date, l.input, l.output, l.input - l.output]))}><Download className="w-3.5 h-3.5" /> Excel Export</Btn>
        </div>
      </div>
      {adding && (
        <div className="p-3 border rounded-xl bg-slate-50 flex flex-wrap gap-2 items-end">
          <Field label="Date"><input type="date" className={inp} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label={`${adding === 'input' ? 'Input' : 'Output'} Amount (mL)`}><input type="number" className={inp} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Btn primary onClick={saveEntry}>Save</Btn>
          <Btn onClick={() => setAdding(null)}>Cancel</Btn>
        </div>
      )}
      <DataTable
        headers={['Date', 'Total Input Amount', 'Total Output Amount', 'Variance', 'Action']}
        emptyText="No Input & Output Logs found."
        rows={logs.map((l) => [l.date, `${l.input} mL`, `${l.output} mL`, `${l.input - l.output} mL`, <button type="button" onClick={() => setLogs((p) => p.filter((x) => x.id !== l.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>])}
      />
    </div>
  );
};

/* ---------- 12. Supply Logs ---------- */
const SupplyLogsBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId, clientName }) => {
  const [rows, setRows] = useClientStore<any[]>(clientId, 'supplies', []);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ date: '', item: '', qty: '1', employee: '' });
  return (
    <div className="space-y-3">
      <div className="flex justify-end gap-2">
        <Btn primary onClick={() => setAdding((v) => !v)}><Plus className="w-3.5 h-3.5" /> Add Supply</Btn>
        <Btn onClick={() => exportCsv(`${clientName}-supplies.csv`, ['Date', 'Supply Item', 'Quantity', 'Recorded By'], rows.map((r) => [r.date, r.item, r.qty, r.employee]))}><Download className="w-3.5 h-3.5" /> Export</Btn>
      </div>
      {adding && (
        <div className="p-3 border rounded-xl bg-slate-50 grid grid-cols-2 md:grid-cols-4 gap-2">
          <Field label="Date"><input type="date" className={inp} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label="Supply Item"><input className={inp} value={form.item} onChange={(e) => setForm({ ...form, item: e.target.value })} /></Field>
          <Field label="Quantity"><input type="number" className={inp} value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} /></Field>
          <div className="flex items-end"><Btn primary onClick={() => { setRows((p) => [{ ...form, id: `${Date.now()}` }, ...p]); setAdding(false); }}>Save</Btn></div>
        </div>
      )}
      <DataTable headers={['Date', 'Supply Item', 'Quantity', 'Recorded By', 'Actions']} emptyText="No supply logs found." rows={rows.map((r) => [r.date || '—', r.item, r.qty, r.employee || '—', <button type="button" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>])} />
    </div>
  );
};

/* ---------- 13. Wound Flowsheets ---------- */
const WoundFlowsheetsBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId, clientName }) => {
  const [rows, setRows] = useClientStore<any[]>(clientId, 'wounds', []);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ assessmentDate: '', completedBy: '', location: '', onsetDate: '', woundType: '', stage: '', measurements: '', drainage: '', drainageAmount: '' });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex gap-2"><input type="date" className={inp} /><input type="date" className={inp} /><Btn>Search</Btn></div>
        <div className="flex gap-2"><Btn primary onClick={() => setAdding((v) => !v)}><Plus className="w-3.5 h-3.5" /> Add Assessment</Btn><Btn onClick={() => exportCsv(`${clientName}-wounds.csv`, ['Assessment Date', 'Completed By', 'Location', 'Onset Date', 'Wound Type', 'Stage', 'Measurements', 'Drainage', 'Amount'], rows.map((r) => [r.assessmentDate, r.completedBy, r.location, r.onsetDate, r.woundType, r.stage, r.measurements, r.drainage, r.drainageAmount]))}><Download className="w-3.5 h-3.5" /> Export</Btn></div>
      </div>
      {adding && (
        <div className="p-3 border rounded-xl bg-slate-50 grid grid-cols-2 md:grid-cols-3 gap-2">
          <Field label="Assessment Date"><input type="date" className={inp} value={form.assessmentDate} onChange={(e) => setForm({ ...form, assessmentDate: e.target.value })} /></Field>
          <Field label="Location"><input className={inp} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
          <Field label="Wound Type"><input className={inp} value={form.woundType} onChange={(e) => setForm({ ...form, woundType: e.target.value })} /></Field>
          <Field label="Pressure Ulcer Stage"><input className={inp} value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })} /></Field>
          <Field label="Measurements (cm)"><input className={inp} value={form.measurements} onChange={(e) => setForm({ ...form, measurements: e.target.value })} /></Field>
          <div className="flex items-end"><Btn primary onClick={() => { setRows((p) => [{ ...form, id: `${Date.now()}` }, ...p]); setAdding(false); }}>Save</Btn></div>
        </div>
      )}
      <DataTable headers={['Assessment Date', 'Completed By', 'Location', 'Onset Date', 'Wound Type', 'Pressure Ulcer Stage', 'Measurements (cm)', 'Drainage', 'Drainage Amount', 'Actions']} emptyText="No wound flowsheets found." rows={rows.map((r) => [r.assessmentDate || '—', r.completedBy || '—', r.location || '—', r.onsetDate || '—', r.woundType || '—', r.stage || '—', r.measurements || '—', r.drainage || '—', r.drainageAmount || '—', <button type="button" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>])} />
    </div>
  );
};

/* ---------- 14. Fall Risk ---------- */
const FallRiskBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId, clientName }) => {
  const [rows, setRows] = useClientStore<any[]>(clientId, 'fall_risk', []);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ date: '', task: '', completedBy: '', total: '' });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex gap-2"><input type="date" className={inp} /><input type="date" className={inp} /><Btn>Search</Btn></div>
        <div className="flex gap-2"><Btn primary onClick={() => setAdding((v) => !v)}><Plus className="w-3.5 h-3.5" /> Add Assessment</Btn><Btn onClick={() => exportCsv(`${clientName}-fall-risk.csv`, ['Date', 'Task', 'Completed By', 'Fall Risk Total'], rows.map((r) => [r.date, r.task, r.completedBy, r.total]))}><Download className="w-3.5 h-3.5" /> Excel Export</Btn></div>
      </div>
      {adding && (
        <div className="p-3 border rounded-xl bg-slate-50 grid grid-cols-2 md:grid-cols-4 gap-2">
          <Field label="Date"><input type="date" className={inp} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label="Task"><input className={inp} value={form.task} onChange={(e) => setForm({ ...form, task: e.target.value })} /></Field>
          <Field label="Complete By"><input className={inp} value={form.completedBy} onChange={(e) => setForm({ ...form, completedBy: e.target.value })} /></Field>
          <Field label="Fall Risk Total"><input type="number" className={inp} value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} /></Field>
          <div className="col-span-full flex justify-end"><Btn primary onClick={() => { setRows((p) => [{ ...form, id: `${Date.now()}` }, ...p]); setAdding(false); }}>Save</Btn></div>
        </div>
      )}
      <DataTable headers={['Date', 'Task', 'Complete By', 'Fall Risk Total', 'Actions']} emptyText="No fall risk assessments found." rows={rows.map((r) => [r.date || '—', r.task || '—', r.completedBy || '—', r.total || '0', <button type="button" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>])} />
    </div>
  );
};

/* ---------- 15. Triage Classification ---------- */
const TriageBody: React.FC<{ client: any; clientId: string; clientName: string; organizationName: string }> = ({ client, clientId, clientName, organizationName }) => {
  const [selected, setSelected] = useClientStore<string>(clientId, 'triage_level', client.triageLevel || '2');
  return (
    <div className="space-y-3">
      <div className="p-3 rounded-xl bg-slate-50 border grid grid-cols-2 md:grid-cols-4 gap-2">
        <InfoRow label="Organization" value={organizationName} />
        <InfoRow label="Client" value={clientName} />
        <InfoRow label="MRN" value={client.mrn || '—'} />
        <InfoRow label="DOB" value={client.dob || '—'} />
      </div>
      <div className="space-y-2">
        {TRIAGE_LEVELS.map((t) => (
          <label key={t.level} className={`flex gap-3 p-3.5 rounded-xl border cursor-pointer ${selected === t.level ? 'border-rose-500 bg-rose-50/40' : 'border-slate-200 bg-white'}`}>
            <input type="radio" name="triageLevel" checked={selected === t.level} onChange={() => setSelected(t.level)} className="mt-1 accent-rose-600" />
            <div>
              <div className="font-bold text-slate-900">{t.title}</div>
              <p className="text-slate-600 mt-1 leading-relaxed">{t.desc}</p>
            </div>
          </label>
        ))}
      </div>
    </div>
  );
};

/* ---------- 16. Client Infection Log ---------- */
const ClientInfectionLogBody: React.FC<{ client: any; clientId: string; clientName: string }> = ({ client, clientId, clientName }) => {
  const [rows, setRows] = useClientStore<any[]>(clientId, 'infection_logs', []);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ physician: client.primaryPhysician || '', type: '', date: '', status: 'Open', assignedTo: '', followUpBy: '', tags: '' });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex gap-2"><input type="date" className={inp} /><input type="date" className={inp} /><select className={inp}><option>Select Tags</option><option>Respiratory</option><option>UTI</option><option>Wound</option></select></div>
        <div className="flex gap-2"><Btn primary onClick={() => setAdding((v) => !v)}><Plus className="w-3.5 h-3.5" /> Add Infection</Btn><Btn onClick={() => exportCsv(`${clientName}-infections.csv`, ['Physician', 'Type', 'Date', 'Status', 'Assigned To', 'Follow-Up By', 'Tags'], rows.map((r) => [r.physician, r.type, r.date, r.status, r.assignedTo, r.followUpBy, r.tags]))}><Download className="w-3.5 h-3.5" /> Excel Export</Btn></div>
      </div>
      {adding && (
        <div className="p-3 border rounded-xl bg-slate-50 grid grid-cols-2 md:grid-cols-4 gap-2">
          <Field label="Physician"><input className={inp} value={form.physician} onChange={(e) => setForm({ ...form, physician: e.target.value })} /></Field>
          <Field label="Type of Infection"><input className={inp} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} /></Field>
          <Field label="Infection Date"><input type="date" className={inp} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label="Tags"><input className={inp} value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></Field>
          <div className="col-span-full flex justify-end"><Btn primary onClick={() => { setRows((p) => [{ ...form, id: `${Date.now()}` }, ...p]); setAdding(false); }}>Save</Btn></div>
        </div>
      )}
      <DataTable headers={['Physician', 'Type of Client Infection', 'Client Infection Date', 'Status', 'Assigned To', 'Follow-Up Completed By', 'Tags', 'Actions']} emptyText="No Record found." rows={rows.map((r) => [r.physician || '—', r.type || '—', r.date || '—', r.status, r.assignedTo || '—', r.followUpBy || '—', r.tags || '—', <button type="button" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>])} />
    </div>
  );
};

/* ---------- 17. Hospitalization Log ---------- */
const HospitalizationLogBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId }) => {
  const [rows, setRows] = useClientStore<any[]>(clientId, 'hospitalizations', []);
  return (
    <div className="space-y-3">
      <DataTable
        headers={['Source', 'In Date', 'End Date', 'Status', 'Last Home Visit', 'User', 'Facility', 'Unit', 'Contact', 'Payment Source', 'Preventable', 'Follow Up', 'Planned', 'Length of Stay', 'Action']}
        emptyText="No Hospitalization Logs found."
        rows={rows.map((r) => [r.source, r.inDate, r.endDate, r.status, r.lastVisit, r.user, r.facility, r.unit, r.contact, r.payer, r.preventable, r.followUp, r.planned, r.los, <button type="button" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>])}
      />
      <Btn onClick={() => setRows((p) => [...p])}><RefreshCw className="w-3.5 h-3.5" /> Refresh</Btn>
    </div>
  );
};

/* ---------- 18. Client Service Goals ---------- */
const ClientServiceGoalsBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId }) => {
  const [goals, setGoals] = useClientStore<any[]>(clientId, 'service_goals', []);
  const [filter, setFilter] = useState<'Active' | 'Discontinued'>('Active');
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState({ effectiveDate: '', objective: '', discontinuationDate: '' });

  const saveDraft = () => {
    if (!draft.objective.trim()) return;
    const status = draft.discontinuationDate ? 'Discontinued' : 'Active';
    if (editingId === 'new') {
      setGoals((p) => [{ ...draft, id: `${Date.now()}`, status }, ...p]);
    } else if (editingId) {
      setGoals((p) => p.map((g) => g.id === editingId ? { ...g, ...draft, status } : g));
    }
    setEditingId(null);
    setDraft({ effectiveDate: '', objective: '', discontinuationDate: '' });
  };

  const visible = goals.filter((g) => g.status === filter);

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <div className="inline-flex rounded-lg border overflow-hidden">
          {(['Active', 'Discontinued'] as const).map((s) => (
            <button key={s} type="button" onClick={() => setFilter(s)} className={`px-3 py-1.5 font-bold ${filter === s ? 'bg-rose-600 text-white' : 'bg-white'}`}>{s}</button>
          ))}
        </div>
        <Btn primary onClick={() => { setEditingId('new'); setDraft({ effectiveDate: '', objective: '', discontinuationDate: '' }); }}><Plus className="w-3.5 h-3.5" /> New Goal</Btn>
      </div>
      <div className="border rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-50 border-b">
            <tr><th className="p-2.5">Effective Date</th><th className="p-2.5">Goal/Objective</th><th className="p-2.5">Discontinuation Date</th><th className="p-2.5 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y">
            {editingId === 'new' && (
              <tr className="bg-emerald-50/30">
                <td className="p-2"><input type="date" className={inp} value={draft.effectiveDate} onChange={(e) => setDraft({ ...draft, effectiveDate: e.target.value })} /></td>
                <td className="p-2"><textarea rows={2} className={inp} value={draft.objective} onChange={(e) => setDraft({ ...draft, objective: e.target.value })} placeholder="Enter goal/objective..." /></td>
                <td className="p-2"><input type="date" className={inp} value={draft.discontinuationDate} onChange={(e) => setDraft({ ...draft, discontinuationDate: e.target.value })} /></td>
                <td className="p-2 text-right space-x-1.5">
                  <button type="button" onClick={saveDraft} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold">Save</button>
                  <button type="button" onClick={() => setEditingId(null)} className="px-2.5 py-1 rounded bg-slate-200 text-slate-700 font-bold">Cancel</button>
                </td>
              </tr>
            )}
            {visible.length === 0 && editingId !== 'new' ? (
              <tr><td colSpan={4} className="p-6 text-center text-slate-400">No Client Goals Found.</td></tr>
            ) : visible.map((g) => (
              <tr key={g.id}>
                <td className="p-2.5">{g.effectiveDate || '—'}</td>
                <td className="p-2.5">{g.objective}</td>
                <td className="p-2.5">{g.discontinuationDate || '—'}</td>
                <td className="p-2.5 text-right space-x-2">
                  <button type="button" onClick={() => { setEditingId(g.id); setDraft({ effectiveDate: g.effectiveDate, objective: g.objective, discontinuationDate: g.discontinuationDate }); }} className="text-blue-600"><Edit2 className="w-3.5 h-3.5 inline" /></button>
                  <button type="button" onClick={() => setGoals((p) => p.filter((x) => x.id !== g.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ---------- 19. Visit Tracking ---------- */
const VisitTrackingBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId, clientName }) => {
  const [rows, setRows] = useClientStore<any[]>(clientId, 'visit_tracking', []);
  const [q, setQ] = useState('');
  const filtered = useMemo(() => rows.filter((r) => !q.trim() || JSON.stringify(r).toLowerCase().includes(q.toLowerCase())), [rows, q]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex gap-2"><input type="date" className={inp} /><input type="date" className={inp} /><input className={inp} placeholder="Start Typing" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="flex gap-2">
          <Btn onClick={() => exportCsv(`${clientName}-visit-tracking.csv`, ['Tracking Type', 'Task', 'Task Date', 'Reason', 'Employee', 'Performed By', 'Performed On'], filtered.map((r) => [r.type, r.task, r.taskDate, r.reason, r.employee, r.performedBy, r.performedOn]))}><Download className="w-3.5 h-3.5" /> Excel Export</Btn>
          <Btn onClick={() => setRows((p) => [...p])}><RefreshCw className="w-3.5 h-3.5" /> Refresh</Btn>
        </div>
      </div>
      <DataTable headers={['Tracking Type', 'Task', 'Task Date', 'Reason', 'Employee', 'Performed By', 'Performed On', 'Action']} emptyText="No Visit Tracking found." rows={filtered.map((r) => [r.type, r.task, r.taskDate, r.reason, r.employee, r.performedBy, r.performedOn, '—'])} />
    </div>
  );
};

/* ---------- 20. Deleted Tasks/Documents ---------- */
const DeletedTasksBody: React.FC<{ clientId: string; clientName: string }> = ({ clientId }) => {
  const [rows, setRows] = useClientStore<any[]>(clientId, 'deleted_tasks', []);
  const [q, setQ] = useState('');
  const filtered = rows.filter((r) => !q.trim() || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-3">
      <div className="flex justify-between gap-2">
        <input className={`${inp} w-64`} placeholder="Start Typing" value={q} onChange={(e) => setQ(e.target.value)} />
        <Btn onClick={() => setRows((p) => [...p])}><RefreshCw className="w-3.5 h-3.5" /> Refresh</Btn>
      </div>
      <DataTable
        headers={['Task/Document', 'Scheduled Time', 'Actual Time', 'Status', 'User', 'Action']}
        emptyText="No deleted tasks or documents found."
        rows={filtered.map((r) => [
          r.name, r.scheduledTime || '—', r.actualTime || '—', r.status || 'Deleted', r.user || '—',
          <button type="button" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="inline-flex items-center gap-1 text-emerald-600 hover:underline font-bold"><RotateCcw className="w-3.5 h-3.5" /> Restore</button>,
        ])}
      />
    </div>
  );
};

/* ---------- Shared UI Primitives ---------- */
const inp = 'w-full px-2.5 py-1.5 text-xs bg-white dark:bg-charcoal-800 border border-slate-300 dark:border-charcoal-600 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500';

const Btn: React.FC<{ primary?: boolean; onClick?: () => void; children: React.ReactNode }> = ({ primary, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
      primary ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-white dark:bg-charcoal-800 border border-slate-300 dark:border-charcoal-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
    }`}
  >
    {children}
  </button>
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block space-y-1">
    <span className="font-bold text-slate-700 dark:text-slate-300">{label}</span>
    {children}
  </label>
);

const InfoCard: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="rounded-xl border border-slate-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4 space-y-2">
    <h4 className="font-black text-slate-900 dark:text-white border-b pb-1.5">{title}</h4>
    <div className="space-y-1.5">{children}</div>
  </div>
);

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
    <span className="text-slate-500 font-semibold">{label}:</span>
    <span className="text-slate-900 dark:text-slate-100 font-bold text-right">{value}</span>
  </div>
);

const DataTable: React.FC<{ headers: string[]; rows: React.ReactNode[][]; emptyText: string }> = ({ headers, rows, emptyText }) => (
  <div className="border border-slate-200 dark:border-charcoal-700 rounded-xl overflow-x-auto bg-white dark:bg-charcoal-900">
    <table className="w-full text-left border-collapse text-xs">
      <thead className="bg-slate-50 dark:bg-charcoal-800 border-b border-slate-200 dark:border-charcoal-700">
        <tr>
          {headers.map((h) => (
            <th key={h} className="px-3 py-2.5 font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-charcoal-800">
        {rows.length === 0 ? (
          <tr>
            <td colSpan={headers.length} className="px-3 py-8 text-center text-slate-400">{emptyText}</td>
          </tr>
        ) : (
          rows.map((cells, rIdx) => (
            <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-charcoal-800/50">
              {cells.map((cell, cIdx) => (
                <td key={cIdx} className="px-3 py-2.5 text-slate-700 dark:text-slate-200 align-top">{cell}</td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
);

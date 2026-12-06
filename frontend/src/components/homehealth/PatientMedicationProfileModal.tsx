import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pill,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
  RefreshCw,
  CheckCircle2,
  Ban,
  RotateCcw,
} from 'lucide-react';
import { api } from '../../services/api';

interface MedicationRecord {
  id: string;
  medicationDosage: string;
  longStanding: boolean;
  startDate: string;
  discontinueDate: string;
  amount: string;
  classification: string;
  physicianName: string;
  prn: boolean;
  frequency: string;
  indication: string;
  route: string;
  type: 'New' | 'Change' | 'Continuation';
  searchedFromDb: boolean;
  rxcui?: string;
  createOrderOnSign: boolean;
  foundInHomeNoOrder: boolean;
  status: 'Active' | 'Discontinued';
}

interface ProfileSummary {
  patientId: string;
  patientName: string;
  mrn: string;
  currentEpisode: string;
  allergies: string;
  primaryDiagnosis: string;
  secondaryDiagnosis: string;
  pharmacyName: string;
  pharmacyPhone: string;
  attendingPhysician: string;
}

interface PatientMedicationProfileModalProps {
  isOpen: boolean;
  patientId: string;
  physicians: Array<{ id: string; fullName: string; npi?: string }>;
  onClose: () => void;
  onMedicationAdded?: (med: MedicationRecord) => void;
}

const EMPTY_MED_FORM = {
  longStanding: false,
  startDate: '',
  discontinueDate: '',
  medicationDosage: '',
  amount: '',
  classification: '',
  physicianName: '',
  prn: false,
  frequency: '',
  indication: '',
  route: '',
  type: 'New' as 'New' | 'Change' | 'Continuation',
  searchedFromDb: false,
  rxcui: '',
  createOrderOnSign: false,
  foundInHomeNoOrder: true,
};

export const PatientMedicationProfileModal: React.FC<PatientMedicationProfileModalProps> = ({
  isOpen,
  patientId,
  physicians,
  onClose,
  onMedicationAdded,
}) => {
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [medications, setMedications] = useState<MedicationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Add Medication Modal State
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_MED_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Physician searchable dropdown inside Add Medication
  const [physDropdownOpen, setPhysDropdownOpen] = useState(false);
  const physBoxRef = useRef<HTMLDivElement>(null);

  // Search for Medication (Drug DB Lookup) Modal
  const [drugSearchOpen, setDrugSearchOpen] = useState(false);
  const [drugQuery, setDrugQuery] = useState('');
  const [drugResults, setDrugResults] = useState<
    Array<{ name: string; route: string; classification: string; rxcui: string; source: string }>
  >([]);
  const [drugSearching, setDrugSearching] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!patientId) return;
    try {
      setLoading(true);
      setError('');
      const res = await api.getPatientMedicationProfile(patientId);
      if (res.success) {
        setProfile(res.profile || null);
        setMedications(res.medications || []);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load patient medication profile.');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    if (isOpen && patientId) {
      void loadProfile();
    }
  }, [isOpen, patientId, loadProfile]);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (physBoxRef.current && !physBoxRef.current.contains(event.target as Node)) {
        setPhysDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const activeMeds = useMemo(
    () => medications.filter((m) => m.status !== 'Discontinued'),
    [medications]
  );
  const discontinuedMeds = useMemo(
    () => medications.filter((m) => m.status === 'Discontinued'),
    [medications]
  );

  const filteredPhysicians = useMemo(() => {
    const q = form.physicianName.trim().toLowerCase();
    if (!q) return physicians;
    return physicians.filter((p) => p.fullName.toLowerCase().includes(q));
  }, [physicians, form.physicianName]);

  const handleToggleLS = async (med: MedicationRecord) => {
    try {
      await api.updatePatientMedication(patientId, med.id, { longStanding: !med.longStanding });
      await loadProfile();
    } catch (err: any) {
      setError(err?.message || 'Could not update Long-Standing flag.');
    }
  };

  const handleStatusAction = async (med: MedicationRecord, action: 'discontinue' | 'activate') => {
    try {
      await api.updatePatientMedication(patientId, med.id, { action });
      await loadProfile();
    } catch (err: any) {
      setError(err?.message || 'Could not update medication status.');
    }
  };

  const handleDeleteMed = async (medId: string) => {
    try {
      await api.deletePatientMedication(patientId, medId);
      await loadProfile();
    } catch (err: any) {
      setError(err?.message || 'Could not delete medication.');
    }
  };

  const handleDrugSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (drugQuery.trim().length < 2) return;
    try {
      setDrugSearching(true);
      const res = await api.searchMedications(drugQuery.trim());
      setDrugResults(res.medications || []);
    } catch (err) {
      console.error('Drug search failed:', err);
    } finally {
      setDrugSearching(false);
    }
  };

  const handleSaveMedication = async (closeAfter: boolean) => {
    if (!form.medicationDosage.trim()) {
      setFormError('Enter or search for a Medication and Dosage.');
      return;
    }
    try {
      setSaving(true);
      setFormError('');
      const res = await api.addPatientMedication(patientId, form);
      await loadProfile();
      if (res.medication && onMedicationAdded) {
        onMedicationAdded(res.medication);
      }
      if (closeAfter) {
        setAddOpen(false);
        setForm({ ...EMPTY_MED_FORM, physicianName: profile?.attendingPhysician || '' });
      } else {
        setForm({ ...EMPTY_MED_FORM, physicianName: profile?.attendingPhysician || '' });
      }
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save medication.');
    } finally {
      setSaving(false);
    }
  };

  const handlePrintProfile = () => {
    const win = window.open('', '_blank', 'width=960,height=720');
    if (!win) return;
    const renderRows = (rows: MedicationRecord[]) =>
      rows.length === 0
        ? '<tr><td colspan="8" style="text-align:center;color:#64748b;">None</td></tr>'
        : rows
            .map(
              (m) => `<tr>
                <td>${m.longStanding ? 'Yes' : 'No'}</td>
                <td>${m.startDate || '—'}</td>
                <td>${m.medicationDosage}${m.amount ? ` (${m.amount})` : ''}<br/><small>${m.frequency || ''} ${m.route || ''}</small></td>
                <td>${m.type}</td>
                <td>${m.classification || '—'}</td>
                <td>${m.indication || '—'}</td>
                <td>${m.physicianName || '—'}</td>
                <td>${m.discontinueDate || '—'}</td>
              </tr>`
            )
            .join('');

    win.document.write(`<!doctype html><html><head><title>Medication Profile - ${profile?.patientName || ''}</title>
      <style>body{font-family:Arial,sans-serif;margin:28px;color:#0f172a;font-size:12px;}h1{color:#be123c;margin-bottom:4px;}table{width:100%;border-collapse:collapse;margin:12px 0 24px;}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;}th{background:#f8fafc;}</style>
      </head><body>
      <h1>Patient Medication Profile</h1>
      <p><strong>Patient:</strong> ${profile?.patientName || ''} (MRN: ${profile?.mrn || ''}) | <strong>Current Episode:</strong> ${profile?.currentEpisode || ''}</p>
      <p><strong>Allergies:</strong> ${profile?.allergies || ''} | <strong>Primary Dx:</strong> ${profile?.primaryDiagnosis || ''} | <strong>Secondary Dx:</strong> ${profile?.secondaryDiagnosis || ''}</p>
      <p><strong>Pharmacy:</strong> ${profile?.pharmacyName || ''} (${profile?.pharmacyPhone || '—'})</p>
      <h3>Active Medications</h3>
      <table><thead><tr><th>LS</th><th>Start Date</th><th>Medication / Dosage / Freq / Route</th><th>Type</th><th>Classification</th><th>Indication</th><th>Physician</th><th>Discontinue Date</th></tr></thead><tbody>${renderRows(activeMeds)}</tbody></table>
      <h3>Discontinued Medications</h3>
      <table><thead><tr><th>LS</th><th>Start Date</th><th>Medication / Dosage / Freq / Route</th><th>Type</th><th>Classification</th><th>Indication</th><th>Physician</th><th>Discontinue Date</th></tr></thead><tbody>${renderRows(discontinuedMeds)}</tbody></table>
      <script>window.onload=function(){window.print();}</script></body></html>`);
    win.document.close();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-pearl-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-pearl-200 bg-gradient-to-r from-rose-700 via-rose-800 to-slate-900 px-6 py-4 text-white dark:border-charcoal-700">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              <Pill size={20} />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight">
                Patient Medication Profile {profile ? `— ${profile.patientName}` : ''}
              </h2>
              <p className="text-[11px] text-rose-100/90">
                {profile ? `MRN: #${profile.mrn} • Live PostgreSQL Clinical Record` : 'Loading patient record...'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-16 text-xs text-slate-500">
              <RefreshCw size={15} className="mr-2 animate-spin text-rose-600" />
              Loading medication profile from PostgreSQL...
            </div>
          ) : (
            <>
              {/* Patient Clinical Header Summary */}
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-pearl-200 bg-pearl-50/70 p-4 text-xs dark:border-charcoal-700 dark:bg-charcoal-800/60 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Current Episode</span>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white">{profile?.currentEpisode || '—'}</div>
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Allergies</span>
                  <div className="mt-0.5 font-bold text-rose-700 dark:text-rose-300">{profile?.allergies || 'None recorded'}</div>
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Primary Diagnosis</span>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white">{profile?.primaryDiagnosis || '—'}</div>
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Secondary Diagnosis</span>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white">{profile?.secondaryDiagnosis || '—'}</div>
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Pharmacy Name</span>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white">{profile?.pharmacyName || 'Not assigned'}</div>
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Pharmacy Phone</span>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white">{profile?.pharmacyPhone || '—'}</div>
                </div>
              </div>

              {/* Action Buttons Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setForm({ ...EMPTY_MED_FORM, physicianName: profile?.attendingPhysician || '' });
                      setFormError('');
                      setAddOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-700 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Add Medication</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintProfile}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-pearl-50 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
                  >
                    <Printer size={14} />
                    <span>Print Medication Profile</span>
                  </button>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  {activeMeds.length} Active • {discontinuedMeds.length} Discontinued
                </span>
              </div>

              {/* Active Medications Table */}
              <div className="space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Active Medications ({activeMeds.length})
                </h3>
                <div className="overflow-x-auto rounded-xl border border-pearl-200 dark:border-charcoal-700">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-pearl-100/80 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:bg-charcoal-800 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2.5 text-center">LS</th>
                        <th className="px-3 py-2.5">Start Date</th>
                        <th className="px-3 py-2.5">Medication / Dosage / Frequency / Route</th>
                        <th className="px-3 py-2.5">Type</th>
                        <th className="px-3 py-2.5">Classification</th>
                        <th className="px-3 py-2.5">Indication</th>
                        <th className="px-3 py-2.5">Physician Name</th>
                        <th className="px-3 py-2.5">Discontinue Date</th>
                        <th className="px-3 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-700 bg-white dark:bg-charcoal-850">
                      {activeMeds.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-4 py-6 text-center text-slate-400">
                            No active medications recorded. Click &ldquo;Add Medication&rdquo; to add one.
                          </td>
                        </tr>
                      ) : (
                        activeMeds.map((m) => (
                          <tr key={m.id} className="hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/40">
                            <td className="px-3 py-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={m.longStanding}
                                onChange={() => void handleToggleLS(m)}
                                className="accent-rose-600 cursor-pointer"
                                title="Long-Standing"
                              />
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">{m.startDate || '—'}</td>
                            <td className="px-3 py-2.5">
                              <div className="font-bold text-slate-900 dark:text-white">
                                {m.medicationDosage} {m.amount ? `• ${m.amount}` : ''}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {[m.frequency, m.route, m.prn ? 'PRN' : ''].filter(Boolean).join(' • ') || '—'}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">{m.type}</td>
                            <td className="px-3 py-2.5">{m.classification || '—'}</td>
                            <td className="px-3 py-2.5">{m.indication || '—'}</td>
                            <td className="px-3 py-2.5">{m.physicianName || '—'}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap">{m.discontinueDate || '—'}</td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleStatusAction(m, 'discontinue')}
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                                >
                                  <Ban size={11} />
                                  Discontinue
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteMed(m.id)}
                                  className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Delete"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Discontinued Medications Table */}
              <div className="space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Discontinued Medications ({discontinuedMeds.length})
                </h3>
                <div className="overflow-x-auto rounded-xl border border-pearl-200 dark:border-charcoal-700">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-pearl-100/80 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:bg-charcoal-800 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2.5 text-center">LS</th>
                        <th className="px-3 py-2.5">Start Date</th>
                        <th className="px-3 py-2.5">Medication / Dosage / Frequency / Route</th>
                        <th className="px-3 py-2.5">Type</th>
                        <th className="px-3 py-2.5">Classification</th>
                        <th className="px-3 py-2.5">Indication</th>
                        <th className="px-3 py-2.5">Physician Name</th>
                        <th className="px-3 py-2.5">Discontinue Date</th>
                        <th className="px-3 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-700 bg-white dark:bg-charcoal-850">
                      {discontinuedMeds.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-4 py-5 text-center text-slate-400">
                            No discontinued medications.
                          </td>
                        </tr>
                      ) : (
                        discontinuedMeds.map((m) => (
                          <tr key={m.id} className="opacity-80 hover:opacity-100">
                            <td className="px-3 py-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={m.longStanding}
                                onChange={() => void handleToggleLS(m)}
                                className="accent-rose-600 cursor-pointer"
                              />
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">{m.startDate || '—'}</td>
                            <td className="px-3 py-2.5">
                              <div className="font-bold text-slate-900 dark:text-white">{m.medicationDosage}</div>
                              <div className="text-[11px] text-slate-500">
                                {[m.frequency, m.route].filter(Boolean).join(' • ') || '—'}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">{m.type}</td>
                            <td className="px-3 py-2.5">{m.classification || '—'}</td>
                            <td className="px-3 py-2.5">{m.indication || '—'}</td>
                            <td className="px-3 py-2.5">{m.physicianName || '—'}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap">{m.discontinueDate || '—'}</td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleStatusAction(m, 'activate')}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                >
                                  <RotateCcw size={11} />
                                  Activate
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteMed(m.id)}
                                  className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Delete"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end border-t border-pearl-200 px-6 py-3.5 dark:border-charcoal-700">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-pearl-200 bg-white px-5 py-2 text-xs font-bold text-slate-700 hover:bg-pearl-50 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            Close Profile
          </button>
        </div>
      </div>

      {/* Add Medication Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-pearl-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850">
            <div className="flex items-center justify-between border-b border-pearl-200 px-6 py-4 dark:border-charcoal-700">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">Add Medication</h3>
                <p className="text-[11px] text-slate-500">
                  Note: Use <strong>Search for Medication</strong> to include this drug in interaction checks.
                </p>
              </div>
              <button type="button" onClick={() => setAddOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-pearl-100">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
                  {formError}
                </div>
              )}

              {/* Date and Status Fields */}
              <div className="space-y-3 rounded-xl border border-pearl-200 p-4 dark:border-charcoal-700">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400">Date and Status Fields</h4>
                <label className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.longStanding}
                    onChange={(e) => setForm((p) => ({ ...p, longStanding: e.target.checked }))}
                    className="accent-rose-600"
                  />
                  <span>Long-Standing</span>
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Start Date</label>
                    <input
                      type="date"
                      value={form.startDate}
                      onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                      className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 dark:border-charcoal-700 dark:bg-charcoal-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Discontinue Date</label>
                    <input
                      type="date"
                      value={form.discontinueDate}
                      onChange={(e) => setForm((p) => ({ ...p, discontinueDate: e.target.value }))}
                      className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 dark:border-charcoal-700 dark:bg-charcoal-800"
                    />
                  </div>
                </div>
              </div>

              {/* Medication Identification */}
              <div className="space-y-3 rounded-xl border border-pearl-200 p-4 dark:border-charcoal-700">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400">Medication Identification</h4>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Medication and Dosage</label>
                    <input
                      type="text"
                      value={form.medicationDosage}
                      onChange={(e) => setForm((p) => ({ ...p, medicationDosage: e.target.value }))}
                      placeholder='e.g. "Metformin 500 mg"'
                      className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 dark:border-charcoal-700 dark:bg-charcoal-800"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDrugQuery(form.medicationDosage);
                      setDrugResults([]);
                      setDrugSearchOpen(true);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Search size={13} />
                    <span>Search for Medication</span>
                  </button>
                </div>
                {form.searchedFromDb && (
                  <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 size={12} /> Verified from medication database (included in drug interaction checks)
                  </p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Amount</label>
                    <input
                      type="text"
                      value={form.amount}
                      onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                      placeholder='e.g. "1 tablet", "10 mL"'
                      className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 dark:border-charcoal-700 dark:bg-charcoal-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Classification</label>
                    <input
                      type="text"
                      value={form.classification}
                      onChange={(e) => setForm((p) => ({ ...p, classification: e.target.value }))}
                      placeholder='e.g. "Antihypertensive"'
                      className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 dark:border-charcoal-700 dark:bg-charcoal-800"
                    />
                  </div>
                </div>
              </div>

              {/* Prescribing and Administration */}
              <div className="space-y-3 rounded-xl border border-pearl-200 p-4 dark:border-charcoal-700">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400">Prescribing and Administration</h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="relative" ref={physBoxRef}>
                    <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Physician</label>
                    <input
                      type="text"
                      value={form.physicianName}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, physicianName: e.target.value }));
                        setPhysDropdownOpen(true);
                      }}
                      onFocus={() => setPhysDropdownOpen(true)}
                      placeholder="Search prescribing physician..."
                      className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 dark:border-charcoal-700 dark:bg-charcoal-800"
                    />
                    {physDropdownOpen && (
                      <div className="absolute left-0 right-0 top-16 z-30 max-h-40 overflow-y-auto rounded-xl border border-pearl-200 bg-white p-1 shadow-lg dark:border-charcoal-700 dark:bg-charcoal-850">
                        {filteredPhysicians.length === 0 ? (
                          <div className="p-2 text-[11px] text-slate-400">No matching agency physicians</div>
                        ) : (
                          filteredPhysicians.map((doc) => (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={() => {
                                setForm((p) => ({ ...p, physicianName: doc.fullName }));
                                setPhysDropdownOpen(false);
                              }}
                              className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-rose-50 hover:text-rose-700"
                            >
                              {doc.fullName}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.prn}
                        onChange={(e) => setForm((p) => ({ ...p, prn: e.target.checked }))}
                        className="accent-rose-600"
                      />
                      <span>PRN Medication</span>
                    </label>
                  </div>

                  <div>
                    <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Frequency</label>
                    <textarea
                      rows={2}
                      value={form.frequency}
                      onChange={(e) => setForm((p) => ({ ...p, frequency: e.target.value }))}
                      placeholder='e.g. "twice daily", "every 6 hours as needed"'
                      className="w-full rounded-xl border border-pearl-200 bg-white p-2.5 dark:border-charcoal-700 dark:bg-charcoal-800"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Indication</label>
                    <textarea
                      rows={2}
                      value={form.indication}
                      onChange={(e) => setForm((p) => ({ ...p, indication: e.target.value }))}
                      placeholder='e.g. "Hypertension", "Type 2 diabetes"'
                      className="w-full rounded-xl border border-pearl-200 bg-white p-2.5 dark:border-charcoal-700 dark:bg-charcoal-800"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Route</label>
                    <input
                      type="text"
                      value={form.route}
                      onChange={(e) => setForm((p) => ({ ...p, route: e.target.value }))}
                      placeholder='e.g. "Oral", "Topical", "Injection"'
                      className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 dark:border-charcoal-700 dark:bg-charcoal-800"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">Type</label>
                    <select
                      value={form.type}
                      onChange={(e) => setForm((p) => ({ ...p, type: e.target.value as 'New' | 'Change' | 'Continuation' }))}
                      className="h-9 w-full rounded-xl border border-pearl-200 bg-white px-3 dark:border-charcoal-700 dark:bg-charcoal-800"
                    >
                      <option value="New">New</option>
                      <option value="Change">Change</option>
                      <option value="Continuation">Continuation</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Order Options */}
              <div className="space-y-2.5 rounded-xl border border-pearl-200 p-4 dark:border-charcoal-700">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400">Order Options</h4>
                <label className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.createOrderOnSign}
                    onChange={(e) => setForm((p) => ({ ...p, createOrderOnSign: e.target.checked }))}
                    className="accent-rose-600"
                  />
                  <span>Click here to create an order once the profile is signed</span>
                </label>
                <label className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.foundInHomeNoOrder}
                    onChange={(e) => setForm((p) => ({ ...p, foundInHomeNoOrder: e.target.checked }))}
                    className="accent-rose-600"
                  />
                  <span>Click here if new medications were found in the home and an order is not required</span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-pearl-200 px-6 py-4 dark:border-charcoal-700">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-xl border border-pearl-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-pearl-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveMedication(false)}
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
              >
                Save and Add Another
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveMedication(true)}
                className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save and Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search for Medication (Drug Database) Modal */}
      {drugSearchOpen && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-pearl-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850">
            <div className="flex items-center justify-between border-b border-pearl-200 px-5 py-3.5 dark:border-charcoal-700">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">Search Medication Database</h4>
              <button type="button" onClick={() => setDrugSearchOpen(false)} className="rounded-lg p-1 text-slate-400">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleDrugSearch} className="flex gap-2 p-4 border-b border-pearl-100 dark:border-charcoal-700">
              <input
                autoFocus
                type="text"
                value={drugQuery}
                onChange={(e) => setDrugQuery(e.target.value)}
                placeholder="Type drug name (e.g. Metformin, Lisinopril)..."
                className="h-9 flex-1 rounded-xl border border-pearl-200 bg-pearl-50 px-3 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800"
              />
              <button
                type="submit"
                disabled={drugSearching}
                className="rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {drugSearching ? 'Searching...' : 'Search'}
              </button>
            </form>
            <div className="max-h-72 divide-y divide-pearl-100 overflow-y-auto p-2 dark:divide-charcoal-700">
              {drugResults.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  {drugSearching ? 'Querying NIH RxTerms database...' : 'Enter at least 2 characters and click Search.'}
                </p>
              ) : (
                drugResults.map((item, idx) => (
                  <button
                    key={`${item.name}-${idx}`}
                    type="button"
                    onClick={() => {
                      setForm((p) => ({
                        ...p,
                        medicationDosage: item.name,
                        route: item.route || p.route,
                        classification: item.classification || p.classification,
                        rxcui: item.rxcui,
                        searchedFromDb: true,
                      }));
                      setDrugSearchOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs hover:bg-rose-50 dark:hover:bg-charcoal-800"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{item.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.route ? `Route: ${item.route}` : item.source}
                      </div>
                    </div>
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      Select
                    </span>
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

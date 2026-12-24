import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  Shield,
  Plus,
  Search,
  Printer,
  Edit2,
  Trash2,
  Archive,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Eye,
  X,
  FileText,
  Calendar,
  Layers,
  Check,
  Building
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface AuthorizationsViewProps {
  onBack?: () => void;
  onNavigateToChart?: (patientId: string) => void;
}

export interface AuthorizationRecord {
  id: string;
  authNumber: string;
  payer: string;
  type: string;
  startDate: string;
  endDate: string;
  discipline: string;
  authorizedUnits: number;
  usedUnits: number;
  unusedUnits: number;
  unit: string;
  status: 'Approved' | 'In Review' | 'Archived';
  notes?: string;
}

const INITIAL_AUTHORIZATIONS: AuthorizationRecord[] = [];

export const AuthorizationsView: React.FC<AuthorizationsViewProps> = ({
  onBack,
  onNavigateToChart
}) => {
  const { patients: globalPatients, setHomeHealthTab } = useHealthcare();
  const patients = globalPatients || [];

  // Patient selector state
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  useEffect(() => {
    if (!globalPatients?.length) return;
    try {
      const savedId = sessionStorage.getItem('careorbit_selected_patient_id');
      if (savedId && globalPatients.some((p: any) => String(p.id) === String(savedId))) {
        setSelectedPatientId(savedId);
        sessionStorage.removeItem('careorbit_selected_patient_id');
        return;
      }
    } catch {}
    setSelectedPatientId((cur) => (cur && globalPatients.some((p: any) => String(p.id) === String(cur)) ? cur : globalPatients[0]?.id || ''));
  }, [globalPatients]);
  const patient = globalPatients?.find(p => p.id === selectedPatientId) || ({} as any);
  const patientName = patient.name || ((patient as any).firstName ? `${(patient as any).firstName} ${(patient as any).lastName}` : '');

  // Authorizations list state
  const [authList, setAuthList] = useState<AuthorizationRecord[]>(INITIAL_AUTHORIZATIONS);
  const loadAuthorizations = React.useCallback(async () => {
    if (!selectedPatientId) { setAuthList([]); return; }
    try {
      const records = await api.getAgencyCatalogRecords('authorization', selectedPatientId);
      setAuthList(records.map(record => ({ id: record.id, authNumber: record.name, payer: record.data.payer || '', type: record.data.type || '', startDate: record.data.startDate || '', endDate: record.data.endDate || '', discipline: record.data.discipline || '', authorizedUnits: Number(record.data.authorizedUnits) || 0, usedUnits: Number(record.data.usedUnits) || 0, unusedUnits: Math.max(0, (Number(record.data.authorizedUnits) || 0) - (Number(record.data.usedUnits) || 0)), unit: record.data.unit || 'Visits', status: record.status as AuthorizationRecord['status'], notes: record.data.notes || '' })));
    } catch (error) { showToast(error instanceof Error ? error.message : 'Failed to load authorizations.'); }
  }, [selectedPatientId]);
  useEffect(() => { void loadAuthorizations(); }, [loadAuthorizations]);
  const [searchText, setSearchText] = useState<string>('');
  const [disciplineFilter, setDisciplineFilter] = useState<string>('All');
  const [showArchived, setShowArchived] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modal States
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState<boolean>(false);
  const [editingAuthId, setEditingAuthId] = useState<string | null>(null);
  const [modalPatientId, setModalPatientId] = useState<string>('');
  const [disciplineRows, setDisciplineRows] = useState<
    { id: string; discipline: string; hcpcCodes: string[]; authorizedUnits: number; unit: string; hcpcOpen?: boolean }[]
  >([{ id: 'disc-0', discipline: '', hcpcCodes: [], authorizedUnits: 0, unit: 'Visits' }]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [attachedDocs, setAttachedDocs] = useState<{ name: string; size: number }[]>([]);
  const [fileInputKey, setFileInputKey] = useState(0);

  const HCPC_CODES = [
    'G0299 - RN Direct Skilled Nursing',
    'G0300 - LPN/LVN Direct Skilled Nursing',
    'G0151 - Physical Therapist',
    'G0152 - Occupational Therapist',
    'G0153 - Speech-Language Pathologist',
    'G0155 - Clinical Social Worker',
    'G0156 - Home Health Aide',
    'G0157 - Physical Therapist Assistant',
    'G0158 - Occupational Therapy Assistant',
    'G0159 - PT Maintenance Program',
    'G0160 - OT Maintenance Program',
    'G0161 - SLP Maintenance Program',
    'G0162 - RN Management & Evaluation',
    'S9123 - Nursing Care (RN/hr)',
    'S9124 - Nursing Care (LPN/hr)',
    'T1019 - Personal Care Services',
  ];
  const [viewingAuth, setViewingAuth] = useState<AuthorizationRecord | null>(null);
  const [deleteConfirmAuth, setDeleteConfirmAuth] = useState<AuthorizationRecord | null>(null);

  // Form State
  const [formData, setFormData] = useState<Omit<AuthorizationRecord, 'id' | 'unusedUnits'>>({
    authNumber: '',
    payer: '',
    type: '',
    startDate: '',
    endDate: '',
    discipline: '',
    authorizedUnits: 0,
    usedUnits: 0,
    unit: 'Visits',
    status: 'In Review',
    notes: ''
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Open Add Modal
  const handleOpenAddModal = () => {
    setEditingAuthId(null);
    setModalPatientId(selectedPatientId || patients[0]?.id || '');
    setDisciplineRows([{ id: 'disc-0', discipline: '', hcpcCodes: [], authorizedUnits: 0, unit: 'Visits' }]);
    setPendingFile(null);
    setAttachedDocs([]);
    setFileInputKey((k) => k + 1);
    setFormData({
      authNumber: '',
      payer: patient.insuranceName || '',
      type: '',
      startDate: '',
      endDate: '',
      discipline: '',
      authorizedUnits: 0,
      usedUnits: 0,
      unit: 'Visits',
      status: 'Active' as any,
      notes: ''
    });
    setIsAddEditModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (auth: AuthorizationRecord) => {
    setEditingAuthId(auth.id);
    setModalPatientId(selectedPatientId || patients[0]?.id || '');
    setDisciplineRows([
      {
        id: 'disc-0',
        discipline: auth.discipline || '',
        hcpcCodes: (auth as any).hcpcCodes || [],
        authorizedUnits: auth.authorizedUnits || 0,
        unit: auth.unit || 'Visits',
      },
    ]);
    setPendingFile(null);
    setAttachedDocs((auth as any).attachments || []);
    setFormData({
      authNumber: auth.authNumber,
      payer: auth.payer,
      type: auth.type,
      startDate: auth.startDate,
      endDate: auth.endDate,
      discipline: auth.discipline,
      authorizedUnits: auth.authorizedUnits,
      usedUnits: auth.usedUnits,
      unit: auth.unit,
      status: auth.status,
      notes: auth.notes || ''
    });
    setIsAddEditModalOpen(true);
  };

  // Save Add/Edit
  const handleSaveAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.authNumber.trim()) {
      showToast('Please specify a valid Authorization Number.');
      return;
    }

    const firstRow = disciplineRows[0] || { discipline: formData.discipline, authorizedUnits: formData.authorizedUnits, unit: formData.unit, hcpcCodes: [] };
    const authUnits = disciplineRows.reduce((sum, r) => sum + (Number(r.authorizedUnits) || 0), 0) || Number(formData.authorizedUnits) || 0;
    const usedUnits = Number(formData.usedUnits) || 0;
    const targetPatientId = modalPatientId || selectedPatientId;

    if (!targetPatientId) { showToast('Select a patient first.'); return; }
    const payload = {
      name: formData.authNumber.trim(),
      status: formData.status,
      patientId: targetPatientId,
      data: {
        ...formData,
        discipline: firstRow.discipline || formData.discipline,
        unit: firstRow.unit || formData.unit,
        authorizedUnits: authUnits,
        usedUnits,
        disciplines: disciplineRows.map(({ hcpcOpen, ...rest }) => rest),
        hcpcCodes: firstRow.hcpcCodes || [],
        attachments: attachedDocs,
      },
    };
    try {
      if (editingAuthId) await api.updateAgencyCatalogRecord('authorization', editingAuthId, payload);
      else await api.createAgencyCatalogRecord('authorization', payload);
      await loadAuthorizations();
    } catch (error) { showToast(error instanceof Error ? error.message : 'Failed to save authorization.'); return; }
    if (editingAuthId) {
      showToast(`Authorization ${formData.authNumber} updated successfully.`);
    } else {
      showToast(`New authorization ${formData.authNumber} created successfully.`);
    }

    setIsAddEditModalOpen(false);
    setEditingAuthId(null);
  };

  // Toggle Archive
  const handleToggleArchive = async (auth: AuthorizationRecord) => {
    const nextStatus = auth.status === 'Archived' ? 'Approved' : 'Archived';
    try { await api.updateAgencyCatalogRecord('authorization', auth.id, { name: auth.authNumber, status: nextStatus, data: { ...auth, unusedUnits: undefined } }); await loadAuthorizations(); }
    catch (error) { showToast(error instanceof Error ? error.message : 'Failed to update authorization.'); return; }
    showToast(`Authorization ${auth.authNumber} marked as ${nextStatus}.`);
  };

  // Delete Authorization
  const handleConfirmDelete = async () => {
    if (!deleteConfirmAuth) return;
    try { await api.deleteAgencyCatalogRecord('authorization', deleteConfirmAuth.id); await loadAuthorizations(); }
    catch (error) { showToast(error instanceof Error ? error.message : 'Failed to delete authorization.'); return; }
    showToast(`Authorization ${deleteConfirmAuth.authNumber} deleted.`);
    setDeleteConfirmAuth(null);
  };

  // Print Authorizations
  const handlePrint = () => {
    window.print();
  };

  // Filtered List
  const filteredAuths = useMemo(() => {
    return authList.filter(a => {
      if (showArchived) {
        if (a.status !== 'Archived') return false;
      } else {
        if (a.status === 'Archived') return false;
      }

      if (disciplineFilter !== 'All' && !a.discipline.includes(disciplineFilter)) {
        return false;
      }

      if (searchText.trim()) {
        const q = searchText.toLowerCase();
        return (
          a.authNumber.toLowerCase().includes(q) ||
          a.payer.toLowerCase().includes(q) ||
          a.discipline.toLowerCase().includes(q) ||
          a.type.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [authList, showArchived, disciplineFilter, searchText]);

  // Overall calculations
  const totalAuthorized = useMemo(() => authList.reduce((acc, a) => acc + (a.status !== 'Archived' ? a.authorizedUnits : 0), 0), [authList]);
  const totalUsed = useMemo(() => authList.reduce((acc, a) => acc + (a.status !== 'Archived' ? a.usedUnits : 0), 0), [authList]);
  const totalRemaining = Math.max(0, totalAuthorized - totalUsed);

  return (
    <div className="flex-1 flex flex-col bg-pearl-50/50 dark:bg-charcoal-900 min-h-0 overflow-y-auto">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 flex items-center space-x-2 bg-slate-900/90 text-white px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md border border-slate-700 text-xs font-bold animate-slide-in">
          <CheckCircle2 size={16} className="text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Page Header */}
      <div className="no-print print:hidden flex min-h-[60px] shrink-0 flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-pearl-200/90 bg-white/80 px-4 py-2.5 backdrop-blur-xl dark:border-charcoal-700/80 dark:bg-charcoal-900/80 sm:px-6">
        <div className="flex w-full flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-700 dark:text-slate-300 hover:text-rose-600 transition cursor-pointer shadow-2xs"
              title="Back to Schedule Center"
            >
              <ArrowLeft size={16} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  CareOrbit Home Health
                </span>
                <span className="text-slate-300 dark:text-charcoal-600 font-light">/</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Schedule
                </span>
                <span className="text-slate-300 dark:text-charcoal-600 font-light">/</span>
                <span className="truncate text-xs font-black text-slate-950 dark:text-white">
                  Authorizations
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                  Manage insurance pre-authorizations, clinical service limits, and utilized visit tracking
                </span>
              </div>
            </div>
          </div>

          {/* Action Header Buttons */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="h-9 px-3.5 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 hover:bg-pearl-100 dark:hover:bg-charcoal-750 font-bold text-xs text-slate-700 dark:text-slate-200 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Printer size={14} className="text-rose-600" />
              <span>Print Authorizations</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="h-9 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white font-black text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              <span>Add Authorization</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto w-full p-4 sm:p-6 space-y-5 print:p-0 print:space-y-3 print:block">
        {/* Formal Printable Healthcare Header (Only visible when printing) */}
        <div className="hidden print:block pb-3 mb-4 border-b-2 border-rose-700">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-black tracking-tight text-slate-900">
                STANDARDS HOME CARE — PAYER PRE-AUTHORIZATION AUDIT REPORT
              </h1>
              <p className="text-xs text-slate-600 font-mono mt-0.5">
                CareOrbit Central Healthcare Platform • Utilization Review & Payer Compliance Record
              </p>
            </div>
            <div className="text-right text-xs text-slate-600 font-mono">
              <div>Printed: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
              <div className="font-bold text-rose-700">CONFIDENTIAL MEDICAL DOCUMENT</div>
            </div>
          </div>
          <div className="mt-2 text-[10px] text-slate-500 italic">
            Patient: {patientName} (MRN: {patient.mrn || ''}) • Payer: {patient.insuranceName || ''} • Episode: {patient.episodeStart || ''} - {patient.episodeEnd || ''}
          </div>
        </div>
        {/* Patient Banner & Summary Stats */}
        <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-rose-500 to-rose-700 text-white flex items-center justify-center font-black text-sm shadow-xs">
              {patientName.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  {patientName}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pearl-100 dark:bg-charcoal-700 text-slate-600 dark:text-slate-300">
                  MRN: {patient.mrn}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                <span>{patient.branch || ''}</span>
                <span>•</span>
                <span>Payer: <strong className="text-slate-700 dark:text-slate-300">{patient.insuranceName || ''}</strong></span>
                <span>•</span>
                <span>Episode: {patient.episodeStart || ''} - {patient.episodeEnd || ''}</span>
              </div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-3 gap-3 text-center shrink-0">
            <div className="p-2.5 rounded-xl bg-pearl-50 dark:bg-charcoal-800 border border-pearl-200 dark:border-charcoal-700">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Authorized</span>
              <span className="text-base font-black text-slate-900 dark:text-white">{totalAuthorized}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40">
              <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">Used</span>
              <span className="text-base font-black text-rose-700 dark:text-rose-300">{totalUsed}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40">
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">Remaining</span>
              <span className="text-base font-black text-emerald-700 dark:text-emerald-300">{totalRemaining}</span>
            </div>
          </div>
        </div>

        {/* Filters and Search Bar */}
        <div className="no-print print:hidden bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 max-w-lg">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by Auth #, payer, discipline..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/40 dark:bg-charcoal-800 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
              {searchText && (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <select
              value={disciplineFilter}
              onChange={(e) => setDisciplineFilter(e.target.value)}
              className="py-2 px-3 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            >
              <option value="All">All Disciplines</option>
              <option value="SN">Nursing (SN)</option>
              <option value="PT">Physical Therapy (PT)</option>
              <option value="OT">Occupational Therapy (OT)</option>
              <option value="ST">Speech Therapy (ST)</option>
              <option value="HHA">Home Health Aide (HHA)</option>
              <option value="MSW">Social Work (MSW)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowArchived(!showArchived)}
              className={`h-9 px-3.5 rounded-xl border font-bold text-xs transition cursor-pointer flex items-center gap-1.5 ${
                showArchived
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : 'border-pearl-200 dark:border-charcoal-700 bg-pearl-50 dark:bg-charcoal-800 text-slate-700 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/30'
              }`}
            >
              <Archive size={13} />
              <span>{showArchived ? 'Showing Archived (Click for Active)' : 'Show Archived'}</span>
            </button>
          </div>
        </div>

        {/* Authorizations Table */}
        <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-rose-50/70 dark:bg-rose-950/20 text-rose-950 dark:text-rose-200 text-[11px] font-black uppercase border-b border-rose-100 dark:border-rose-900/40">
                <tr>
                  <th className="py-3 px-4 whitespace-nowrap">Authorization #</th>
                  <th className="py-3 px-4 whitespace-nowrap">Payer</th>
                  <th className="py-3 px-4 whitespace-nowrap">Type</th>
                  <th className="py-3 px-4 whitespace-nowrap">Start Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">End Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Discipline</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Auth Units</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Used</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Unused</th>
                  <th className="py-3 px-3 whitespace-nowrap">Unit</th>
                  <th className="py-3 px-4 min-w-[130px] whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap no-print print:hidden">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-750 font-medium">
                {filteredAuths.map((auth) => (
                  <tr
                    key={auth.id}
                    className="hover:bg-rose-50/30 dark:hover:bg-charcoal-800 transition-colors"
                  >
                    <td className="py-3 px-4 font-black text-rose-700 dark:text-rose-400 whitespace-nowrap">
                      {auth.authNumber}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {auth.payer}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {auth.type}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {auth.startDate}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {auth.endDate}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {auth.discipline}
                    </td>
                    <td className="py-3 px-3 text-center font-black text-slate-800 dark:text-white">
                      {auth.authorizedUnits}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-rose-600 dark:text-rose-400">
                      {auth.usedUnits}
                    </td>
                    <td className="py-3 px-3 text-center font-black text-emerald-600 dark:text-emerald-400">
                      {auth.unusedUnits}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                      {auth.unit}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap min-w-[130px]">
                      <span
                        className={`inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap leading-none shadow-2xs select-none ${
                          auth.status === 'Approved'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200'
                            : auth.status === 'In Review'
                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200'
                            : 'bg-slate-100 dark:bg-charcoal-700 text-slate-700 dark:text-slate-300 border border-slate-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            auth.status === 'Approved'
                              ? 'bg-emerald-500'
                              : auth.status === 'In Review'
                              ? 'bg-amber-500'
                              : 'bg-slate-400'
                          }`}
                        />
                        <span className="whitespace-nowrap">{auth.status}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap no-print print:hidden">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingAuth(auth)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-charcoal-700 transition"
                          title="View Details"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(auth)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-charcoal-700 transition"
                          title="Edit Authorization"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleArchive(auth)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-charcoal-700 transition"
                          title={auth.status === 'Archived' ? 'Restore Active' : 'Archive'}
                        >
                          <Archive size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmAuth(auth)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-charcoal-700 transition"
                          title="Delete Authorization"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredAuths.length === 0 && (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-slate-400 font-semibold">
                      <Shield size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2 opacity-50" />
                      <div>No authorizations found matching your filters.</div>
                      <button
                        type="button"
                        onClick={handleOpenAddModal}
                        className="mt-3 text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1"
                      >
                        <Plus size={13} />
                        <span>Add an authorization</span>
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Printable Supervisor / UR Certification Block */}
        <div className="hidden print:block mt-8 pt-4 border-t border-slate-400 text-xs">
          <div className="grid grid-cols-2 gap-8">
            <div>
              <div className="border-b border-slate-800 pb-1 mb-1 h-8"></div>
              <div className="font-bold text-slate-800">Utilization Review Specialist Signature</div>
              <div className="text-[11px] text-slate-500">Date: ____________________ Alexandria Nelson, RN</div>
            </div>
            <div>
              <div className="border-b border-slate-800 pb-1 mb-1 h-8"></div>
              <div className="font-bold text-slate-800">Billing / Revenue Cycle Approval</div>
              <div className="text-[11px] text-slate-500">Date: ____________________ Status: Verified</div>
            </div>
          </div>
        </div>
      </div>

      {/* Add / Edit Authorization Modal */}
      {isAddEditModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-charcoal-850 rounded-2xl shadow-2xl border border-pearl-200 dark:border-charcoal-700 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden animate-fade-in">
            <div className="bg-gradient-to-r from-rose-700 to-rose-800 text-white px-5 py-3.5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-rose-200" />
                <span className="font-extrabold text-sm tracking-tight">
                  {editingAuthId ? 'Edit Insurance Authorization' : 'New Insurance Authorization'}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-semibold text-rose-100">* Required Field</span>
                <button
                  type="button"
                  onClick={() => setIsAddEditModalOpen(false)}
                  className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveAuth} className="p-5 space-y-5 overflow-y-auto text-xs">
              {/* Detail Section */}
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-rose-700 dark:text-rose-400 border-b border-pearl-200 dark:border-charcoal-700 pb-1.5">
                  Detail
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                      Patient Name <span className="text-rose-600">*</span>
                    </label>
                    <select
                      required
                      value={modalPatientId}
                      onChange={(e) => setModalPatientId(e.target.value)}
                      className="w-full py-1.5 px-3 rounded-lg border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 font-medium"
                    >
                      <option value="">-- Select Patient --</option>
                      {patients.map((p: any) => (
                        <option key={p.id} value={p.id}>
                          {p.lastName}, {p.firstName} {p.mrn ? `(${p.mrn})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                      Authorization Type <span className="text-rose-600">*</span>
                    </label>
                    <select
                      required
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                      className="w-full py-1.5 px-3 rounded-lg border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 font-medium"
                    >
                      <option value="">-- Select Authorization Type --</option>
                      <option value="Initial Episode">Initial Episode</option>
                      <option value="Recertification">Recertification</option>
                      <option value="Prior Episode">Prior Episode</option>
                      <option value="Subsequent Episode">Subsequent Episode</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                      Start Date <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      disabled={Boolean(editingAuthId)}
                      value={formData.startDate.includes('/') ? formData.startDate.split('/').reverse().join('-') : formData.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      className="w-full py-1.5 px-3 rounded-lg border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 font-medium disabled:opacity-60"
                    />
                    <p className="mt-1 text-[10px] font-semibold text-rose-600">
                      Start date cannot be changed once the authorization is created.
                    </p>
                  </div>

                  <div>
                    <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                      End Date <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.endDate.includes('/') ? formData.endDate.split('/').reverse().join('-') : formData.endDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      className="w-full py-1.5 px-3 rounded-lg border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 font-medium"
                    />
                  </div>

                  <div>
                    <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                      Authorization Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                      className="w-full py-1.5 px-3 rounded-lg border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 font-medium"
                    >
                      <option value="Active">Active</option>
                      <option value="Approved">Approved</option>
                      <option value="In Review">In Review</option>
                      <option value="Pending">Pending</option>
                      <option value="Archived">Archived</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                      Insurance
                    </label>
                    <select
                      value={formData.payer}
                      onChange={(e) => setFormData({ ...formData, payer: e.target.value })}
                      className="w-full py-1.5 px-3 rounded-lg border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 font-medium"
                    >
                      <option value="">-- Select Insurance --</option>
                      <option value="MASSHEALTH STANDARD">MASSHEALTH STANDARD</option>
                      <option value="COMMONWEALTH CARE ALLIANCE">COMMONWEALTH CARE ALLIANCE</option>
                      <option value="MEDICARE TRADITIONAL">MEDICARE TRADITIONAL</option>
                      <option value="BLUE CROSS BLUE SHIELD">BLUE CROSS BLUE SHIELD</option>
                      <option value="UNITED HEALTHCARE">UNITED HEALTHCARE</option>
                      <option value="HUMANA">HUMANA</option>
                      <option value="AETNA">AETNA</option>
                      <option value="MEDICAID">MEDICAID</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                      Authorization Number <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.authNumber}
                      onChange={(e) => setFormData({ ...formData, authNumber: e.target.value })}
                      placeholder="Enter authorization number..."
                      className="w-full py-1.5 px-3 rounded-lg border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Visits or Hours Authorized */}
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-rose-700 dark:text-rose-400 border-b border-pearl-200 dark:border-charcoal-700 pb-1.5">
                  Visits or Hours Authorized
                </h4>
                <div className="space-y-2.5">
                  {disciplineRows.map((row, idx) => (
                    <div key={row.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end rounded-xl border border-pearl-200 bg-pearl-50/50 p-3 dark:border-charcoal-700 dark:bg-charcoal-800/40">
                      <div className="sm:col-span-4">
                        <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">Discipline</label>
                        <select
                          value={row.discipline}
                          onChange={(e) => setDisciplineRows((prev) => prev.map((r, i) => i === idx ? { ...r, discipline: e.target.value } : r))}
                          className="w-full py-1.5 px-2.5 rounded-lg border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 font-medium"
                        >
                          <option value="">-- Select Discipline --</option>
                          <option value="SN - Skilled Nursing">SN - Skilled Nursing</option>
                          <option value="PT - Physical Therapy">PT - Physical Therapy</option>
                          <option value="OT - Occupational Therapy">OT - Occupational Therapy</option>
                          <option value="ST - Speech Therapy">ST - Speech Therapy</option>
                          <option value="HHA - Home Health Aide">HHA - Home Health Aide</option>
                          <option value="MSW - Medical Social Worker">MSW - Medical Social Worker</option>
                        </select>
                      </div>

                      <div className="sm:col-span-4 relative">
                        <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">HCPC Code</label>
                        <button
                          type="button"
                          onClick={() => setDisciplineRows((prev) => prev.map((r, i) => i === idx ? { ...r, hcpcOpen: !r.hcpcOpen } : { ...r, hcpcOpen: false }))}
                          className="w-full py-1.5 px-2.5 rounded-lg border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 font-medium text-left truncate cursor-pointer"
                        >
                          {row.hcpcCodes.length > 0 ? `${row.hcpcCodes.length} selected` : 'Select options'}
                        </button>
                        {row.hcpcOpen && (
                          <div className="absolute left-0 right-0 top-full mt-1 z-50 max-h-44 overflow-y-auto rounded-lg border border-pearl-300 bg-white p-2 shadow-xl space-y-1 dark:border-charcoal-600 dark:bg-charcoal-900">
                            {HCPC_CODES.map((code) => {
                              const checked = row.hcpcCodes.includes(code);
                              return (
                                <label key={code} className="flex items-center gap-2 text-[11px] cursor-pointer hover:bg-pearl-50 px-1 py-0.5 rounded">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setDisciplineRows((prev) =>
                                        prev.map((r, i) =>
                                          i === idx
                                            ? {
                                                ...r,
                                                hcpcCodes: checked
                                                  ? r.hcpcCodes.filter((c) => c !== code)
                                                  : [...r.hcpcCodes, code],
                                              }
                                            : r
                                        )
                                      )
                                    }
                                    className="accent-rose-600"
                                  />
                                  <span className="truncate">{code}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">Authorized Units</label>
                        <input
                          type="number"
                          min="0"
                          value={row.authorizedUnits || ''}
                          onChange={(e) => setDisciplineRows((prev) => prev.map((r, i) => i === idx ? { ...r, authorizedUnits: Number(e.target.value) } : r))}
                          placeholder="0"
                          className="w-full py-1.5 px-2.5 rounded-lg border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 font-medium"
                        />
                      </div>

                      <div className={disciplineRows.length > 1 ? 'sm:col-span-1' : 'sm:col-span-2'}>
                        <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">Unit Type</label>
                        <select
                          value={row.unit}
                          onChange={(e) => setDisciplineRows((prev) => prev.map((r, i) => i === idx ? { ...r, unit: e.target.value } : r))}
                          className="w-full py-1.5 px-1.5 rounded-lg border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 font-medium"
                        >
                          <option value="Visits">Visits</option>
                          <option value="Hours">Hours</option>
                          <option value="Units">Units (15 min)</option>
                        </select>
                      </div>

                      {disciplineRows.length > 1 && (
                        <div className="sm:col-span-1 flex justify-center pb-1">
                          <button
                            type="button"
                            onClick={() => setDisciplineRows((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-rose-600 hover:bg-rose-50 p-1 rounded cursor-pointer"
                            title="Remove Discipline"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDisciplineRows((prev) => [
                      ...prev,
                      { id: `disc-${Date.now()}`, discipline: '', hcpcCodes: [], authorizedUnits: 0, unit: 'Visits' },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  + Add More Disciplines
                </button>
                <p className="text-[11px] text-slate-500 italic">
                  Note: hourly units are for recording visit authorization only, and the system does not provide hourly tracking.
                </p>
              </div>

              {/* Comment Section */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between border-b border-pearl-200 dark:border-charcoal-700 pb-1">
                  <h4 className="text-xs font-black uppercase tracking-wider text-rose-700 dark:text-rose-400">Comment</h4>
                  <span className="text-[10px] font-semibold text-slate-500">{2000 - (formData.notes || '').length} characters remaining</span>
                </div>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Enter authorization comments or clinical justification..."
                  className="w-full py-2 px-3 rounded-xl border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-xs font-medium resize-y focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                />
                <div className="text-right text-[10px] font-semibold text-slate-500">{2000 - (formData.notes || '').length} characters remaining</div>
              </div>

              {/* Attachments Section */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-black uppercase tracking-wider text-rose-700 dark:text-rose-400 border-b border-pearl-200 dark:border-charcoal-700 pb-1">
                  Attachments
                </h4>
                <p className="text-[11px] text-slate-500">
                  Each attachment cannot exceed 10 MB, and too many or too large attachments may cause the save to fail.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    key={fileInputKey}
                    type="file"
                    onChange={(e) => setPendingFile(e.target.files?.[0] || null)}
                    className="text-xs file:mr-2 file:rounded-lg file:border file:border-pearl-300 file:bg-pearl-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-slate-700"
                  />
                  {pendingFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setPendingFile(null);
                        setFileInputKey((k) => k + 1);
                      }}
                      title="Clear file"
                      className="text-rose-600 hover:bg-rose-50 p-1 rounded cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (!pendingFile) {
                        showToast('Choose a file first.');
                        return;
                      }
                      if (pendingFile.size > 10 * 1024 * 1024) {
                        showToast('File exceeds the 10 MB limit.');
                        return;
                      }
                      setAttachedDocs((prev) => [...prev, { name: pendingFile.name, size: pendingFile.size }]);
                      setPendingFile(null);
                      setFileInputKey((k) => k + 1);
                      showToast(`Attached ${pendingFile.name}.`);
                    }}
                    className="rounded-lg border border-pearl-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-pearl-50 dark:border-charcoal-600 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
                  >
                    Attach Document
                  </button>
                </div>
                {attachedDocs.length > 0 && (
                  <ul className="space-y-1 text-[11px]">
                    {attachedDocs.map((doc, i) => (
                      <li key={i} className="flex items-center justify-between rounded-lg border border-pearl-200 bg-pearl-50 px-3 py-1.5 dark:border-charcoal-700 dark:bg-charcoal-800">
                        <span className="font-semibold truncate">{doc.name} ({(doc.size / 1024).toFixed(1)} KB)</span>
                        <button type="button" onClick={() => setAttachedDocs((prev) => prev.filter((_, idx) => idx !== i))} className="text-rose-600 cursor-pointer">
                          <X size={13} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-pearl-200 dark:border-charcoal-700">
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white font-bold text-xs shadow-xs cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-pearl-100 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Authorization Details Modal */}
      {viewingAuth && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-charcoal-850 rounded-2xl shadow-2xl border border-pearl-200 dark:border-charcoal-700 w-full max-w-lg overflow-hidden animate-fade-in">
            <div className="bg-gradient-to-r from-rose-700 to-rose-800 text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText size={16} className="text-rose-200" />
                <span className="font-extrabold text-sm tracking-tight">
                  Authorization Details
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewingAuth(null)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-pearl-100 dark:border-charcoal-750 pb-3">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Auth Number</span>
                  <div className="text-base font-black text-rose-700 dark:text-rose-400">{viewingAuth.authNumber}</div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    viewingAuth.status === 'Approved'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : viewingAuth.status === 'In Review'
                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}
                >
                  {viewingAuth.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-400 block font-semibold">Payer</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{viewingAuth.payer}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-semibold">Type</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{viewingAuth.type}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-semibold">Discipline</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{viewingAuth.discipline}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-semibold">Coverage Window</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{viewingAuth.startDate} - {viewingAuth.endDate}</span>
                </div>
              </div>

              {/* Utilization Progress Bar */}
              <div className="p-3.5 rounded-xl bg-pearl-50 dark:bg-charcoal-800 border border-pearl-200 dark:border-charcoal-700">
                <div className="flex justify-between items-center mb-1.5 font-bold">
                  <span className="text-slate-600 dark:text-slate-400">Unit Utilization</span>
                  <span className="text-slate-900 dark:text-white">
                    {viewingAuth.usedUnits} / {viewingAuth.authorizedUnits} {viewingAuth.unit} ({viewingAuth.unusedUnits} left)
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-pearl-200 dark:bg-charcoal-700 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-rose-700 rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, (viewingAuth.usedUnits / (viewingAuth.authorizedUnits || 1)) * 100)}%`
                    }}
                  />
                </div>
              </div>

              {viewingAuth.notes && (
                <div className="p-3 rounded-xl bg-pearl-50/50 dark:bg-charcoal-800/50 border border-pearl-200 dark:border-charcoal-700">
                  <span className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">Clinical Notes:</span>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{viewingAuth.notes}</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-pearl-200 dark:border-charcoal-700">
                <button
                  type="button"
                  onClick={() => {
                    const toEdit = viewingAuth;
                    setViewingAuth(null);
                    handleOpenEditModal(toEdit);
                  }}
                  className="px-4 py-2 rounded-xl bg-pearl-100 hover:bg-pearl-200 dark:bg-charcoal-750 font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setViewingAuth(null)}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 text-white font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmAuth && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-charcoal-850 rounded-2xl shadow-2xl border border-pearl-200 dark:border-charcoal-700 w-full max-w-sm p-5 animate-fade-in text-xs space-y-4">
            <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle size={22} />
            </div>
            <div className="text-center">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Delete Authorization?</h3>
              <p className="text-slate-500 dark:text-slate-400 mt-1">
                Are you sure you want to delete authorization <strong className="text-slate-800 dark:text-slate-200">{deleteConfirmAuth.authNumber}</strong>? This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmAuth(null)}
                className="px-4 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 font-bold text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black shadow-xs"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

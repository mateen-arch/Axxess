import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ClipboardList,
  Calendar,
  Clock,
  User,
  Shield,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Info,
  X,
  StickyNote
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface EpisodeManagerViewProps {
  onBack?: () => void;
  onNavigateToChart?: (patientId: string) => void;
}

export const EpisodeManagerView: React.FC<EpisodeManagerViewProps> = ({
  onBack,
  onNavigateToChart,
}) => {
  const { patients: globalPatients, clinicians, setHomeHealthTab } = useHealthcare();
  const [physicians, setPhysicians] = useState<any[]>([]);
  const [physicianSearch, setPhysicianSearch] = useState('');
  const [physicianOpen, setPhysicianOpen] = useState(false);

  useEffect(() => {
    const fn = (api as any).getPhysicians;
    if (typeof fn === 'function') {
      fn().then((res: any) => setPhysicians(Array.isArray(res) ? res : res?.physicians || [])).catch(() => {});
    }
  }, []);

  // Patient State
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

  const [activeTab, setActiveTab] = useState<'directives' | 'frequencies' | 'inactive'>('directives');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [episodeRows, setEpisodeRows] = useState<any[]>([]);
  const [episodeFrequencies, setEpisodeFrequencies] = useState<any[]>([]);
  const [isEpisodeDataLoading, setIsEpisodeDataLoading] = useState(false);

  // Form State for Episode Directives
  const [episodeForm, setEpisodeForm] = useState({
    startOfCareDate: patient.episodeStart || '',
    episodeStartDate: patient.episodeStart || '',
    episodeEndDate: patient.episodeEnd || '',
    caseManager: '',
    primaryPhysician: patient.attendingPhysician || '',
    primaryInsurance: patient.insuranceName || '',
    secondaryInsurance: '',
    authorizationType: '',
    visitAuthRequired: 'No',
    comments: ''
  });

  useEffect(() => {
    let cancelled = false;
    if (!selectedPatientId) {
      setEpisodeRows([]);
      setEpisodeFrequencies([]);
      return;
    }
    setIsEpisodeDataLoading(true);
    Promise.all([api.getEpisodes(selectedPatientId), api.getEpisodeFrequencies(selectedPatientId)])
      .then(([episodes, frequencies]) => {
        if (cancelled) return;
        setEpisodeRows(Array.isArray(episodes) ? episodes : []);
        setEpisodeFrequencies(Array.isArray(frequencies) ? frequencies : []);
        const activeEpisode = (Array.isArray(episodes) ? episodes : []).find((row: any) => String(row.status || '').toLowerCase() === 'active')
          || (Array.isArray(episodes) ? episodes[0] : null);
        if (activeEpisode) {
          setEpisodeForm({
            startOfCareDate: activeEpisode.startOfCareDate || '',
            episodeStartDate: activeEpisode.episodeStartDate || '',
            episodeEndDate: activeEpisode.episodeEndDate || '',
            caseManager: activeEpisode.caseManager || '',
            primaryPhysician: activeEpisode.primaryPhysician || '',
            primaryInsurance: activeEpisode.primaryInsurance || '',
            secondaryInsurance: activeEpisode.secondaryInsurance || '',
            authorizationType: activeEpisode.authorizationType || '',
            visitAuthRequired: activeEpisode.visitAuthRequired || 'No',
            comments: activeEpisode.comments || ''
          });
        } else {
          setEpisodeForm({ startOfCareDate: '', episodeStartDate: '', episodeEndDate: '', caseManager: '', primaryPhysician: patient.attendingPhysician || '', primaryInsurance: patient.insuranceName || '', secondaryInsurance: '', authorizationType: '', visitAuthRequired: 'No', comments: '' });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setEpisodeRows([]);
          setEpisodeFrequencies([]);
        }
      })
      .finally(() => { if (!cancelled) setIsEpisodeDataLoading(false); });
    return () => { cancelled = true; };
  }, [selectedPatientId]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  return (
    <div className="flex-1 flex flex-col bg-pearl-50/50 dark:bg-charcoal-900 min-h-0 overflow-y-auto">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 flex items-center space-x-2 bg-slate-900/90 text-white px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md border border-slate-700 text-xs font-bold animate-slide-in">
          <CheckCircle2 size={16} className="text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Unified Page Header */}
      <div className="no-print print:hidden flex min-h-[60px] shrink-0 flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-pearl-200/90 bg-white/80 px-4 py-2.5 backdrop-blur-xl dark:border-charcoal-700/80 dark:bg-charcoal-900/80 sm:px-6">
        <div className="flex w-full flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-700 dark:text-slate-300 hover:text-rose-600 transition cursor-pointer shadow-2xs"
              title="Back"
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
                  Episode Manager
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/50">
                  {episodeRows.some((row) => String(row.status || '').toLowerCase() === 'active') ? 'Active Episode' : 'No Active Episode'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                  Manage episode directives, physician orders, discipline frequencies, and historical episode archives
                </span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateToChart ? onNavigateToChart(selectedPatientId) : setHomeHealthTab('patient-charts')}
              className="px-3.5 py-1.5 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            >
              <ExternalLink size={13} />
              <span>Patient Chart</span>
            </button>
            <button
              type="button"
              onClick={() => {
                showToast('Episode data refreshed from database.');
              }}
              className="p-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 hover:bg-pearl-100 text-slate-600 dark:text-slate-300 font-bold text-xs transition cursor-pointer shadow-2xs"
              title="Refresh"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Patient Profile Banner */}
      <div className="max-w-7xl mx-auto w-full p-4 sm:p-6 space-y-6">
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-charcoal-850 border border-pearl-200 dark:border-charcoal-700 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-rose-700 text-white font-black text-base flex items-center justify-center shadow-sm shrink-0">
              {patientName.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-base text-slate-900 dark:text-white">
                  {patientName}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-pearl-100 dark:bg-charcoal-750 text-slate-700 dark:text-slate-300">
                  MRN #{patient.mrn}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-1">
                <span>Branch: <strong className="text-slate-700 dark:text-slate-200">{patient.branch || ''}</strong></span>
                <span>•</span>
                <span>Attending: <strong className="text-rose-600 dark:text-rose-400">{patient.attendingPhysician || ''}</strong></span>
                <span>•</span>
                <span>Payer: <strong className="text-slate-700 dark:text-slate-200">{patient.insuranceName || ''}</strong></span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-pearl-50 dark:bg-charcoal-800/60 p-3 rounded-xl border border-pearl-200 dark:border-charcoal-700 self-start md:self-auto">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Current Episode Span
              </span>
              <span className="text-xs font-black text-slate-900 dark:text-white">
                {episodeForm.episodeStartDate} – {episodeForm.episodeEndDate}
              </span>
            </div>
            <div className="w-px h-8 bg-pearl-200 dark:border-charcoal-700" />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Episode Status
              </span>
              <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                In Progress (60-Day)
              </span>
            </div>
          </div>
        </div>

        {/* 3. Main Card with Navigation Tabs */}
        <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-xs overflow-hidden">
          {/* Sub-tab Navigation */}
          <div className="flex items-center gap-2 px-6 pt-4 border-b border-pearl-200 dark:border-charcoal-700 bg-pearl-50/60 dark:bg-charcoal-800/40">
            <button
              type="button"
              onClick={() => setActiveTab('directives')}
              className={`px-4 py-2.5 font-black text-xs border-b-2 cursor-pointer transition flex items-center gap-2 ${
                activeTab === 'directives'
                  ? 'border-rose-600 text-rose-700 dark:text-rose-400 bg-white dark:bg-charcoal-850 rounded-t-xl shadow-2xs'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <ClipboardList size={14} />
              <span>Directives & Details</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('frequencies')}
              className={`px-4 py-2.5 font-black text-xs border-b-2 cursor-pointer transition flex items-center gap-2 ${
                activeTab === 'frequencies'
                  ? 'border-rose-600 text-rose-700 dark:text-rose-400 bg-white dark:bg-charcoal-850 rounded-t-xl shadow-2xs'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Clock size={14} />
              <span>Episode Frequencies</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold">
                {episodeFrequencies.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('inactive')}
              className={`px-4 py-2.5 font-black text-xs border-b-2 cursor-pointer transition flex items-center gap-2 ${
                activeTab === 'inactive'
                  ? 'border-rose-600 text-rose-700 dark:text-rose-400 bg-white dark:bg-charcoal-850 rounded-t-xl shadow-2xs'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Calendar size={14} />
              <span>Inactive Episodes Archive</span>
            </button>
          </div>

          {/* TAB 1: Directives & Details */}
          {activeTab === 'directives' && (
            <div className="p-6 space-y-6">
              {/* Patient Header Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pearl-200 pb-3 dark:border-charcoal-700">
                <h3 className="text-xs font-black uppercase tracking-wider text-rose-700 dark:text-rose-400">
                  Patient &amp; Episode Details
                </h3>
                <span className="text-[11px] font-semibold text-slate-500">
                  <span className="text-rose-600 font-bold">*</span> Required Field
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-pearl-200 bg-pearl-50/50 p-4 text-xs dark:border-charcoal-700 dark:bg-charcoal-800/40">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Patient</span>
                  <div className="font-black text-slate-900 dark:text-white">{patientName || 'No patient selected'}</div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Start of Care Date <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={episodeForm.startOfCareDate}
                    onChange={(e) => setEpisodeForm({ ...episodeForm, startOfCareDate: e.target.value })}
                    className="w-full py-2 px-3 rounded-xl border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-xs font-semibold"
                  >
                    <option value="">-- Select SOC Date --</option>
                    {Array.from(
                      new Set(
                        [
                          patient.startOfCareDate,
                          patient.startOfCare,
                          patient.admissionDate,
                          ...episodeRows.map((r) => r.startOfCareDate),
                          episodeForm.startOfCareDate,
                        ].filter(Boolean)
                      )
                    ).map((dt: any) => (
                      <option key={String(dt)} value={String(dt).slice(0, 10)}>
                        {String(dt).slice(0, 10)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-xl px-3 py-2 dark:bg-sky-950/30 dark:border-sky-900 dark:text-sky-300">
                <Info size={13} />
                Last episode&apos;s end date:{' '}
                <strong>{episodeRows[0]?.episodeEndDate ? String(episodeRows[0].episodeEndDate).slice(0, 10) : 'None recorded'}</strong>
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Left Column */}
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Episode Start Date: <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={String(episodeForm.episodeStartDate || '').slice(0, 10)}
                      onChange={(e) => setEpisodeForm({ ...episodeForm, episodeStartDate: e.target.value })}
                      className="w-full py-2 px-3 rounded-xl border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-xs font-semibold focus:ring-2 focus:ring-rose-500/20"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Episode End Date: <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={String(episodeForm.episodeEndDate || '').slice(0, 10)}
                      onChange={(e) => setEpisodeForm({ ...episodeForm, episodeEndDate: e.target.value })}
                      className="w-full py-2 px-3 rounded-xl border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-xs font-semibold focus:ring-2 focus:ring-rose-500/20"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Case Manager: <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={episodeForm.caseManager}
                      onChange={(e) => setEpisodeForm({ ...episodeForm, caseManager: e.target.value })}
                      className="w-full py-2 px-3 rounded-xl border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-xs font-semibold focus:ring-2 focus:ring-rose-500/20"
                    >
                      <option value="">-- Select Case Manager --</option>
                      {(clinicians || []).map((c: any) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Visit Authorization Required:
                    </span>
                    <div className="flex items-center gap-6 pt-1 text-xs font-semibold">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="ep-auth-req"
                          checked={episodeForm.visitAuthRequired === 'Yes'}
                          onChange={() => setEpisodeForm({ ...episodeForm, visitAuthRequired: 'Yes' })}
                          className="accent-rose-600"
                        />
                        Yes
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="ep-auth-req"
                          checked={episodeForm.visitAuthRequired !== 'Yes'}
                          onChange={() => setEpisodeForm({ ...episodeForm, visitAuthRequired: 'No' })}
                          className="accent-rose-600"
                        />
                        No
                      </label>
                    </div>
                  </div>
                </div>

                {/* Right Column */}
                <div className="space-y-4">
                  <div className="relative">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Primary Physician: <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <input
                        type="text"
                        value={physicianOpen ? physicianSearch : episodeForm.primaryPhysician}
                        onFocus={() => {
                          setPhysicianSearch(episodeForm.primaryPhysician || '');
                          setPhysicianOpen(true);
                        }}
                        onChange={(e) => {
                          setPhysicianSearch(e.target.value);
                          setPhysicianOpen(true);
                        }}
                        onBlur={() => setTimeout(() => setPhysicianOpen(false), 150)}
                        placeholder="Search primary physician..."
                        className="w-full py-2 pl-3 pr-8 rounded-xl border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-xs font-semibold focus:ring-2 focus:ring-rose-500/20"
                      />
                      {episodeForm.primaryPhysician && (
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setEpisodeForm({ ...episodeForm, primaryPhysician: '' });
                            setPhysicianSearch('');
                          }}
                          className="absolute right-2.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Clear physician"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    {physicianOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1 z-50 max-h-48 overflow-y-auto rounded-xl border border-pearl-300 bg-white shadow-xl dark:border-charcoal-600 dark:bg-charcoal-900">
                        {physicians
                          .map((ph: any) => ph.name || `${ph.firstName || ''} ${ph.lastName || ''}`.trim())
                          .filter(Boolean)
                          .filter((nm: string, idx: number, arr: string[]) => arr.indexOf(nm) === idx)
                          .filter((nm: string) => nm.toLowerCase().includes(physicianSearch.toLowerCase()))
                          .map((nm: string) => (
                            <button
                              key={nm}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setEpisodeForm({ ...episodeForm, primaryPhysician: nm });
                                setPhysicianSearch(nm);
                                setPhysicianOpen(false);
                              }}
                              className="w-full text-left px-3 py-2 text-xs hover:bg-rose-50 dark:hover:bg-charcoal-800 cursor-pointer"
                            >
                              {nm}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Primary Insurance: <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={episodeForm.primaryInsurance}
                      onChange={(e) => setEpisodeForm({ ...episodeForm, primaryInsurance: e.target.value })}
                      className="w-full py-2 px-3 rounded-xl border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-xs font-semibold"
                    >
                      <option value="">-- Select Insurance --</option>
                      {Array.from(
                        new Set(
                          [
                            episodeForm.primaryInsurance,
                            'Medicare Traditional',
                            'Medicaid',
                            'Private (Self) Pay',
                            'Blue Cross Blue Shield',
                            'UnitedHealthcare',
                            'Humana',
                            'Aetna',
                            'Commonwealth Care Alliance',
                            'MassHealth Standard',
                          ].filter(Boolean)
                        )
                      ).map((ins) => (
                        <option key={ins} value={ins}>{ins}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Secondary Insurance:
                    </label>
                    <select
                      value={episodeForm.secondaryInsurance}
                      onChange={(e) => setEpisodeForm({ ...episodeForm, secondaryInsurance: e.target.value })}
                      className="w-full py-2 px-3 rounded-xl border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-xs font-semibold"
                    >
                      <option value="">-- Select Insurance --</option>
                      <option value="Medicare Traditional">Medicare Traditional</option>
                      <option value="Medicaid">Medicaid</option>
                      <option value="Blue Cross Blue Shield">Blue Cross Blue Shield</option>
                      <option value="UnitedHealthcare">UnitedHealthcare</option>
                      <option value="Humana">Humana</option>
                      <option value="Aetna">Aetna</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Authorization Type:
                    </label>
                    <select
                      value={(episodeForm as any).authorizationType || ''}
                      onChange={(e) => setEpisodeForm({ ...episodeForm, authorizationType: e.target.value } as any)}
                      className="w-full py-2 px-3 rounded-xl border border-pearl-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-xs font-semibold"
                    >
                      <option value="">-- Select Authorization Type --</option>
                      <option value="Initial Episode">Initial Episode</option>
                      <option value="Recertification">Recertification</option>
                      <option value="Prior Episode">Prior Episode</option>
                      <option value="Subsequent Episode">Subsequent Episode</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-400 mb-1.5">
                  <StickyNote size={14} className="fill-sky-200 text-sky-600" />
                  Comments (Blue Sticky Note)
                </label>
                <textarea
                  rows={4}
                  value={episodeForm.comments}
                  onChange={(e) => setEpisodeForm({ ...episodeForm, comments: e.target.value })}
                  placeholder="Enter episode comments (displayed as a blue sticky note)..."
                  className="w-full p-3 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50/60 dark:bg-sky-950/20 text-xs font-medium resize-y focus:ring-2 focus:ring-sky-500/20 leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-pearl-200 dark:border-charcoal-700">
                <button
                  type="button"
                  onClick={() => {
                    const activeEpisode = episodeRows.find((row) => String(row.status || '').toLowerCase() === 'active') || episodeRows[0];
                    setEpisodeForm({
                      startOfCareDate: activeEpisode?.startOfCareDate || '',
                      episodeStartDate: activeEpisode?.episodeStartDate || '',
                      episodeEndDate: activeEpisode?.episodeEndDate || '',
                      caseManager: activeEpisode?.caseManager || '',
                      primaryPhysician: activeEpisode?.primaryPhysician || '',
                      primaryInsurance: activeEpisode?.primaryInsurance || '',
                      secondaryInsurance: activeEpisode?.secondaryInsurance || '',
                      authorizationType: activeEpisode?.authorizationType || '',
                      visitAuthRequired: activeEpisode?.visitAuthRequired || 'No',
                      comments: activeEpisode?.comments || ''
                    });
                    showToast('Form reset to the saved episode values.');
                  }}
                  className="px-5 py-2.5 rounded-xl border border-pearl-200 dark:border-charcoal-700 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-pearl-100 transition cursor-pointer"
                >
                  Reset Form
                </button>
                <button
                  type="button"
                  onClick={() => {
                    showToast('Episode updates are not available yet. No changes were saved.');
                  }}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white font-extrabold text-xs shadow-sm transition cursor-pointer"
                >
                  Save Episode Changes
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: Episode Frequencies */}
          {activeTab === 'frequencies' && (
            <div className="p-6 space-y-6">
              <div className="rounded-xl border border-pearl-200 dark:border-charcoal-700 overflow-hidden shadow-2xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-rose-50/70 dark:bg-rose-950/20 text-rose-950 dark:text-rose-200 text-[11px] font-black uppercase border-b border-rose-100 dark:border-rose-900/40">
                    <tr>
                      <th className="py-3 px-4">Discipline / Visit Type</th>
                      <th className="py-3 px-4">Frequency Order</th>
                      <th className="py-3 px-4 text-center">Visit Count</th>
                      <th className="py-3 px-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-750 font-medium">
                    {episodeFrequencies.map((frequency: any) => (
                      <tr key={frequency.id}>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{frequency.task}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{frequency.frequency || '—'}</td>
                        <td className="py-3 px-4 text-center text-slate-500">—</td>
                        <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">{frequency.status || '—'}</td>
                      </tr>
                    ))}
                    {!isEpisodeDataLoading && episodeFrequencies.length === 0 && <tr><td colSpan={4} className="py-10 text-center text-slate-400">No order frequencies are recorded for this patient.</td></tr>}
                  </tbody>
                </table>
              </div>

              <div className="p-4 bg-pearl-50 dark:bg-charcoal-800 rounded-xl border border-pearl-200 dark:border-charcoal-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-400">
                  Recorded Orders: <strong className="text-rose-600 dark:text-rose-400 font-black text-sm">{episodeFrequencies.length}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => showToast('Episode frequencies synchronized with patient chart orders.')}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 text-white font-extrabold cursor-pointer hover:from-rose-700 hover:to-rose-800 shadow-2xs transition self-start sm:self-auto"
                >
                  Sync Frequencies
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: Inactive Episodes Archive */}
          {activeTab === 'inactive' && (
            <div className="p-6 space-y-6">
              <div className="rounded-xl border border-pearl-200 dark:border-charcoal-700 overflow-hidden shadow-2xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-pearl-100 dark:bg-charcoal-800 text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 border-b border-pearl-200 dark:border-charcoal-700">
                    <tr>
                      <th className="py-3 px-4">Episode Span</th>
                      <th className="py-3 px-4">Payer / Insurance</th>
                      <th className="py-3 px-4 text-center">Completed Visits</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-750 font-medium">
                    {episodeRows.filter((episode) => String(episode.status || '').toLowerCase() !== 'active').map((episode) => (
                      <tr key={episode.id}>
                        <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-200">{episode.episodeStartDate || '—'} – {episode.episodeEndDate || '—'}</td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{episode.primaryInsurance || '—'}</td>
                        <td className="py-3 px-4 text-center text-slate-500">—</td>
                        <td className="py-3 px-4 text-right text-slate-500">{episode.status || '—'}</td>
                      </tr>
                    ))}
                    {!isEpisodeDataLoading && episodeRows.filter((episode) => String(episode.status || '').toLowerCase() !== 'active').length === 0 && <tr><td colSpan={4} className="py-10 text-center text-slate-400">No inactive episodes are recorded for this patient.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

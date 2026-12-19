import React, { useMemo, useState } from 'react';
import { ExternalLink, HelpCircle, Plus, Search, Trash2, X } from 'lucide-react';

interface PDGMModelingToolModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPrimaryDiagnosis?: string;
  initialPrimaryCode?: string;
}

type AdmissionTiming = 'Community Early' | 'Community Late' | 'Institutional Early' | 'Institutional Late';
type ComorbidityLevel = 'None' | 'Low' | 'High';
type FunctionalLevel = 'Low' | 'Medium' | 'High';

const CLINICAL_GROUPINGS = [
  'Neuro Rehab',
  'Wounds',
  'Complex Nursing Interventions',
  'MS Rehab',
  'Behavioral Health',
  'MMTA - Other',
  'MMTA - Surgical Aftercare',
  'MMTA - Cardiac and Circulatory',
  'MMTA - Endocrine',
  'MMTA - GI/GU',
  'MMTA - Infectious Disease',
  'MMTA - Respiratory',
] as const;

type ClinicalGrouping = (typeof CLINICAL_GROUPINGS)[number];

const ICD10_PRESETS: Array<{ code: string; description: string; grouping: ClinicalGrouping; comorbidity: ComorbidityLevel }> = [
  { code: 'I50.9', description: 'Heart failure, unspecified', grouping: 'MMTA - Cardiac and Circulatory', comorbidity: 'Low' },
  { code: 'I10', description: 'Essential (primary) hypertension', grouping: 'MMTA - Cardiac and Circulatory', comorbidity: 'None' },
  { code: 'E11.9', description: 'Type 2 diabetes mellitus without complications', grouping: 'MMTA - Endocrine', comorbidity: 'Low' },
  { code: 'E11.65', description: 'Type 2 diabetes mellitus with hyperglycemia', grouping: 'MMTA - Endocrine', comorbidity: 'High' },
  { code: 'J44.1', description: 'COPD with acute exacerbation', grouping: 'MMTA - Respiratory', comorbidity: 'Low' },
  { code: 'J18.9', description: 'Pneumonia, unspecified organism', grouping: 'MMTA - Infectious Disease', comorbidity: 'Low' },
  { code: 'I63.9', description: 'Cerebral infarction, unspecified', grouping: 'Neuro Rehab', comorbidity: 'High' },
  { code: 'M17.11', description: 'Unilateral primary osteoarthritis, right knee', grouping: 'MS Rehab', comorbidity: 'None' },
  { code: 'Z47.1', description: 'Aftercare following joint replacement surgery', grouping: 'MMTA - Surgical Aftercare', comorbidity: 'None' },
  { code: 'L89.313', description: 'Pressure ulcer of right buttock, stage 3', grouping: 'Wounds', comorbidity: 'High' },
  { code: 'N39.0', description: 'Urinary tract infection, site not specified', grouping: 'MMTA - GI/GU', comorbidity: 'Low' },
  { code: 'F32.9', description: 'Major depressive disorder, single episode', grouping: 'Behavioral Health', comorbidity: 'Low' },
  { code: 'Z43.3', description: 'Encounter for attention to colostomy', grouping: 'Complex Nursing Interventions', comorbidity: 'Low' },
  { code: 'R26.2', description: 'Difficulty in walking, not elsewhere classified', grouping: 'MMTA - Other', comorbidity: 'None' },
];

const BASE_WEIGHTS: Record<ClinicalGrouping, number> = {
  'Neuro Rehab': 1.2845,
  'Wounds': 1.3412,
  'Complex Nursing Interventions': 1.1968,
  'MS Rehab': 1.1425,
  'Behavioral Health': 0.9640,
  'MMTA - Other': 0.9215,
  'MMTA - Surgical Aftercare': 1.1180,
  'MMTA - Cardiac and Circulatory': 1.0520,
  'MMTA - Endocrine': 0.9850,
  'MMTA - GI/GU': 0.9780,
  'MMTA - Infectious Disease': 1.0890,
  'MMTA - Respiratory': 1.0640,
};

const LUPA_BY_GROUPING: Record<ClinicalGrouping, number> = {
  'Neuro Rehab': 4,
  'Wounds': 4,
  'Complex Nursing Interventions': 3,
  'MS Rehab': 4,
  'Behavioral Health': 3,
  'MMTA - Other': 2,
  'MMTA - Surgical Aftercare': 3,
  'MMTA - Cardiac and Circulatory': 3,
  'MMTA - Endocrine': 2,
  'MMTA - GI/GU': 2,
  'MMTA - Infectious Disease': 3,
  'MMTA - Respiratory': 3,
};

const GROUPING_CODE_CHAR: Record<ClinicalGrouping, string> = {
  'Neuro Rehab': 'A',
  'Wounds': 'B',
  'Complex Nursing Interventions': 'C',
  'MS Rehab': 'D',
  'Behavioral Health': 'E',
  'MMTA - Other': 'F',
  'MMTA - Surgical Aftercare': 'G',
  'MMTA - Cardiac and Circulatory': 'H',
  'MMTA - Endocrine': 'I',
  'MMTA - GI/GU': 'J',
  'MMTA - Infectious Disease': 'K',
  'MMTA - Respiratory': 'L',
};

function computePeriodMetrics(
  timing: AdmissionTiming,
  grouping: ClinicalGrouping | null,
  functional: FunctionalLevel,
  comorbidity: ComorbidityLevel,
  period: 1 | 2
) {
  if (!grouping) {
    return { weight: '—', hipps: '—', lupa: '—' };
  }
  const base = BASE_WEIGHTS[grouping];
  const timingMult =
    timing === 'Institutional Early'
      ? 1.24
      : timing === 'Institutional Late'
      ? 1.12
      : timing === 'Community Early'
      ? 1.04
      : 0.96;
  const periodMult = period === 2 ? 0.92 : 1.0;
  const funcMult = functional === 'High' ? 1.22 : functional === 'Medium' ? 1.10 : 1.0;
  const comorbMult = comorbidity === 'High' ? 1.16 : comorbidity === 'Low' ? 1.07 : 1.0;
  const weight = (base * timingMult * periodMult * funcMult * comorbMult).toFixed(4);

  const pos1 =
    timing === 'Community Early'
      ? '1'
      : timing === 'Community Late'
      ? '2'
      : timing === 'Institutional Early'
      ? '3'
      : '4';
  const pos2 = GROUPING_CODE_CHAR[grouping];
  const pos3 = functional === 'Low' ? 'A' : functional === 'Medium' ? 'B' : 'C';
  const pos4 = comorbidity === 'None' ? '1' : comorbidity === 'Low' ? '2' : '3';
  const pos5 = period === 1 ? '1' : '2';
  const hipps = `${pos1}${pos2}${pos3}${pos4}${pos5}`;

  const baseLupa = LUPA_BY_GROUPING[grouping];
  const lupa = Math.max(2, period === 2 ? baseLupa - 1 : baseLupa);

  return { weight, hipps, lupa: String(lupa) };
}

export const PDGMModelingToolModal: React.FC<PDGMModelingToolModalProps> = ({
  isOpen,
  onClose,
  initialPrimaryDiagnosis = '',
  initialPrimaryCode = '',
}) => {
  const [admissionTiming, setAdmissionTiming] = useState<AdmissionTiming>('Community Late');
  const [primaryDiagQuery, setPrimaryDiagQuery] = useState(initialPrimaryDiagnosis);
  const [primaryCodeQuery, setPrimaryCodeQuery] = useState(initialPrimaryCode);
  const [selectedPrimary, setSelectedPrimary] = useState<{ code: string; description: string } | null>(
    initialPrimaryDiagnosis || initialPrimaryCode
      ? { code: initialPrimaryCode || '—', description: initialPrimaryDiagnosis || initialPrimaryCode }
      : null
  );
  const [clinicalGrouping, setClinicalGrouping] = useState<ClinicalGrouping | null>('MMTA - Cardiac and Circulatory');

  const [secDiagQuery, setSecDiagQuery] = useState('');
  const [secCodeQuery, setSecCodeQuery] = useState('');
  const [secondaryDiagnoses, setSecondaryDiagnoses] = useState<Array<{ code: string; description: string }>>([]);
  const [comorbidity, setComorbidity] = useState<ComorbidityLevel>('None');
  const [functionalLevel, setFunctionalLevel] = useState<FunctionalLevel>('Low');

  const primaryMatches = useMemo(() => {
    const qDesc = primaryDiagQuery.trim().toLowerCase();
    const qCode = primaryCodeQuery.trim().toLowerCase();
    if (!qDesc && !qCode) return [];
    return ICD10_PRESETS.filter(
      (item) =>
        (!qDesc || item.description.toLowerCase().includes(qDesc)) &&
        (!qCode || item.code.toLowerCase().includes(qCode))
    ).slice(0, 6);
  }, [primaryDiagQuery, primaryCodeQuery]);

  const secondaryMatches = useMemo(() => {
    const qDesc = secDiagQuery.trim().toLowerCase();
    const qCode = secCodeQuery.trim().toLowerCase();
    if (!qDesc && !qCode) return [];
    return ICD10_PRESETS.filter(
      (item) =>
        (!qDesc || item.description.toLowerCase().includes(qDesc)) &&
        (!qCode || item.code.toLowerCase().includes(qCode))
    ).slice(0, 6);
  }, [secDiagQuery, secCodeQuery]);

  const firstPeriod = useMemo(
    () => computePeriodMetrics(admissionTiming, clinicalGrouping, functionalLevel, comorbidity, 1),
    [admissionTiming, clinicalGrouping, functionalLevel, comorbidity]
  );
  const secondPeriod = useMemo(
    () => computePeriodMetrics(admissionTiming, clinicalGrouping, functionalLevel, comorbidity, 2),
    [admissionTiming, clinicalGrouping, functionalLevel, comorbidity]
  );

  if (!isOpen) return null;

  const handleSelectPrimary = (item: (typeof ICD10_PRESETS)[number]) => {
    setSelectedPrimary({ code: item.code, description: item.description });
    setPrimaryDiagQuery(item.description);
    setPrimaryCodeQuery(item.code);
    setClinicalGrouping(item.grouping);
  };

  const handleAddSecondary = (override?: { code: string; description: string; comorbidity?: ComorbidityLevel }) => {
    const code = (override?.code ?? secCodeQuery).trim().toUpperCase();
    const desc = (override?.description ?? secDiagQuery).trim();
    if (!code && !desc) return;
    const matched = ICD10_PRESETS.find(
      (i) => (code && i.code.toLowerCase() === code.toLowerCase()) || (desc && i.description.toLowerCase() === desc.toLowerCase())
    );
    const entry = {
      code: code || matched?.code || 'ICD-10',
      description: desc || matched?.description || code,
    };
    setSecondaryDiagnoses((prev) => [...prev, entry]);
    const adj = override?.comorbidity || matched?.comorbidity;
    if (adj === 'High') setComorbidity('High');
    else if (adj === 'Low' && comorbidity === 'None') setComorbidity('Low');
    setSecDiagQuery('');
    setSecCodeQuery('');
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-pearl-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-900">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-4 border-b border-pearl-200 bg-pearl-50/80 px-5 py-3.5 dark:border-charcoal-700 dark:bg-charcoal-850">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black text-slate-950 dark:text-white">PDGM Modeling Tool</h2>
              <span
                title="Patient-Driven Groupings Model (CMS Home Health Payment Model)"
                className="text-slate-400 hover:text-slate-600 cursor-help"
              >
                <HelpCircle size={15} />
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              To calculate a score, select an admission source, enter primary and secondary diagnoses, and select a functional impairment level.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <a
              href="https://www.cms.gov/medicare/payment/prospective-payment-systems/home-health/home-health-patient-driven-groupings-model"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline dark:text-rose-400"
            >
              <span>Patient-Driven Groupings Model</span>
              <ExternalLink size={12} />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-pearl-200 hover:text-slate-700 dark:hover:bg-charcoal-700 cursor-pointer"
              aria-label="Close PDGM Modeling Tool"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* 1. Admission Source and Timing */}
          <section className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              1. Admission Source and Timing
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['Community Early', 'Community Late', 'Institutional Early', 'Institutional Late'] as AdmissionTiming[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setAdmissionTiming(opt)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    admissionTiming === opt
                      ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                      : 'border-pearl-200 bg-white text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </section>

          {/* 2. Clinical Groupings */}
          <section className="space-y-2.5 rounded-xl border border-pearl-200 bg-pearl-50/40 p-4 dark:border-charcoal-700 dark:bg-charcoal-850/60">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              2. Clinical Groupings (From Principal Diagnosis Reported on Claim)
            </h3>
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">M1021 Primary Diagnosis</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={primaryDiagQuery}
                  onChange={(e) => setPrimaryDiagQuery(e.target.value)}
                  placeholder="ICD-10-CM Diagnosis"
                  className="flex-1 h-9 rounded-xl border border-pearl-200 bg-white px-3 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => primaryMatches[0] && handleSelectPrimary(primaryMatches[0])}
                  className="h-9 w-9 flex items-center justify-center rounded-xl border border-pearl-200 bg-white text-slate-600 hover:text-rose-600 dark:border-charcoal-700 dark:bg-charcoal-800 cursor-pointer"
                  title="Search Diagnosis"
                >
                  <Search size={14} />
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={primaryCodeQuery}
                  onChange={(e) => setPrimaryCodeQuery(e.target.value)}
                  placeholder="ICD-10-CM Code"
                  className="flex-1 h-9 rounded-xl border border-pearl-200 bg-white px-3 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => primaryMatches[0] && handleSelectPrimary(primaryMatches[0])}
                  className="h-9 w-9 flex items-center justify-center rounded-xl border border-pearl-200 bg-white text-slate-600 hover:text-rose-600 dark:border-charcoal-700 dark:bg-charcoal-800 cursor-pointer"
                  title="Search Code"
                >
                  <Search size={14} />
                </button>
              </div>
            </div>

            {primaryMatches.length > 0 && (
              <div className="rounded-xl border border-pearl-200 bg-white divide-y divide-pearl-100 dark:border-charcoal-700 dark:bg-charcoal-800 dark:divide-charcoal-700">
                {primaryMatches.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleSelectPrimary(item)}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-rose-50 dark:hover:bg-charcoal-700 cursor-pointer"
                  >
                    <span>
                      <strong className="font-mono text-rose-600">{item.code}</strong> — {item.description}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500">{item.grouping}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
              {CLINICAL_GROUPINGS.map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setClinicalGrouping(grp)}
                  className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold leading-tight transition cursor-pointer ${
                    clinicalGrouping === grp
                      ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                      : 'border-pearl-200 bg-white text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200'
                  }`}
                >
                  {grp}
                </button>
              ))}
            </div>
          </section>

          {/* 3. Comorbidity Adjustment */}
          <section className="space-y-2.5 rounded-xl border border-pearl-200 bg-pearl-50/40 p-4 dark:border-charcoal-700 dark:bg-charcoal-850/60">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              3. Comorbidity Adjustment (From Secondary Diagnoses Reported on Claim)
            </h3>
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">M1023 Secondary Diagnoses</div>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex flex-1 gap-1.5">
                <input
                  type="text"
                  value={secDiagQuery}
                  onChange={(e) => setSecDiagQuery(e.target.value)}
                  placeholder="ICD-10-CM Diagnosis"
                  className="flex-1 h-9 rounded-xl border border-pearl-200 bg-white px-3 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => secondaryMatches[0] && handleAddSecondary(secondaryMatches[0])}
                  className="h-9 w-9 flex items-center justify-center rounded-xl border border-pearl-200 bg-white text-slate-600 hover:text-rose-600 dark:border-charcoal-700 dark:bg-charcoal-800 cursor-pointer"
                  title="Search Secondary Diagnosis"
                >
                  <Search size={14} />
                </button>
              </div>
              <div className="flex flex-1 gap-1.5">
                <input
                  type="text"
                  value={secCodeQuery}
                  onChange={(e) => setSecCodeQuery(e.target.value)}
                  placeholder="ICD-10-CM Code"
                  className="flex-1 h-9 rounded-xl border border-pearl-200 bg-white px-3 text-xs outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => secondaryMatches[0] && handleAddSecondary(secondaryMatches[0])}
                  className="h-9 w-9 flex items-center justify-center rounded-xl border border-pearl-200 bg-white text-slate-600 hover:text-rose-600 dark:border-charcoal-700 dark:bg-charcoal-800 cursor-pointer"
                  title="Search Secondary Code"
                >
                  <Search size={14} />
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleAddSecondary()}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer shrink-0"
              >
                <Plus size={14} />
                <span>Add Diagnosis</span>
              </button>
            </div>

            {secondaryMatches.length > 0 && (
              <div className="rounded-xl border border-pearl-200 bg-white divide-y divide-pearl-100 dark:border-charcoal-700 dark:bg-charcoal-800 dark:divide-charcoal-700">
                {secondaryMatches.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleAddSecondary(item)}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-rose-50 dark:hover:bg-charcoal-700 cursor-pointer"
                  >
                    <span>
                      <strong className="font-mono text-rose-600">{item.code}</strong> — {item.description}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500">Comorbidity: {item.comorbidity}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 pt-1 max-w-md">
              {(['None', 'Low', 'High'] as ComorbidityLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setComorbidity(lvl)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    comorbidity === lvl
                      ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                      : 'border-pearl-200 bg-white text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </section>

          {/* 4. Functional Impairment Level */}
          <section className="space-y-2">
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                4. Functional Impairment Level (From OASIS)
              </h3>
              <span title="Derived from OASIS functional items M1800–M1860 and M1033" className="text-slate-400 cursor-help">
                <HelpCircle size={14} />
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 max-w-md">
              {(['Low', 'Medium', 'High'] as FunctionalLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setFunctionalLevel(lvl)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    functionalLevel === lvl
                      ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                      : 'border-pearl-200 bg-white text-slate-700 hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </section>

          {/* 5. HHRG Summary Panel */}
          <section className="rounded-xl border border-pearl-200 bg-pearl-50/70 p-4 dark:border-charcoal-700 dark:bg-charcoal-850">
            <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              HHRG (Home Health Resource Group) Summary
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex justify-between gap-2 border-b border-pearl-200/70 pb-1 dark:border-charcoal-700">
                  <span className="font-bold text-slate-500">Admission Source and Timing:</span>
                  <span className="font-extrabold text-slate-900 dark:text-white">{admissionTiming}</span>
                </div>
                <div className="flex justify-between gap-2 border-b border-pearl-200/70 pb-1 dark:border-charcoal-700">
                  <span className="font-bold text-slate-500">Principal Diagnosis:</span>
                  <span className="font-extrabold text-slate-900 dark:text-white text-right">
                    {selectedPrimary ? `${selectedPrimary.code} — ${selectedPrimary.description}` : 'Not Selected'}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-b border-pearl-200/70 pb-1 dark:border-charcoal-700">
                  <span className="font-bold text-slate-500">Clinical Grouping:</span>
                  <span className="font-extrabold text-slate-900 dark:text-white">{clinicalGrouping || '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="font-bold text-slate-500">Functional Impairment Level:</span>
                  <span className="font-extrabold text-slate-900 dark:text-white">{functionalLevel}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="border-b border-pearl-200/70 pb-1.5 dark:border-charcoal-700">
                  <span className="font-bold text-slate-500 block mb-1">Secondary Diagnoses:</span>
                  {secondaryDiagnoses.length === 0 ? (
                    <span className="text-slate-400 italic">None added</span>
                  ) : (
                    <div className="space-y-1">
                      {secondaryDiagnoses.map((d, idx) => (
                        <div key={`${d.code}-${idx}`} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            <span className="font-mono text-rose-600">{d.code}</span> — {d.description}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSecondaryDiagnoses((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                            aria-label="Remove secondary diagnosis"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex justify-between gap-2 pt-0.5">
                  <span className="font-bold text-slate-500">Comorbidity Adjustment:</span>
                  <span className="font-extrabold text-slate-900 dark:text-white">{comorbidity}</span>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* 6. Fixed Results Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-pearl-200 bg-pearl-50 px-5 py-3.5 dark:border-charcoal-700 dark:bg-charcoal-850">
          {[
            { label: '1st 30 Days', data: firstPeriod },
            { label: '2nd 30 Days', data: secondPeriod },
          ].map((period) => (
            <div
              key={period.label}
              className="rounded-xl border border-pearl-200 bg-white p-3 dark:border-charcoal-700 dark:bg-charcoal-900"
            >
              <div className="mb-2 text-xs font-black text-slate-900 dark:text-white">{period.label}</div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-pearl-50 p-2 dark:bg-charcoal-800">
                  <div className="text-[10px] font-bold text-slate-500">Case-Mix Weight</div>
                  <div className="mt-0.5 font-mono text-xs font-black text-slate-900 dark:text-white">
                    {period.data.weight}
                  </div>
                </div>
                <div className="rounded-lg bg-pearl-50 p-2 dark:bg-charcoal-800">
                  <div className="text-[10px] font-bold text-slate-500">HIPPS</div>
                  <div className="mt-0.5 font-mono text-xs font-black text-slate-900 dark:text-white">
                    {period.data.hipps}
                  </div>
                </div>
                <div className="rounded-lg bg-pearl-50 p-2 dark:bg-charcoal-800">
                  <div className="text-[10px] font-bold text-rose-600">LUPA Threshold</div>
                  <div className="mt-0.5 font-mono text-xs font-black text-rose-600">
                    {period.data.lupa}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

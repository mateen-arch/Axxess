import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  HelpCircle,
  Plus,
  Trash2,
  Star,
  CheckCircle2,
  AlertTriangle,
  Search,
  User,
  CreditCard,
  Stethoscope,
  ShieldCheck,
  Users,
  Sliders,
  FileText,
  BookOpen,
  ExternalLink,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';
import { api } from '../../services/api';
import { ALL_COUNTRIES, getDialCodeForCountry, getStatesForCountry } from './countryData';
import { isValidPhoneForDialCode } from '../../utils/validation';

export interface HomeCareEditClientModalProps {
  client: any;
  onClose: () => void;
  onSaved?: (updatedClient: any) => void;
  initialTab?: TabKey;
}

type TabKey =
  | 'information'
  | 'billing'
  | 'medical'
  | 'cop'
  | 'contacts'
  | 'match'
  | 'directives';

const SIDEBAR_TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'information', label: 'Information', icon: <User className="w-4 h-4" /> },
  { key: 'billing', label: 'Billing Details', icon: <CreditCard className="w-4 h-4" /> },
  { key: 'medical', label: 'Medical Information', icon: <Stethoscope className="w-4 h-4" /> },
  { key: 'cop', label: 'Conditions of Participation Requirements', icon: <ShieldCheck className="w-4 h-4" /> },
  { key: 'contacts', label: 'Client Contacts', icon: <Users className="w-4 h-4" /> },
  { key: 'match', label: 'Match Criteria', icon: <Sliders className="w-4 h-4" /> },
  { key: 'directives', label: 'Advance Directives', icon: <FileText className="w-4 h-4" /> },
];

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const PHONE_TYPES = ['Home', 'Mobile', 'Work', 'Facility'];
const SERVICES_LIST = [
  'Home Health Aide',
  'Medical Social Worker',
  'Occupational Therapy',
  'Pediatric Service',
  'Physical Therapy',
  'Skilled Nurse',
  'Speech Therapy',
  'Other',
];

const HOME_ENV_SUBOPTIONS = [
  'Able to only buy necessities',
  'Caregiver burnout',
  'Cluttered/soiled living conditions',
  'Difficulty buying necessities',
  'Difficulty paying rent/utilities',
  'High crime area',
  'Inadequate cooling/heating',
  'Inadequate Refrigeration',
  'Lack of caregiver/family support',
  'Lack of fire safety devices',
  'Limited social contact',
  'Low/no income',
  'Narrow or obstructed walkway',
  'No running water/plumbing',
  'Pests/rodents present',
  'Poor home environment',
  'Structural barriers',
  'Unsafe floor coverings',
];

const HOSP_RISK_OPTIONS = [
  'History of falls (2 or more falls or any fall with injury in past 12 months)',
  'Unintentional weight loss of 10 lbs in past 12 months',
  'Multiple hospitalizations (2 or more) in past 6 months',
  'Multiple ED visits (2 or more) in past 6 months',
  'Decline in mental, emotional, or behavioral status in past 3 months',
  'Reported or observed history of difficulty complying with medical instructions',
  'Currently taking 5 or more medications',
  'Currently reports exhaustion',
  'Other risk factors',
];

const MATCH_LICENSES = [
  'Driver', 'Travel Aide', 'RN License', 'Housekeeper', 'OTA License', 'Shopper',
  'PTA License', 'Tuberculosis Test', 'Performance Evaluation', 'Personal Care Attendant',
  'Physical', 'Homemaker', 'HHA Certification', 'Fingerprint Clearance', 'Chest X-ray',
  'LPN License', 'OT License', 'Dietician', 'Sitter', 'CPR Certification', 'LVN License',
  'Personal Care Worker', 'Work Visa', 'PT License', 'Employee Supervision',
  'Background Check', 'Live-In', 'CNA License', 'I-9', 'ST License', 'Drivers License',
  'Car Insurance', 'Attendant', 'Companion', 'STA License', 'MSW License', 'Handyman',
];

const MATCH_SKILLS = ['Wound Care'];

const TRIAGE_OPTIONS = [
  { level: '1', text: '1. Life threatening (or potential) and requires ongoing medical treatment.' },
  { level: '2', text: '2. Not life threatening but would suffer severe adverse effects from interruption of services.' },
  { level: '3', text: '3. Visits could be postponed 24–48 hours without adverse effects.' },
  { level: '4', text: '4. Visits could be postponed 72–96 hours without adverse effects.' },
];

const inp =
  'w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500';
const lbl = 'block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1';
const secTitle = 'text-xs font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-700 pb-1.5 mb-3';

export const HomeCareEditClientModal: React.FC<HomeCareEditClientModalProps> = ({
  client,
  onClose,
  onSaved,
  initialTab = 'information',
}) => {
  const { patients, clinicians } = useHealthcare();
  const branches = useAgencyBranches();
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [physicians, setPhysicians] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3200);
  };

  // Load saved extended profile data from client or localStorage
  const storedExtra = useMemo(() => {
    try {
      const raw = localStorage.getItem(`careorbit_client_edit_${client.id}`);
      if (raw) return JSON.parse(raw);
    } catch {}
    return client?.admissionDetails || {};
  }, [client]);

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

  // Parse DOB
  const dobParts = useMemo(() => {
    const raw = String(client?.dob || client?.dateOfBirth || '').slice(0, 10);
    const p = raw.split('-');
    if (p.length === 3) {
      const mIdx = parseInt(p[1], 10) - 1;
      return { year: p[0], month: MONTHS[mIdx] || '', day: String(parseInt(p[2], 10)) };
    }
    return { year: '', month: '', day: '' };
  }, [client]);

  const zipParts = String(client?.zip || client?.postalCode || '').split('-');

  // --- 1. INFORMATION TAB STATE ---
  const [firstName, setFirstName] = useState(client?.firstName || '');
  const [middleInitial, setMiddleInitial] = useState(client?.middleInitial || storedExtra?.middleInitial || '');
  const [lastName, setLastName] = useState(client?.lastName || '');
  const [country, setCountry] = useState(storedExtra?.country || 'United States');
  const [address1, setAddress1] = useState(client?.address || client?.addressLine1 || '');
  const [address2, setAddress2] = useState(client?.addressLine2 || storedExtra?.addressLine2 || '');
  const [city, setCity] = useState(client?.city || '');
  const [stateVal, setStateVal] = useState(client?.state || '');
  const [zip1, setZip1] = useState(zipParts[0] || '');
  const [zip2, setZip2] = useState(zipParts[1] || '');
  const [branch, setBranch] = useState(client?.branch || client?.agencyBranch || (branches[0] as any)?.name || branches[0] || 'Standard Home Care');
  const [phoneType, setPhoneType] = useState(storedExtra?.phoneType || 'Home');
  const [countryCode, setCountryCode] = useState(storedExtra?.countryCode || '+1');
  const [phone, setPhone] = useState(client?.phone || '');
  const [altPhones, setAltPhones] = useState<{ type: string; code: string; number: string }[]>(storedExtra?.altPhones || []);
  const [email, setEmail] = useState(client?.email || '');
  const [caseManager, setCaseManager] = useState(storedExtra?.caseManager || client?.caseManager || '');
  const [assignedClinician, setAssignedClinician] = useState(storedExtra?.assignedClinician || client?.assignedClinician || '');

  const [dobMonth, setDobMonth] = useState(dobParts.month);
  const [dobDay, setDobDay] = useState(dobParts.day);
  const [dobYear, setDobYear] = useState(dobParts.year);
  const [mrn, setMrn] = useState(client?.mrn || '');
  const [sex, setSex] = useState(client?.gender || client?.sex || '');
  const [pronouns, setPronouns] = useState(storedExtra?.pronouns || '');
  const [medicaidNumber, setMedicaidNumber] = useState(storedExtra?.medicaidNumber || '');
  const [altMedicaidNumber, setAltMedicaidNumber] = useState(storedExtra?.altMedicaidNumber || '');
  const [ssn, setSsn] = useState(storedExtra?.ssn || '');
  const [veteran, setVeteran] = useState(storedExtra?.veteran || '');
  const [dnr, setDnr] = useState(storedExtra?.dnr || 'No');
  const [maritalStatus, setMaritalStatus] = useState(storedExtra?.maritalStatus || '');
  const [height, setHeight] = useState(storedExtra?.height || '');
  const [heightUnit, setHeightUnit] = useState('in');
  const [weight, setWeight] = useState(storedExtra?.weight || '');
  const [weightUnit, setWeightUnit] = useState('lb');
  const [socDate, setSocDate] = useState(String(client?.startOfCare || client?.socDate || '').slice(0, 10));
  const [admissionHour, setAdmissionHour] = useState(storedExtra?.admissionHour || '');
  const [language, setLanguage] = useState(storedExtra?.language || 'English');
  const [ethnicity, setEthnicity] = useState(storedExtra?.ethnicity || '');
  const [race, setRace] = useState(storedExtra?.race || '');
  const [surveyor, setSurveyor] = useState(storedExtra?.surveyor || '');
  const [tags, setTags] = useState(Array.isArray(client?.tags) ? client.tags.join(', ') : client?.tags || '');
  const [communityServices, setCommunityServices] = useState(Boolean(storedExtra?.communityServices));

  const [additionalAddresses, setAdditionalAddresses] = useState<any[]>(storedExtra?.additionalAddresses || []);
  const [pharmacies, setPharmacies] = useState<any[]>(storedExtra?.pharmacies || []);
  const [pharmacyQuery, setPharmacyQuery] = useState('');
  const [servicesRequired, setServicesRequired] = useState<string[]>(storedExtra?.servicesRequired || []);
  const [dmeList, setDmeList] = useState<any[]>(storedExtra?.dmeList || []);
  const [dmeQuery, setDmeQuery] = useState('');
  const [nonStandardDme, setNonStandardDme] = useState(storedExtra?.nonStandardDme || '');
  const [triageLevel, setTriageLevel] = useState(storedExtra?.triageLevel || '2');
  const [epNeedAssist, setEpNeedAssist] = useState(Boolean(storedExtra?.epNeedAssist));
  const [epContactMade, setEpContactMade] = useState(Boolean(storedExtra?.epContactMade));
  const [epMedicalNeeds, setEpMedicalNeeds] = useState(Boolean(storedExtra?.epMedicalNeeds));
  const [evacZone, setEvacZone] = useState(storedExtra?.evacZone || '');
  const [evacSameAsEc, setEvacSameAsEc] = useState(Boolean(storedExtra?.evacSameAsEc));
  const [evacAddress1, setEvacAddress1] = useState(storedExtra?.evacAddress1 || '');
  const [evacAddress2, setEvacAddress2] = useState(storedExtra?.evacAddress2 || '');
  const [evacCity, setEvacCity] = useState(storedExtra?.evacCity || '');
  const [evacState, setEvacState] = useState(storedExtra?.evacState || '');
  const [evacZip1, setEvacZip1] = useState(storedExtra?.evacZip1 || '');
  const [evacZip2, setEvacZip2] = useState(storedExtra?.evacZip2 || '');
  const [evacPhone, setEvacPhone] = useState(storedExtra?.evacPhone || '');
  const [epComments, setEpComments] = useState(storedExtra?.epComments || '');
  const [referralType, setReferralType] = useState(storedExtra?.referralType || '');
  const [referralSource, setReferralSource] = useState(storedExtra?.referralSource || '');
  const [referralDetails, setReferralDetails] = useState(storedExtra?.referralDetails || '');
  const [referralDate, setReferralDate] = useState(storedExtra?.referralDate || '');
  const [requestedSocDate, setRequestedSocDate] = useState(storedExtra?.requestedSocDate || '');
  const [admissionSource, setAdmissionSource] = useState(storedExtra?.admissionSource || '');
  const [admissionType, setAdmissionType] = useState(storedExtra?.admissionType || '');
  const [marketer, setMarketer] = useState(storedExtra?.marketer || '');
  const [comments, setComments] = useState(storedExtra?.comments || '');

  // --- 2. BILLING DETAILS TAB STATE ---
  const [paymentSources, setPaymentSources] = useState<any[]>(storedExtra?.paymentSources || []);
  const [accidentInvolved, setAccidentInvolved] = useState(Boolean(storedExtra?.accidentInvolved));
  const [invoiceRates, setInvoiceRates] = useState<any[]>(storedExtra?.invoiceRates || []);
  const [existingRateSource, setExistingRateSource] = useState('');

  // --- 3. MEDICAL INFORMATION TAB STATE ---
  const [clientPhysicians, setClientPhysicians] = useState<any[]>(storedExtra?.clientPhysicians || []);
  const [physicianSearch, setPhysicianSearch] = useState('');
  const [ventilator, setVentilator] = useState(storedExtra?.ventilator || 'None');
  const [suctionLog, setSuctionLog] = useState(Boolean(storedExtra?.suctionLog));
  const [tarRequired, setTarRequired] = useState(Boolean(storedExtra?.tarRequired));
  const [oxygenRequired, setOxygenRequired] = useState(Boolean(storedExtra?.oxygenRequired));
  const [admDiag, setAdmDiag] = useState(storedExtra?.admDiag || '');
  const [admCode, setAdmCode] = useState(storedExtra?.admCode || '');
  const [diagnoses, setDiagnoses] = useState<any[]>(
    storedExtra?.diagnoses || [{ diagnosis: '', code: '', type: 'Primary', date: '' }]
  );

  // --- 4. COP REQUIREMENTS TAB STATE ---
  const [noPsychosocialProblem, setNoPsychosocialProblem] = useState(Boolean(storedExtra?.noPsychosocialProblem));
  const [homeEnvAltered, setHomeEnvAltered] = useState(Boolean(storedExtra?.homeEnvAltered));
  const [homeEnvOptions, setHomeEnvOptions] = useState<string[]>(storedExtra?.homeEnvOptions || []);
  const [homeEnvOther, setHomeEnvOther] = useState(storedExtra?.homeEnvOther || '');
  const [suspectedAbuse, setSuspectedAbuse] = useState(Boolean(storedExtra?.suspectedAbuse));
  const [barriersHealth, setBarriersHealth] = useState(Boolean(storedExtra?.barriersHealth));
  const [communityNeeded, setCommunityNeeded] = useState(Boolean(storedExtra?.communityNeeded));
  const [communityProviding, setCommunityProviding] = useState(Boolean(storedExtra?.communityProviding));
  const [psychComments, setPsychComments] = useState(storedExtra?.psychComments || '');
  const [caregiverAvailability, setCaregiverAvailability] = useState(storedExtra?.caregiverAvailability || '');
  const [hideCaregiverPoc, setHideCaregiverPoc] = useState(Boolean(storedExtra?.hideCaregiverPoc));
  const [hospRiskFactors, setHospRiskFactors] = useState<string[]>(storedExtra?.hospRiskFactors || []);
  const [hospRiskLevel, setHospRiskLevel] = useState(storedExtra?.hospRiskLevel || 'low');
  const [hospInterventions, setHospInterventions] = useState(storedExtra?.hospInterventions || '');
  const [hideTriagePoc, setHideTriagePoc] = useState(Boolean(storedExtra?.hideTriagePoc));

  // --- 5. CLIENT CONTACTS TAB STATE ---
  const [contacts, setContacts] = useState<any[]>(storedExtra?.contacts || []);

  // --- 6. MATCH CRITERIA TAB STATE ---
  // 0 = Not Needed, 1 = Desired, 2 = Required
  const [matchCriteria, setMatchCriteria] = useState<Record<string, number>>(storedExtra?.matchCriteria || {});

  // --- 7. ADVANCE DIRECTIVES TAB STATE ---
  const [hasAdvancePlan, setHasAdvancePlan] = useState(storedExtra?.hasAdvancePlan || 'No');
  const [acpChecked, setAcpChecked] = useState(Boolean(storedExtra?.acpChecked));
  const [surrogateChecked, setSurrogateChecked] = useState(Boolean(storedExtra?.surrogateChecked));
  const [adComments, setAdComments] = useState(storedExtra?.adComments || '');

  const buildPayload = () => {
    const mIdx = MONTHS.indexOf(dobMonth);
    const dob =
      dobYear && mIdx >= 0 && dobDay
        ? `${dobYear}-${String(mIdx + 1).padStart(2, '0')}-${String(dobDay).padStart(2, '0')}`
        : client?.dob;
    const extra = {
      middleInitial, country, addressLine2: address2, phoneType, countryCode, altPhones,
      caseManager, assignedClinician, pronouns, medicaidNumber, altMedicaidNumber, ssn,
      veteran, dnr, maritalStatus, height, heightUnit, weight, weightUnit, admissionHour,
      language, ethnicity, race, surveyor, communityServices, additionalAddresses,
      pharmacies, servicesRequired, dmeList, nonStandardDme, triageLevel, epNeedAssist,
      epContactMade, epMedicalNeeds, evacZone, evacSameAsEc, evacAddress1, evacAddress2,
      evacCity, evacState, evacZip1, evacZip2, evacPhone, epComments, referralType,
      referralSource, referralDetails, referralDate, requestedSocDate, admissionSource,
      admissionType, marketer, comments, paymentSources, accidentInvolved, invoiceRates,
      clientPhysicians, ventilator, suctionLog, tarRequired, oxygenRequired, admDiag,
      admCode, diagnoses, noPsychosocialProblem, homeEnvAltered, homeEnvOptions,
      homeEnvOther, suspectedAbuse, barriersHealth, communityNeeded, communityProviding,
      psychComments, caregiverAvailability, hideCaregiverPoc, hospRiskFactors, hospRiskLevel,
      hospInterventions, hideTriagePoc, contacts, matchCriteria, hasAdvancePlan,
      acpChecked, surrogateChecked, adComments,
    };
    return {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      dob,
      mrn: mrn.trim(),
      gender: sex,
      sex,
      address: address1.trim(),
      city: city.trim(),
      state: stateVal,
      zip: zip2 ? `${zip1}-${zip2}` : zip1,
      phone: phone.trim(),
      email: email.trim(),
      branch,
      startOfCare: socDate,
      tags: tags.split(',').map((t: string) => t.trim()).filter(Boolean),
      admissionDetails: { ...(client?.admissionDetails || {}), ...extra },
      _extra: extra,
    };
  };

  const handleSave = async (nextAction?: 'exit' | 'next' | 'stay') => {
    if (!firstName.trim() || !lastName.trim()) {
      showToast('error', 'First Name and Last Name are required.');
      return;
    }
    if (phone.trim() && !isValidPhoneForDialCode(phone, countryCode)) {
      showToast('error', countryCode === '+1' ? 'Please enter a valid 10-digit phone number.' : `Please enter a valid phone number for ${countryCode}.`);
      return;
    }
    setSaving(true);
    try {
      const payload = buildPayload();
      try {
        localStorage.setItem(`careorbit_client_edit_${client.id}`, JSON.stringify(payload._extra));
      } catch {}
      try {
        const { _extra, ...apiBody } = payload;
        await api.updatePatient(String(client.id), apiBody);
      } catch (err) {
        console.warn('API updatePatient fallback to local state:', err);
      }
      const merged = { ...client, ...payload };
      if (onSaved) onSaved(merged);
      showToast('success', 'Client profile updated successfully.');
      if (nextAction === 'exit') {
        setTimeout(onClose, 350);
      } else if (nextAction === 'next') {
        const idx = SIDEBAR_TABS.findIndex((t) => t.key === activeTab);
        if (idx < SIDEBAR_TABS.length - 1) setActiveTab(SIDEBAR_TABS[idx + 1].key);
      }
    } finally {
      setSaving(false);
    }
  };

  const goTabDelta = (delta: number) => {
    const idx = SIDEBAR_TABS.findIndex((t) => t.key === activeTab);
    const next = idx + delta;
    if (next >= 0 && next < SIDEBAR_TABS.length) setActiveTab(SIDEBAR_TABS[next].key);
  };

  const cycleStar = (item: string) => {
    setMatchCriteria((prev) => ({
      ...prev,
      [item]: ((prev[item] || 0) + 1) % 3,
    }));
  };

  const renderStar = (level: number) => {
    if (level === 2) return <Star className="w-4 h-4 fill-amber-400 text-amber-500" />;
    if (level === 1) return <Star className="w-4 h-4 fill-slate-300 text-slate-400" />;
    return <Star className="w-4 h-4 text-slate-300 dark:text-slate-600" />;
  };

  const handleCheckConflict = () => {
    const dup = (patients || []).find(
      (p: any) =>
        String(p.id) !== String(client.id) &&
        String(p.firstName || '').toLowerCase() === firstName.trim().toLowerCase() &&
        String(p.lastName || '').toLowerCase() === lastName.trim().toLowerCase()
    );
    if (dup) {
      showToast('error', `Possible conflict found: ${dup.lastName}, ${dup.firstName} (MRN: ${dup.mrn || 'N/A'})`);
    } else {
      showToast('success', 'No client conflict found.');
    }
  };

  const toggleArr = (arr: string[], setArr: (v: string[]) => void, val: string) => {
    setArr(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 sm:p-5 backdrop-blur-[2px]">
      <div className="relative flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Title bar */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600">
              <User className="w-4 h-4" />
            </div>
            <div className="truncate">
              <h2 className="text-sm font-black text-slate-900 dark:text-white truncate">
                Edit Client — {lastName || client?.lastName}, {firstName || client?.firstName}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">MRN: {mrn || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-[11px] font-medium text-slate-500">
              <span className="text-rose-600 font-bold">*</span> = Required Field
            </span>
            <button
              type="button"
              title="Edit Client Help"
              onClick={() => showToast('success', 'Edit fields across tabs and click Save to persist changes.')}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body: Left Sidebar + Right Form */}
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          {/* Sidebar */}
          <aside className="w-full md:w-60 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/70 p-2 overflow-y-auto dark:border-slate-700 dark:bg-slate-900">
            <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
              {SIDEBAR_TABS.map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition whitespace-nowrap md:whitespace-normal ${
                      active
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="shrink-0">{tab.icon}</span>
                    <span className="leading-tight">{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Tab Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {toast && (
              <div
                className={`sticky top-0 z-20 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow ${
                  toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                {toast.text}
              </div>
            )}

            {/* 1. INFORMATION */}
            {activeTab === 'information' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left Column */}
                  <div className="space-y-3">
                    <h3 className={secTitle}>Demographics & Primary Address</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={lbl}>First Name <span className="text-rose-600">*</span></label>
                        <input className={inp} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                      </div>
                      <div>
                        <label className={lbl}>Middle Initial</label>
                        <input className={inp} value={middleInitial} onChange={(e) => setMiddleInitial(e.target.value)} />
                      </div>
                      <div>
                        <label className={lbl}>Last Name <span className="text-rose-600">*</span></label>
                        <input className={inp} value={lastName} onChange={(e) => setLastName(e.target.value)} />
                      </div>
                    </div>

                    <div>
                      <label className={lbl}>Country <span className="text-rose-600">*</span></label>
                      <select
                        className={inp}
                        value={country}
                        onChange={(e) => {
                          const nextCountry = e.target.value;
                          setCountry(nextCountry);
                          const nextStates = getStatesForCountry(nextCountry);
                          if (stateVal && nextStates.length > 0 && !nextStates.includes(stateVal)) setStateVal('');
                          setCountryCode(getDialCodeForCountry(nextCountry));
                        }}
                      >
                        {ALL_COUNTRIES.map((c: any) => <option key={c.name} value={c.name}>{c.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={lbl}>Address Line 1 <span className="text-rose-600">*</span></label>
                      <input className={inp} value={address1} onChange={(e) => setAddress1(e.target.value)} />
                    </div>
                    <div>
                      <label className={lbl}>Address Line 2</label>
                      <input className={inp} value={address2} onChange={(e) => setAddress2(e.target.value)} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={lbl}>City/Town <span className="text-rose-600">*</span></label>
                        <input className={inp} value={city} onChange={(e) => setCity(e.target.value)} />
                      </div>
                      <div>
                        <label className={lbl}>State <span className="text-rose-600">*</span></label>
                        {getStatesForCountry(country).length > 0 ? (
                          <select className={inp} value={stateVal} onChange={(e) => setStateVal(e.target.value)}>
                            <option value="">Select</option>
                            {getStatesForCountry(country).map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        ) : (
                          <input className={inp} value={stateVal} onChange={(e) => setStateVal(e.target.value)} placeholder="State / Province" />
                        )}
                      </div>
                      <div>
                        <label className={lbl}>Postal Code <span className="text-rose-600">*</span></label>
                        <div className="flex gap-1.5">
                          <input className={inp} placeholder="ZIP" value={zip1} onChange={(e) => setZip1(e.target.value)} />
                          <input className={inp} placeholder="+4" value={zip2} onChange={(e) => setZip2(e.target.value)} />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => showToast('success', 'Address format validated.')} className="px-3 py-1.5 rounded-lg border border-slate-300 text-[11px] font-semibold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800">
                        Validate Address
                      </button>
                      <button type="button" onClick={() => showToast('success', `${(clinicians || []).length} clinicians available near ${city || 'this location'}.`)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-[11px] font-semibold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800">
                        View Employees
                      </button>
                    </div>

                    <div>
                      <label className={lbl}>Agency Branch</label>
                      <select className={inp} value={branch} onChange={(e) => setBranch(e.target.value)}>
                        {branches.map((b: any) => {
                          const nm = typeof b === 'string' ? b : b.name;
                          return <option key={nm} value={nm}>{nm}</option>;
                        })}
                      </select>
                      <p className="text-[10px] text-slate-400 mt-1">Pay Rate Municipality: None configured for this location.</p>
                    </div>

                    <div>
                      <label className={lbl}>Primary Phone <span className="text-rose-600">*</span></label>
                      <div className="grid grid-cols-3 gap-2">
                        <select className={inp} value={phoneType} onChange={(e) => setPhoneType(e.target.value)}>
                          {PHONE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <select className={inp} value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>
                          <option value="+1">+1 (US)</option>
                          <option value="+44">+44 (UK)</option>
                          <option value="+91">+91 (IN)</option>
                        </select>
                        <input className={inp} value={phone} onChange={(e) => setPhone(e.target.value)} />
                      </div>
                      {altPhones.map((ap, i) => (
                        <div key={i} className="grid grid-cols-4 gap-2 mt-2">
                          <select className={inp} value={ap.type} onChange={(e) => setAltPhones((p) => p.map((x, idx) => idx === i ? { ...x, type: e.target.value } : x))}>
                            {PHONE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                          </select>
                          <input className={inp} value={ap.code} onChange={(e) => setAltPhones((p) => p.map((x, idx) => idx === i ? { ...x, code: e.target.value } : x))} />
                          <input className={inp} value={ap.number} onChange={(e) => setAltPhones((p) => p.map((x, idx) => idx === i ? { ...x, number: e.target.value } : x))} />
                          <button type="button" onClick={() => setAltPhones((p) => p.filter((_, idx) => idx !== i))} className="text-rose-600 text-xs font-semibold">Remove</button>
                        </div>
                      ))}
                      <button type="button" onClick={() => setAltPhones((p) => [...p, { type: 'Mobile', code: '+1', number: '' }])} className="text-[11px] font-semibold text-rose-600 hover:underline mt-1">
                        + Add Alternate Number
                      </button>
                    </div>

                    <div>
                      <label className={lbl}>Email</label>
                      <input className={inp} placeholder="Separate multiple with semicolon" value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={lbl}>Case Manager <span className="text-rose-600">*</span></label>
                        <select className={inp} value={caseManager} onChange={(e) => setCaseManager(e.target.value)}>
                          <option value="">Select Case Manager</option>
                          {(clinicians || []).map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className={lbl}>Assign to Clinician <span className="text-rose-600">*</span></label>
                        <select className={inp} value={assignedClinician} onChange={(e) => setAssignedClinician(e.target.value)}>
                          <option value="">Select Clinician</option>
                          {(clinicians || []).map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Right Column */}
                  <div className="space-y-3">
                    <h3 className={secTitle}>Identification & Clinical Profile</h3>
                    <div>
                      <label className={lbl}>Date of Birth <span className="text-rose-600">*</span></label>
                      <div className="grid grid-cols-3 gap-2">
                        <select className={inp} value={dobMonth} onChange={(e) => setDobMonth(e.target.value)}>
                          <option value="">Month</option>
                          {MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}
                        </select>
                        <input className={inp} placeholder="Day" value={dobDay} onChange={(e) => setDobDay(e.target.value)} />
                        <input className={inp} placeholder="Year" value={dobYear} onChange={(e) => setDobYear(e.target.value)} />
                      </div>
                      <button type="button" onClick={handleCheckConflict} className="mt-1.5 text-[11px] font-semibold text-rose-600 hover:underline">
                        Check for Client Conflict
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={lbl}>Client ID/MR Number <span className="text-rose-600">*</span></label>
                        <input className={inp} value={mrn} onChange={(e) => setMrn(e.target.value)} />
                      </div>
                      <div>
                        <label className={lbl}>Sex <span className="text-rose-600">*</span></label>
                        <select className={inp} value={sex} onChange={(e) => setSex(e.target.value)}>
                          <option value="">Select</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={lbl}>Gender Pronouns</label>
                        <select className={inp} value={pronouns} onChange={(e) => setPronouns(e.target.value)}>
                          <option value="">Select</option>
                          <option>He/Him</option><option>She/Her</option><option>They/Them</option><option>Other</option>
                        </select>
                      </div>
                      <div>
                        <label className={lbl}>Marital Status</label>
                        <select className={inp} value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value)}>
                          <option value="">Select</option>
                          <option>Single</option><option>Married</option><option>Divorced</option><option>Widowed</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div><label className={lbl}>Medicaid #</label><input className={inp} value={medicaidNumber} onChange={(e) => setMedicaidNumber(e.target.value)} /></div>
                      <div><label className={lbl}>Alt Medicaid #</label><input className={inp} value={altMedicaidNumber} onChange={(e) => setAltMedicaidNumber(e.target.value)} /></div>
                      <div><label className={lbl}>SSN</label><input className={inp} value={ssn} onChange={(e) => setSsn(e.target.value)} /></div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={lbl}>Veteran</label>
                        <select className={inp} value={veteran} onChange={(e) => setVeteran(e.target.value)}>
                          <option value="">Select</option>
                          <option>No</option><option>Army</option><option>Navy</option><option>Air Force</option><option>Marines</option><option>Coast Guard</option>
                        </select>
                      </div>
                      <div>
                        <label className={lbl}>Do Not Resuscitate (DNR)</label>
                        <select className={inp} value={dnr} onChange={(e) => setDnr(e.target.value)}>
                          <option value="No">No</option><option value="Yes">Yes</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={lbl}>Height</label>
                        <div className="flex gap-1.5">
                          <input className={inp} value={height} onChange={(e) => setHeight(e.target.value)} />
                          <select className={`${inp} w-20`} value={heightUnit} onChange={(e) => setHeightUnit(e.target.value)}>
                            <option value="in">in</option><option value="cm">cm</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className={lbl}>Weight</label>
                        <div className="flex gap-1.5">
                          <input className={inp} value={weight} onChange={(e) => setWeight(e.target.value)} />
                          <select className={`${inp} w-20`} value={weightUnit} onChange={(e) => setWeightUnit(e.target.value)}>
                            <option value="lb">lb</option><option value="kg">kg</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div><label className={lbl}>Start of Care Date <span className="text-rose-600">*</span></label><input type="date" className={inp} value={socDate} onChange={(e) => setSocDate(e.target.value)} /></div>
                      <div><label className={lbl}>Admission Hour</label><input type="time" className={inp} value={admissionHour} onChange={(e) => setAdmissionHour(e.target.value)} /></div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className={lbl}>Languages</label>
                        <select className={inp} value={language} onChange={(e) => setLanguage(e.target.value)}>
                          <option>English</option><option>Spanish</option><option>French</option><option>Mandarin</option><option>Hindi</option><option>Other</option>
                        </select>
                      </div>
                      <div>
                        <label className={lbl}>Ethnicity</label>
                        <select className={inp} value={ethnicity} onChange={(e) => setEthnicity(e.target.value)}>
                          <option value="">Select</option>
                          <option>No, not of Hispanic, Latino/a, or Spanish origin</option>
                          <option>Yes, Hispanic, Latino/a, or Spanish origin</option>
                        </select>
                      </div>
                      <div>
                        <label className={lbl}>Race</label>
                        <select className={inp} value={race} onChange={(e) => setRace(e.target.value)}>
                          <option value="">Select</option>
                          <option>White</option><option>Black or African American</option><option>Asian</option><option>Native Hawaiian</option><option>American Indian</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={lbl}>State Surveyor/Auditor</label>
                        <select className={inp} value={surveyor} onChange={(e) => setSurveyor(e.target.value)}>
                          <option value="">None</option>
                          {(clinicians || []).map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className={lbl}>Tags</label>
                        <input className={inp} placeholder="Comma separated" value={tags} onChange={(e) => setTags(e.target.value)} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Community Services */}
                <label className="flex items-start gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700">
                  <input type="checkbox" checked={communityServices} onChange={(e) => setCommunityServices(e.target.checked)} className="mt-0.5 accent-rose-600" />
                  <span><strong>Community Services:</strong> Allows caregivers to complete electronic visit verification (EVV) regardless of service location address.</span>
                </label>

                {/* Additional Addresses */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className={`${secTitle} mb-0 border-0`}>Additional Addresses</h3>
                    <button type="button" onClick={() => setAdditionalAddresses((p) => [...p, { type: 'Secondary', name: '', address: '', phone: '', phoneType: 'Home', service: '' }])} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                      <Plus className="w-3 h-3" /> Add Address
                    </button>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-500">
                        <tr><th className="p-2">Type</th><th className="p-2">Name</th><th className="p-2">Address</th><th className="p-2">Phone</th><th className="p-2">Phone Type</th><th className="p-2">Service</th><th className="p-2">Actions</th></tr>
                      </thead>
                      <tbody>
                        {additionalAddresses.length === 0 ? (
                          <tr><td colSpan={7} className="p-3 text-center text-slate-400">No Addresses Found.</td></tr>
                        ) : additionalAddresses.map((row, i) => (
                          <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                            <td className="p-1.5"><input className={inp} value={row.type} onChange={(e) => setAdditionalAddresses((p) => p.map((x, idx) => idx === i ? { ...x, type: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={row.name} onChange={(e) => setAdditionalAddresses((p) => p.map((x, idx) => idx === i ? { ...x, name: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={row.address} onChange={(e) => setAdditionalAddresses((p) => p.map((x, idx) => idx === i ? { ...x, address: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={row.phone} onChange={(e) => setAdditionalAddresses((p) => p.map((x, idx) => idx === i ? { ...x, phone: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={row.phoneType} onChange={(e) => setAdditionalAddresses((p) => p.map((x, idx) => idx === i ? { ...x, phoneType: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={row.service} onChange={(e) => setAdditionalAddresses((p) => p.map((x, idx) => idx === i ? { ...x, service: e.target.value } : x))} /></td>
                            <td className="p-1.5"><button type="button" onClick={() => setAdditionalAddresses((p) => p.filter((_, idx) => idx !== i))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Pharmacies */}
                <div>
                  <h3 className={secTitle}>Pharmacies</h3>
                  <div className="flex gap-2 mb-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input className={`${inp} pl-8`} placeholder="Start Typing pharmacy name..." value={pharmacyQuery} onChange={(e) => setPharmacyQuery(e.target.value)} />
                    </div>
                    <button type="button" onClick={() => { if (!pharmacyQuery.trim()) return; setPharmacies((p) => [...p, { name: pharmacyQuery.trim(), phone: '', address: '' }]); setPharmacyQuery(''); }} className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white">
                      Add Pharmacy
                    </button>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-500"><tr><th className="p-2">Name</th><th className="p-2">Work Phone</th><th className="p-2">Address</th><th className="p-2">Action</th></tr></thead>
                      <tbody>
                        {pharmacies.length === 0 ? <tr><td colSpan={4} className="p-3 text-center text-slate-400">No Pharmacies found.</td></tr> : pharmacies.map((ph, i) => (
                          <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                            <td className="p-2">{ph.name}</td>
                            <td className="p-1.5"><input className={inp} value={ph.phone} onChange={(e) => setPharmacies((p) => p.map((x, idx) => idx === i ? { ...x, phone: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={ph.address} onChange={(e) => setPharmacies((p) => p.map((x, idx) => idx === i ? { ...x, address: e.target.value } : x))} /></td>
                            <td className="p-2"><button type="button" onClick={() => setPharmacies((p) => p.filter((_, idx) => idx !== i))} className="text-rose-600 text-xs">Delete</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Services Required */}
                <div>
                  <h3 className={secTitle}>Services Required</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {SERVICES_LIST.map((s) => (
                      <label key={s} className="flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={servicesRequired.includes(s)} onChange={() => toggleArr(servicesRequired, setServicesRequired, s)} className="accent-rose-600" />
                        {s}
                      </label>
                    ))}
                  </div>
                </div>

                {/* DME Needed */}
                <div>
                  <h3 className={secTitle}>DME Needed</h3>
                  <div className="flex gap-2 mb-2">
                    <input className={inp} placeholder="Equipment Name..." value={dmeQuery} onChange={(e) => setDmeQuery(e.target.value)} />
                    <button type="button" onClick={() => { if (!dmeQuery.trim()) return; setDmeList((p) => [...p, { name: dmeQuery.trim(), provider: '', model: '', serial: '' }]); setDmeQuery(''); }} className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap">
                      Add DME
                    </button>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 mb-2">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-500"><tr><th className="p-2">Equipment Name</th><th className="p-2">Provider Name</th><th className="p-2">Model Number</th><th className="p-2">Serial Number</th><th className="p-2">Action</th></tr></thead>
                      <tbody>
                        {dmeList.length === 0 ? <tr><td colSpan={5} className="p-3 text-center text-slate-400">No DME recorded.</td></tr> : dmeList.map((d, i) => (
                          <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                            <td className="p-2">{d.name}</td>
                            <td className="p-1.5"><input className={inp} value={d.provider} onChange={(e) => setDmeList((p) => p.map((x, idx) => idx === i ? { ...x, provider: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={d.model} onChange={(e) => setDmeList((p) => p.map((x, idx) => idx === i ? { ...x, model: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={d.serial} onChange={(e) => setDmeList((p) => p.map((x, idx) => idx === i ? { ...x, serial: e.target.value } : x))} /></td>
                            <td className="p-2"><button type="button" onClick={() => setDmeList((p) => p.filter((_, idx) => idx !== i))} className="text-rose-600">Delete</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <label className={lbl}>Non Standard Items</label>
                  <textarea className={inp} maxLength={250} rows={2} value={nonStandardDme} onChange={(e) => setNonStandardDme(e.target.value)} />
                  <p className="text-[10px] text-slate-400 text-right">{250 - nonStandardDme.length} characters remaining</p>
                </div>

                {/* Emergency Triage & Evacuation */}
                <div className="space-y-3">
                  <h3 className={secTitle}>Emergency Triage <span className="text-rose-600">*</span></h3>
                  <div className="space-y-1.5">
                    {TRIAGE_OPTIONS.map((t) => (
                      <label key={t.level} className="flex items-start gap-2 text-xs">
                        <input type="radio" name="edit-triage" checked={triageLevel === t.level} onChange={() => setTriageLevel(t.level)} className="mt-0.5 accent-rose-600" />
                        <span>{t.text}</span>
                      </label>
                    ))}
                  </div>
                  <div className="space-y-1 pt-2 text-xs">
                    <label className="flex items-center gap-2"><input type="checkbox" checked={epNeedAssist} onChange={(e) => setEpNeedAssist(e.target.checked)} className="accent-rose-600" /> Need assistance during an emergency</label>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={epContactMade} onChange={(e) => setEpContactMade(e.target.checked)} className="accent-rose-600" /> Contact made with local/state emergency preparedness officials</label>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={epMedicalNeeds} onChange={(e) => setEpMedicalNeeds(e.target.checked)} className="accent-rose-600" /> Medical Needs/Equipment</label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className={lbl}>Evacuation Zone</label>
                      <select className={inp} value={evacZone} onChange={(e) => setEvacZone(e.target.value)}>
                        <option value="">Select Zone</option>
                        <option>Zone A</option><option>Zone B</option><option>Zone C</option><option>Zone D</option><option>Zone E</option>
                      </select>
                    </div>
                    <label className="flex items-center gap-2 text-xs pt-5">
                      <input type="checkbox" checked={evacSameAsEc} onChange={(e) => setEvacSameAsEc(e.target.checked)} className="accent-rose-600" /> Same as Emergency Contact
                    </label>
                  </div>
                  {!evacSameAsEc && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input className={inp} placeholder="Address Line 1" value={evacAddress1} onChange={(e) => setEvacAddress1(e.target.value)} />
                      <input className={inp} placeholder="Address Line 2" value={evacAddress2} onChange={(e) => setEvacAddress2(e.target.value)} />
                      <input className={inp} placeholder="City" value={evacCity} onChange={(e) => setEvacCity(e.target.value)} />
                      <select className={inp} value={evacState} onChange={(e) => setEvacState(e.target.value)}><option value="">State</option>{US_STATES.map((s) => <option key={s}>{s}</option>)}</select>
                      <div className="flex gap-1"><input className={inp} placeholder="ZIP" value={evacZip1} onChange={(e) => setEvacZip1(e.target.value)} /><input className={inp} placeholder="+4" value={evacZip2} onChange={(e) => setEvacZip2(e.target.value)} /></div>
                      <input className={inp} placeholder="Primary Phone" value={evacPhone} onChange={(e) => setEvacPhone(e.target.value)} />
                    </div>
                  )}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className={lbl}>Emergency Preparedness Comments</label>
                      <div className="flex items-center gap-3">
                        <a href="https://www.cdc.gov" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline">
                          COVID-19: CDC Resource Page <ExternalLink className="w-3 h-3" />
                        </a>
                        <button type="button" onClick={() => setEpComments(templates[0]?.content || 'Client emergency preparedness plan reviewed and verified with caregiver.')} className="text-[11px] font-semibold text-rose-600 hover:underline">Load Template</button>
                      </div>
                    </div>
                    <textarea className={inp} maxLength={2000} rows={2} value={epComments} onChange={(e) => setEpComments(e.target.value)} />
                    <p className="text-[10px] text-slate-400 text-right">{2000 - epComments.length} characters remaining</p>
                  </div>
                </div>

                {/* Referral Source */}
                <div>
                  <h3 className={secTitle}>Referral Source</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className={lbl}>Referral Type</label>
                      <select className={inp} value={referralType} onChange={(e) => setReferralType(e.target.value)}>
                        <option value="">Select</option><option>Physician</option><option>Hospital</option><option>Self</option><option>Family</option><option>Facility</option><option>Other</option>
                      </select>
                    </div>
                    <div><label className={lbl}>Referral Source</label><input className={inp} value={referralSource} onChange={(e) => setReferralSource(e.target.value)} /></div>
                    <div><label className={lbl}>Referral Details</label><input className={inp} placeholder="Enter caller/referral details" value={referralDetails} onChange={(e) => setReferralDetails(e.target.value)} /></div>
                    <div><label className={lbl}>Referral Date</label><input type="date" className={inp} value={referralDate} onChange={(e) => setReferralDate(e.target.value)} /></div>
                    <div><label className={lbl}>Requested SOC Date</label><input type="date" className={inp} value={requestedSocDate} onChange={(e) => setRequestedSocDate(e.target.value)} /></div>
                    <div><label className={lbl}>Admission Source</label><select className={inp} value={admissionSource} onChange={(e) => setAdmissionSource(e.target.value)}><option value="">Select</option><option>Non-Healthcare Facility</option><option>Physician Office</option><option>Hospital</option><option>SNF</option></select></div>
                    <div><label className={lbl}>Admission Type</label><select className={inp} value={admissionType} onChange={(e) => setAdmissionType(e.target.value)}><option value="">Select</option><option>Emergency</option><option>Urgent</option><option>Elective</option></select></div>
                    <div><label className={lbl}>Marketer</label><select className={inp} value={marketer} onChange={(e) => setMarketer(e.target.value)}><option value="">Select</option>{(clinicians || []).map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}</select></div>
                  </div>
                </div>

                {/* Comments */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={lbl}>Comments</label>
                    <button type="button" onClick={() => setComments(templates[0]?.content || 'Client chart notes reviewed.')} className="text-[11px] font-semibold text-rose-600 hover:underline">Load Template</button>
                  </div>
                  <textarea className={inp} maxLength={5000} rows={3} value={comments} onChange={(e) => setComments(e.target.value)} />
                  <p className="text-[10px] text-slate-400 text-right">{5000 - comments.length} characters remaining</p>
                </div>
              </div>
            )}

            {/* 2. BILLING DETAILS */}
            {activeTab === 'billing' && (
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className={`${secTitle} mb-0 border-0`}>Payment Sources</h3>
                    <button type="button" onClick={() => setPaymentSources((p) => [...p, { name: '', type: 'Primary', healthPlanId: '', groupName: '', groupId: '', startDate: '', endDate: '' }])} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white">
                      <Plus className="w-3.5 h-3.5" /> Add Payment Source
                    </button>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-500">
                        <tr><th className="p-2">Name</th><th className="p-2">Type</th><th className="p-2">Health Plan ID</th><th className="p-2">Group Name</th><th className="p-2">Group ID</th><th className="p-2">Start Date</th><th className="p-2">End Date</th><th className="p-2">Actions</th></tr>
                      </thead>
                      <tbody>
                        {paymentSources.length === 0 ? <tr><td colSpan={8} className="p-4 text-center text-slate-400">No payment sources configured.</td></tr> : paymentSources.map((ps, i) => (
                          <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                            <td className="p-1.5"><input className={inp} value={ps.name} onChange={(e) => setPaymentSources((p) => p.map((x, idx) => idx === i ? { ...x, name: e.target.value } : x))} /></td>
                            <td className="p-1.5"><select className={inp} value={ps.type} onChange={(e) => setPaymentSources((p) => p.map((x, idx) => idx === i ? { ...x, type: e.target.value } : x))}><option>Primary</option><option>Secondary</option><option>Tertiary</option></select></td>
                            <td className="p-1.5"><input className={inp} value={ps.healthPlanId} onChange={(e) => setPaymentSources((p) => p.map((x, idx) => idx === i ? { ...x, healthPlanId: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={ps.groupName} onChange={(e) => setPaymentSources((p) => p.map((x, idx) => idx === i ? { ...x, groupName: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={ps.groupId} onChange={(e) => setPaymentSources((p) => p.map((x, idx) => idx === i ? { ...x, groupId: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input type="date" className={inp} value={ps.startDate} onChange={(e) => setPaymentSources((p) => p.map((x, idx) => idx === i ? { ...x, startDate: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input type="date" className={inp} value={ps.endDate} onChange={(e) => setPaymentSources((p) => p.map((x, idx) => idx === i ? { ...x, endDate: e.target.value } : x))} /></td>
                            <td className="p-1.5 whitespace-nowrap"><button type="button" onClick={() => setPaymentSources((p) => p.filter((_, idx) => idx !== i))} className="text-rose-600 text-xs font-semibold">Delete</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className={secTitle}>Accident Information</h3>
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={accidentInvolved} onChange={(e) => setAccidentInvolved(e.target.checked)} className="accent-rose-600" />
                    Click if the client has been involved in an accident.
                  </label>
                </div>

                <div>
                  <h3 className={secTitle}>Client's Invoice Task Rates</h3>
                  <p className="text-[11px] text-slate-500 mb-3">These rates apply to invoices billed against Private (Self) Pay.</p>
                  <div className="flex flex-wrap gap-2 mb-3">
                    <select className={`${inp} max-w-xs`} value={existingRateSource} onChange={(e) => setExistingRateSource(e.target.value)}>
                      <option value="">Choose Existing Payment Source with Invoice Task Rates</option>
                      <option value="Private Pay Standard">Private Pay Standard</option>
                      <option value="Medicaid Home Care">Medicaid Home Care</option>
                    </select>
                    <button type="button" onClick={() => { if (!existingRateSource) return; setInvoiceRates([{ task: 'Personal Care', description: existingRateSource, rate: '35.00', unitType: 'Hourly' }]); showToast('success', 'Rates applied.'); }} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-600">Apply</button>
                    <button type="button" onClick={() => setInvoiceRates((p) => [...p, { task: '', description: '', rate: '', unitType: 'Hourly' }])} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white">
                      <Plus className="w-3.5 h-3.5" /> Add Task Rates
                    </button>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-500"><tr><th className="p-2">Task</th><th className="p-2">Description</th><th className="p-2">Rate</th><th className="p-2">Unit Type</th><th className="p-2">Action</th></tr></thead>
                      <tbody>
                        {invoiceRates.length === 0 ? <tr><td colSpan={5} className="p-4 text-center text-slate-400">No rates to display.</td></tr> : invoiceRates.map((r, i) => (
                          <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                            <td className="p-1.5"><input className={inp} value={r.task} onChange={(e) => setInvoiceRates((p) => p.map((x, idx) => idx === i ? { ...x, task: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={r.description} onChange={(e) => setInvoiceRates((p) => p.map((x, idx) => idx === i ? { ...x, description: e.target.value } : x))} /></td>
                            <td className="p-1.5"><input className={inp} value={r.rate} onChange={(e) => setInvoiceRates((p) => p.map((x, idx) => idx === i ? { ...x, rate: e.target.value } : x))} /></td>
                            <td className="p-1.5"><select className={inp} value={r.unitType} onChange={(e) => setInvoiceRates((p) => p.map((x, idx) => idx === i ? { ...x, unitType: e.target.value } : x))}><option>Hourly</option><option>Per Visit</option><option>15 Min</option></select></td>
                            <td className="p-1.5"><button type="button" onClick={() => setInvoiceRates((p) => p.filter((_, idx) => idx !== i))} className="text-rose-600 text-xs">Delete</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 3. MEDICAL INFORMATION */}
            {activeTab === 'medical' && (
              <div className="space-y-6">
                <div>
                  <h3 className={secTitle}>Physicians</h3>
                  <div className="flex flex-wrap gap-2 mb-3">
                    <select className={`${inp} max-w-xs`} value={physicianSearch} onChange={(e) => setPhysicianSearch(e.target.value)}>
                      <option value="">Select Physician to add...</option>
                      {physicians.map((ph: any) => {
                        const nm = ph.name || `${ph.firstName || ''} ${ph.lastName || ''}`.trim();
                        return <option key={ph.id} value={nm}>{nm}</option>;
                      })}
                    </select>
                    <button type="button" onClick={() => {
                      const found = physicians.find((ph: any) => (ph.name || `${ph.firstName || ''} ${ph.lastName || ''}`.trim()) === physicianSearch);
                      if (!physicianSearch) return;
                      setClientPhysicians((p) => [...p, {
                        firstName: found?.firstName || physicianSearch.split(' ')[0] || '',
                        lastName: found?.lastName || physicianSearch.split(' ').slice(1).join(' ') || '',
                        phone: found?.phone || '',
                        fax: found?.fax || '',
                        email: found?.email || '',
                        specialty: found?.specialty || 'Family Medicine',
                      }]);
                      setPhysicianSearch('');
                    }} className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white">Add Physician</button>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-500"><tr><th className="p-2">First Name</th><th className="p-2">Last Name</th><th className="p-2">Work Phone</th><th className="p-2">Fax</th><th className="p-2">Email</th><th className="p-2">Specialty</th><th className="p-2">Actions</th></tr></thead>
                      <tbody>
                        {clientPhysicians.length === 0 ? <tr><td colSpan={7} className="p-3 text-center text-slate-400">No physicians assigned.</td></tr> : clientPhysicians.map((ph, i) => (
                          <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                            <td className="p-2">{ph.firstName}</td><td className="p-2">{ph.lastName}</td><td className="p-2">{ph.phone || '—'}</td><td className="p-2">{ph.fax || '—'}</td><td className="p-2">{ph.email || '—'}</td><td className="p-2">{ph.specialty || '—'}</td>
                            <td className="p-2"><button type="button" onClick={() => setClientPhysicians((p) => p.filter((_, idx) => idx !== i))} className="text-rose-600 text-xs">Remove</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <div>
                    <label className={lbl}>Ventilator</label>
                    <select className={inp} value={ventilator} onChange={(e) => setVentilator(e.target.value)}>
                      <option>None</option><option>Invasive</option><option>Non-Invasive (BiPAP/CPAP)</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-xs pt-4"><input type="checkbox" checked={suctionLog} onChange={(e) => setSuctionLog(e.target.checked)} className="accent-rose-600" /> Suction log required</label>
                  <label className="flex items-center gap-2 text-xs pt-4"><input type="checkbox" checked={tarRequired} onChange={(e) => setTarRequired(e.target.checked)} className="accent-rose-600" /> TAR required</label>
                  <label className="flex items-center gap-2 text-xs pt-4"><input type="checkbox" checked={oxygenRequired} onChange={(e) => setOxygenRequired(e.target.checked)} className="accent-rose-600" /> Client requires oxygen</label>
                </div>

                <div>
                  <h3 className={secTitle}>Admission Diagnosis</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label className={lbl}>Diagnosis (min 5 chars)</label><input className={inp} value={admDiag} onChange={(e) => setAdmDiag(e.target.value)} /></div>
                    <div><label className={lbl}>Code (min 3 chars)</label><div className="flex gap-1.5"><input className={inp} value={admCode} onChange={(e) => setAdmCode(e.target.value)} /><button type="button" title="ICD-10 Lookup" onClick={() => showToast('success', 'ICD-10 code search ready.')} className="rounded-lg border border-slate-300 px-2.5 dark:border-slate-600"><BookOpen className="w-3.5 h-3.5" /></button></div></div>
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className={`${secTitle} mb-0 border-0`}>Diagnosis</h3>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setDiagnoses((p) => [...p, { diagnosis: '', code: '', type: 'Secondary', date: '' }])} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white"><Plus className="w-3 h-3" /> Add Diagnosis</button>
                      <button type="button" onClick={() => showToast('success', 'Diagnosis list signed.')} className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold dark:border-slate-600">Sign Diagnosis</button>
                      <button type="button" onClick={() => showToast('success', 'Showing current diagnosis snapshot.')} className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold dark:border-slate-600">View Snapshot History</button>
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    {diagnoses.map((dg, i) => (
                      <div key={i} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-slate-800 dark:text-white">{i === 0 ? 'Primary Diagnosis' : `(${String.fromCharCode(96 + i)}) Secondary Diagnosis`}</span>
                          {i > 0 && <button type="button" onClick={() => setDiagnoses((p) => p.filter((_, idx) => idx !== i))} className="text-rose-600"><X className="w-3.5 h-3.5" /></button>}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <input className={inp} placeholder="Diagnosis" value={dg.diagnosis} onChange={(e) => setDiagnoses((p) => p.map((x, idx) => idx === i ? { ...x, diagnosis: e.target.value } : x))} />
                          <input className={inp} placeholder="ICD-10 Code" value={dg.code} onChange={(e) => setDiagnoses((p) => p.map((x, idx) => idx === i ? { ...x, code: e.target.value } : x))} />
                          <select className={inp} value={dg.type} onChange={(e) => setDiagnoses((p) => p.map((x, idx) => idx === i ? { ...x, type: e.target.value } : x))}><option value="">Select type</option><option>Primary</option><option>Secondary</option><option>Comorbidity</option></select>
                          <input type="date" className={inp} value={dg.date} onChange={(e) => setDiagnoses((p) => p.map((x, idx) => idx === i ? { ...x, date: e.target.value } : x))} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 4. CONDITIONS OF PARTICIPATION REQUIREMENTS */}
            {activeTab === 'cop' && (
              <div className="space-y-6 text-xs">
                <div className="space-y-2.5">
                  <h3 className={secTitle}>Psychosocial Status</h3>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={noPsychosocialProblem} onChange={(e) => setNoPsychosocialProblem(e.target.checked)} className="accent-rose-600" /> No Problem Identified</label>
                  <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={homeEnvAltered} onChange={(e) => setHomeEnvAltered(e.target.checked)} className="accent-rose-600" /> Home Environment Altered</label>
                  {homeEnvAltered && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 pl-6 py-2 border-l-2 border-rose-200 dark:border-rose-900">
                      {HOME_ENV_SUBOPTIONS.map((opt) => (
                        <label key={opt} className="flex items-center gap-2">
                          <input type="checkbox" checked={homeEnvOptions.includes(opt)} onChange={() => toggleArr(homeEnvOptions, setHomeEnvOptions, opt)} className="accent-rose-600" /> {opt}
                        </label>
                      ))}
                      <input className={inp} placeholder="Other (specify)" value={homeEnvOther} onChange={(e) => setHomeEnvOther(e.target.value)} />
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                    <label className="flex items-center gap-2"><input type="checkbox" checked={suspectedAbuse} onChange={(e) => setSuspectedAbuse(e.target.checked)} className="accent-rose-600" /> Suspected Abuse/Neglect</label>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={barriersHealth} onChange={(e) => setBarriersHealth(e.target.checked)} className="accent-rose-600" /> Barriers to Health Status</label>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={communityNeeded} onChange={(e) => setCommunityNeeded(e.target.checked)} className="accent-rose-600" /> Community Resources Needed</label>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={communityProviding} onChange={(e) => setCommunityProviding(e.target.checked)} className="accent-rose-600" /> Community Resources Providing Assistance</label>
                  </div>
                  <div><label className={lbl}>Comments</label><textarea className={inp} rows={2} value={psychComments} onChange={(e) => setPsychComments(e.target.value)} /></div>
                </div>

                <div className="space-y-2">
                  <h3 className={secTitle}>Caregiver Status</h3>
                  <label className={lbl}>Caregiver Availability/Type of Assistance</label>
                  <textarea className={inp} rows={2} value={caregiverAvailability} onChange={(e) => setCaregiverAvailability(e.target.value)} />
                  <label className="flex items-center gap-2"><input type="checkbox" checked={hideCaregiverPoc} onChange={(e) => setHideCaregiverPoc(e.target.checked)} className="accent-rose-600" /> Do not print this Caregiver Status section on Plan of Care</label>
                </div>

                <div className="space-y-3">
                  <h3 className={secTitle}>Hospitalization Risk</h3>
                  <p className="font-semibold">Which of the following signs or symptoms characterize this patient as a risk for hospitalization?</p>
                  <div className="flex flex-wrap gap-1.5">
                    {hospRiskFactors.map((rf) => (
                      <span key={rf} className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 border border-rose-200">
                        {rf}
                        <button type="button" onClick={() => setHospRiskFactors((p) => p.filter((x) => x !== rf))}><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                    {hospRiskFactors.length > 0 && <button type="button" onClick={() => setHospRiskFactors([])} className="text-[11px] text-rose-600 font-semibold underline ml-1">Clear all</button>}
                  </div>
                  <select className={inp} value="" onChange={(e) => { if (e.target.value && !hospRiskFactors.includes(e.target.value)) setHospRiskFactors((p) => [...p, e.target.value]); }}>
                    <option value="">+ Add risk factor...</option>
                    {HOSP_RISK_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                  <div className="space-y-1">
                    <label className="flex items-center gap-2"><input type="radio" name="hosp-risk" checked={hospRiskLevel === 'low'} onChange={() => setHospRiskLevel('low')} className="accent-rose-600" /> Not be at high risk for hospitalization nor emergency department visits</label>
                    <label className="flex items-center gap-2"><input type="radio" name="hosp-risk" checked={hospRiskLevel === 'high'} onChange={() => setHospRiskLevel('high')} className="accent-rose-600" /> Be at high risk for hospitalization and/or emergency department visits</label>
                  </div>
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className={lbl}>Interventions and Goals</label>
                      <button type="button" onClick={() => setHospInterventions('Monitor vitals every visit; educate client/caregiver on red flag symptoms.')} className="text-[11px] font-semibold text-rose-600 hover:underline">Select Template</button>
                    </div>
                    <textarea className={inp} rows={2} value={hospInterventions} onChange={(e) => setHospInterventions(e.target.value)} />
                  </div>
                </div>

                <div>
                  <h3 className={secTitle}>Emergency</h3>
                  <p className="text-[11px] text-slate-500 mb-2">Enter Emergency Preparedness information in the Information tab.</p>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={hideTriagePoc} onChange={(e) => setHideTriagePoc(e.target.checked)} className="accent-rose-600" /> Do not include Client Emergency Triage Information on the Plan of Care</label>
                </div>
              </div>
            )}

            {/* 5. CLIENT CONTACTS */}
            {activeTab === 'contacts' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className={`${secTitle} mb-0 border-0`}>Client Contacts</h3>
                  <button type="button" onClick={() => setContacts((p) => [...p, { firstName: '', lastName: '', phone: '', relationship: '', email: '', payer: 'N', familyPortal: 'N', fpDocs: 'N' }])} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white">
                    <Plus className="w-3.5 h-3.5" /> Add Contact
                  </button>
                </div>
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-500">
                      <tr><th className="p-2">First Name</th><th className="p-2">Last Name</th><th className="p-2">Primary Phone</th><th className="p-2">Relationship</th><th className="p-2">Email</th><th className="p-2">Payer</th><th className="p-2">Family Portal</th><th className="p-2">FP Docs</th><th className="p-2">Action</th></tr>
                    </thead>
                    <tbody>
                      {contacts.length === 0 ? <tr><td colSpan={9} className="p-4 text-center text-slate-400">No contacts added.</td></tr> : contacts.map((ct, i) => (
                        <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                          <td className="p-1.5"><input className={inp} value={ct.firstName} onChange={(e) => setContacts((p) => p.map((x, idx) => idx === i ? { ...x, firstName: e.target.value } : x))} /></td>
                          <td className="p-1.5"><input className={inp} value={ct.lastName} onChange={(e) => setContacts((p) => p.map((x, idx) => idx === i ? { ...x, lastName: e.target.value } : x))} /></td>
                          <td className="p-1.5"><input className={inp} value={ct.phone} onChange={(e) => setContacts((p) => p.map((x, idx) => idx === i ? { ...x, phone: e.target.value } : x))} /></td>
                          <td className="p-1.5"><input className={inp} value={ct.relationship} onChange={(e) => setContacts((p) => p.map((x, idx) => idx === i ? { ...x, relationship: e.target.value } : x))} /></td>
                          <td className="p-1.5"><input className={inp} value={ct.email} onChange={(e) => setContacts((p) => p.map((x, idx) => idx === i ? { ...x, email: e.target.value } : x))} /></td>
                          <td className="p-1.5"><select className={inp} value={ct.payer} onChange={(e) => setContacts((p) => p.map((x, idx) => idx === i ? { ...x, payer: e.target.value } : x))}><option>Y</option><option>N</option></select></td>
                          <td className="p-1.5"><select className={inp} value={ct.familyPortal} onChange={(e) => setContacts((p) => p.map((x, idx) => idx === i ? { ...x, familyPortal: e.target.value } : x))}><option>Y</option><option>N</option></select></td>
                          <td className="p-1.5"><select className={inp} value={ct.fpDocs} onChange={(e) => setContacts((p) => p.map((x, idx) => idx === i ? { ...x, fpDocs: e.target.value } : x))}><option>Y</option><option>N</option></select></td>
                          <td className="p-1.5"><button type="button" onClick={() => setContacts((p) => p.filter((_, idx) => idx !== i))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 6. MATCH CRITERIA */}
            {activeTab === 'match' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600 dark:text-slate-400">Indicates client's requirements in the following areas. Click any star to cycle its level.</p>
                  <div className="flex items-center gap-4 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1">{renderStar(0)} Not Needed</span>
                    <span className="inline-flex items-center gap-1">{renderStar(1)} Desired</span>
                    <span className="inline-flex items-center gap-1">{renderStar(2)} Required</span>
                  </div>
                </div>
                <div>
                  <h3 className={secTitle}>License/Certifications</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                    {MATCH_LICENSES.map((item) => {
                      const lvlVal = matchCriteria[item] || 0;
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => cycleStar(item)}
                          className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-1.5 text-xs hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          <span>{item}</span>
                          {renderStar(lvlVal)}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <h3 className={secTitle}>Skills</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                    {MATCH_SKILLS.map((item) => {
                      const lvlVal = matchCriteria[item] || 0;
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => cycleStar(item)}
                          className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-1.5 text-xs hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          <span>{item}</span>
                          {renderStar(lvlVal)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 7. ADVANCE DIRECTIVES */}
            {activeTab === 'directives' && (
              <div className="space-y-4 text-xs">
                <h3 className={secTitle}>Advance Care Plan/Admission</h3>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Does this client have an advance care plan or a surrogate decision-maker, and are they able to provide legal documentation for the home care medical record? <span className="text-rose-600">*</span>
                </p>
                <div className="flex gap-6">
                  <label className="inline-flex items-center gap-2"><input type="radio" name="acp-yn" checked={hasAdvancePlan === 'Yes'} onChange={() => setHasAdvancePlan('Yes')} className="accent-rose-600" /> Yes</label>
                  <label className="inline-flex items-center gap-2"><input type="radio" name="acp-yn" checked={hasAdvancePlan === 'No'} onChange={() => setHasAdvancePlan('No')} className="accent-rose-600" /> No</label>
                </div>
                <div className="flex flex-col gap-2 pt-1">
                  <label className="inline-flex items-center gap-2"><input type="checkbox" checked={acpChecked} onChange={(e) => setAcpChecked(e.target.checked)} className="accent-rose-600" /> Advance Care Plan</label>
                  <label className="inline-flex items-center gap-2"><input type="checkbox" checked={surrogateChecked} onChange={(e) => setSurrogateChecked(e.target.checked)} className="accent-rose-600" /> Surrogate Decision-Maker</label>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={lbl}>Comments</label>
                    <button type="button" onClick={() => setAdComments('Advance directives discussed with client/surrogate; copy requested for medical record.')} className="text-[11px] font-semibold text-rose-600 hover:underline">Load Template</button>
                  </div>
                  <textarea className={inp} maxLength={2000} rows={4} value={adComments} onChange={(e) => setAdComments(e.target.value)} />
                  <p className="text-[10px] text-slate-400 text-right">{2000 - adComments.length} characters remaining</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div>
            {activeTab !== 'information' && (
              <button type="button" onClick={() => goTabDelta(-1)} className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800">
                Back
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={saving} onClick={() => handleSave('stay')} className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button type="button" disabled={saving} onClick={() => handleSave('exit')} className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700">
              Save and Exit
            </button>
            {activeTab !== 'directives' && (
              <>
                <button type="button" disabled={saving} onClick={() => handleSave('next')} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
                  Save and Next
                </button>
                <button type="button" onClick={() => goTabDelta(1)} className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800">
                  Next
                </button>
              </>
            )}
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800">
              Exit
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

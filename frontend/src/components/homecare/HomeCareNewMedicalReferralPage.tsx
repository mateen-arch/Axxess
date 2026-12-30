import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Info,
  Plus,
  FileText,
  X,
  Phone,
  MapPin,
  Activity,
  Stethoscope,
  Wrench,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import { isValidEmail, isValidPhone, isValidZip } from '../../utils/validation';

interface HomeCareNewMedicalReferralPageProps {
  onCancel?: () => void;
  onSuccess?: () => void;
  onNavigate?: (tabId: string) => void;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
import { ALL_COUNTRIES as COUNTRIES, getDialCodeForCountry, getStatesForCountry } from './countryData';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';
const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
];
const PHONE_TYPES = ['Home', 'Mobile', 'Work', 'Facility'];
const GENDER_PRONOUNS = ['He/Him', 'She/Her', 'They/Them', 'Ze/Zim', 'Hu/Hus', 'Other'];
const VETERAN_OPTIONS = [
  'Army', 'Navy', 'Air Force', 'Marines', 'Coast Guard',
  'Reservist or National Guard', 'Merchant Marines', 'Other',
];
const MARITAL_STATUSES = ['Single', 'Married', 'Divorced', 'Widowed', 'Separated', 'Domestic Partner', 'Unknown'];
const REFERRAL_TYPES = [
  'Physician', 'Self', 'Family', 'Friend', 'Power Of Attorney',
  'Community Program', 'Facility', 'Other',
];
const ADMISSION_SOURCES = [
  '(1) Non-Healthcare Facility Point of Origin',
  '(2) Clinic or Physician\'s Office',
  '(4) Transfer From Hospital',
  '(5) Transfer From SNF',
  '(6) Transfer From Another Healthcare Facility',
  '(8) Court/Law Enforcement',
  '(9) Information Not Available',
  '(7) Emergency Room',
];
const ADMISSION_TYPES = [
  '(1) Emergency', '(2) Urgent', '(3) Elective', '(4) Newborn', '(5) Trauma Center', '(9) Information Not Available',
];
const MEDICAL_SERVICES_REQUIRED = [
  'Home Health Aide', 'Medical Social Worker', 'Occupational Therapy',
  'Pediatric Service', 'Physical Therapy', 'Skilled Nurse', 'Speech Therapy', 'Other',
];
const MAX_COMMENT_CHARS = 2000;

export const HomeCareNewMedicalReferralPage: React.FC<HomeCareNewMedicalReferralPageProps> = ({
  onCancel,
  onSuccess,
  onNavigate,
}) => {
  const branches = useAgencyBranches();
  const { patients, referrals, clinicians, organization } = useHealthcare();
  const [templates, setTemplates] = useState<any[]>([]);
  const [physicians, setPhysicians] = useState<any[]>([]);

  useEffect(() => {
    const fn = (api as any).getTemplates;
    if (typeof fn === 'function') {
      fn().then((res: any) => setTemplates(Array.isArray(res) ? res : res?.templates || [])).catch(() => {});
    }
    const pFn = (api as any).getPhysicians;
    if (typeof pFn === 'function') {
      pFn().then((res: any) => setPhysicians(Array.isArray(res) ? res : res?.physicians || [])).catch(() => {});
    }
  }, []);

  // 2. Referral Source
  const [referralType, setReferralType] = useState('');
  const [referralDate, setReferralDate] = useState('');
  const [requestedSocDate, setRequestedSocDate] = useState('');
  const [admissionSource, setAdmissionSource] = useState('');
  const [admissionType, setAdmissionType] = useState('');
  const [marketer, setMarketer] = useState('');

  // 3. Demographics
  const [firstName, setFirstName] = useState('');
  const [middleInitial, setMiddleInitial] = useState('');
  const [lastName, setLastName] = useState('');
  const [dobMonth, setDobMonth] = useState('');
  const [dobDay, setDobDay] = useState('');
  const [dobYear, setDobYear] = useState('');
  const [conflictResult, setConflictResult] = useState<{ status: 'none' | 'found'; message: string } | null>(null);

  const [country, setCountry] = useState('United States');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [postalCode1, setPostalCode1] = useState('');
  const [postalCode2, setPostalCode2] = useState('');
  const [addressValidated, setAddressValidated] = useState<string | null>(null);
  const [agencyBranch, setAgencyBranch] = useState('Standard Home Care');
  const [tags, setTags] = useState('');

  const [primaryPhoneType, setPrimaryPhoneType] = useState('Mobile');
  const [primaryCountryCode, setPrimaryCountryCode] = useState('+1');
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [altPhones, setAltPhones] = useState<{ type: string; code: string; number: string }[]>([]);
  const [emails, setEmails] = useState('');

  const [sex, setSex] = useState('');
  const [pronouns, setPronouns] = useState<string[]>([]);
  const [medicaidNumber, setMedicaidNumber] = useState('');
  const [altMedicaidNumber, setAltMedicaidNumber] = useState('');
  const [ssn, setSsn] = useState('');
  const [veteran, setVeteran] = useState<string[]>([]);
  const [dnr, setDnr] = useState('');
  const [maritalStatus, setMaritalStatus] = useState('');
  const [heightVal, setHeightVal] = useState('');
  const [heightUnit, setHeightUnit] = useState('in');
  const [weightVal, setWeightVal] = useState('');
  const [weightUnit, setWeightUnit] = useState('lbs');

  // 4. Services Required
  const [servicesRequired, setServicesRequired] = useState<string[]>([]);

  // 5. DME Needed
  const [dmeName, setDmeName] = useState('');
  const [dmeOpen, setDmeOpen] = useState(false);
  const [dmeSearch, setDmeSearch] = useState('');
  const [dmeProvider, setDmeProvider] = useState('');
  const [dmeModel, setDmeModel] = useState('');
  const [dmeSerial, setDmeSerial] = useState('');
  const [dmeList, setDmeList] = useState<{ name: string; provider: string; model: string; serial: string }[]>([]);
  const [dmeNonStandard, setDmeNonStandard] = useState('');

  // 6. Physician Information
  const [primaryPhysician, setPrimaryPhysician] = useState('');
  const [physicianIsReferralSource, setPhysicianIsReferralSource] = useState(false);

  // 8. Comments
  const [comments, setComments] = useState('');

  // Pre-fill from Inquiry -> Convert to Referral
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('careorbit_prefill_referral');
      if (!raw) return;
      const inq = JSON.parse(raw);
      sessionStorage.removeItem('careorbit_prefill_referral');
      if (!inq || typeof inq !== 'object') return;

      const splitPhone = (val: unknown) => {
        const s = String(val || '').trim();
        const m = s.match(/^(\+\d{1,4})\s+(.+)$/);
        return m ? { code: m[1], number: m[2].trim() } : { code: '+1', number: s };
      };

      const fn = String(inq.clientFirstName || inq.firstName || '').trim();
      const mi = String(inq.clientMiddleInitial || inq.middleInitial || '').trim();
      const ln = String(inq.clientLastName || inq.lastName || '').trim();
      if (fn) setFirstName(fn);
      if (mi) setMiddleInitial(mi);
      if (ln) setLastName(ln);

      const rawDate = String(inq.inquiryDate || inq.referralDate || inq.createdAt || '').slice(0, 10);
      if (rawDate) setReferralDate(rawDate);
      if (inq.branch) setAgencyBranch(String(inq.branch));

      const rawPrimary = splitPhone(inq.clientPhone || inq.phone || inq.contactPhone);
      if (rawPrimary.number) {
        setPrimaryCountryCode(rawPrimary.code);
        setPrimaryPhone(rawPrimary.number);
      }
      if (inq.contactPhone && inq.clientPhone && String(inq.contactPhone).trim() !== String(inq.clientPhone).trim()) {
        const alt = splitPhone(inq.contactPhone);
        setAltPhones([{ type: 'Mobile', code: alt.code, number: alt.number }]);
      }

      if (inq.contactPhoneType || inq.clientPhoneType) {
        setPrimaryPhoneType(String(inq.clientPhoneType || inq.contactPhoneType));
      }
      if (inq.address || inq.addressLine1) setAddressLine1(String(inq.addressLine1 || inq.address));
      if (inq.city) setCity(String(inq.city));
      if (inq.state) setStateVal(String(inq.state));
      if (inq.zip || inq.postalCode) setPostalCode1(String(inq.postalCode || inq.zip).slice(0, 5));
      if (inq.email) setEmails(String(inq.email));
      if (inq.comments || inq.notes) setComments(String(inq.comments || inq.notes));
      if (inq.serviceRequested) {
        const svc = String(inq.serviceRequested);
        if (MEDICAL_SERVICES_REQUIRED.includes(svc)) setServicesRequired([svc]);
      }
    } catch {}
  }, []);

  // UI State
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const toggleArrayItem = (arr: string[], setArr: React.Dispatch<React.SetStateAction<string[]>>, val: string) => {
    setArr(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  const handleCheckConflict = () => {
    if (!firstName.trim() || !lastName.trim() || !dobMonth || !dobDay || !dobYear) {
      setConflictResult({ status: 'found', message: 'Please enter First Name, Last Name, and complete Date of Birth.' });
      return;
    }
    const mIdx = MONTHS.indexOf(dobMonth) + 1;
    const formattedDob = `${dobYear}-${String(mIdx).padStart(2, '0')}-${String(dobDay).padStart(2, '0')}`;
    const fullName = `${firstName.trim()} ${lastName.trim()}`.toLowerCase();

    const patientMatch = (patients || []).find(
      (p: any) => `${p.firstName || ''} ${p.lastName || ''}`.trim().toLowerCase() === fullName && (p.dob === formattedDob || p.dateOfBirth === formattedDob)
    );
    const referralMatch = (referrals || []).find(
      (r: any) => `${r.firstName || ''} ${r.lastName || ''}`.trim().toLowerCase() === fullName && (r.dob === formattedDob || r.dateOfBirth === formattedDob)
    );

    if (patientMatch || referralMatch) {
      setConflictResult({ status: 'found', message: `Conflict detected: An existing ${patientMatch ? 'client' : 'referral'} matches ${firstName} ${lastName} (${formattedDob}).` });
    } else {
      setConflictResult({ status: 'none', message: 'No conflict found.' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!referralType || !referralDate || !requestedSocDate || !firstName.trim() || !lastName.trim() || !dobMonth || !dobDay || !dobYear || !addressLine1.trim() || !city.trim() || !stateVal || !postalCode1.trim() || !primaryPhone.trim() || !sex) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }
    if (!isValidPhone(primaryPhone, 10, primaryCountryCode === '+1' ? 10 : 12)) {
      showToast('error', 'Please enter a valid 10-digit primary phone number.');
      return;
    }
    if (!isValidZip(postalCode1)) {
      showToast('error', 'Please enter a valid postal / ZIP code.');
      return;
    }
    if (emails.trim() && emails.split(/[;,]+/).some((em) => em.trim() && !isValidEmail(em))) {
      showToast('error', 'Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const mIdx = MONTHS.indexOf(dobMonth) + 1;
      const dobFormatted = `${dobYear}-${String(mIdx).padStart(2, '0')}-${String(dobDay).padStart(2, '0')}`;
      await api.createReferral({
        firstName: firstName.trim(),
        middleInitial: middleInitial.trim(),
        lastName: lastName.trim(),
        dob: dobFormatted,
        gender: sex,
        phone: `${primaryCountryCode} ${primaryPhone.trim()}`,
        email: emails.trim(),
        address: `${addressLine1.trim()}${addressLine2 ? `, ${addressLine2.trim()}` : ''}, ${city.trim()}, ${stateVal} ${postalCode1.trim()}${postalCode2 ? `-${postalCode2.trim()}` : ''}`,
        branch: agencyBranch,
        referralType,
        referralDate,
        requestedSocDate,
        admissionSource,
        admissionType,
        marketer,
        primaryPhysician,
        servicesRequired,
        comments,
        clientType: 'medical',
        status: 'Pending',
      });

      showToast('success', 'Medical Referral saved successfully!');
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Failed to save medical referral:', err);
      showToast('error', 'Failed to save medical referral.');
    } finally {
      setSubmitting(false);
    }
  };

  const agencyName = organization?.name || 'Standards Home Care';

  return (
    <div className="space-y-5 pb-12">
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-semibold text-white flex items-center gap-2 ${toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'}`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {toast.text}
        </div>
      )}

      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center justify-center">
            <UserPlus className="w-5 h-5 text-rose-600" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">
              New Medical Referral
            </h1>
            <p className="text-xs text-slate-500">Enter referral source, clinical demographics, DME, and physician details.</p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 2. REFERRAL SOURCE */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">Referral Source</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Referral Type <span className="text-rose-600">*</span></label>
              <select required value={referralType} onChange={(e) => setReferralType(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">--Select Referral Type--</option>
                {REFERRAL_TYPES.map((rt) => <option key={rt} value={rt}>{rt}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Referral Date <span className="text-rose-600">*</span></label>
              <input type="date" required value={referralDate} onChange={(e) => setReferralDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Requested Start of Care Date <span className="text-rose-600">*</span></label>
              <input type="date" required value={requestedSocDate} onChange={(e) => setRequestedSocDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admission Source <Info className="w-3.5 h-3.5 text-slate-400" /></label>
              <select value={admissionSource} onChange={(e) => setAdmissionSource(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Select Admission Source</option>
                {ADMISSION_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admission Type <Info className="w-3.5 h-3.5 text-slate-400" /></label>
              <select value={admissionType} onChange={(e) => setAdmissionType(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Select Admission Type</option>
                {ADMISSION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Marketer</label>
              <select value={marketer} onChange={(e) => setMarketer(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Select Marketer</option>
                {(clinicians || []).map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
          </div>
        </section>

        {/* 3. DEMOGRAPHICS */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">Demographics</h2>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">First Name <span className="text-rose-600">*</span></label>
              <input type="text" required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Middle Initial</label>
              <input type="text" maxLength={2} value={middleInitial} onChange={(e) => setMiddleInitial(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Last Name <span className="text-rose-600">*</span></label>
              <input type="text" required value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Birth Month <span className="text-rose-600">*</span></label>
                <select required value={dobMonth} onChange={(e) => setDobMonth(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="">Select Month</option>
                  {MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Day <span className="text-rose-600">*</span></label>
                <input type="number" min={1} max={31} required placeholder="DD" value={dobDay} onChange={(e) => setDobDay(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Year <span className="text-rose-600">*</span></label>
                <input type="number" min={1900} max={new Date().getFullYear()} required placeholder="YYYY" value={dobYear} onChange={(e) => setDobYear(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
              </div>
              <div className="md:col-span-5">
                <button type="button" onClick={handleCheckConflict} className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
                  <Search className="w-3.5 h-3.5" /> Check for Client Conflict
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">Checks for an existing client or referral with the same name and date of birth.</p>
            {conflictResult && (
              <div className={`text-xs px-3 py-2 rounded-lg font-medium ${conflictResult.status === 'none' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                {conflictResult.message}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-rose-600" /> Primary Address</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Country <span className="text-rose-600">*</span></label>
                <div className="flex gap-1.5">
                  <select
                    required
                    value={country}
                    onChange={(e) => {
                      const nextCountry = e.target.value;
                      setCountry(nextCountry);
                      const nextStates = getStatesForCountry(nextCountry);
                      if (stateVal && nextStates.length > 0 && !nextStates.includes(stateVal)) setStateVal('');
                      setPrimaryCountryCode(getDialCodeForCountry(nextCountry));
                    }}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {COUNTRIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                  {country && <button type="button" onClick={() => setCountry('')} className="px-2.5 rounded-xl border border-slate-200 text-slate-500"><X className="w-3.5 h-3.5" /></button>}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Address Line 1 <span className="text-rose-600">*</span></label>
                <input type="text" required value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Address Line 2</label>
                <input type="text" value={addressLine2} onChange={(e) => setAddressLine2(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">City/Town <span className="text-rose-600">*</span></label>
                <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">State <span className="text-rose-600">*</span></label>
                {getStatesForCountry(country).length > 0 ? (
                  <select required value={stateVal} onChange={(e) => setStateVal(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    <option value="">Select State</option>
                    {getStatesForCountry(country).map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                ) : (
                  <input type="text" required value={stateVal} onChange={(e) => setStateVal(e.target.value)} placeholder="State / Province" className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Postal Code <span className="text-rose-600">*</span></label>
                <div className="flex items-center gap-2">
                  <input type="text" required placeholder="ZIP" value={postalCode1} onChange={(e) => setPostalCode1(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  <span className="text-slate-400">-</span>
                  <input type="text" placeholder="Ext" value={postalCode2} onChange={(e) => setPostalCode2(e.target.value)} className="w-24 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setAddressValidated(addressLine1 && city ? `Validated: ${addressLine1}, ${city}, ${stateVal}` : 'Fill required address fields first.')} className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">
                Validate Address
              </button>
              {addressValidated && <span className="text-xs text-emerald-600 font-medium">{addressValidated}</span>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Agency Branch <span className="text-rose-600">*</span></label>
                <select required value={agencyBranch} onChange={(e) => setAgencyBranch(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {branches.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Pay Rate Municipality</label>
                <div className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-500">No pay rate municipalities configured.</div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tags</label>
                <input type="text" value={tags} onChange={(e) => setTags(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-rose-600" /> Contact</h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Primary Phone <span className="text-rose-600">*</span></label>
                <select value={primaryPhoneType} onChange={(e) => setPrimaryPhoneType(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {PHONE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="sm:col-span-3">
                <select value={primaryCountryCode} onChange={(e) => setPrimaryCountryCode(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {COUNTRIES.map((c) => <option key={c.name} value={c.code}>{c.name} ({c.code})</option>)}
                </select>
              </div>
              <div className="sm:col-span-4">
                <input type="tel" required placeholder="(555) 000-0000" value={primaryPhone} onChange={(e) => setPrimaryPhone(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="sm:col-span-2">
                <button type="button" onClick={() => setAltPhones((p) => [...p, { type: 'Home', code: primaryCountryCode, number: '' }])} className="text-xs font-semibold text-rose-600 hover:underline py-2">+ Add Alternate Number</button>
              </div>
            </div>
            {altPhones.map((ap, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input type="tel" placeholder="Alternate phone" value={ap.number} onChange={(e) => setAltPhones((p) => p.map((x, i) => (i === idx ? { ...x, number: e.target.value } : x)))} className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50" />
                <button type="button" onClick={() => setAltPhones((p) => p.filter((_, i) => i !== idx))} className="text-xs text-rose-600 hover:underline">Remove</button>
              </div>
            ))}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Email (supports multiple emails separated by semicolons)</label>
              <input type="text" value={emails} onChange={(e) => setEmails(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Sex <span className="text-rose-600">*</span></label>
              <select required value={sex} onChange={(e) => setSex(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Select Sex</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Do Not Resuscitate</label>
              <select value={dnr} onChange={(e) => setDnr(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Select...</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Marital Status</label>
              <select value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Select Marital Status</option>
                {MARITAL_STATUSES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Height</label>
              <div className="flex gap-2">
                <input type="number" placeholder="Value" value={heightVal} onChange={(e) => setHeightVal(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                <select value={heightUnit} onChange={(e) => setHeightUnit(e.target.value)} className="w-20 px-2 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="in">in</option>
                  <option value="cm">cm</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Weight</label>
              <div className="flex gap-2">
                <input type="number" placeholder="Value" value={weightVal} onChange={(e) => setWeightVal(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                <select value={weightUnit} onChange={(e) => setWeightUnit(e.target.value)} className="w-20 px-2 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="lbs">lbs</option>
                  <option value="kg">kg</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Medicaid Number</label>
              <input type="text" value={medicaidNumber} onChange={(e) => setMedicaidNumber(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Alternate Medicaid Number</label>
              <input type="text" value={altMedicaidNumber} onChange={(e) => setAltMedicaidNumber(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Social Security Number</label>
              <input type="text" placeholder="XXX-XX-XXXX" value={ssn} onChange={(e) => setSsn(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Gender Pronouns</span>
              <div className="grid grid-cols-3 gap-2">
                {GENDER_PRONOUNS.map((p) => (
                  <label key={p} className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <input type="checkbox" checked={pronouns.includes(p)} onChange={() => toggleArrayItem(pronouns, setPronouns, p)} className="rounded border-slate-300 text-rose-600" />
                    {p}
                  </label>
                ))}
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Veteran</span>
              <div className="grid grid-cols-2 gap-2">
                {VETERAN_OPTIONS.map((v) => (
                  <label key={v} className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <input type="checkbox" checked={veteran.includes(v)} onChange={() => toggleArrayItem(veteran, setVeteran, v)} className="rounded border-slate-300 text-rose-600" />
                    {v}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. SERVICES REQUIRED */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
            <Activity className="w-4 h-4" /> Services Required
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {MEDICAL_SERVICES_REQUIRED.map((srv) => (
              <label key={srv} className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={servicesRequired.includes(srv)} onChange={() => toggleArrayItem(servicesRequired, setServicesRequired, srv)} className="rounded border-slate-300 text-rose-600" />
                {srv}
              </label>
            ))}
          </div>
        </section>

        {/* 5. DME NEEDED */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
            <Wrench className="w-4 h-4" /> DME Needed
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
            <div className="relative">
              <button
                type="button"
                onClick={() => setDmeOpen((p) => !p)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-left cursor-pointer"
              >
                <span className={dmeName ? 'text-slate-900 dark:text-white truncate' : 'text-slate-400 truncate'}>
                  {dmeName || 'Equipment Name'}
                </span>
                <span className="text-[10px] text-slate-400 ml-1">▼</span>
              </button>
              {dmeOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setDmeOpen(false)} />
                  <div className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2 space-y-1.5 min-w-[220px]">
                    <input
                      type="text"
                      value={dmeSearch}
                      onChange={(e) => setDmeSearch(e.target.value)}
                      placeholder="Search equipment..."
                      autoFocus
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
                    />
                    <div className="max-h-48 overflow-y-auto space-y-0.5">
                      {[
                        'Hospital Bed',
                        'Wheelchair',
                        'Walker',
                        'Rollator',
                        'Oxygen Concentrator',
                        'Portable Oxygen Tank',
                        'Nebulizer',
                        'CPAP / BiPAP',
                        'Commode',
                        'Shower Chair',
                        'Hoyer Lift',
                        'IV Pole',
                        'Suction Machine',
                        'Glucometer',
                        'Pressure Relief Mattress',
                        'Wound Vac',
                      ]
                        .filter((eq) => eq.toLowerCase().includes(dmeSearch.toLowerCase()))
                        .map((eq) => (
                          <button
                            key={eq}
                            type="button"
                            onClick={() => {
                              setDmeName(eq);
                              setDmeOpen(false);
                              setDmeSearch('');
                            }}
                            className={`w-full text-left px-2.5 py-1.5 text-xs rounded-lg cursor-pointer ${
                              dmeName === eq
                                ? 'bg-rose-50 font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                            }`}
                          >
                            {eq}
                          </button>
                        ))}
                    </div>
                  </div>
                </>
              )}
            </div>
            <input type="text" placeholder="Provider Name" value={dmeProvider} onChange={(e) => setDmeProvider(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="text" placeholder="Model No." value={dmeModel} onChange={(e) => setDmeModel(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="text" placeholder="Serial No." value={dmeSerial} onChange={(e) => setDmeSerial(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <button type="button" onClick={() => { if (!dmeName.trim()) return; setDmeList((p) => [...p, { name: dmeName, provider: dmeProvider, model: dmeModel, serial: dmeSerial }]); setDmeName(''); setDmeProvider(''); setDmeModel(''); setDmeSerial(''); }} className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold">
              Add Equipment
            </button>
          </div>
          {dmeList.length > 0 && (
            <div className="space-y-1.5">
              {dmeList.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs">
                  <span>{item.name} — {item.provider} (Model: {item.model}, S/N: {item.serial})</span>
                  <button type="button" onClick={() => setDmeList((p) => p.filter((_, i) => i !== idx))} className="text-rose-600 hover:underline">Remove</button>
                </div>
              ))}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Non Standard Items</label>
            <textarea rows={3} maxLength={MAX_COMMENT_CHARS} value={dmeNonStandard} onChange={(e) => setDmeNonStandard(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <div className="text-right text-[11px] text-slate-400">{MAX_COMMENT_CHARS - dmeNonStandard.length} characters remaining</div>
          </div>
        </section>

        {/* 6. PHYSICIAN INFORMATION */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 flex items-center gap-2"><Stethoscope className="w-4 h-4" /> Physician Information</h2>
            <button type="button" onClick={() => onNavigate && onNavigate('create-physician')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">
              <Plus className="w-3.5 h-3.5" /> New Physician
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Primary Physician</label>
              <div className="relative">
                <select
                  value={primaryPhysician}
                  onChange={(e) => setPrimaryPhysician(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="">-- Select Physician --</option>
                  {physicians.map((ph: any) => {
                    const label = ph.name || `${ph.firstName || ''} ${ph.lastName || ''}`.trim();
                    return <option key={ph.id} value={label}>{label}</option>;
                  })}
                </select>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 pt-5">
              <input type="checkbox" checked={physicianIsReferralSource} onChange={(e) => setPhysicianIsReferralSource(e.target.checked)} className="rounded border-slate-300 text-rose-600" />
              Referral Source (marks the physician as the referral source)
            </label>
          </div>
        </section>

        {/* 7. EMERGENCY CONTACTS */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-2 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">Emergency Contacts</h2>
          <p className="text-xs text-slate-500">Emergency contacts can be added after the referral has been created.</p>
        </section>

        {/* 8. COMMENTS */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600">Comments</h2>
            <button type="button" onClick={() => setShowTemplateModal(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">
              <FileText className="w-3.5 h-3.5 text-rose-600" /> Load Template
            </button>
          </div>
          <textarea rows={4} maxLength={MAX_COMMENT_CHARS} value={comments} onChange={(e) => setComments(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <div className="text-right text-[11px] text-slate-400">{MAX_COMMENT_CHARS - comments.length} characters remaining</div>
        </section>

        {/* 9. FORM ACTIONS */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={() => onCancel && onCancel()} className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold">Cancel</button>
          <button type="submit" disabled={submitting} className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50">{submitting ? 'Saving...' : 'Save'}</button>
        </div>
      </form>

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
                  <button key={tpl.id} type="button" onClick={() => { setComments((p) => (p ? `${p}\n${tpl.text || tpl.content || tpl.title || ''}` : tpl.text || tpl.content || tpl.title || '')); setShowTemplateModal(false); }} className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-rose-500 text-xs">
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

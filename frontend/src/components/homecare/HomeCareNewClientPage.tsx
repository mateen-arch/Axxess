import React, { useState, useMemo, useEffect } from 'react';
import {
  UserPlus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Info,
  Plus,
  Trash2,
  FileText,
  ExternalLink,
  X,
  Phone,
  MapPin,
  ShieldAlert,
  Calendar,
  CreditCard,
  Activity,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';
import { isValidEmail, isValidPhone, isValidZip } from '../../utils/validation';

interface HomeCareNewClientPageProps {
  clientType?: 'non-medical' | 'medical';
  onCancel?: () => void;
  onSuccess?: () => void;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

import { ALL_COUNTRIES as COUNTRIES } from './countryData';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
];

const PHONE_TYPES = ['Home', 'Mobile', 'Work', 'Facility'];

const GENDER_PRONOUNS = [
  'He/Him', 'She/Her', 'They/Them', 'Ze/Zim', 'Hu/Hus', 'Other',
];

const VETERAN_OPTIONS = [
  'Army', 'Navy', 'Air Force', 'Marines', 'Coast Guard',
  'Reservist or National Guard', 'Merchant Marines', 'Other',
];

const LANGUAGES = [
  'English', 'Spanish', 'French', 'Mandarin', 'Cantonese', 'Tagalog',
  'Vietnamese', 'Arabic', 'Portuguese', 'Russian', 'Korean', 'German',
  'Italian', 'Hindi', 'Urdu', 'Japanese', 'Polish', 'Haitian Creole', 'Other',
];

const ETHNICITY_OPTIONS = [
  'No, not of Hispanic, Latino/a, or Spanish origin',
  'Yes, another Hispanic, Latino or Spanish origin',
  'Yes, Cuban',
  'Yes, Mexican, Mexican American, Chicano/a',
  'Yes, Puerto Rican',
];

const RACE_OPTIONS = [
  'American Indian or Alaska Native',
  'Asian Indian',
  'Black or African American',
  'Chinese',
  'Filipino',
  'White',
  'Japanese',
  'Korean',
  'Native Hawaiian',
  'Other Asian',
  'Other Pacific Islander',
  'Samoan',
  'Vietnamese',
  'Guamanian or Chamorro',
];

const SERVICES_REQUIRED = [
  'Companion', 'HHA Level 1', 'HHA Level 2', 'HHA Level 3', 'HHA Level 4',
  'Home Health Aide', 'Homemaker', 'Live-In', 'Personal Care Aide', 'Sitter', 'Other',
];

const TRIAGE_LEVELS = [
  { level: '1', label: '1', desc: 'Life threatening (or potential) and requires ongoing medical treatment. When necessary, appropriate arrangements for evacuation to an acute care facility will be made.' },
  { level: '2', label: '2', desc: 'Not life threatening but would suffer severe adverse effects from interruption of services (i.e., daily insulin, IV medications, sterile wound care of a wound with a large amount of drainage.)' },
  { level: '3', label: '3', desc: 'Visits could be postponed 24–48 hours without adverse effects (i.e., new insulin dependent diabetic able to self inject, sterile wound care with a minimal amount to no drainage)' },
  { level: '4', label: '4', desc: 'Visits could be postponed 72–96 hours without adverse effects (i.e., post op with no open wound, anticipated discharge within the next 10–14 days, routine catheter changes)' },
];

const EVACUATION_ZONES = [
  'Zone A', 'Zone B', 'Zone C', 'Zone D', 'Zone E', 'Zone NE', 'Zone SN',
];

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
  '(1) Emergency',
  '(2) Urgent',
  '(3) Elective',
  '(4) Newborn',
  '(5) Trauma Center',
  '(9) Information Not Available',
];

const PAYMENT_SOURCES_OTHER = [
  'AETNA BETTER HEALTH INC',
  'Aging Services of North Central Massachusetts',
  'BLUE CROSS BLUE SHIELD OF MASS PROVIDER',
  'BOSTON MEDICAL CENTER HEALTH PLAN',
  'CIGNA',
  'Commonwealth Care Alliance',
  'CT Department of Social Services',
  'DEPARTMENT OF VETERANS AFFAIRS',
  'Element Care',
  'FALLON COMMUNITY HEALTH PLAN',
  'HARVARD PILGRIM HEALTH CARE',
  'Medicaid',
  'MEDICARE',
  'Neighborhood Health Plan',
  'NETWORK HEALTH',
  'Prospect House Assisted Living & Memory Care',
  'Triton Regional School District',
  'TUFTS HEALTH PLAN',
  'United Health Plan',
  'VICTOR CAIL',
  'WELLFORCE CARE PLAN',
];

const HIERARCHY_OPTIONS = ['Primary', 'Secondary', 'Tertiary', 'Primary with Courtesy Bill'];

const RELATIONSHIP_OPTIONS = [
  'None', 'Spouse', 'Self', 'Child', 'Employee', 'Unknown',
  'Organ donor', 'Cadaver donor', 'Life partner', 'Mother', 'Father',
  'Friend', 'Emergency Contact', 'POA', 'Other',
];

interface PaymentSourceRow {
  id: string;
  paymentSource: string;
  hierarchy: string;
  healthPlanId: string;
  relationship: string;
  groupName: string;
  groupId: string;
  startDate: string;
  endDate: string;
}

const MAX_COMMENT_CHARS = 2000;

export const HomeCareNewClientPage: React.FC<HomeCareNewClientPageProps> = ({
  clientType = 'non-medical',
  onCancel,
  onSuccess,
}) => {
  const branches = useAgencyBranches();
  const { patients, referrals, clinicians } = useHealthcare();
  const [templates, setTemplates] = useState<any[]>([]);

  useEffect(() => {
    const fn = (api as any).getTemplates;
    if (typeof fn === 'function') {
      fn().then((res: any) => {
        setTemplates(Array.isArray(res) ? res : res?.templates || []);
      }).catch(() => {});
    }
    try {
      const raw = sessionStorage.getItem('careorbit_admit_referral');
      if (raw) {
        const r = JSON.parse(raw);
        sessionStorage.removeItem('careorbit_admit_referral');
        if (r.firstName) setFirstName(String(r.firstName));
        if (r.middleInitial) setMiddleInitial(String(r.middleInitial));
        if (r.lastName) setLastName(String(r.lastName));
        if (r.dob) {
          const parts = String(r.dob).slice(0, 10).split('-');
          if (parts.length === 3) {
            setDobYear(parts[0]);
            const mIdx = parseInt(parts[1], 10) - 1;
            if (mIdx >= 0 && mIdx < 12) setDobMonth(MONTHS[mIdx]);
            setDobDay(String(parseInt(parts[2], 10)));
          }
        }
        if (r.gender || r.sex) setSex(String(r.gender || r.sex));
        if (r.phone || r.primaryPhone) setPrimaryPhone(String(r.phone || r.primaryPhone));
        if (r.email) setEmails(String(r.email));
        if (r.address || r.addressLine1 || r.street) setAddressLine1(String(r.address || r.addressLine1 || r.street));
        if (r.addressLine2) setAddressLine2(String(r.addressLine2));
        if (r.city) setCity(String(r.city));
        if (r.state) setStateVal(String(r.state));
        if (r.zip || r.postalCode) {
          const z = String(r.zip || r.postalCode).split('-');
          setPostalCode1(z[0] || '');
          setPostalCode2(z[1] || '');
        }
        if (r.branch || r.agencyBranch) setAgencyBranch(String(r.branch || r.agencyBranch));
        if (r.referralDate) setReferralDate(String(r.referralDate).slice(0, 10));
        if (r.referralType) setReferralType(String(r.referralType));
        if (r.referralSource) setReferralSourceName(String(r.referralSource));
        if (r.referralDetails || r.referralDetail) setReferralDetail(String(r.referralDetails || r.referralDetail));
        if (r.admissionSource) setAdmissionSource(String(r.admissionSource));
        if (r.admissionType) setAdmissionType(String(r.admissionType));
        if (r.requestedSocDate) {
          setRequestedSocDate(String(r.requestedSocDate).slice(0, 10));
          setSocDate(String(r.requestedSocDate).slice(0, 10));
        }
        if (r.tags) setTags(Array.isArray(r.tags) ? r.tags.join(', ') : String(r.tags));
        if (r.ssn) setSsn(String(r.ssn));
        if (r.medicaidNumber) setMedicaidNumber(String(r.medicaidNumber));
        if (r.language) setLanguage(String(r.language));
      }
    } catch {}
  }, []);

  // 1. Demographics
  const [firstName, setFirstName] = useState('');
  const [middleInitial, setMiddleInitial] = useState('');
  const [lastName, setLastName] = useState('');
  const [dobMonth, setDobMonth] = useState('');
  const [dobDay, setDobDay] = useState('');
  const [dobYear, setDobYear] = useState('');
  const [conflictResult, setConflictResult] = useState<{ status: 'none' | 'found'; message: string } | null>(null);

  const [country, setCountry] = useState('United States');
  const [countrySearch, setCountrySearch] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [postalCode1, setPostalCode1] = useState('');
  const [postalCode2, setPostalCode2] = useState('');
  const [addressValidated, setAddressValidated] = useState<string | null>(null);
  const [agencyBranch, setAgencyBranch] = useState('Standard Home Care');

  const [primaryPhoneType, setPrimaryPhoneType] = useState('Mobile');
  const [primaryCountryCode, setPrimaryCountryCode] = useState('+1');
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [altPhones, setAltPhones] = useState<{ type: string; code: string; number: string }[]>([]);
  const [emails, setEmails] = useState('');

  const lastMrnUsed = useMemo(() => {
    const nums = (patients || [])
      .map((p: any) => parseInt(String(p.mrn || '').replace(/\D/g, ''), 10))
      .filter((n: number) => !isNaN(n));
    return nums.length > 0 ? Math.max(...nums) : 1000;
  }, [patients]);

  const [mrn, setMrn] = useState('');
  const [sex, setSex] = useState('');
  const [pronouns, setPronouns] = useState<string[]>([]);
  const [medicaidNumber, setMedicaidNumber] = useState('');
  const [altMedicaidNumber, setAltMedicaidNumber] = useState('');
  const [ssn, setSsn] = useState('');
  const [veteran, setVeteran] = useState<string[]>([]);
  const [dnr, setDnr] = useState('');
  const [language, setLanguage] = useState('English');
  const [ethnicities, setEthnicities] = useState<string[]>([]);
  const [races, setRaces] = useState<string[]>([]);
  const [tags, setTags] = useState('');

  // 2. Care Time Frame
  const [socDate, setSocDate] = useState('');
  const [admissionHour, setAdmissionHour] = useState('');
  const [caseManager, setCaseManager] = useState('');
  const [caseManagerOpen, setCaseManagerOpen] = useState(false);
  const [caseManagerSearch, setCaseManagerSearch] = useState('');
  const [createCarePeriod, setCreateCarePeriod] = useState(false);
  const [carePeriodStartDate, setCarePeriodStartDate] = useState('');
  const [carePeriodLength, setCarePeriodLength] = useState('60 Days');
  const [createFaceToFace, setCreateFaceToFace] = useState(false);

  // 3. Payment Sources
  const [dbPaymentSources, setDbPaymentSources] = useState<string[]>([]);

  useEffect(() => {
    api.getInsurancePayers()
      .then((res: any) => {
        const list = Array.isArray(res) ? res : res?.payers || res?.data || [];
        const names = list.map((p: any) => p.name || p.payerName || p.title).filter(Boolean);
        if (names.length > 0) setDbPaymentSources(names);
      })
      .catch(() => {});
  }, []);

  const [paymentSources, setPaymentSources] = useState<PaymentSourceRow[]>([
    {
      id: 'ps-1',
      paymentSource: '',
      hierarchy: 'Primary',
      healthPlanId: '',
      relationship: 'Self',
      groupName: '',
      groupId: '',
      startDate: '',
      endDate: '',
    },
  ]);

  // 4. Accident Information
  const [hasAccident, setHasAccident] = useState(false);
  const [accidentState, setAccidentState] = useState('');
  const [accidentDate, setAccidentDate] = useState('');
  const [accidentType, setAccidentType] = useState('');
  const [accidentNotes, setAccidentNotes] = useState('');

  // 5. Services Required
  const [servicesRequired, setServicesRequired] = useState<string[]>([]);
  const [otherServiceSpecify, setOtherServiceSpecify] = useState('');

  // 6. Emergency Triage
  const [triageLevel, setTriageLevel] = useState('');
  const [needsEmergencyAssistance, setNeedsEmergencyAssistance] = useState(false);
  const [contactedOfficials, setContactedOfficials] = useState(false);
  const [hasMedicalEquipment, setHasMedicalEquipment] = useState(false);
  const [templateSearch, setTemplateSearch] = useState('');
  const [medicalEquipment, setMedicalEquipment] = useState('');

  // 7. Evacuation
  const [evacuationZone, setEvacuationZone] = useState('');
  const [sameAsEmergencyContact, setSameAsEmergencyContact] = useState(false);
  const [evacCountry, setEvacCountry] = useState('United States');
  const [evacAddress1, setEvacAddress1] = useState('');
  const [evacAddress2, setEvacAddress2] = useState('');
  const [evacCity, setEvacCity] = useState('');
  const [evacPostal1, setEvacPostal1] = useState('');
  const [evacPostal2, setEvacPostal2] = useState('');
  const [evacPhoneType, setEvacPhoneType] = useState('Mobile');
  const [evacCountryCode, setEvacCountryCode] = useState('+1');
  const [evacPhone, setEvacPhone] = useState('');
  const [evacAltPhones, setEvacAltPhones] = useState<{ type: string; code: string; number: string }[]>([]);

  // 8. Emergency Preparedness Comments
  const [epComments, setEpComments] = useState('');

  // 9. Referral Source
  const [referralType, setReferralType] = useState('');
  const [referralSourceName, setReferralSourceName] = useState('');
  const [referralDetail, setReferralDetail] = useState('');
  const [referralDate, setReferralDate] = useState('');
  const [requestedSocDate, setRequestedSocDate] = useState('');
  const [admissionSource, setAdmissionSource] = useState('');
  const [admissionType, setAdmissionType] = useState('');
  const [marketer, setMarketer] = useState('');
  const [marketerOpen, setMarketerOpen] = useState(false);
  const [marketerSearch, setMarketerSearch] = useState('');

  // 10. Comments
  const [generalComments, setGeneralComments] = useState('');

  // UI State
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [templateTarget, setTemplateTarget] = useState<'ep' | 'general' | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const toggleArrayItem = (arr: string[], setArr: React.Dispatch<React.SetStateAction<string[]>>, val: string) => {
    setArr(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  const handleCountryChange = (selected: string) => {
    setCountry(selected);
    const match = COUNTRIES.find((c) => c.name === selected);
    if (match) setPrimaryCountryCode(match.code);
  };

  const handleEvacCountryChange = (selected: string) => {
    setEvacCountry(selected);
    const match = COUNTRIES.find((c) => c.name === selected);
    if (match) setEvacCountryCode(match.code);
  };

  const handleCheckConflict = () => {
    if (!firstName.trim() || !lastName.trim() || !dobMonth || !dobDay || !dobYear) {
      setConflictResult({
        status: 'found',
        message: 'Please enter First Name, Last Name, and complete Date of Birth to check for conflicts.',
      });
      return;
    }
    const mIdx = MONTHS.indexOf(dobMonth) + 1;
    const formattedDob = `${dobYear}-${String(mIdx).padStart(2, '0')}-${String(dobDay).padStart(2, '0')}`;
    const fullName = `${firstName.trim()} ${lastName.trim()}`.toLowerCase();

    const patientMatch = (patients || []).find(
      (p: any) =>
        `${p.firstName || ''} ${p.lastName || ''}`.trim().toLowerCase() === fullName &&
        (p.dob === formattedDob || p.dateOfBirth === formattedDob)
    );
    const referralMatch = (referrals || []).find(
      (r: any) =>
        `${r.firstName || ''} ${r.lastName || ''}`.trim().toLowerCase() === fullName &&
        (r.dob === formattedDob || r.dateOfBirth === formattedDob)
    );

    if (patientMatch || referralMatch) {
      setConflictResult({
        status: 'found',
        message: `Conflict detected: An existing ${patientMatch ? 'client' : 'referral'} matches ${firstName} ${lastName} (${formattedDob}).`,
      });
    } else {
      setConflictResult({
        status: 'none',
        message: 'No conflict found. No existing client or referral matches this name and date of birth.',
      });
    }
  };

  const handleValidateAddress = () => {
    if (!addressLine1.trim() || !city.trim() || !stateVal || !postalCode1.trim()) {
      setAddressValidated('Please fill Address Line 1, City/Town, State, and Postal Code first.');
      return;
    }
    setAddressValidated(`Validated: ${addressLine1}, ${city}, ${stateVal} ${postalCode1}${postalCode2 ? `-${postalCode2}` : ''}, ${country}`);
  };

  const addPaymentSourceRow = () => {
    setPaymentSources((prev) => [
      ...prev,
      {
        id: `ps-${Date.now()}`,
        paymentSource: '',
        hierarchy: 'Secondary',
        healthPlanId: '',
        relationship: 'Self',
        groupName: '',
        groupId: '',
        startDate: '',
        endDate: '',
      },
    ]);
  };

  const updatePaymentSourceRow = (id: string, field: keyof PaymentSourceRow, value: string) => {
    setPaymentSources((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  };

  const removePaymentSourceRow = (id: string) => {
    setPaymentSources((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !dobMonth || !dobDay || !dobYear || !addressLine1.trim() || !city.trim() || !stateVal || !postalCode1.trim() || !primaryPhone.trim() || !mrn.trim() || !sex || !socDate) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }
    if (!isValidPhone(primaryPhone, 10, primaryCountryCode === '+1' ? 10 : 12)) {
      showToast('error', `Please enter a valid ${primaryCountryCode === '+1' ? '10-digit' : '10 to 12-digit'} primary phone number.`);
      return;
    }
    if (!isValidZip(postalCode1, country)) {
      showToast('error', 'Please enter a valid postal / ZIP code.');
      return;
    }
    if (emails.trim() && emails.split(/[;,]+/).some((em) => em.trim() && !isValidEmail(em))) {
      showToast('error', 'Please enter a valid email address.');
      return;
    }
    if (evacPhone.trim() && !isValidPhone(evacPhone, 10, 15)) {
      showToast('error', 'Please enter a valid 10 to 15-digit evacuation phone number.');
      return;
    }
    if (createCarePeriod && !carePeriodStartDate) {
      showToast('error', 'Care Period Start Date is required when Create Care Period is checked.');
      return;
    }

    setSubmitting(true);
    try {
      const mIdx = MONTHS.indexOf(dobMonth) + 1;
      const dobFormatted = `${dobYear}-${String(mIdx).padStart(2, '0')}-${String(dobDay).padStart(2, '0')}`;
      const createdPatient = await api.createPatient({
        firstName: firstName.trim(),
        middleInitial: middleInitial.trim(),
        lastName: lastName.trim(),
        dob: dobFormatted,
        gender: sex,
        serviceLine: 'home_care',
        mrn: mrn.trim(),
        phone: `${primaryCountryCode} ${primaryPhone.trim()}`,
        email: emails.trim(),
        address: `${addressLine1.trim()}${addressLine2 ? `, ${addressLine2.trim()}` : ''}, ${city.trim()}, ${stateVal} ${postalCode1.trim()}${postalCode2 ? `-${postalCode2.trim()}` : ''}`,
        branch: agencyBranch,
        status: 'Active',
        startOfCare: socDate,
        caseManager,
        primaryInsurance: paymentSources[0]?.paymentSource || 'Private (Self) Pay',
        clientType,
        servicesRequired,
        triageLevel,
        evacuationZone,
        comments: generalComments,
        admissionDetails: { middleInitial, primaryPhoneType, altPhones, pronouns, medicaidNumber, altMedicaidNumber, ssn, veteran, dnr, language, ethnicities, races, tags, admissionHour, paymentSources, hasAccident, accidentDate, accidentType, accidentNotes, servicesRequired, triageLevel, needsEmergencyAssistance, contactedOfficials, medicalEquipment, evacuationZone, evacuationAddress: { country: evacCountry, line1: evacAddress1, line2: evacAddress2, city: evacCity, postalCode: evacPostal1, phone: evacPhone, phoneType: evacPhoneType }, epComments, referralType, referralDate, requestedSocDate, admissionSource, admissionType, marketer, createCarePeriod, carePeriodStartDate, carePeriodLength, createFaceToFace },
      });

      const followUpErrors: string[] = [];
      if (createCarePeriod) {
        try {
          await api.createEpisode({ patientId: createdPatient.id, startOfCareDate: socDate, episodeStartDate: carePeriodStartDate, length: carePeriodLength, caseManager, primaryInsurance: paymentSources[0]?.paymentSource, comments: epComments });
        } catch (error) { console.error('Client saved, but care period creation failed:', error); followUpErrors.push('care period'); }
      }
      if (createFaceToFace) {
        try {
          await api.createFaceToFaceEncounter({ patientId: createdPatient.id, physician: createdPatient.attendingPhysician || 'Attending Physician', encounterDate: socDate, carePeriod: carePeriodStartDate, physicianType: 'POC Certifying Physician', status: 'Pending' });
        } catch (error) { console.error('Client saved, but face-to-face creation failed:', error); followUpErrors.push('face-to-face encounter'); }
      }

      showToast(followUpErrors.length ? 'error' : 'success', followUpErrors.length ? `Client saved, but ${followUpErrors.join(' and ')} could not be created.` : 'Client admitted and saved successfully!');
      // Reset key fields
      setFirstName('');
      setMiddleInitial('');
      setLastName('');
      setDobMonth('');
      setDobDay('');
      setDobYear('');
      setAddressLine1('');
      setAddressLine2('');
      setCity('');
      setPostalCode1('');
      setPostalCode2('');
      setPrimaryPhone('');
      setEmails('');
      setMrn('');
      setSocDate('');
      setGeneralComments('');
      setEpComments('');
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Failed to admit client:', err);
      showToast('error', 'Failed to save client. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCountries = COUNTRIES.filter((c) =>
    c.name.toLowerCase().includes(countrySearch.trim().toLowerCase())
  );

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

      {/* Header & Required Legend */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center justify-center">
            <UserPlus className="w-5 h-5 text-rose-600" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              New {clientType === 'medical' ? 'Medical' : 'Non-Medical'} Client / Admission
            </h1>
            <p className="text-xs text-slate-500">
              Complete all required sections below to admit a new client into CareOrbit Home Care.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. DEMOGRAPHICS */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            1. Demographics
          </h2>

          {/* a. Name */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                First Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Middle Initial
              </label>
              <input
                type="text"
                maxLength={2}
                value={middleInitial}
                onChange={(e) => setMiddleInitial(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Last Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          {/* b. Date of Birth & conflict check */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Birth Month <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={dobMonth}
                  onChange={(e) => setDobMonth(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">Select Month</option>
                  {MONTHS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Day <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  required
                  placeholder="DD"
                  value={dobDay}
                  onChange={(e) => setDobDay(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Year <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  min={1900}
                  max={new Date().getFullYear()}
                  required
                  placeholder="YYYY"
                  value={dobYear}
                  onChange={(e) => setDobYear(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="md:col-span-5 flex flex-col gap-1">
                <button
                  type="button"
                  onClick={handleCheckConflict}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                >
                  <Search className="w-3.5 h-3.5" />
                  Check for Client Conflict
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Checks for an existing client or referral with the same first name, last name, and date of birth.
            </p>
            {conflictResult && (
              <div
                className={`text-xs px-3 py-2 rounded-lg font-medium ${
                  conflictResult.status === 'none'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {conflictResult.message}
              </div>
            )}
          </div>

          {/* c. Primary Address */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-rose-600" /> Primary Address
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Country <span className="text-rose-600">*</span>
                </label>
                <div className="flex gap-1.5">
                  <select
                    required
                    value={country}
                    onChange={(e) => handleCountryChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {filteredCountries.map((c) => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                  {country && (
                    <button
                      type="button"
                      onClick={() => { setCountry(''); setCountrySearch(''); }}
                      title="Clear Country"
                      className="px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Address Line 1 <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Address Line 2
                </label>
                <input
                  type="text"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  City/Town <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  State <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={stateVal}
                  onChange={(e) => setStateVal(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="">Select State</option>
                  {US_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Postal Code <span className="text-rose-600">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    placeholder="ZIP"
                    value={postalCode1}
                    onChange={(e) => setPostalCode1(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <span className="text-slate-400">-</span>
                  <input
                    type="text"
                    placeholder="Ext"
                    value={postalCode2}
                    onChange={(e) => setPostalCode2(e.target.value)}
                    className="w-24 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-3">
                
                {addressValidated && (
                  <span className="text-xs text-emerald-600 font-medium">{addressValidated}</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Agency Branch <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={agencyBranch}
                  onChange={(e) => setAgencyBranch(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {branches.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Pay Rate Municipality
                </label>
                <div className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-500">
                  No pay rate municipalities are configured for this agency.
                </div>
              </div>
            </div>
          </div>

          {/* d. Contact */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-rose-600" /> Contact
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Primary Phone Type <span className="text-rose-600">*</span>
                </label>
                <select
                  value={primaryPhoneType}
                  onChange={(e) => setPrimaryPhoneType(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {PHONE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Country Code <span className="text-rose-600">*</span>
                </label>
                <select
                  value={primaryCountryCode}
                  onChange={(e) => setPrimaryCountryCode(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {COUNTRIES.map((c) => (
                    <option key={`${c.name}-${c.code}`} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number <span className="text-rose-600">*</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="(555) 000-0000"
                  value={primaryPhone}
                  onChange={(e) => setPrimaryPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setAltPhones((p) => [...p, { type: 'Home', code: primaryCountryCode, number: '' }])}
                  className="text-xs font-semibold text-rose-600 hover:underline py-2"
                >
                  + Add Alternate Number
                </button>
              </div>
            </div>

            {altPhones.map((ap, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div className="sm:col-span-3">
                  <select
                    value={ap.type}
                    onChange={(e) =>
                      setAltPhones((prev) => prev.map((x, i) => (i === idx ? { ...x, type: e.target.value } : x)))
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {PHONE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    value={ap.code}
                    readOnly
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
                  />
                </div>
                <div className="sm:col-span-4">
                  <input
                    type="tel"
                    placeholder="Alternate phone number"
                    value={ap.number}
                    onChange={(e) =>
                      setAltPhones((prev) => prev.map((x, i) => (i === idx ? { ...x, number: e.target.value } : x)))
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => setAltPhones((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-xs text-rose-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Email (supports multiple emails separated by semicolons)
              </label>
              <input
                type="text"
                placeholder="client@example.com; family@example.com"
                value={emails}
                onChange={(e) => setEmails(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          {/* e. Client identifiers & details */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Client ID / MR Number <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={mrn}
                  onChange={(e) => setMrn(e.target.value)}
                  placeholder={`e.g. ${lastMrnUsed + 1}`}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <span className="text-[11px] text-slate-400">Last number used: {lastMrnUsed}</span>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Sex <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={sex}
                  onChange={(e) => setSex(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="">Select Sex</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Do Not Resuscitate
                </label>
                <select
                  value={dnr}
                  onChange={(e) => setDnr(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="">Select...</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Medicaid Number
                </label>
                <input
                  type="text"
                  value={medicaidNumber}
                  onChange={(e) => setMedicaidNumber(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Alternate Medicaid Number
                </label>
                <input
                  type="text"
                  value={altMedicaidNumber}
                  onChange={(e) => setAltMedicaidNumber(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Social Security Number
                </label>
                <input
                  type="text"
                  placeholder="XXX-XX-XXXX"
                  value={ssn}
                  onChange={(e) => setSsn(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Languages
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tags
                </label>
                <input
                  type="text"
                  placeholder="Comma-separated tags..."
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>

            {/* Multi-select checkboxes: Gender Pronouns, Veteran, Ethnicity, Race */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Gender Pronouns
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {GENDER_PRONOUNS.map((p) => (
                    <label key={p} className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={pronouns.includes(p)}
                        onChange={() => toggleArrayItem(pronouns, setPronouns, p)}
                        className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                      />
                      {p}
                    </label>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Veteran
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {VETERAN_OPTIONS.map((v) => (
                    <label key={v} className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={veteran.includes(v)}
                        onChange={() => toggleArrayItem(veteran, setVeteran, v)}
                        className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                      />
                      {v}
                    </label>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Ethnicity
                </span>
                <div className="space-y-1.5">
                  {ETHNICITY_OPTIONS.map((eth) => (
                    <label key={eth} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={ethnicities.includes(eth)}
                        onChange={() => toggleArrayItem(ethnicities, setEthnicities, eth)}
                        className="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                      />
                      {eth}
                    </label>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Race
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {RACE_OPTIONS.map((r) => (
                    <label key={r} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={races.includes(r)}
                        onChange={() => toggleArrayItem(races, setRaces, r)}
                        className="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                      />
                      {r}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. CARE TIME FRAME */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
            <Calendar className="w-4 h-4" /> 2. Care Time Frame
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Start of Care Date <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                required
                value={socDate}
                onChange={(e) => setSocDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Admission Hour
              </label>
              <input
                type="time"
                value={admissionHour}
                onChange={(e) => setAdmissionHour(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="relative">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Case Manager
              </label>
              <button
                type="button"
                onClick={() => setCaseManagerOpen((p) => !p)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-left cursor-pointer"
              >
                <span className={caseManager ? 'text-slate-900 dark:text-white' : 'text-slate-400'}>
                  {caseManager || 'Select Case Manager'}
                </span>
                <span className="text-[10px] text-slate-400">▼</span>
              </button>

              {caseManagerOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setCaseManagerOpen(false)} />
                  <div className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2 space-y-1.5">
                    <input
                      type="text"
                      value={caseManagerSearch}
                      onChange={(e) => setCaseManagerSearch(e.target.value)}
                      placeholder="Search case manager..."
                      autoFocus
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
                    />
                    <div className="max-h-48 overflow-y-auto space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCaseManager('');
                          setCaseManagerOpen(false);
                          setCaseManagerSearch('');
                        }}
                        className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Select Case Manager
                      </button>
                      {(clinicians || [])
                        .filter((c: any) =>
                          String(c.name || '').toLowerCase().includes(caseManagerSearch.toLowerCase())
                        )
                        .map((c: any) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setCaseManager(c.name);
                              setCaseManagerOpen(false);
                              setCaseManagerSearch('');
                            }}
                            className={`w-full text-left px-2.5 py-1.5 text-xs rounded-lg cursor-pointer ${
                              caseManager === c.name
                                ? 'bg-rose-50 font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                            }`}
                          >
                            {c.name}
                          </button>
                        ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={createCarePeriod}
                onChange={(e) => setCreateCarePeriod(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              Create Care Period
            </label>

            {createCarePeriod && (
              <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Care Period Start Date <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    required={createCarePeriod}
                    value={carePeriodStartDate}
                    onChange={(e) => setCarePeriodStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Care Period Length
                  </label>
                  <select
                    value={carePeriodLength}
                    onChange={(e) => setCarePeriodLength(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="14 days">14 days</option>
                    <option value="30 days">30 days</option>
                    <option value="60 days">60 days</option>
                    <option value="90 days">90 days</option>
                    <option value="120 days">120 days</option>
                    <option value="180 days">180 days</option>
                    <option value="365 days">365 days</option>
                    <option value="Specify End Date">Specify End Date</option>
                    <option value="Open">Open</option>
                  </select>
                </div>
                <div>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pb-2">
                    <input
                      type="checkbox"
                      checked={createFaceToFace}
                      onChange={(e) => setCreateFaceToFace(e.target.checked)}
                      className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    Create a face to face encounter
                  </label>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 3. PAYMENT SOURCES */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 flex items-center gap-2">
              <CreditCard className="w-4 h-4" /> 3. Payment Sources
            </h2>
            <button
              type="button"
              onClick={addPaymentSourceRow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Payment Source
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            Leaving the end date blank makes the payment source open-ended.
          </p>

          <div className="space-y-4">
            {paymentSources.map((ps, idx) => (
              <div key={ps.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Payment Source #{idx + 1}
                  </span>
                  {paymentSources.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePaymentSourceRow(ps.id)}
                      className="text-xs text-rose-600 hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Payment Source
                    </label>
                    <select
                      value={ps.paymentSource}
                      onChange={(e) => updatePaymentSourceRow(ps.id, 'paymentSource', e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="">-- Select Payment Source --</option>
                      <optgroup label="Self Pay">
                        <option value="Private (Self) Pay">Private (Self) Pay</option>
                      </optgroup>
                      <optgroup label="Other Payment Sources">
                        {(dbPaymentSources.length > 0 ? dbPaymentSources : PAYMENT_SOURCES_OTHER).map((src) => (
                          <option key={src} value={src}>{src}</option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Hierarchy
                    </label>
                    <select
                      value={ps.hierarchy}
                      onChange={(e) => updatePaymentSourceRow(ps.id, 'hierarchy', e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      {HIERARCHY_OPTIONS.map((h) => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Health Plan ID
                    </label>
                    <input
                      type="text"
                      value={ps.healthPlanId}
                      onChange={(e) => updatePaymentSourceRow(ps.id, 'healthPlanId', e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Relationship
                    </label>
                    <select
                      value={ps.relationship}
                      onChange={(e) => updatePaymentSourceRow(ps.id, 'relationship', e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="">-- Select Relationship --</option>
                      {RELATIONSHIP_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Group Name
                    </label>
                    <input
                      type="text"
                      value={ps.groupName}
                      onChange={(e) => updatePaymentSourceRow(ps.id, 'groupName', e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Group ID
                    </label>
                    <input
                      type="text"
                      value={ps.groupId}
                      onChange={(e) => updatePaymentSourceRow(ps.id, 'groupId', e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={ps.startDate}
                      onChange={(e) => updatePaymentSourceRow(ps.id, 'startDate', e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={ps.endDate}
                      onChange={(e) => updatePaymentSourceRow(ps.id, 'endDate', e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          {servicesRequired.includes('Other') && (
            <div className="max-w-md pt-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Specify Other Service
              </label>
              <input
                type="text"
                value={otherServiceSpecify}
                onChange={(e) => setOtherServiceSpecify(e.target.value)}
                placeholder="Specify required service..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
              />
            </div>
          )}
        </section>

        {/* 4. ACCIDENT INFORMATION */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
            4. Accident Information
            <span title="Record any auto, work-related, or personal injury accident relevant to billing or care.">
              <Info className="w-4 h-4 text-slate-400" />
            </span>
          </h2>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={hasAccident}
              onChange={(e) => setHasAccident(e.target.checked)}
              className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
            />
            Client has been involved in an accident
          </label>
          {hasAccident && (
            <div className="space-y-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
              <div className="max-w-xs">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Accident Date
                </label>
                <input
                  type="date"
                  value={accidentDate}
                  onChange={(e) => setAccidentDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  What kind of accident was it?
                </label>
                <div className="flex flex-col gap-2 text-xs text-slate-700 dark:text-slate-300">
                  {[
                    'Did the accident involve a current or previous employer?',
                    'Did the accident involve a vehicle?',
                    'Other',
                  ].map((opt) => (
                    <label key={opt} className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="accidentKind"
                        value={opt}
                        checked={accidentType === opt}
                        onChange={(e) => {
                          setAccidentType(e.target.value);
                          if (e.target.value !== 'Did the accident involve a vehicle?') {
                            setAccidentState('');
                          }
                        }}
                        className="text-rose-600 focus:ring-rose-500"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>

              {accidentType === 'Did the accident involve a vehicle?' && (
                <div className="max-w-xs">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Select State
                  </label>
                  <select
                    value={accidentState}
                    onChange={(e) => setAccidentState(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="">-- Select State --</option>
                    {(COUNTRIES.find((c) => c.name === country)?.states || []).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 5. SERVICES REQUIRED */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
            <Activity className="w-4 h-4" /> 5. Services Required
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {SERVICES_REQUIRED.map((srv) => (
              <label key={srv} className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={servicesRequired.includes(srv)}
                  onChange={() => toggleArrayItem(servicesRequired, setServicesRequired, srv)}
                  className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                {srv}
              </label>
            ))}
          </div>
          {servicesRequired.includes('Other') && (
            <div className="max-w-md pt-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Specify Other Service
              </label>
              <input
                type="text"
                value={otherServiceSpecify}
                onChange={(e) => setOtherServiceSpecify(e.target.value)}
                placeholder="Specify required service..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
              />
            </div>
          )}
        </section>

        {/* 6. EMERGENCY TRIAGE */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" /> 6. Emergency Triage
          </h2>
          <div className="space-y-2.5">
            {TRIAGE_LEVELS.map((t) => (
              <label
                key={t.level}
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  triageLevel === t.level
                    ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/20'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <input
                  type="radio"
                  name="triageLevel"
                  value={t.level}
                  checked={triageLevel === t.level}
                  onChange={(e) => setTriageLevel(e.target.value)}
                  className="mt-0.5 text-rose-600 focus:ring-rose-500"
                />
                <div className="text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">{t.label}</span>
                  <span className="text-slate-600 dark:text-slate-300"> – {t.desc}</span>
                </div>
              </label>
            ))}
          </div>

          <div className="pt-2 space-y-2">
            <span className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Additional Emergency Preparedness Information
            </span>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={needsEmergencyAssistance}
                onChange={(e) => setNeedsEmergencyAssistance(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              Needs assistance during an emergency
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={contactedOfficials}
                onChange={(e) => setContactedOfficials(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              Contact made with local/state emergency preparedness officials
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={hasMedicalEquipment}
                onChange={(e) => setHasMedicalEquipment(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              Medical Needs/Equipment (i.e bedbound, oxygen, vent, IV cardiac meds other DME).
            </label>
            {hasMedicalEquipment && (
              <div className="space-y-1 pt-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Medical Needs/Equipment
                </label>
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={medicalEquipment}
                  onChange={(e) => setMedicalEquipment(e.target.value)}
                  placeholder="Specify equipment or medical needs..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
                />
                <div className="text-center text-[11px] italic text-slate-500">
                  You have {2000 - medicalEquipment.length} characters remaining
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 7. EVACUATION */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            7. Evacuation
          </h2>
          <div className="max-w-xs">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Evacuation Zone
            </label>
            <select
              value={evacuationZone}
              onChange={(e) => setEvacuationZone(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">Select Zone</option>
              {EVACUATION_ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Evacuation Address</span>
              <span title="Address where the client will relocate during an evacuation.">
                <Info className="w-3.5 h-3.5 text-slate-400" />
              </span>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={sameAsEmergencyContact}
                onChange={(e) => setSameAsEmergencyContact(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              Same as Emergency Contact
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Country</label>
                <select
                  value={evacCountry}
                  onChange={(e) => handleEvacCountryChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {COUNTRIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Address Line 1</label>
                <input
                  type="text"
                  value={evacAddress1}
                  onChange={(e) => setEvacAddress1(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Address Line 2</label>
                <input
                  type="text"
                  value={evacAddress2}
                  onChange={(e) => setEvacAddress2(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">City/Town</label>
                <input
                  type="text"
                  value={evacCity}
                  onChange={(e) => setEvacCity(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Postal Code</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="ZIP"
                    value={evacPostal1}
                    onChange={(e) => setEvacPostal1(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <span className="text-slate-400">-</span>
                  <input
                    type="text"
                    placeholder="Ext"
                    value={evacPostal2}
                    onChange={(e) => setEvacPostal2(e.target.value)}
                    className="w-24 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Primary Phone</label>
                <select
                  value={evacPhoneType}
                  onChange={(e) => setEvacPhoneType(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {PHONE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="sm:col-span-3">
                <select
                  value={evacCountryCode}
                  onChange={(e) => setEvacCountryCode(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {COUNTRIES.map((c) => (
                    <option key={`evac-${c.name}`} value={c.code}>{c.name} ({c.code})</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <input
                  type="tel"
                  placeholder="Phone number"
                  value={evacPhone}
                  onChange={(e) => setEvacPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setEvacAltPhones((p) => [...p, { type: 'Home', code: evacCountryCode, number: '' }])}
                  className="text-xs font-semibold text-rose-600 hover:underline py-2"
                >
                  + Add Alternate Number
                </button>
              </div>
            </div>
            {evacAltPhones.map((ap, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="tel"
                  placeholder="Alternate evacuation phone"
                  value={ap.number}
                  onChange={(e) =>
                    setEvacAltPhones((prev) => prev.map((x, idx) => (idx === i ? { ...x, number: e.target.value } : x)))
                  }
                  className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => setEvacAltPhones((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          {servicesRequired.includes('Other') && (
            <div className="max-w-md pt-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Specify Other Service
              </label>
              <input
                type="text"
                value={otherServiceSpecify}
                onChange={(e) => setOtherServiceSpecify(e.target.value)}
                placeholder="Specify required service..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
              />
            </div>
          )}
        </section>

        {/* 8. EMERGENCY PREPAREDNESS COMMENTS */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600">
              8. Emergency Preparedness Comments
            </h2>
            <div className="flex items-center gap-3">
              <a
                href="https://www.cdc.gov/covid/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
              >
                COVID-19: CDC Resource Page <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => setTemplateTarget('ep')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                <FileText className="w-3.5 h-3.5 text-rose-600" /> Load Template
              </button>
            </div>
          </div>
          <textarea
            rows={4}
            maxLength={MAX_COMMENT_CHARS}
            value={epComments}
            onChange={(e) => setEpComments(e.target.value)}
            placeholder="Enter emergency preparedness comments..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <div className="text-right text-[11px] text-slate-400">
            {MAX_COMMENT_CHARS - epComments.length} characters remaining
          </div>
        </section>

        {/* 9. REFERRAL SOURCE */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            9. Referral Source
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Referral Type
              </label>
              <select
                value={referralType}
                onChange={(e) => setReferralType(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">--Select Referral Type--</option>
                {REFERRAL_TYPES.map((rt) => <option key={rt} value={rt}>{rt}</option>)}
              </select>
            </div>
            {referralType && referralType.toLowerCase() !== 'self' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Referral Source
                </label>
                <input
                  type="text"
                  value={referralSourceName}
                  onChange={(e) => setReferralSourceName(e.target.value)}
                  placeholder="Enter referral source..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            )}
            {['physician', 'community program', 'facility', 'other'].includes(referralType.toLowerCase()) && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Referral Detail
                </label>
                <input
                  type="text"
                  value={referralDetail}
                  onChange={(e) => setReferralDetail(e.target.value)}
                  placeholder="Enter referral detail..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Referral Date
              </label>
              <input
                type="date"
                value={referralDate}
                onChange={(e) => setReferralDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Requested Start of Care Date
              </label>
              <input
                type="date"
                value={requestedSocDate}
                onChange={(e) => setRequestedSocDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Admission Source <Info className="w-3.5 h-3.5 text-slate-400" />
              </label>
              <select
                value={admissionSource}
                onChange={(e) => setAdmissionSource(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">Select Admission Source</option>
                {ADMISSION_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Admission Type <Info className="w-3.5 h-3.5 text-slate-400" />
              </label>
              <select
                value={admissionType}
                onChange={(e) => setAdmissionType(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">Select Admission Type</option>
                {ADMISSION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="relative">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Marketer
              </label>
              <button
                type="button"
                onClick={() => setMarketerOpen((p) => !p)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-left cursor-pointer"
              >
                <span className={marketer ? 'text-slate-900 dark:text-white' : 'text-slate-400'}>
                  {marketer || 'Select Marketer'}
                </span>
                <span className="text-[10px] text-slate-400">▼</span>
              </button>

              {marketerOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMarketerOpen(false)} />
                  <div className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2 space-y-1.5">
                    <input
                      type="text"
                      value={marketerSearch}
                      onChange={(e) => setMarketerSearch(e.target.value)}
                      placeholder="Search marketer..."
                      autoFocus
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
                    />
                    <div className="max-h-48 overflow-y-auto space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMarketer('');
                          setMarketerOpen(false);
                          setMarketerSearch('');
                        }}
                        className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Select Marketer
                      </button>
                      {(clinicians || [])
                        .filter((c: any) =>
                          String(c.name || '').toLowerCase().includes(marketerSearch.toLowerCase())
                        )
                        .map((c: any) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setMarketer(c.name);
                              setMarketerOpen(false);
                              setMarketerSearch('');
                            }}
                            className={`w-full text-left px-2.5 py-1.5 text-xs rounded-lg cursor-pointer ${
                              marketer === c.name
                                ? 'bg-rose-50 font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                            }`}
                          >
                            {c.name}
                          </button>
                        ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        {/* 10. COMMENTS */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600">
              10. Comments
            </h2>
            <button
              type="button"
              onClick={() => setTemplateTarget('general')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600" /> Load Template
            </button>
          </div>
          <textarea
            rows={4}
            maxLength={MAX_COMMENT_CHARS}
            value={generalComments}
            onChange={(e) => setGeneralComments(e.target.value)}
            placeholder="Enter general comments..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <div className="text-right text-[11px] text-slate-400">
            {MAX_COMMENT_CHARS - generalComments.length} characters remaining
          </div>
        </section>

        {/* 11. FORM ACTIONS */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => onCancel && onCancel()}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Save & Admit'}
          </button>
        </div>
      </form>

      {/* Load Template Modal */}
      {templateTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Select Template</h3>
              <button type="button" onClick={() => { setTemplateTarget(null); setTemplateSearch(''); }} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-4 pt-3">
              <input
                type="text"
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                placeholder="Search templates..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
              />
            </div>
            <div className="p-4 max-h-72 overflow-y-auto space-y-2">
              {(templates || []).filter((tpl: any) =>
                `${tpl.title || tpl.name || ''} ${tpl.text || tpl.content || ''}`
                  .toLowerCase()
                  .includes(templateSearch.toLowerCase())
              ).length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">No matching templates found.</p>
              ) : (
                (templates || [])
                  .filter((tpl: any) =>
                    `${tpl.title || tpl.name || ''} ${tpl.text || tpl.content || ''}`
                      .toLowerCase()
                      .includes(templateSearch.toLowerCase())
                  )
                  .map((tpl: any) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      const text = tpl.text || tpl.content || tpl.title || '';
                      if (templateTarget === 'ep') setEpComments((p) => (p ? `${p}\n${text}` : text));
                      else setGeneralComments((p) => (p ? `${p}\n${text}` : text));
                      setTemplateTarget(null);
                    }}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-rose-500 hover:bg-rose-50/40 text-xs"
                  >
                    <div className="font-semibold text-slate-900 dark:text-white">{tpl.title || tpl.name}</div>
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

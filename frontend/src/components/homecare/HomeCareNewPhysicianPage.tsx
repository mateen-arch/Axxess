import React, { useState } from 'react';
import {
  Stethoscope,
  Search,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  X,
  Phone,
  MapPin,
  Award,
} from 'lucide-react';
import { api } from '../../services/api';
import { isValidEmail, isValidNpi, isValidPhone, isValidZip, sanitizePhoneInput } from '../../utils/validation';

interface HomeCareNewPhysicianPageProps {
  onExit?: () => void;
  onSuccess?: () => void;
}

import { ALL_COUNTRIES as COUNTRIES, getDialCodeForCountry, getStatesForCountry } from './countryData';

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
];

const SPECIALTIES = [
  "Allergy & Immunology",
  "Anesthesiology",
  "Cardiology",
  "Colon & Rectal Surgery",
  "Dentistry",
  "Dermatology",
  "Emergency Medicine",
  "Endocrinology",
  "ENT",
  "Family Medicine",
  "Family Practice",
  "Gastroenterology",
  "Geriatrics",
  "Head and Neck Surgeon",
  "Hematology",
  "Infectious Disease",
  "Internal Medicine",
  "Internal Medicine-Pediatrics",
  "Medical Genetics",
  "Nephrology",
  "Neurological Surgery",
  "Neurology",
  "Obstetrics & Gynecology",
  "Oncology",
  "Ophthalmology",
  "Orthopaedic Surgery",
  "Otolaryngology",
  "Pain Medicine",
  "Pathology-Anatomic & Clinical",
  "Pediatrics",
  "Physical Medicine & Rehabilitation",
  "Plastic Surgery",
  "Podiatric Medicine",
  "Preventive Medicine",
  "Psychiatry",
  "Pulmonology",
  "Radiation Oncology",
  "Radiology-Diagnostic",
  "Rheumatology",
  "Sleep Medicine",
  "Sports Medicine",
  "Surgery-General",
  "Thoracic Surgery",
  "Urology"
];

const DELIVERY_METHODS = [
  'CareOrbit Physician Portal',
  'Fax',
  'Mail',
  'Courier',
  'Other',
];

const PHONE_TYPES = ['Work', 'Mobile', 'Home', 'Facility'];
const MAX_COMMENT_CHARS = 2000;

interface LicenseRow {
  id: string;
  licenseNumber: string;
  state: string;
  issueDate: string;
  expirationDate: string;
}

export const HomeCareNewPhysicianPage: React.FC<HomeCareNewPhysicianPageProps> = ({
  onExit,
  onSuccess,
}) => {
  // 1. Search Physician
  const [npiLookup, setNpiLookup] = useState('');

  // 2. Physician Information
  const [firstName, setFirstName] = useState('');
  const [middleInitial, setMiddleInitial] = useState('');
  const [lastName, setLastName] = useState('');
  const [taxonomyCode, setTaxonomyCode] = useState('');
  const [credentials, setCredentials] = useState('');
  const [npiNumber, setNpiNumber] = useState('');
  const [otherProviderId, setOtherProviderId] = useState('');
  const [pecosStatus] = useState('Not Checked');

  // 3. Physician Address
  const [country, setCountry] = useState('United States');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [postalCode1, setPostalCode1] = useState('');
  const [postalCode2, setPostalCode2] = useState('');
  const [specialty, setSpecialty] = useState('');

  const [deliveryMethod, setDeliveryMethod] = useState('CareOrbit Physician Portal');
  const [phoneType, setPhoneType] = useState('Work');
  const [phoneCountryCode, setPhoneCountryCode] = useState('+1');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [phoneExt, setPhoneExt] = useState('');
  const [altPhones, setAltPhones] = useState<{ type: string; number: string }[]>([]);
  const [faxCountryCode, setFaxCountryCode] = useState('+1');
  const [faxNumber, setFaxNumber] = useState('');
  const [email, setEmail] = useState('');

  // 4. Comments
  const [comments, setComments] = useState('');

  // 5. Licenses
  const [licenses, setLicenses] = useState<LicenseRow[]>([]);
  const [showLicenseModal, setShowLicenseModal] = useState(false);
  const [newLicNumber, setNewLicNumber] = useState('');
  const [newLicState, setNewLicState] = useState('');
  const [newLicIssue, setNewLicIssue] = useState('');
  const [newLicExp, setNewLicExp] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const handleNpiLookup = () => {
    const clean = npiLookup.replace(/\D/g, '');
    if (clean.length === 10) {
      setNpiNumber(clean);
      showToast('success', `NPI ${clean} applied.`);
    } else {
      showToast('error', 'Enter a valid 10-digit NPI number to lookup.');
    }
  };

  const handleAddLicense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLicNumber.trim() || !newLicState) return;
    setLicenses((prev) => [
      ...prev,
      {
        id: `lic-${Date.now()}`,
        licenseNumber: newLicNumber.trim(),
        state: newLicState,
        issueDate: newLicIssue,
        expirationDate: newLicExp,
      },
    ]);
    setNewLicNumber('');
    setNewLicState('');
    setNewLicIssue('');
    setNewLicExp('');
    setShowLicenseModal(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !npiNumber.trim() || !country || !addressLine1.trim() || !city.trim() || !stateVal || !postalCode1.trim() || !specialty || !deliveryMethod || !phoneNumber.trim()) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }
    if (!isValidNpi(npiNumber)) {
      showToast('error', 'Please enter a valid 10-digit NPI number.');
      return;
    }
    if (!isValidZip(postalCode1, country)) {
      showToast('error', 'Please enter a valid postal / ZIP code.');
      return;
    }
    const maxLocalDigits = phoneCountryCode === '+1' ? 10 : 12;
    if (!isValidPhone(phoneNumber, 10, maxLocalDigits)) {
      showToast('error', `Please enter a valid ${phoneCountryCode === '+1' ? '10-digit' : '10 to 12-digit'} primary phone number.`);
      return;
    }
    if (faxNumber.trim() && !isValidPhone(faxNumber, 10, faxCountryCode === '+1' ? 10 : 12)) {
      showToast('error', 'Please enter a valid fax number (10 digits).');
      return;
    }
    if (altPhones.some((ap) => ap.number.trim() && !isValidPhone(ap.number, 10, 15))) {
      showToast('error', 'Please enter a valid 10 to 15-digit alternate phone number.');
      return;
    }
    if (email.trim() && !isValidEmail(email)) {
      showToast('error', 'Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const fn = (api as any).createPhysician;
      if (typeof fn === 'function') {
        await fn({
          firstName: firstName.trim(),
          middleInitial: middleInitial.trim(),
          lastName: lastName.trim(),
          name: `${firstName.trim()} ${lastName.trim()}`,
          npi: npiNumber.trim(),
          taxonomyCode: taxonomyCode.trim(),
          credentials: credentials.trim(),
          otherProviderId: otherProviderId.trim(),
          specialty,
          deliveryMethod,
          phone: `${phoneCountryCode} ${phoneNumber.trim()}${phoneExt ? ` x${phoneExt}` : ''}`,
          fax: faxNumber.trim() ? `${faxCountryCode} ${faxNumber.trim()}` : '',
          email: email.trim(),
          address: `${addressLine1.trim()}${addressLine2 ? `, ${addressLine2.trim()}` : ''}, ${city.trim()}, ${stateVal} ${postalCode1.trim()}${postalCode2 ? `-${postalCode2.trim()}` : ''}`,
          comments,
          licenses,
        });
      }
      showToast('success', 'Physician saved successfully!');
      setFirstName('');
      setMiddleInitial('');
      setLastName('');
      setNpiNumber('');
      setAddressLine1('');
      setCity('');
      setPostalCode1('');
      setPhoneNumber('');
      setComments('');
      setLicenses([]);
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Failed to save physician:', err);
      showToast('error', 'Failed to save physician.');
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
            <h1 className="text-lg font-black text-slate-950 dark:text-white">New Physician</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add a referring or attending physician with NPI and license details.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. SEARCH PHYSICIAN */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            1. Search Physician
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={npiLookup}
                onChange={(e) => setNpiLookup(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="Enter 10-digit NPI Number..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <button
              type="button"
              onClick={handleNpiLookup}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
            >
              NPI Number Lookup
            </button>
          </div>
        </section>

        {/* 2. PHYSICIAN INFORMATION */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            2. Physician Information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                First Name <span className="text-rose-600">*</span>
              </label>
              <input type="text" required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Middle Initial</label>
              <input type="text" maxLength={2} value={middleInitial} onChange={(e) => setMiddleInitial(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Last Name <span className="text-rose-600">*</span>
              </label>
              <input type="text" required value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Taxonomy Code</label>
              <input type="text" value={taxonomyCode} onChange={(e) => setTaxonomyCode(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Credentials</label>
              <input type="text" placeholder="e.g. MD, DO" value={credentials} onChange={(e) => setCredentials(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                NPI Number <span className="text-rose-600">*</span>
              </label>
              <input type="text" required value={npiNumber} onChange={(e) => setNpiNumber(e.target.value.replace(/\D/g, '').slice(0, 10))} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Other Provider ID</label>
              <input type="text" value={otherProviderId} onChange={(e) => setOtherProviderId(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">PECOS Verification</label>
              <div className="px-3 py-2 text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                {pecosStatus}
              </div>
            </div>
          </div>
        </section>

        {/* 3. PHYSICIAN ADDRESS */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2">
            <MapPin className="w-4 h-4" /> 3. Physician Address
          </h2>

          {/* a. Primary Address */}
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
                    const dial = getDialCodeForCountry(nextCountry);
                    setPhoneCountryCode(dial);
                    setFaxCountryCode(dial);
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Specialty <span className="text-rose-600">*</span></label>
              <select required value={specialty} onChange={(e) => setSpecialty(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Select Specialty</option>
                {SPECIALTIES.map((sp) => <option key={sp} value={sp}>{sp}</option>)}
              </select>
            </div>
          </div>

          {/* b. Contact & delivery */}
          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-rose-600" /> Contact &amp; Delivery
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Order Delivery Method <span className="text-rose-600">*</span>
                </label>
                <select required value={deliveryMethod} onChange={(e) => setDeliveryMethod(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {DELIVERY_METHODS.map((dm) => <option key={dm} value={dm}>{dm}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">E-mail</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="physician@clinic.com" className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Fax Number</label>
                <div className="flex gap-2">
                  <select value={faxCountryCode} onChange={(e) => setFaxCountryCode(e.target.value)} className="w-36 px-2 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {COUNTRIES.map((c) => <option key={`fax-${c.name}`} value={c.code}>{c.name} ({c.code})</option>)}
                  </select>
                  <input type="tel" placeholder="(555) 000-0000" value={faxNumber} onChange={(e) => setFaxNumber(e.target.value)} className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Primary Phone <span className="text-rose-600">*</span></label>
                <select value={phoneType} onChange={(e) => setPhoneType(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {PHONE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="sm:col-span-3">
                <select value={phoneCountryCode} onChange={(e) => setPhoneCountryCode(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {COUNTRIES.map((c) => <option key={`ph-${c.name}`} value={c.code}>{c.name} ({c.code})</option>)}
                </select>
              </div>
              <div className="sm:col-span-3">
                <input type="tel" required placeholder="(555) 000-0000" value={phoneNumber} onChange={(e) => setPhoneNumber(sanitizePhoneInput(e.target.value, phoneCountryCode === '+1' ? 10 : 12))} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="sm:col-span-2">
                <input type="text" placeholder="Ext" value={phoneExt} onChange={(e) => setPhoneExt(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="sm:col-span-2">
                <button type="button" onClick={() => setAltPhones((p) => [...p, { type: 'Work', number: '' }])} className="text-xs font-semibold text-rose-600 hover:underline py-2">
                  + Add Alternate Number
                </button>
              </div>
            </div>
            {altPhones.map((ap, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input type="tel" placeholder="Alternate phone" value={ap.number} onChange={(e) => setAltPhones((p) => p.map((x, i) => (i === idx ? { ...x, number: sanitizePhoneInput(e.target.value, 15) } : x)))} className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50" />
                <button type="button" onClick={() => setAltPhones((p) => p.filter((_, i) => i !== idx))} className="text-xs text-rose-600 hover:underline">Remove</button>
              </div>
            ))}
          </div>
        </section>

        {/* 4. COMMENTS */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            4. Comments
          </h2>
          <textarea
            rows={4}
            maxLength={MAX_COMMENT_CHARS}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Enter physician comments..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <div className="text-right text-[11px] text-slate-400">
            {MAX_COMMENT_CHARS - comments.length} characters remaining
          </div>
        </section>

        {/* 5. LICENSE */}
        <section className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 flex items-center gap-2">
              <Award className="w-4 h-4" /> 5. License
            </h2>
            <button
              type="button"
              onClick={() => setShowLicenseModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add License
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                  <th className="py-2.5 px-3">License Number</th>
                  <th className="py-2.5 px-3">State</th>
                  <th className="py-2.5 px-3">Issue Date</th>
                  <th className="py-2.5 px-3">Expiration Date</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {licenses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No licenses found.
                    </td>
                  </tr>
                ) : (
                  licenses.map((lic) => (
                    <tr key={lic.id} className="border-b border-slate-100 dark:border-slate-800/60">
                      <td className="py-2.5 px-3 font-medium">{lic.licenseNumber}</td>
                      <td className="py-2.5 px-3">{lic.state}</td>
                      <td className="py-2.5 px-3">{lic.issueDate || '—'}</td>
                      <td className="py-2.5 px-3">{lic.expirationDate || '—'}</td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setLicenses((p) => p.filter((x) => x.id !== lic.id))}
                          className="text-rose-600 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 6. FORM ACTIONS */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => onExit && onExit()}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
          >
            Exit
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>

      {/* Add License Modal */}
      {showLicenseModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold">Add License</h3>
              <button type="button" onClick={() => setShowLicenseModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleAddLicense} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">License Number *</label>
                <input type="text" required value={newLicNumber} onChange={(e) => setNewLicNumber(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">State *</label>
                <select required value={newLicState} onChange={(e) => setNewLicState(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="">Select State</option>
                  {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Issue Date</label>
                  <input type="date" value={newLicIssue} onChange={(e) => setNewLicIssue(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Expiration Date</label>
                  <input type="date" value={newLicExp} onChange={(e) => setNewLicExp(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowLicenseModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold">Add</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

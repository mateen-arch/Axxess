import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  PenTool,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';

interface HomeCareEditProfilePageProps {
  onClose: () => void;
}

interface CountryInfo {
  name: string;
  dialCode: string;
  states: string[];
}

const COUNTRIES: CountryInfo[] = [
  {
    name: 'United States',
    dialCode: '+1',
    states: [
      'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut',
      'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois',
      'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts',
      'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada',
      'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota',
      'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina',
      'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington',
      'West Virginia', 'Wisconsin', 'Wyoming',
    ],
  },
  {
    name: 'Canada',
    dialCode: '+1',
    states: [
      'Alberta', 'British Columbia', 'Manitoba', 'New Brunswick', 'Newfoundland and Labrador',
      'Northwest Territories', 'Nova Scotia', 'Nunavut', 'Ontario', 'Prince Edward Island',
      'Quebec', 'Saskatchewan', 'Yukon',
    ],
  },
  {
    name: 'United Kingdom',
    dialCode: '+44',
    states: ['England', 'Northern Ireland', 'Scotland', 'Wales'],
  },
  {
    name: 'Australia',
    dialCode: '+61',
    states: [
      'Australian Capital Territory', 'New South Wales', 'Northern Territory', 'Queensland',
      'South Australia', 'Tasmania', 'Victoria', 'Western Australia',
    ],
  },
  {
    name: 'Pakistan',
    dialCode: '+92',
    states: [
      'Azad Kashmir', 'Balochistan', 'Gilgit-Baltistan', 'Islamabad Capital Territory',
      'Khyber Pakhtunkhwa', 'Punjab', 'Sindh',
    ],
  },
  {
    name: 'India',
    dialCode: '+91',
    states: [
      'Andhra Pradesh', 'Assam', 'Bihar', 'Delhi', 'Gujarat', 'Haryana', 'Karnataka',
      'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Punjab', 'Rajasthan', 'Tamil Nadu',
      'Telangana', 'Uttar Pradesh', 'West Bengal',
    ],
  },
  { name: 'United Arab Emirates', dialCode: '+971', states: ['Abu Dhabi', 'Ajman', 'Dubai', 'Fujairah', 'Ras Al Khaimah', 'Sharjah', 'Umm Al Quwain'] },
  { name: 'Saudi Arabia', dialCode: '+966', states: ['Riyadh', 'Makkah', 'Madinah', 'Eastern Province', 'Asir', 'Qassim'] },
  { name: 'Germany', dialCode: '+49', states: ['Baden-Württemberg', 'Bavaria', 'Berlin', 'Brandenburg', 'Hamburg', 'Hesse', 'Lower Saxony', 'North Rhine-Westphalia', 'Saxony'] },
  { name: 'France', dialCode: '+33', states: ['Auvergne-Rhône-Alpes', 'Brittany', 'Grand Est', 'Hauts-de-France', 'Île-de-France', 'Normandy', 'Nouvelle-Aquitaine', 'Occitanie', 'Provence-Alpes-Côte d\'Azur'] },
  { name: 'Mexico', dialCode: '+52', states: ['Baja California', 'Chihuahua', 'Jalisco', 'Mexico City', 'Nuevo León', 'Puebla', 'Yucatán'] },
  { name: 'Philippines', dialCode: '+63', states: ['Metro Manila', 'Calabarzon', 'Central Luzon', 'Central Visayas', 'Davao Region'] },
  { name: 'Nigeria', dialCode: '+234', states: ['Abuja FCT', 'Kano', 'Lagos', 'Oyo', 'Rivers'] },
  { name: 'South Africa', dialCode: '+27', states: ['Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'Western Cape'] },
  { name: 'Brazil', dialCode: '+55', states: ['Bahia', 'Minas Gerais', 'Paraná', 'Rio de Janeiro', 'Rio Grande do Sul', 'São Paulo'] },
  { name: 'Japan', dialCode: '+81', states: ['Aichi', 'Fukuoka', 'Hokkaido', 'Kanagawa', 'Kyoto', 'Osaka', 'Tokyo'] },
  { name: 'China', dialCode: '+86', states: ['Beijing', 'Guangdong', 'Jiangsu', 'Shanghai', 'Sichuan', 'Zhejiang'] },
  { name: 'Singapore', dialCode: '+65', states: ['Central Region', 'East Region', 'North Region', 'North-East Region', 'West Region'] },
  { name: 'Ireland', dialCode: '+353', states: ['Connacht', 'Leinster', 'Munster', 'Ulster'] },
  { name: 'New Zealand', dialCode: '+64', states: ['Auckland', 'Canterbury', 'Otago', 'Waikato', 'Wellington'] },
];

export const HomeCareEditProfilePage: React.FC<HomeCareEditProfilePageProps> = ({ onClose }) => {
  const { authUser } = useHealthcare();

  // Password Modal
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Address
  const [addressType, setAddressType] = useState<'Home Address' | 'Mailing Address'>('Home Address');
  const [country, setCountry] = useState('United States');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateProvince, setStateProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [softwareLanguage, setSoftwareLanguage] = useState('English');

  // Electronic Signature
  const [currentSignature, setCurrentSignature] = useState('');
  const [newSignature, setNewSignature] = useState('');
  const [confirmSignature, setConfirmSignature] = useState('');

  // Primary & Alternate Phones
  const [primaryPhoneType, setPrimaryPhoneType] = useState<'Home' | 'Mobile' | 'Work' | 'Facility'>('Mobile');
  const [primaryPhoneNumber, setPrimaryPhoneNumber] = useState('');
  const [alternatePhones, setAlternatePhones] = useState<
    Array<{ id: string; type: 'Home' | 'Mobile' | 'Work' | 'Facility'; number: string }>
  >([]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedCountryObj = useMemo(
    () => COUNTRIES.find((c) => c.name === country) || COUNTRIES[0],
    [country]
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleCountryChange = (nextCountry: string) => {
    setCountry(nextCountry);
    setStateProvince('');
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New Password and Confirm New Password do not match.');
      return;
    }
    setIsPasswordModalOpen(false);
    setNewPassword('');
    setConfirmPassword('');
    showToast('Password updated successfully.');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (newSignature && newSignature !== confirmSignature) {
      setErrorMessage('New Signature and Confirm New Signature do not match.');
      return;
    }
    try {
      localStorage.setItem(
        `homecare_profile_${authUser?.id || 'user'}`,
        JSON.stringify({
          addressType,
          country,
          addressLine1,
          addressLine2,
          city,
          stateProvince,
          postalCode,
          softwareLanguage,
          primaryPhoneType,
          countryCode: selectedCountryObj.dialCode,
          primaryPhoneNumber,
          alternatePhones,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
    showToast('Profile settings saved successfully.');
  };

  return (
    <form onSubmit={handleSaveProfile} className="space-y-5 animate-in fade-in duration-300">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMessage}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-pearl-200/90 bg-white/95 p-4 sm:p-5 shadow-xs backdrop-blur-md dark:border-charcoal-700/80 dark:bg-charcoal-850/95">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <UserCog size={22} />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-950 dark:text-white">
              Edit Profile
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage your CareOrbit Home Care account password, address, electronic signature, and phone.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:bg-pearl-50 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <X size={13} />
            <span>Close</span>
          </button>
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 cursor-pointer"
          >
            <Save size={13} />
            <span>Save Profile</span>
          </button>
        </div>
      </div>

      {/* 1. Login Password */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-5 sm:p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              <Lock size={17} />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white">Login Password</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage your CareOrbit Home Care account password.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPasswordError('');
              setNewPassword('');
              setConfirmPassword('');
              setIsPasswordModalOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-800 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-slate-700 cursor-pointer"
          >
            <KeyRound size={14} />
            <span>Change Password</span>
          </button>
        </div>
      </section>

      {/* 2. Address */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-5 sm:p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
          <MapPin size={16} className="text-rose-600" />
          <span>Address — Primary Address</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Address Type
            </label>
            <select
              value={addressType}
              onChange={(e) => setAddressType(e.target.value as 'Home Address' | 'Mailing Address')}
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              <option value="Home Address">Home Address</option>
              <option value="Mailing Address">Mailing Address</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Country
            </label>
            <select
              value={country}
              onChange={(e) => handleCountryChange(e.target.value)}
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              {COUNTRIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Address Line 1
            </label>
            <input
              type="text"
              value={addressLine1}
              onChange={(e) => setAddressLine1(e.target.value)}
              placeholder="Street address"
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Address Line 2
            </label>
            <input
              type="text"
              value={addressLine2}
              onChange={(e) => setAddressLine2(e.target.value)}
              placeholder="Apt, suite, unit (optional)"
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              City/Town
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City or town"
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              State
            </label>
            <select
              value={stateProvince}
              onChange={(e) => setStateProvince(e.target.value)}
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              <option value="">-- Select State / Province --</option>
              {selectedCountryObj.states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Postal Code
            </label>
            <input
              type="text"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="Postal / ZIP code"
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Software Language
            </label>
            <select
              value={softwareLanguage}
              onChange={(e) => setSoftwareLanguage(e.target.value)}
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              <option value="English">English</option>
            </select>
          </div>
        </div>
      </section>

      {/* 3. Electronic Signature */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-5 sm:p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
            <PenTool size={16} className="text-rose-600" />
            <span>Electronic Signature</span>
          </div>

          <button
            type="button"
            onClick={() => {
              const targetEmail = authUser?.email || 'your registered email';
              showToast(`Signature reset instructions sent to ${targetEmail}.`);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Reset Signature</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Current Signature
            </label>
            <input
              type="password"
              value={currentSignature}
              onChange={(e) => setCurrentSignature(e.target.value)}
              placeholder="Current signature"
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              New Signature
            </label>
            <input
              type="password"
              value={newSignature}
              onChange={(e) => setNewSignature(e.target.value)}
              placeholder="New signature"
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Confirm New Signature
            </label>
            <input
              type="password"
              value={confirmSignature}
              onChange={(e) => setConfirmSignature(e.target.value)}
              placeholder="Confirm new signature"
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>
        </div>
      </section>

      {/* 4. Primary Phone */}
      <section className="rounded-2xl border border-pearl-200/90 bg-white p-5 sm:p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
            <Phone size={16} className="text-rose-600" />
            <span>Primary Phone</span>
          </div>

          <button
            type="button"
            onClick={() =>
              setAlternatePhones((prev) => [
                ...prev,
                { id: `alt-${Date.now()}`, type: 'Home', number: '' },
              ])
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-pearl-200 bg-pearl-50 px-3 text-xs font-bold text-slate-700 transition hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <Plus size={13} />
            <span>Add Alternate Number</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[160px_110px_1fr] gap-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Phone Type
            </label>
            <select
              value={primaryPhoneType}
              onChange={(e) => setPrimaryPhoneType(e.target.value as any)}
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              <option value="Home">Home</option>
              <option value="Mobile">Mobile</option>
              <option value="Work">Work</option>
              <option value="Facility">Facility</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Country Code
            </label>
            <select
              value={selectedCountryObj.dialCode}
              onChange={(e) => {
                const matched = COUNTRIES.find((c) => c.dialCode === e.target.value);
                if (matched) handleCountryChange(matched.name);
              }}
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-2.5 text-xs font-bold text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            >
              {Array.from(new Map(COUNTRIES.map((c) => [c.dialCode, c])).values()).map((c) => (
                <option key={c.name} value={c.dialCode}>
                  {c.dialCode} ({c.name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Phone Number
            </label>
            <input
              type="tel"
              value={primaryPhoneNumber}
              onChange={(e) => setPrimaryPhoneNumber(e.target.value)}
              placeholder="(000) 000-0000"
              className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
            />
          </div>
        </div>

        {alternatePhones.map((alt, idx) => (
          <div
            key={alt.id}
            className="grid grid-cols-1 sm:grid-cols-[160px_110px_1fr_auto] gap-3 items-end pt-2 border-t border-pearl-100 dark:border-charcoal-750"
          >
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Alternate {idx + 1}
              </label>
              <select
                value={alt.type}
                onChange={(e) =>
                  setAlternatePhones((prev) =>
                    prev.map((p) => (p.id === alt.id ? { ...p, type: e.target.value as any } : p))
                  )
                }
                className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
              >
                <option value="Home">Home</option>
                <option value="Mobile">Mobile</option>
                <option value="Work">Work</option>
                <option value="Facility">Facility</option>
              </select>
            </div>

            <div>
              <input
                type="text"
                readOnly
                value={selectedCountryObj.dialCode}
                className="h-10 w-full rounded-xl border border-pearl-200 bg-pearl-50 px-3 text-center text-xs font-bold text-slate-700 dark:border-charcoal-700 dark:bg-charcoal-900 dark:text-slate-300"
              />
            </div>

            <div>
              <input
                type="tel"
                value={alt.number}
                onChange={(e) =>
                  setAlternatePhones((prev) =>
                    prev.map((p) => (p.id === alt.id ? { ...p, number: e.target.value } : p))
                  )
                }
                placeholder="(000) 000-0000"
                className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
              />
            </div>

            <button
              type="button"
              onClick={() => setAlternatePhones((prev) => prev.filter((p) => p.id !== alt.id))}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-pearl-200 text-rose-600 hover:bg-rose-50 dark:border-charcoal-700 dark:hover:bg-rose-950/30 cursor-pointer"
              title="Remove number"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </section>

      {/* Bottom Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="h-10 rounded-xl border border-pearl-200 bg-white px-5 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-pearl-50 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
        >
          Close
        </button>
        <button
          type="submit"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-600 px-6 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 cursor-pointer"
        >
          <Save size={14} />
          <span>Save</span>
        </button>
      </div>

      {/* Change Password Modal */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-pearl-200 bg-white p-6 shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
            <div className="flex items-center justify-between border-b border-pearl-200 pb-3 dark:border-charcoal-700">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Change Password</h3>
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {passwordError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs font-bold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                {passwordError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Enter New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="h-10 w-full rounded-xl border border-pearl-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="h-9 rounded-xl border border-pearl-200 px-4 text-xs font-bold text-slate-600 hover:bg-pearl-50 dark:border-charcoal-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePasswordSubmit}
                className="h-9 rounded-xl bg-rose-600 px-5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
              >
                Save Password
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
};

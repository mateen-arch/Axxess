import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Building2,
  Mail,
  Phone,
  Globe,
  MapPin,
  Briefcase,
  User,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  X,
  RefreshCw,
} from 'lucide-react';
import { CareOrbitLogo } from '../../assets/CareOrbitLogo';
import {
  ALL_COUNTRIES,
  getDialCodeForCountry,
  getStatesForCountry,
} from '../homecare/countryData';
import { isValidPhoneForDialCode } from '../../utils/validation';

export const COUNTRY_STATE_MAP: Record<string, string[]> = {
  'United States': [
    'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware',
    'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa',
    'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota',
    'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey',
    'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon',
    'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah',
    'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
  ],
  Canada: [
    'Alberta', 'British Columbia', 'Manitoba', 'New Brunswick', 'Newfoundland and Labrador',
    'Northwest Territories', 'Nova Scotia', 'Nunavut', 'Ontario', 'Prince Edward Island',
    'Quebec', 'Saskatchewan', 'Yukon',
  ],
  'United Kingdom': ['England', 'Northern Ireland', 'Scotland', 'Wales'],
  Australia: [
    'Australian Capital Territory', 'New South Wales', 'Northern Territory', 'Queensland',
    'South Australia', 'Tasmania', 'Victoria', 'Western Australia',
  ],
  'United Arab Emirates': [
    'Abu Dhabi', 'Ajman', 'Dubai', 'Fujairah', 'Ras Al Khaimah', 'Sharjah', 'Umm Al Quwain',
  ],
  Pakistan: [
    'Azad Kashmir', 'Balochistan', 'Gilgit-Baltistan', 'Islamabad Capital Territory',
    'Khyber Pakhtunkhwa', 'Punjab', 'Sindh',
  ],
  India: [
    'Delhi', 'Gujarat', 'Karnataka', 'Kerala', 'Maharashtra', 'Punjab', 'Rajasthan',
    'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'West Bengal',
  ],
  Other: [],
};

const apiBase = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://axxess-production-fb61b11f.up.railway.app' : '')
)
  .trim()
  .replace(/\/+$/, '');

interface BookDemoFormProps {
  onClose?: () => void;
  compact?: boolean;
}

export const BookDemoForm: React.FC<BookDemoFormProps> = ({ onClose, compact = false }) => {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    country: 'United States',
    state: '',
    companyName: '',
    jobTitle: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedInquiry, setSubmittedInquiry] = useState<{ id: string; createdAt: string } | null>(null);

  const availableStates = useMemo(() => getStatesForCountry(form.country), [form.country]);
  const dialCode = useMemo(() => getDialCodeForCountry(form.country), [form.country]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValidPhoneForDialCode(form.phone, dialCode)) {
      setError(
        dialCode === '+1'
          ? 'Please enter a valid 10-digit phone number for United States/Canada.'
          : `Please enter a valid phone number (7–15 digits) for ${form.country} (${dialCode}).`
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${apiBase}/api/public/demo-inquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || 'Could not submit your demo request.');
      }
      setSubmittedInquiry({
        id: result.inquiry?.id || '',
        createdAt: result.inquiry?.createdAt || new Date().toISOString(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit your demo request.');
    } finally {
      setBusy(false);
    }
  };

  if (submittedInquiry) {
    const refCode = submittedInquiry.id
      ? `INQ-${String(submittedInquiry.id).slice(0, 6).toUpperCase()}`
      : 'INQ-RECEIVED';

    return (
      <div role="status" className="space-y-5 py-2 text-center sm:text-left">
        <div className="flex flex-col sm:flex-row items-center gap-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <div className="text-sm font-black text-emerald-950 dark:text-emerald-100">
              Demo Request Submitted Successfully!
            </div>
            <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-200/90">
              Reference ID: <span className="font-mono font-bold">{refCode}</span> • Logged for{' '}
              <strong>{form.companyName}</strong>
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-pearl-200 bg-pearl-50/70 p-4 dark:border-charcoal-700 dark:bg-charcoal-800/60">
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-3">
            What Happens Next
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left text-xs">
            {[
              { step: '1', title: 'Inquiry Logged', desc: 'Your request is now in the CareOrbit Sales queue.' },
              { step: '2', title: 'Sales Follow-up', desc: 'A dedicated specialist reaches out to confirm your needs.' },
              { step: '3', title: 'Live Walkthrough', desc: 'Receive a calendar invite & meeting link for your demo.' },
              { step: '4', title: 'Agency Onboarding', desc: 'Select your plan & panels when ready to launch.' },
            ].map((item) => (
              <div
                key={item.step}
                className="flex items-start gap-2.5 rounded-xl bg-white p-2.5 border border-pearl-200/80 dark:bg-charcoal-850 dark:border-charcoal-700"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 text-[10px] font-black text-white">
                  {item.step}
                </span>
                <div>
                  <div className="font-extrabold text-slate-900 dark:text-white">{item.title}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              setSubmittedInquiry(null);
              setForm({
                firstName: '',
                lastName: '',
                email: '',
                phone: '',
                country: 'United States',
                state: '',
                companyName: '',
                jobTitle: '',
              });
            }}
            className="rounded-xl border border-pearl-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-pearl-100 dark:border-charcoal-700 dark:text-slate-200 cursor-pointer"
          >
            Submit Another Request
          </button>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-black text-white shadow-sm cursor-pointer"
            >
              Done
            </button>
          ) : (
            <a
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-black text-white shadow-sm"
            >
              <span>Back to Sign In</span>
              <ArrowRight size={14} />
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={compact ? 'space-y-3.5' : 'space-y-4'}>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            First Name *
          </label>
          <div className="relative">
            <User size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              required
              type="text"
              value={form.firstName}
              onChange={(e) => setForm((c) => ({ ...c, firstName: e.target.value }))}
              placeholder="Sarah"
              className="w-full rounded-xl border border-pearl-200 bg-pearl-50/60 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Last Name *
          </label>
          <div className="relative">
            <User size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              required
              type="text"
              value={form.lastName}
              onChange={(e) => setForm((c) => ({ ...c, lastName: e.target.value }))}
              placeholder="Connor"
              className="w-full rounded-xl border border-pearl-200 bg-pearl-50/60 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Business Email *
          </label>
          <div className="relative">
            <Mail size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm((c) => ({ ...c, email: e.target.value }))}
              placeholder="sarah@agencyhealth.com"
              className="w-full rounded-xl border border-pearl-200 bg-pearl-50/60 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Phone Number ({dialCode}) *
          </label>
          <div className="relative">
            <Phone size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              required
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((c) => ({ ...c, phone: e.target.value }))}
              placeholder={`${dialCode} ...`}
              className="w-full rounded-xl border border-pearl-200 bg-pearl-50/60 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Country *
          </label>
          <div className="relative">
            <Globe size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              required
              value={form.country}
              onChange={(e) => {
                const nextCountry = e.target.value;
                const nextDial = getDialCodeForCountry(nextCountry);
                setForm((c) => ({
                  ...c,
                  country: nextCountry,
                  state: '',
                  phone: c.phone.trim() ? c.phone : `${nextDial} `,
                }));
              }}
              className="w-full rounded-xl border border-pearl-200 bg-pearl-50/60 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
            >
              {ALL_COUNTRIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.dialCode})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            State / Province *
          </label>
          <div className="relative">
            <MapPin size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            {availableStates.length > 0 ? (
              <select
                required
                value={form.state}
                onChange={(e) => setForm((c) => ({ ...c, state: e.target.value }))}
                className="w-full rounded-xl border border-pearl-200 bg-pearl-50/60 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
              >
                <option value="">Select {form.country} state/region...</option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            ) : (
              <input
                required
                type="text"
                value={form.state}
                onChange={(e) => setForm((c) => ({ ...c, state: e.target.value }))}
                placeholder="Enter state, province, or region"
                className="w-full rounded-xl border border-pearl-200 bg-pearl-50/60 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
              />
            )}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Company / Agency Name *
          </label>
          <div className="relative">
            <Building2 size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              required
              type="text"
              value={form.companyName}
              onChange={(e) => setForm((c) => ({ ...c, companyName: e.target.value }))}
              placeholder="Sunrise Home Health LLC"
              className="w-full rounded-xl border border-pearl-200 bg-pearl-50/60 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Job Title <span className="font-normal text-slate-400">(Optional)</span>
          </label>
          <div className="relative">
            <Briefcase size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={form.jobTitle}
              onChange={(e) => setForm((c) => ({ ...c, jobTitle: e.target.value }))}
              placeholder="Administrator / Director of Nursing"
              className="w-full rounded-xl border border-pearl-200 bg-pearl-50/60 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
          <span>No commitment • Personalized walkthrough</span>
        </span>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 px-5 py-2.5 text-xs font-black text-white shadow-md shadow-rose-600/20 transition cursor-pointer disabled:opacity-60"
        >
          {busy ? (
            <>
              <RefreshCw size={14} className="animate-spin" />
              <span>Submitting...</span>
            </>
          ) : (
            <>
              <CalendarCheck2 size={15} />
              <span>Book My Demo</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};

export const BookDemoModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs font-sans"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-demo-modal-title"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl border border-pearl-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center justify-between bg-gradient-to-r from-rose-700 via-rose-800 to-slate-900 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-rose-200">
                CareOrbit Platform Walkthrough
              </span>
              <h2 id="book-demo-modal-title" className="text-lg font-black tracking-tight">
                Book a Personalized Demo
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Book a Demo modal"
            className="rounded-xl bg-white/10 p-2 text-white/80 hover:bg-white/20 hover:text-white transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[82vh] overflow-y-auto p-6">
          <BookDemoForm onClose={onClose} compact />
        </div>
      </div>
    </div>
  );
};

export const DemoRequestPage: React.FC = () => {
  return (
    <main className="min-h-screen bg-gradient-to-br from-pearl-100 via-white to-rose-50 px-4 py-10 text-slate-900 dark:from-charcoal-950 dark:via-charcoal-900 dark:to-rose-950/30 dark:text-white font-sans">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <a href="/" className="inline-flex items-center gap-2.5">
            <CareOrbitLogo size="sm" />
            <span className="text-sm font-black tracking-tight">CareOrbit</span>
          </a>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-rose-300 hover:text-rose-600 dark:border-charcoal-700 dark:bg-charcoal-850 dark:text-slate-200"
          >
            <ArrowLeft size={14} />
            <span>Back to Sign In</span>
          </a>
        </div>

        <div className="mt-7 grid grid-cols-1 overflow-hidden rounded-3xl border border-pearl-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-850 lg:grid-cols-5">
          <div className="bg-gradient-to-br from-rose-700 via-rose-800 to-slate-900 p-8 text-white lg:col-span-2 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-rose-100">
                Book a Demo
              </span>
              <h1 className="mt-4 text-2xl font-black leading-snug tracking-tight">
                See CareOrbit in action for your agency
              </h1>
              <p className="mt-3 text-xs leading-relaxed text-rose-100/90">
                Schedule a tailored walkthrough of CareOrbit Central, Home Health EHR, and Home Care with our platform specialists.
              </p>

              <ul className="mt-6 space-y-3 text-xs text-rose-100">
                {[
                  'Centralized census, intake & scheduling',
                  'OASIS-E clinical documentation & EVV',
                  'Multi-branch role & compliance controls',
                  'Guided agency onboarding & data setup',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="shrink-0 text-emerald-300" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 border-t border-white/15 pt-4 text-[11px] text-rose-100/80">
              Submitted inquiries are reviewed directly by the CareOrbit Sales &amp; Onboarding team.
            </div>
          </div>

          <div className="p-7 sm:p-9 lg:col-span-3">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">Request Your Live Demo</h2>
            <p className="mt-1 mb-5 text-xs text-slate-500 dark:text-slate-400">
              Complete the form below and our team will reach out with scheduling options.
            </p>
            <BookDemoForm />
          </div>
        </div>
      </div>
    </main>
  );
};

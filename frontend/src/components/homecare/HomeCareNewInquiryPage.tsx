import React, { useState, useEffect } from 'react';
import { ClipboardList, CheckCircle2, AlertTriangle, Phone } from 'lucide-react';
import { api } from '../../services/api';
import { isValidPhone } from '../../utils/validation';

interface HomeCareNewInquiryPageProps {
  onCancel?: () => void;
  onSuccess?: () => void;
}

const PHONE_TYPES = ['Home', 'Mobile', 'Work', 'Facility'];
import { ALL_COUNTRIES as COUNTRY_CODES } from './countryData';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';

export const HomeCareNewInquiryPage: React.FC<HomeCareNewInquiryPageProps> = ({
  onCancel,
  onSuccess,
}) => {
  const branches = useAgencyBranches();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  // a. Contact information
  const [contactFirstName, setContactFirstName] = useState('');
  const [contactMI, setContactMI] = useState('');
  const [contactLastName, setContactLastName] = useState('');
  const [contactPhoneType, setContactPhoneType] = useState('Mobile');
  const [contactCountryCode, setContactCountryCode] = useState('+1');
  const [contactPhone, setContactPhone] = useState('');

  // b. Client information
  const [clientFirstName, setClientFirstName] = useState('');
  const [clientMI, setClientMI] = useState('');
  const [clientLastName, setClientLastName] = useState('');
  const [clientPhoneType, setClientPhoneType] = useState('Mobile');
  const [clientCountryCode, setClientCountryCode] = useState('+1');
  const [clientPhone, setClientPhone] = useState('');

  // c. Inquiry details
  const [branch, setBranch] = useState('Standard Home Care');
  const [inquiryDate, setInquiryDate] = useState(todayStr);

  // d. Comments
  const [comments, setComments] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const fn = (api as any).getTemplates;
    if (typeof fn === 'function') {
      fn()
        .then((res: any) => setTemplates(Array.isArray(res) ? res : res?.templates || []))
        .catch(() => {});
    }
  }, []);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const handleTemplateSelect = (tplId: string) => {
    setSelectedTemplateId(tplId);
    const tpl = templates.find((t) => String(t.id) === tplId);
    if (tpl) {
      const text = tpl.text || tpl.content || tpl.title || '';
      setComments((prev) => (prev ? `${prev}\n${text}` : text));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactFirstName.trim() || !contactLastName.trim() || !contactPhone.trim() || !branch || !inquiryDate) {
      showToast('error', 'Please fill in all required fields marked with *.');
      return;
    }
    if (!isValidPhone(contactPhone, 10, contactCountryCode === '+1' ? 10 : 12)) {
      showToast('error', 'Please enter a valid 10-digit contact phone number.');
      return;
    }
    if (clientPhone.trim() && !isValidPhone(clientPhone, 10, clientCountryCode === '+1' ? 10 : 12)) {
      showToast('error', 'Please enter a valid 10-digit client phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const fn = (api as any).createInquiry || api.createReferral;
      await fn({
        firstName: clientFirstName.trim() || contactFirstName.trim(),
        middleInitial: clientMI.trim() || contactMI.trim(),
        lastName: clientLastName.trim() || contactLastName.trim(),
        phone: clientPhone.trim()
          ? `${clientCountryCode} ${clientPhone.trim()}`
          : `${contactCountryCode} ${contactPhone.trim()}`,
        contactName: `${contactFirstName.trim()} ${contactMI ? `${contactMI.trim()} ` : ''}${contactLastName.trim()}`,
        contactPhone: `${contactCountryCode} ${contactPhone.trim()}`,
        branch,
        referralDate: inquiryDate,
        inquiryDate,
        comments,
        referralType: 'Inquiry',
        status: 'Inquiry',
      });

      showToast('success', 'Inquiry saved successfully!');
      setContactFirstName('');
      setContactMI('');
      setContactLastName('');
      setContactPhone('');
      setClientFirstName('');
      setClientMI('');
      setClientLastName('');
      setClientPhone('');
      setComments('');
      setSelectedTemplateId('');
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Failed to save inquiry:', err);
      showToast('error', 'Failed to save inquiry. Please try again.');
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
            <ClipboardList size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">New Inquiry</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Record a new home care service inquiry for prospective clients.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-rose-600 font-bold">*</span> = Required field
        </div>
      </div>

      {/* Form Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-6"
      >
        {/* a. Contact information */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            Contact Information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Contact First Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={contactFirstName}
                onChange={(e) => setContactFirstName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Contact M.I.
              </label>
              <input
                type="text"
                maxLength={2}
                value={contactMI}
                onChange={(e) => setContactMI(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Contact Last Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={contactLastName}
                onChange={(e) => setContactLastName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                <Phone className="w-3 h-3 text-rose-600" /> Contact Phone <span className="text-rose-600">*</span>
              </label>
              <select
                value={contactPhoneType}
                onChange={(e) => setContactPhoneType(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {PHONE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="sm:col-span-4">
              <select
                value={contactCountryCode}
                onChange={(e) => setContactCountryCode(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {COUNTRY_CODES.map((c) => <option key={c.name} value={c.code}>{c.name} ({c.code})</option>)}
              </select>
            </div>
            <div className="sm:col-span-5">
              <input
                type="tel"
                required
                placeholder="(555) 000-0000"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>

        {/* b. Client information */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            Client Information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Client First Name
              </label>
              <input
                type="text"
                value={clientFirstName}
                onChange={(e) => setClientFirstName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Client M.I.
              </label>
              <input
                type="text"
                maxLength={2}
                value={clientMI}
                onChange={(e) => setClientMI(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Client Last Name
              </label>
              <input
                type="text"
                value={clientLastName}
                onChange={(e) => setClientLastName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Client Phone Number
              </label>
              <select
                value={clientPhoneType}
                onChange={(e) => setClientPhoneType(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {PHONE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="sm:col-span-4">
              <select
                value={clientCountryCode}
                onChange={(e) => setClientCountryCode(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {COUNTRY_CODES.map((c) => <option key={`cl-${c.name}`} value={c.code}>{c.name} ({c.code})</option>)}
              </select>
            </div>
            <div className="sm:col-span-5">
              <input
                type="tel"
                placeholder="(555) 000-0000"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>

        {/* c. Inquiry details */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
            Inquiry Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Branch <span className="text-rose-600">*</span>
              </label>
              <select
                required
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {branches.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Inquiry Date <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                required
                value={inquiryDate}
                onChange={(e) => setInquiryDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>

        {/* d. Comments */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600">Comments</h2>
            <select
              value={selectedTemplateId}
              onChange={(e) => handleTemplateSelect(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">Select Template</option>
              {templates.map((tpl: any) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.title || tpl.name}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={4}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Enter inquiry comments..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>

        {/* 3. FORM ACTIONS */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => onCancel && onCancel()}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
          >
            Cancel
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
    </div>
  );
};

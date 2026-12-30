import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ALL_COUNTRIES,
  getDialCodeForCountry,
  getStatesForCountry,
  isValidPhoneForDialCode,
} from '../utils/countryData';
import {
  BriefcaseBusiness,
  Search,
  RefreshCw,
  CalendarClock,
  UserCheck,
  Building2,
  XCircle,
  MessageSquarePlus,
  Video,
  History,
  Edit3,
  X,
  Info,
  Sparkles,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import {
  AdminDemo,
  AdminInquiry,
  AdminInquiryFollowup,
  AdminPlatformUser,
  AdminSubscriptionPlan,
  DemoStatus,
  InquiryStatus,
} from '../types/admin';

const INQUIRY_STATUS_META: Record<InquiryStatus, { label: string; badgeClass: string }> = {
  new: {
    label: 'New',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300',
  },
  contacted: {
    label: 'Contacted',
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-300',
  },
  demo_scheduled: {
    label: 'Demo Scheduled',
    badgeClass: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/50 dark:bg-violet-950/40 dark:text-violet-300',
  },
  demo_completed: {
    label: 'Demo Completed',
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-900/50 dark:bg-teal-950/40 dark:text-teal-300',
  },
  follow_up_required: {
    label: 'Follow-up Required',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
  converted: {
    label: 'Converted',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  lost: {
    label: 'Lost',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300',
  },
};

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function suggestAgencyCode(company: string): string {
  const cleaned = company
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 14);
  return cleaned.length >= 2 ? cleaned : `AGY-${Math.floor(1000 + Math.random() * 9000)}`;
}

export const SalesDemoManagementPage: React.FC = () => {
  const { showToast } = useAdmin();

  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [salesTeam, setSalesTeam] = useState<AdminPlatformUser[]>([]);
  const [plans, setPlans] = useState<AdminSubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InquiryStatus>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Inquiry Detail / History / Edit / Follow-up Modal
  const [activeInquiry, setActiveInquiry] = useState<AdminInquiry | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [followups, setFollowups] = useState<AdminInquiryFollowup[]>([]);
  const [demos, setDemos] = useState<AdminDemo[]>([]);
  const [followupNote, setFollowupNote] = useState('');
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    country: '',
    state: '',
    companyName: '',
    jobTitle: '',
    assignedTo: '',
    status: 'new' as InquiryStatus,
  });

  // Schedule / Reschedule Demo Modal
  const [demoModalInquiry, setDemoModalInquiry] = useState<AdminInquiry | null>(null);
  const [editingDemo, setEditingDemo] = useState<AdminDemo | null>(null);
  const [demoForm, setDemoForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    time: '10:00',
    assignedTo: '',
    meetingLink: '',
    status: 'scheduled' as DemoStatus,
    notes: '',
  });

  // Convert Inquiry to Agency Modal
  const [convertInquiry, setConvertInquiry] = useState<AdminInquiry | null>(null);
  const [convertForm, setConvertForm] = useState({
    name: '',
    displayName: '',
    legalName: '',
    code: '',
    adminName: '',
    email: '',
    phone: '',
    country: '',
    state: '',
    city: '',
    address: '',
    agencyType: 'Home Health Agency',
    subscriptionPlanId: '',
    subscriptionStartDate: new Date().toISOString().slice(0, 10),
    subscriptionEndDate: '',
    panelAccess: ['central', 'home_health'] as string[],
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [inqRes, usersRes, plansRes] = await Promise.all([
        adminApi.getInquiries({
          search: search.trim() || undefined,
          status: statusFilter,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
        adminApi.getPlatformUsers().catch(() => ({ success: true, users: [] as AdminPlatformUser[] })),
        adminApi.getSubscriptionPlans().catch(() => ({ success: true, plans: [] as AdminSubscriptionPlan[] })),
      ]);
      if (inqRes.success) setInquiries(inqRes.inquiries || []);
      if (usersRes.success) setSalesTeam(usersRes.users || []);
      if (plansRes.success) setPlans(plansRes.plans || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load inquiries', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, startDate, endDate, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const total = inquiries.length;
    const newCount = inquiries.filter((i) => i.status === 'new').length;
    const scheduled = inquiries.filter((i) => i.status === 'demo_scheduled').length;
    const converted = inquiries.filter((i) => i.status === 'converted').length;
    return { total, newCount, scheduled, converted };
  }, [inquiries]);

  const openInquiryWorkspace = async (inq: AdminInquiry) => {
    setActiveInquiry(inq);
    setEditForm({
      firstName: inq.first_name,
      lastName: inq.last_name,
      email: inq.email,
      phone: inq.phone,
      country: inq.country,
      state: inq.state,
      companyName: inq.company_name,
      jobTitle: inq.job_title || '',
      assignedTo: inq.assigned_to || '',
      status: inq.status,
    });
    setFollowupNote('');
    setFollowups([]);
    setDemos([]);
    try {
      setHistoryLoading(true);
      const res = await adminApi.getInquiryHistory(inq.id);
      if (res.success) {
        setFollowups(res.followups || []);
        setDemos(res.demos || []);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load inquiry history', 'error');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSaveInquiryDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInquiry) return;
    try {
      setSaving(true);
      await adminApi.updateInquiry(activeInquiry.id, {
        ...editForm,
        assignedTo: editForm.assignedTo || null,
      });
      showToast('Inquiry details updated', 'success');
      await loadData();
      setActiveInquiry(null);
    } catch (err: any) {
      showToast(err?.message || 'Failed to update inquiry', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddFollowup = async () => {
    if (!activeInquiry || !followupNote.trim()) return;
    try {
      setSaving(true);
      await adminApi.addInquiryFollowup(activeInquiry.id, followupNote.trim());
      setFollowupNote('');
      showToast('Follow-up note added', 'success');
      const res = await adminApi.getInquiryHistory(activeInquiry.id);
      if (res.success) {
        setFollowups(res.followups || []);
        setDemos(res.demos || []);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to add follow-up note', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openScheduleDemoModal = (inq: AdminInquiry, existingDemo?: AdminDemo | null) => {
    setDemoModalInquiry(inq);
    setEditingDemo(existingDemo || null);
    if (existingDemo) {
      const dt = new Date(existingDemo.scheduled_at);
      const localDate = !Number.isNaN(dt.getTime())
        ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
        : new Date().toISOString().slice(0, 10);
      const timeStr = !Number.isNaN(dt.getTime())
        ? `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
        : '10:00';
      setDemoForm({
        date: localDate,
        time: timeStr,
        assignedTo: existingDemo.assigned_to || inq.assigned_to || '',
        meetingLink: existingDemo.meeting_link || '',
        status: existingDemo.status || 'rescheduled',
        notes: existingDemo.notes || '',
      });
    } else {
      setDemoForm({
        date: new Date().toISOString().slice(0, 10),
        time: '10:00',
        assignedTo: inq.assigned_to || '',
        meetingLink: '',
        status: 'scheduled',
        notes: '',
      });
    }
  };

  const handleSaveDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoModalInquiry) return;
    const localDt = new Date(`${demoForm.date}T${demoForm.time}:00`);
    const scheduledAt = localDt.toISOString();
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const scheduledAtDisplay = localDt.toLocaleString('en-US', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone,
    });
    try {
      setSaving(true);
      if (editingDemo) {
        await adminApi.updateDemo(editingDemo.id, {
          scheduledAt,
          timeZone,
          scheduledAtDisplay,
          assignedTo: demoForm.assignedTo || null,
          meetingLink: demoForm.meetingLink.trim() || null,
          status: demoForm.status,
          notes: demoForm.notes.trim() || null,
        } as any);
        showToast('Demo updated', 'success');
      } else {
        await adminApi.scheduleInquiryDemo(demoModalInquiry.id, {
          scheduledAt,
          timeZone,
          scheduledAtDisplay,
          assignedTo: demoForm.assignedTo || null,
          meetingLink: demoForm.meetingLink.trim() || undefined,
          status: demoForm.status,
          notes: demoForm.notes.trim() || undefined,
        } as any);
        showToast('Demo scheduled successfully', 'success');
      }
      setDemoModalInquiry(null);
      await loadData();
      if (activeInquiry && activeInquiry.id === demoModalInquiry.id) {
        const res = await adminApi.getInquiryHistory(activeInquiry.id);
        if (res.success) {
          setFollowups(res.followups || []);
          setDemos(res.demos || []);
        }
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to save demo', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkLost = async (inq: AdminInquiry) => {
    try {
      await adminApi.updateInquiry(inq.id, { status: 'lost' });
      showToast(`Marked ${inq.company_name} as Lost`, 'info');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update inquiry status', 'error');
    }
  };

  const openConvertModal = (inq: AdminInquiry) => {
    setConvertInquiry(inq);
    setConvertForm({
      name: inq.company_name,
      displayName: inq.company_name,
      legalName: inq.company_name,
      code: suggestAgencyCode(inq.company_name),
      adminName: `${inq.first_name} ${inq.last_name}`.trim(),
      email: inq.email,
      phone: inq.phone,
      country: inq.country,
      state: inq.state,
      city: '',
      address: '',
      agencyType: 'Home Health Agency',
      subscriptionPlanId: plans.find((p) => p.status === 'active')?.id || '',
      subscriptionStartDate: new Date().toISOString().slice(0, 10),
      subscriptionEndDate: '',
      panelAccess: ['central', 'home_health'],
    });
  };

  const toggleConvertPanel = (panel: string) => {
    setConvertForm((prev) => ({
      ...prev,
      panelAccess: prev.panelAccess.includes(panel)
        ? prev.panelAccess.filter((p) => p !== panel)
        : [...prev.panelAccess, panel],
    }));
  };

  const handleConvertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertInquiry) return;
    const dialCode = getDialCodeForCountry(convertForm.country);
    if (convertForm.phone.trim() && !isValidPhoneForDialCode(convertForm.phone, dialCode)) {
      showToast(
        dialCode === '+1'
          ? 'Please enter a valid 10-digit phone number for United States/Canada.'
          : `Please enter a valid phone number (7–15 digits) for ${convertForm.country || 'the selected country'} (${dialCode}).`,
        'warning'
      );
      return;
    }
    try {
      setSaving(true);
      const res = await adminApi.convertInquiryToAgency(convertInquiry.id, {
        name: convertForm.name.trim(),
        displayName: convertForm.displayName.trim(),
        legalName: convertForm.legalName.trim(),
        code: convertForm.code.trim().toUpperCase(),
        adminName: convertForm.adminName.trim(),
        email: convertForm.email.trim(),
        phone: convertForm.phone.trim(),
        country: convertForm.country.trim(),
        state: convertForm.state.trim(),
        city: convertForm.city.trim(),
        address: convertForm.address.trim(),
        agencyType: convertForm.agencyType,
        subscriptionPlanId: convertForm.subscriptionPlanId || undefined,
        subscriptionStartDate: convertForm.subscriptionStartDate || undefined,
        subscriptionEndDate: convertForm.subscriptionEndDate || undefined,
        panelAccess: convertForm.panelAccess,
      });
      showToast(
        res.invitationSent
          ? `Converted ${convertForm.name} into an Agency and emailed admin invitation!`
          : `Converted ${convertForm.name} into an Agency!`,
        'success'
      );
      setConvertInquiry(null);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to convert inquiry', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
            <BriefcaseBusiness className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Sales & Demo Management
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Manage website &ldquo;Book a Demo&rdquo; inquiries, sales follow-ups, demo scheduling, and agency conversion.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Lead Lifecycle Notice */}
      <div className="flex items-center gap-3 rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-3 text-xs text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200">
        <Info className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
        <span>
          <strong>Sales & Conversion Workflow:</strong> Website &ldquo;Book a Demo&rdquo; submissions enter as Lead/Inquiry records and remain leads until a Superadmin explicitly converts them into a registered Agency.
        </span>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Total Inquiries', value: stats.total, icon: BriefcaseBusiness, tone: 'text-crimson-600 bg-crimson-50 dark:bg-crimson-950/40' },
          { label: 'New Leads', value: stats.newCount, icon: Sparkles, tone: 'text-sky-600 bg-sky-50 dark:bg-sky-950/40' },
          { label: 'Demos Scheduled', value: stats.scheduled, icon: CalendarClock, tone: 'text-violet-600 bg-violet-50 dark:bg-violet-950/40' },
          { label: 'Converted Agencies', value: stats.converted, icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' },
        ].map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              style={{ animationDelay: `${idx * 45}ms` }}
              className="animate-slideUp flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800"
            >
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{item.value}</p>
              </div>
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.tone}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search inquiry ID, contact, company, email, phone..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-crimson-500 focus:bg-white dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[11px] font-semibold text-slate-500">From</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
            />
            <label className="text-[11px] font-semibold text-slate-500">To</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
            />
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="rounded-lg px-2 py-1 text-[11px] font-semibold text-crimson-600 hover:bg-crimson-50"
              >
                Clear Dates
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-charcoal-700">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              statusFilter === 'all'
                ? 'bg-crimson-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-charcoal-750 dark:text-slate-300'
            }`}
          >
            All
          </button>
          {(Object.keys(INQUIRY_STATUS_META) as InquiryStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === st
                  ? 'bg-crimson-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-charcoal-750 dark:text-slate-300'
              }`}
            >
              {INQUIRY_STATUS_META[st].label}
            </button>
          ))}
        </div>
      </div>

      {/* Inquiries Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
            Loading website inquiries from PostgreSQL...
          </div>
        ) : inquiries.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
            No demo inquiries match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-750 dark:text-slate-300">
                  <th className="px-4 py-3">Inquiry ID</th>
                  <th className="px-4 py-3">Contact & Job Title</th>
                  <th className="px-4 py-3">Company Name</th>
                  <th className="px-4 py-3">Email & Phone</th>
                  <th className="px-4 py-3">Country & State</th>
                  <th className="px-4 py-3">Assigned Executive</th>
                  <th className="px-4 py-3">Inquiry Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-charcoal-700">
                {inquiries.map((inq) => {
                  const meta = INQUIRY_STATUS_META[inq.status] || INQUIRY_STATUS_META.new;
                  const isClosed = inq.status === 'converted' || inq.status === 'lost';
                  return (
                    <tr
                      key={inq.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-charcoal-750/50"
                    >
                      <td className="px-4 py-3 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        INQ-{inq.id.slice(0, 6).toUpperCase()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {inq.first_name} {inq.last_name}
                        </div>
                        <div className="text-[11px] text-slate-400">{inq.job_title || '—'}</div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                        {inq.company_name}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-700 dark:text-slate-200">{inq.email}</div>
                        <div className="text-[11px] text-slate-400">{inq.phone}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                        {[inq.state, inq.country].filter(Boolean).join(', ')}
                      </td>
                      <td className="px-4 py-3">
                        {inq.assigned_sales_executive ? (
                          <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                            <UserCheck className="h-3.5 w-3.5 text-indigo-500" />
                            {inq.assigned_sales_executive}
                          </span>
                        ) : (
                          <span className="italic text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        <div>{formatDate(inq.created_at)}</div>
                        {inq.next_demo_at && (
                          <div className="mt-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-300">
                            Demo: {formatDateTime(inq.next_demo_at)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openInquiryWorkspace(inq)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
                          >
                            <Edit3 className="h-3 w-3" />
                            Manage
                          </button>
                          {inq.status === 'converted' && (
                            <button
                              type="button"
                              onClick={() => openConvertModal(inq)}
                              title="Create Agency from this converted lead"
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                            >
                              <Building2 className="h-3 w-3" />
                              Create Agency
                            </button>
                          )}
                          {!isClosed && (
                            <>
                              <button
                                type="button"
                                onClick={() => openScheduleDemoModal(inq)}
                                className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 hover:bg-violet-100 dark:border-violet-900/50 dark:bg-violet-950/40 dark:text-violet-300"
                              >
                                <CalendarClock className="h-3 w-3" />
                                Demo
                              </button>
                              <button
                                type="button"
                                onClick={() => openConvertModal(inq)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                              >
                                <Building2 className="h-3 w-3" />
                                Convert
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleMarkLost(inq)}
                                title="Mark Inquiry as Lost"
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400"
                              >
                                <XCircle className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inquiry Workspace Modal (Edit Details, Assign Sales Exec, Follow-ups, Demo History) */}
      {activeInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {activeInquiry.company_name} — {activeInquiry.first_name} {activeInquiry.last_name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Inquiry ID: INQ-{activeInquiry.id.slice(0, 6).toUpperCase()} • Submitted {formatDateTime(activeInquiry.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveInquiry(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-750"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Update Details & Assignment */}
              <form onSubmit={handleSaveInquiryDetails} className="space-y-4 rounded-2xl border border-slate-200 p-4 dark:border-charcoal-700">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Inquiry Details & Sales Assignment
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">First Name</label>
                    <input
                      type="text"
                      required
                      value={editForm.firstName}
                      onChange={(e) => setEditForm((p) => ({ ...p, firstName: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Last Name</label>
                    <input
                      type="text"
                      required
                      value={editForm.lastName}
                      onChange={(e) => setEditForm((p) => ({ ...p, lastName: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Job Title</label>
                    <input
                      type="text"
                      value={editForm.jobTitle}
                      onChange={(e) => setEditForm((p) => ({ ...p, jobTitle: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Company Name</label>
                    <input
                      type="text"
                      required
                      value={editForm.companyName}
                      onChange={(e) => setEditForm((p) => ({ ...p, companyName: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Email</label>
                    <input
                      type="email"
                      required
                      value={editForm.email}
                      onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Phone</label>
                    <input
                      type="text"
                      required
                      value={editForm.phone}
                      onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Assigned Sales Executive</label>
                    <select
                      value={editForm.assignedTo}
                      onChange={(e) => setEditForm((p) => ({ ...p, assignedTo: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    >
                      <option value="">Unassigned</option>
                      {salesTeam.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} {u.role_name ? `(${u.role_name})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Inquiry Status</label>
                    <select
                      value={editForm.status}
                      onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value as InquiryStatus }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    >
                      {(Object.keys(INQUIRY_STATUS_META) as InquiryStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {INQUIRY_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-crimson-600 dark:hover:bg-crimson-700"
                    >
                      {saving ? 'Saving...' : 'Save Details'}
                    </button>
                  </div>
                </div>
              </form>

              {/* Demo History & Follow-up Notes */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Demo History */}
                <div className="rounded-2xl border border-slate-200 p-4 dark:border-charcoal-700">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <History className="h-3.5 w-3.5 text-violet-500" />
                      Demo History ({demos.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => openScheduleDemoModal(activeInquiry)}
                      className="rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-700"
                    >
                      + Schedule Demo
                    </button>
                  </div>

                  {historyLoading ? (
                    <p className="py-6 text-center text-xs text-slate-400">Loading demos...</p>
                  ) : demos.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">No demos scheduled yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {demos.map((d) => (
                        <div
                          key={d.id}
                          className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-charcoal-700 dark:bg-charcoal-750"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800 dark:text-white">
                              {formatDateTime(d.scheduled_at)}
                            </span>
                            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
                              {d.status}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">
                            Host: {d.assigned_name || 'Unassigned'}
                          </p>
                          {d.meeting_link && (
                            <a
                              href={d.meeting_link}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 hover:underline"
                            >
                              <Video className="h-3 w-3" />
                              Join Meeting
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          )}
                          {d.notes && <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{d.notes}</p>}
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              onClick={() => openScheduleDemoModal(activeInquiry, d)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-charcoal-600 dark:bg-charcoal-800 dark:text-slate-200"
                            >
                              Reschedule / Edit
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Follow-up Notes */}
                <div className="rounded-2xl border border-slate-200 p-4 dark:border-charcoal-700">
                  <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <MessageSquarePlus className="h-3.5 w-3.5 text-crimson-600" />
                    Follow-up Notes ({followups.length})
                  </h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={followupNote}
                      onChange={(e) => setFollowupNote(e.target.value)}
                      placeholder="Add call summary, pricing feedback, or next step..."
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={saving || !followupNote.trim()}
                      onClick={() => void handleAddFollowup()}
                      className="rounded-xl bg-crimson-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-crimson-700 disabled:opacity-50"
                    >
                      Add
                    </button>
                  </div>
                  <div className="mt-3 max-h-56 space-y-2 overflow-y-auto">
                    {followups.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400">No follow-up notes recorded yet.</p>
                    ) : (
                      followups.map((f) => (
                        <div
                          key={f.id}
                          className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 dark:border-charcoal-700 dark:bg-charcoal-750"
                        >
                          <p className="text-xs text-slate-800 dark:text-slate-100">{f.note}</p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {f.author || 'Platform Admin'} • {formatDateTime(f.created_at)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4 dark:border-charcoal-700">
              {activeInquiry.status !== 'converted' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = activeInquiry;
                    setActiveInquiry(null);
                    openConvertModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Convert Inquiry to Agency
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveInquiry(null)}
                className="ml-auto rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-charcoal-600 dark:text-slate-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule / Reschedule Demo Modal */}
      {demoModalInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingDemo ? 'Reschedule / Update Demo' : 'Schedule Demo'} — {demoModalInquiry.company_name}
                </h2>
                <p className="text-xs text-slate-500">
                  {demoModalInquiry.first_name} {demoModalInquiry.last_name} ({demoModalInquiry.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalInquiry(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDemo} className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Demo Date *</label>
                  <input
                    type="date"
                    required
                    value={demoForm.date}
                    onChange={(e) => setDemoForm((p) => ({ ...p, date: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Demo Time *</label>
                  <input
                    type="time"
                    required
                    value={demoForm.time}
                    onChange={(e) => setDemoForm((p) => ({ ...p, time: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Assigned Sales Executive</label>
                  <select
                    value={demoForm.assignedTo}
                    onChange={(e) => setDemoForm((p) => ({ ...p, assignedTo: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  >
                    <option value="">Unassigned</option>
                    {salesTeam.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Demo Status</label>
                  <select
                    value={demoForm.status}
                    onChange={(e) => setDemoForm((p) => ({ ...p, status: e.target.value as DemoStatus }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="rescheduled">Rescheduled</option>
                    <option value="completed">Completed</option>
                    <option value="no_show">No Show</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Meeting Link</label>
                <input
                  type="url"
                  value={demoForm.meetingLink}
                  onChange={(e) => setDemoForm((p) => ({ ...p, meetingLink: e.target.value }))}
                  placeholder="https://meet.google.com/... or Zoom link"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Demo Notes</label>
                <textarea
                  rows={3}
                  value={demoForm.notes}
                  onChange={(e) => setDemoForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Agenda, agency focus areas, or post-demo feedback..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-charcoal-700">
                <button
                  type="button"
                  onClick={() => setDemoModalInquiry(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingDemo ? 'Save Demo Update' : 'Schedule Demo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Convert Inquiry to Agency Modal */}
      {convertInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Convert Inquiry into Registered Agency
                </h2>
                <p className="text-xs text-slate-500">
                  Completes agency creation, assigns subscription plan, enables panels, and invites the Agency Admin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConvertInquiry(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConvertSubmit} className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Agency Name *</label>
                  <input
                    type="text"
                    required
                    value={convertForm.name}
                    onChange={(e) => setConvertForm((p) => ({ ...p, name: e.target.value, displayName: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Agency Code *</label>
                  <input
                    type="text"
                    required
                    value={convertForm.code}
                    onChange={(e) => setConvertForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Agency Admin Name *</label>
                  <input
                    type="text"
                    required
                    value={convertForm.adminName}
                    onChange={(e) => setConvertForm((p) => ({ ...p, adminName: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Official Admin Email *</label>
                  <input
                    type="email"
                    required
                    value={convertForm.email}
                    onChange={(e) => setConvertForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Subscription Plan</label>
                  <select
                    value={convertForm.subscriptionPlanId}
                    onChange={(e) => setConvertForm((p) => ({ ...p, subscriptionPlanId: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  >
                    <option value="">Assign later</option>
                    {plans.filter((p) => p.status === 'active').map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (${p.monthly_price}/mo)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">City</label>
                  <input
                    type="text"
                    value={convertForm.city}
                    onChange={(e) => setConvertForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Country</label>
                  <select
                    value={convertForm.country}
                    onChange={(e) => {
                      const nextCountry = e.target.value;
                      const nextStates = getStatesForCountry(nextCountry);
                      setConvertForm((p) => ({
                        ...p,
                        country: nextCountry,
                        state: p.state && nextStates.length > 0 && !nextStates.includes(p.state) ? '' : p.state,
                      }));
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  >
                    <option value="">Select Country</option>
                    {ALL_COUNTRIES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.dialCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">State / Province</label>
                  {getStatesForCountry(convertForm.country).length > 0 ? (
                    <select
                      value={convertForm.state}
                      onChange={(e) => setConvertForm((p) => ({ ...p, state: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    >
                      <option value="">Select State</option>
                      {getStatesForCountry(convertForm.country).map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={convertForm.state}
                      onChange={(e) => setConvertForm((p) => ({ ...p, state: e.target.value }))}
                      placeholder="State / Province"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Phone Number {convertForm.country ? `(${getDialCodeForCountry(convertForm.country)})` : ''}
                  </label>
                  <input
                    type="tel"
                    value={convertForm.phone}
                    onChange={(e) => setConvertForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder={`${getDialCodeForCountry(convertForm.country)} ...`}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">Enabled Panels</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: 'central', label: 'Axxess Central' },
                    { key: 'home_health', label: 'Axxess Home Health' },
                    { key: 'home_care', label: 'Axxess Home Care' },
                  ].map((panel) => {
                    const active = convertForm.panelAccess.includes(panel.key);
                    return (
                      <button
                        key={panel.key}
                        type="button"
                        onClick={() => toggleConvertPanel(panel.key)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-crimson-600 bg-crimson-600 text-white'
                            : 'border-slate-200 bg-white text-slate-600 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-300'
                        }`}
                      >
                        {panel.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-charcoal-700">
                <button
                  type="button"
                  onClick={() => setConvertInquiry(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? 'Converting...' : 'Convert & Create Agency'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

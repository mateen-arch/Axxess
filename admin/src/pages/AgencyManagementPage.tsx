import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_COUNTRIES,
  getDialCodeForCountry,
  getStatesForCountry,
  isValidPhoneForDialCode,
} from '../utils/countryData';
import {
  Building2,
  Plus,
  RefreshCw,
  Search,
  Eye,
  Edit2,
  CheckCircle2,
  PauseCircle,
  Ban,
  CreditCard,
  LayoutGrid,
  Users,
  GitBranch,
  X,
  Mail,
  Upload,
  Globe,
  Phone,
  MapPin,
  FileCheck,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import {
  AdminAgency,
  AdminAgencyBranch,
  AdminAgencyUser,
  AdminSubscriptionPlan,
  AgencyStatus,
} from '../types/admin';

const PANEL_OPTIONS = [
  { id: 'central', label: 'Axxess Central' },
  { id: 'home_health', label: 'Home Health' },
  { id: 'home_care', label: 'Home Care' },
];

const SERVICE_OPTIONS = [
  'Skilled Nursing',
  'Physical Therapy',
  'Occupational Therapy',
  'Speech Therapy',
  'Medical Social Work',
  'Home Health Aide',
  'Personal Care',
  'Companion Care',
  'Hospice Care',
];

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function statusBadgeClass(status: AgencyStatus): string {
  switch (status) {
    case 'active':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50';
    case 'pending':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50';
    case 'suspended':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-charcoal-750 dark:text-slate-300 dark:border-charcoal-600';
  }
}

export const AgencyManagementPage: React.FC = () => {
  const { showToast } = useAdmin();

  const [agencies, setAgencies] = useState<AdminAgency[]>([]);
  const [plans, setPlans] = useState<AdminSubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AgencyStatus>('all');

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [editingAgency, setEditingAgency] = useState<AdminAgency | null>(null);
  const [detailAgency, setDetailAgency] = useState<AdminAgency | null>(null);
  const [subAgency, setSubAgency] = useState<AdminAgency | null>(null);
  const [panelAgency, setPanelAgency] = useState<AdminAgency | null>(null);
  const [adminsAgency, setAdminsAgency] = useState<AdminAgency | null>(null);
  const [branchesAgency, setBranchesAgency] = useState<AdminAgency | null>(null);

  const [agencyAdmins, setAgencyAdmins] = useState<AdminAgencyUser[]>([]);
  const [agencyBranches, setAgencyBranches] = useState<AdminAgencyBranch[]>([]);
  const [subLoading, setSubLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Create / Edit Form State
  const emptyForm = {
    legalName: '',
    displayName: '',
    code: '',
    logoUrl: '',
    website: '',
    businessRegistrationNumber: '',
    taxId: '',
    ownerName: '',
    email: '',
    phone: '',
    country: 'United States',
    state: '',
    city: '',
    address: '',
    zipCode: '',
    agencyType: 'Home Health Agency',
    healthcareServices: ['Skilled Nursing', 'Physical Therapy'] as string[],
    businessLicenseNumber: '',
    licenseExpiryDate: '',
    subscriptionPlanId: '',
    subscriptionStartDate: new Date().toISOString().slice(0, 10),
    subscriptionEndDate: '',
    panelAccess: ['central', 'home_health'] as string[],
    status: 'active' as AgencyStatus,
  };
  const [form, setForm] = useState(emptyForm);

  // Assign Subscription modal state
  const [subForm, setSubForm] = useState({
    planId: '',
    startsAt: new Date().toISOString().slice(0, 10),
    endsAt: '',
    status: 'active',
  });

  // Manage Panel Access modal state
  const [selectedPanels, setSelectedPanels] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [agRes, plRes] = await Promise.all([
        adminApi.getAgencies(),
        adminApi.getSubscriptionPlans().catch(() => ({ success: true, plans: [] })),
      ]);
      if (agRes.success) setAgencies(agRes.agencies || []);
      if (plRes.success) setPlans(plRes.plans || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load agencies', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredAgencies = useMemo(() => {
    const q = search.toLowerCase().trim();
    return agencies.filter((ag) => {
      if (statusFilter !== 'all' && ag.agency_status !== statusFilter) return false;
      if (!q) return true;
      return (
        (ag.name || '').toLowerCase().includes(q) ||
        (ag.display_name || '').toLowerCase().includes(q) ||
        (ag.code || '').toLowerCase().includes(q) ||
        (ag.owner_name || '').toLowerCase().includes(q) ||
        (ag.official_email || '').toLowerCase().includes(q) ||
        (ag.city || '').toLowerCase().includes(q) ||
        (ag.country || '').toLowerCase().includes(q)
      );
    });
  }, [agencies, search, statusFilter]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 512;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const compressed = canvas.toDataURL(outputType, 0.85);
          setForm(prev => ({ ...prev, logoUrl: compressed }));
        } else {
          setForm(prev => ({ ...prev, logoUrl: reader.result as string }));
        }
      };
      img.onerror = () => {
        setForm(prev => ({ ...prev, logoUrl: reader.result as string }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const openCreateModal = () => {
    setEditingAgency(null);
    setForm({
      ...emptyForm,
      subscriptionPlanId: plans.find(p => p.status === 'active')?.id || '',
    });
    setCreateOpen(true);
  };

  const openEditModal = (ag: AdminAgency) => {
    setEditingAgency(ag);
    setForm({
      ...emptyForm,
      legalName: ag.legal_name || ag.name || '',
      displayName: ag.display_name || ag.name || '',
      code: ag.code || '',
      logoUrl: ag.logo_url || '',
      website: ag.website || '',
      businessRegistrationNumber: ag.business_registration_number || '',
      taxId: ag.tax_id || '',
      ownerName: ag.owner_name || ag.first_admin_name || '',
      email: ag.official_email || ag.first_admin_email || '',
      phone: ag.phone || '',
      country: ag.country || '',
      state: ag.state || '',
      city: ag.city || '',
      address: ag.address || '',
      zipCode: ag.zip_code || '',
      agencyType: ag.agency_type || 'Home Health Agency',
      healthcareServices: Array.isArray(ag.healthcare_services) ? ag.healthcare_services : [],
      businessLicenseNumber: ag.business_license_number || '',
      licenseExpiryDate: ag.license_expiry_date ? String(ag.license_expiry_date).slice(0, 10) : '',
      panelAccess: Array.isArray(ag.panel_access) ? ag.panel_access : ['central', 'home_health'],
      status: ag.agency_status || 'active',
    });
    setCreateOpen(true);
  };

  const handleSaveAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.displayName.trim() || !form.legalName.trim() || !form.ownerName.trim() || !form.email.trim()) {
      showToast('Please fill in Legal Company Name, Display Name, Owner Name, and Official Email.', 'warning');
      return;
    }
    const dialCode = getDialCodeForCountry(form.country);
    if (form.phone.trim() && !isValidPhoneForDialCode(form.phone, dialCode)) {
      showToast(
        dialCode === '+1'
          ? 'Please enter a valid 10-digit phone number for United States/Canada.'
          : `Please enter a valid phone number (7–15 digits) for ${form.country || 'the selected country'} (${dialCode}).`,
        'warning'
      );
      return;
    }

    try {
      setSaving(true);
      if (editingAgency) {
        await adminApi.updateAgency(editingAgency.id, {
          name: form.displayName.trim(),
          displayName: form.displayName.trim(),
          legalName: form.legalName.trim(),
          logoUrl: form.logoUrl.trim() || null,
          website: form.website.trim() || null,
          businessRegistrationNumber: form.businessRegistrationNumber.trim() || null,
          taxId: form.taxId.trim() || null,
          ownerName: form.ownerName.trim(),
          officialEmail: form.email.trim(),
          phone: form.phone.trim() || null,
          country: form.country.trim() || null,
          state: form.state.trim() || null,
          city: form.city.trim() || null,
          address: form.address.trim() || null,
          zipCode: form.zipCode.trim() || null,
          agencyType: form.agencyType,
          healthcareServices: form.healthcareServices,
          businessLicenseNumber: form.businessLicenseNumber.trim() || null,
          licenseExpiryDate: form.licenseExpiryDate || null,
        });
        showToast(`Agency "${form.displayName}" updated successfully.`, 'success');
      } else {
        if (!form.code.trim()) {
          showToast('Agency Code is required (e.g. NORTHSIDE).', 'warning');
          setSaving(false);
          return;
        }
        const res = await adminApi.createAgency({
          name: form.displayName.trim(),
          displayName: form.displayName.trim(),
          legalName: form.legalName.trim(),
          code: form.code.trim().toUpperCase(),
          logoUrl: form.logoUrl.trim() || undefined,
          website: form.website.trim() || undefined,
          businessRegistrationNumber: form.businessRegistrationNumber.trim() || undefined,
          taxId: form.taxId.trim() || undefined,
          ownerName: form.ownerName.trim(),
          adminName: form.ownerName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || undefined,
          country: form.country.trim() || undefined,
          state: form.state.trim() || undefined,
          city: form.city.trim() || undefined,
          address: form.address.trim() || undefined,
          zipCode: form.zipCode.trim() || undefined,
          agencyType: form.agencyType,
          healthcareServices: form.healthcareServices,
          businessLicenseNumber: form.businessLicenseNumber.trim() || undefined,
          licenseExpiryDate: form.licenseExpiryDate || undefined,
          subscriptionPlanId: form.subscriptionPlanId || undefined,
          subscriptionStartDate: form.subscriptionStartDate || undefined,
          subscriptionEndDate: form.subscriptionEndDate || undefined,
          panelAccess: form.panelAccess,
          status: form.status,
        });
        showToast(
          res.invitationSent
            ? `Agency "${form.displayName}" created and invitation emailed to ${form.email}.`
            : `Agency "${form.displayName}" created (invitation pending email delivery).`,
          res.invitationSent ? 'success' : 'info'
        );
      }
      setCreateOpen(false);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save agency', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (ag: AdminAgency, nextStatus: AgencyStatus) => {
    try {
      await adminApi.setAgencyStatus(ag.id, nextStatus);
      showToast(`Agency "${ag.display_name || ag.name}" marked as ${nextStatus}.`, 'success');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update status', 'error');
    }
  };

  const openPanelsModal = (ag: AdminAgency) => {
    setPanelAgency(ag);
    setSelectedPanels(Array.isArray(ag.panel_access) ? ag.panel_access : []);
  };

  const handleSavePanels = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!panelAgency) return;
    try {
      setSaving(true);
      await adminApi.updateAgencyPanels(panelAgency.id, selectedPanels);
      showToast(`Panel access updated for ${panelAgency.name}.`, 'success');
      setPanelAgency(null);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update panels', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openSubscriptionModal = (ag: AdminAgency) => {
    setSubAgency(ag);
    setSubForm({
      planId: ag.plan_id || plans.find(p => p.status === 'active')?.id || '',
      startsAt: ag.subscription_start ? String(ag.subscription_start).slice(0, 10) : new Date().toISOString().slice(0, 10),
      endsAt: ag.subscription_end ? String(ag.subscription_end).slice(0, 10) : '',
      status: ag.subscription_status || 'active',
    });
  };

  const handleAssignSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subAgency || !subForm.planId) {
      showToast('Select a subscription plan.', 'warning');
      return;
    }
    try {
      setSaving(true);
      await adminApi.assignAgencySubscription(subAgency.id, subForm);
      showToast(`Subscription assigned to ${subAgency.name}.`, 'success');
      setSubAgency(null);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to assign subscription', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openAdminsModal = async (ag: AdminAgency) => {
    setAdminsAgency(ag);
    setAgencyAdmins([]);
    try {
      setSubLoading(true);
      const res = await adminApi.getAgencyAdmins(ag.id);
      if (res.success) setAgencyAdmins(res.admins || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load admin accounts', 'error');
    } finally {
      setSubLoading(false);
    }
  };

  const openBranchesModal = async (ag: AdminAgency) => {
    setBranchesAgency(ag);
    setAgencyBranches([]);
    try {
      setSubLoading(true);
      const res = await adminApi.getAgencyBranches(ag.id);
      if (res.success) setAgencyBranches(res.branches || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load agency branches', 'error');
    } finally {
      setSubLoading(false);
    }
  };

  const handleResendInvite = async (ag: AdminAgency) => {
    try {
      await adminApi.resendAgencyAdminInvitation(ag.id);
      showToast(`Invitation email resent for ${ag.name}.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to resend invitation', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-10 animate-fadeIn">
      {/* Header & CTA */}
      <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-slideUp">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20">
            <Building2 size={22} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
              Agency Management
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage registered healthcare agencies, subscriptions, panel access, admin accounts, and branches
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50 dark:bg-charcoal-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-rose-300 hover:text-rose-600 transition cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-rose-600' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm shadow-rose-500/20 transition cursor-pointer"
          >
            <Plus size={15} />
            <span>Create New Agency</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between animate-slideUp">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Agency Name, ID, Owner, Email, City, Country..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/60 dark:bg-charcoal-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'active', 'pending', 'suspended', 'inactive'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize border transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-pearl-50 dark:bg-charcoal-800 text-slate-600 dark:text-slate-300 border-pearl-200 dark:border-charcoal-700 hover:border-rose-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Agency List Table */}
      <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 shadow-2xs overflow-hidden animate-slideUp">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-pearl-100/80 dark:bg-charcoal-800 border-b border-pearl-200 dark:border-charcoal-700 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3.5 px-4 whitespace-nowrap">Agency ID</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Agency Name</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Admin / Owner</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Email &amp; Phone</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Location</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Subscription Plan</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Enabled Panels</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Registered</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">Status</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pearl-100 dark:divide-charcoal-750">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <RefreshCw className="animate-spin inline-block mr-2" size={15} />
                    Loading agencies from PostgreSQL...
                  </td>
                </tr>
              ) : filteredAgencies.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    No agencies match your filters.
                  </td>
                </tr>
              ) : (
                filteredAgencies.map((ag) => {
                  const panels = Array.isArray(ag.panel_access) ? ag.panel_access : [];
                  return (
                    <tr key={ag.id} className="hover:bg-pearl-50/70 dark:hover:bg-charcoal-800/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <div>{ag.code}</div>
                        <div className="text-[9px] text-slate-400">{ag.id.slice(0, 8)}</div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          {ag.logo_url ? (
                            <img src={ag.logo_url} alt={ag.name} className="w-8 h-8 rounded-lg object-cover border border-pearl-200" />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center font-black text-xs">
                              {(ag.display_name || ag.name).charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-extrabold text-slate-900 dark:text-white">
                              {ag.display_name || ag.name}
                            </div>
                            <div className="text-[10px] text-slate-400">{ag.agency_type || 'Healthcare Agency'}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {ag.owner_name || ag.first_admin_name || '—'}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="text-slate-700 dark:text-slate-300">{ag.official_email || ag.first_admin_email || '—'}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{ag.phone || '—'}</div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="text-slate-700 dark:text-slate-300">{ag.city || '—'}</div>
                        <div className="text-[10px] text-slate-400">{ag.country || '—'}</div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {ag.subscription_plan_name ? (
                          <div>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {ag.subscription_plan_name}
                            </span>
                            <div className="text-[10px] text-slate-400 capitalize">
                              {ag.subscription_status || 'active'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">No plan</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1 max-w-[180px]">
                          {panels.length ? (
                            panels.map((p) => (
                              <span
                                key={p}
                                className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-[9px] font-bold uppercase"
                              >
                                {p === 'central' ? 'Central' : p.replace('_', ' ')}
                              </span>
                            ))
                          ) : (
                            <span className="text-[10px] text-slate-400">None</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {formatDate(ag.created_at)}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border capitalize ${statusBadgeClass(ag.agency_status)}`}>
                          {ag.agency_status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailAgency(ag)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-charcoal-700 transition cursor-pointer"
                            title="View Agency Details"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(ag)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-charcoal-700 transition cursor-pointer"
                            title="Edit Agency"
                          >
                            <Edit2 size={14} />
                          </button>
                          {ag.agency_status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(ag, 'active')}
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer"
                              title="Activate Agency"
                            >
                              <CheckCircle2 size={14} />
                            </button>
                          )}
                          {ag.agency_status !== 'suspended' && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(ag, 'suspended')}
                              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition cursor-pointer"
                              title="Suspend Agency"
                            >
                              <PauseCircle size={14} />
                            </button>
                          )}
                          {ag.agency_status !== 'inactive' && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(ag, 'inactive')}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                              title="Deactivate Agency"
                            >
                              <Ban size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openSubscriptionModal(ag)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-charcoal-700 transition cursor-pointer"
                            title="Assign Subscription"
                          >
                            <CreditCard size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openPanelsModal(ag)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-charcoal-700 transition cursor-pointer"
                            title="Manage Panel Access"
                          >
                            <LayoutGrid size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void openAdminsModal(ag)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-charcoal-700 transition cursor-pointer"
                            title="View Agency Admin Accounts"
                          >
                            <Users size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void openBranchesModal(ag)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-charcoal-700 transition cursor-pointer"
                            title="View Agency Branches"
                          >
                            <GitBranch size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Agency Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-scaleIn">
            <div className="bg-gradient-to-r from-rose-600 to-rose-700 px-6 py-4 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Building2 size={18} />
                <h3 className="text-sm font-black">
                  {editingAgency ? `Edit Agency — ${editingAgency.name}` : 'Create New Agency'}
                </h3>
              </div>
              <button type="button" onClick={() => setCreateOpen(false)} className="p-1 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveAgency} className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
              {/* 1. Company Information */}
              <div className="space-y-3">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-rose-600">
                  1. Company Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Legal Company Name *</label>
                    <input
                      type="text"
                      required
                      value={form.legalName}
                      onChange={(e) => setForm({ ...form, legalName: e.target.value })}
                      placeholder="e.g. Standards Home Care LLC"
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Agency Display Name *</label>
                    <input
                      type="text"
                      required
                      value={form.displayName}
                      onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                      placeholder="e.g. Standards Home Care"
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                  {!editingAgency && (
                    <div>
                      <label className="block font-bold mb-1">Agency Code *</label>
                      <input
                        type="text"
                        required
                        value={form.code}
                        onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                        placeholder="e.g. SHC-TX01"
                        className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800 font-mono"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block font-bold mb-1">Website</label>
                    <input
                      type="text"
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                      placeholder="https://example.com"
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Business Registration Number</label>
                    <input
                      type="text"
                      value={form.businessRegistrationNumber}
                      onChange={(e) => setForm({ ...form, businessRegistrationNumber: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Tax ID (Country-Specific)</label>
                    <input
                      type="text"
                      value={form.taxId}
                      onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                      placeholder="EIN / TIN / VAT"
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Company Logo (URL or Upload)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={form.logoUrl}
                        onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                        placeholder="Paste image URL or upload logo"
                        className="flex-1 px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                      />
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 font-bold flex items-center gap-1.5 cursor-pointer hover:border-rose-300"
                      >
                        <Upload size={13} /> Upload
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Contact Information */}
              <div className="space-y-3 pt-4 border-t border-pearl-200 dark:border-charcoal-700">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-rose-600">
                  2. Contact Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Owner / Admin Name *</label>
                    <input
                      type="text"
                      required
                      value={form.ownerName}
                      onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Official Email *</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Country</label>
                    <select
                      value={form.country}
                      onChange={(e) => {
                        const nextCountry = e.target.value;
                        const nextStates = getStatesForCountry(nextCountry);
                        const nextState = form.state && nextStates.length > 0 && !nextStates.includes(form.state) ? '' : form.state;
                        const dial = getDialCodeForCountry(nextCountry);
                        setForm({
                          ...form,
                          country: nextCountry,
                          state: nextState,
                          phone: form.phone.trim() ? form.phone : `${dial} `,
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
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
                    <label className="block font-bold mb-1">State / Province</label>
                    {getStatesForCountry(form.country).length > 0 ? (
                      <select
                        value={form.state}
                        onChange={(e) => setForm({ ...form, state: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                      >
                        <option value="">Select State / Province</option>
                        {getStatesForCountry(form.country).map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={form.state}
                        onChange={(e) => setForm({ ...form, state: e.target.value })}
                        placeholder="State / Province"
                        className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block font-bold mb-1">
                      Phone Number {form.country ? `(${getDialCodeForCountry(form.country)})` : ''}
                    </label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder={`${getDialCodeForCountry(form.country)} ...`}
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">City</label>
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Complete Address</label>
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">ZIP Code</label>
                    <input
                      type="text"
                      value={form.zipCode}
                      onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Business Information */}
              <div className="space-y-3 pt-4 border-t border-pearl-200 dark:border-charcoal-700">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-rose-600">
                  3. Business Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Agency Type</label>
                    <select
                      value={form.agencyType}
                      onChange={(e) => setForm({ ...form, agencyType: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
                    >
                      <option value="Home Health Agency">Home Health Agency</option>
                      <option value="Home Care (Private Duty)">Home Care (Private Duty)</option>
                      <option value="Hospice Care Agency">Hospice Care Agency</option>
                      <option value="Multi-Service Healthcare">Multi-Service Healthcare</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Business License Number</label>
                    <input
                      type="text"
                      value={form.businessLicenseNumber}
                      onChange={(e) => setForm({ ...form, businessLicenseNumber: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">License Expiry Date</label>
                    <input
                      type="date"
                      value={form.licenseExpiryDate}
                      onChange={(e) => setForm({ ...form, licenseExpiryDate: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold mb-1.5">Healthcare Services</label>
                  <div className="flex flex-wrap gap-2">
                    {SERVICE_OPTIONS.map((svc) => {
                      const active = form.healthcareServices.includes(svc);
                      return (
                        <button
                          key={svc}
                          type="button"
                          onClick={() =>
                            setForm(prev => ({
                              ...prev,
                              healthcareServices: active
                                ? prev.healthcareServices.filter(s => s !== svc)
                                : [...prev.healthcareServices, svc],
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                            active
                              ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300'
                              : 'bg-pearl-50 text-slate-600 border-pearl-200 dark:bg-charcoal-800 dark:text-slate-300'
                          }`}
                        >
                          {svc}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 4. Subscription & 5. Panel Access (On Creation) */}
              {!editingAgency && (
                <>
                  <div className="space-y-3 pt-4 border-t border-pearl-200 dark:border-charcoal-700">
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-rose-600">
                      4. Subscription Assignment
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-bold mb-1">Select Subscription Plan</label>
                        <select
                          value={form.subscriptionPlanId}
                          onChange={(e) => setForm({ ...form, subscriptionPlanId: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
                        >
                          <option value="">— No Plan Yet —</option>
                          {plans.filter(p => p.status === 'active').map(p => (
                            <option key={p.id} value={p.id}>
                              {p.name} (${p.monthly_price}/mo)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold mb-1">Subscription Start Date</label>
                        <input
                          type="date"
                          value={form.subscriptionStartDate}
                          onChange={(e) => setForm({ ...form, subscriptionStartDate: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">Subscription End Date</label>
                        <input
                          type="date"
                          value={form.subscriptionEndDate}
                          onChange={(e) => setForm({ ...form, subscriptionEndDate: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-pearl-200 dark:border-charcoal-700">
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-rose-600">
                      5. Panel Access &amp; Initial Status
                    </h4>
                    <div className="flex flex-wrap items-center gap-3">
                      {PANEL_OPTIONS.map((p) => {
                        const checked = form.panelAccess.includes(p.id);
                        return (
                          <label key={p.id} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 cursor-pointer font-bold">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setForm(prev => ({
                                  ...prev,
                                  panelAccess: checked
                                    ? prev.panelAccess.filter(x => x !== p.id)
                                    : [...prev.panelAccess, p.id],
                                }))
                              }
                            />
                            <span>{p.label}</span>
                          </label>
                        );
                      })}
                      <select
                        value={form.status}
                        onChange={(e) => setForm({ ...form, status: e.target.value as AgencyStatus })}
                        className="ml-auto px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 font-bold"
                      >
                        <option value="active">Status: Active</option>
                        <option value="pending">Status: Pending</option>
                        <option value="suspended">Status: Suspended</option>
                        <option value="inactive">Status: Inactive</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div className="pt-4 border-t border-pearl-200 dark:border-charcoal-700 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingAgency ? 'Save Agency Changes' : 'Create Agency & Invite Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Agency Details Modal */}
      {detailAgency && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 w-full max-w-2xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden animate-scaleIn">
            <div className="px-6 py-4 border-b border-pearl-200 dark:border-charcoal-700 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Building2 size={20} className="text-rose-600" />
                <div>
                  <h3 className="text-sm font-black">{detailAgency.display_name || detailAgency.name}</h3>
                  <div className="text-[11px] text-slate-400 font-mono">{detailAgency.code} • {detailAgency.id}</div>
                </div>
              </div>
              <button type="button" onClick={() => setDetailAgency(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-pearl-50 dark:bg-charcoal-800 p-4 rounded-xl">
                <div><span className="text-slate-400 block">Legal Name</span><strong>{detailAgency.legal_name || detailAgency.name}</strong></div>
                <div><span className="text-slate-400 block">Owner / Admin</span><strong>{detailAgency.owner_name || detailAgency.first_admin_name || '—'}</strong></div>
                <div><span className="text-slate-400 block">Email</span><strong>{detailAgency.official_email || detailAgency.first_admin_email || '—'}</strong></div>
                <div><span className="text-slate-400 block">Phone</span><strong>{detailAgency.phone || '—'}</strong></div>
                <div className="flex items-start gap-1"><Globe size={12} className="mt-0.5 text-slate-400" /><span>{detailAgency.website || '—'}</span></div>
                <div className="flex items-start gap-1"><MapPin size={12} className="mt-0.5 text-slate-400" /><span>{[detailAgency.address, detailAgency.city, detailAgency.state, detailAgency.zip_code, detailAgency.country].filter(Boolean).join(', ') || '—'}</span></div>
                <div><span className="text-slate-400 block">Reg. Number</span><strong>{detailAgency.business_registration_number || '—'}</strong></div>
                <div><span className="text-slate-400 block">Tax ID</span><strong>{detailAgency.tax_id || '—'}</strong></div>
                <div className="flex items-start gap-1"><FileCheck size={12} className="mt-0.5 text-slate-400" /><span>License: {detailAgency.business_license_number || '—'} (Exp: {formatDate(detailAgency.license_expiry_date)})</span></div>
                <div><span className="text-slate-400 block">Subscription</span><strong>{detailAgency.subscription_plan_name || 'None'}</strong></div>
              </div>
              <div className="flex items-center gap-3 text-xs font-bold">
                <span className="px-3 py-1.5 rounded-xl bg-pearl-100 dark:bg-charcoal-800">{detailAgency.user_count} Users</span>
                <span className="px-3 py-1.5 rounded-xl bg-pearl-100 dark:bg-charcoal-800">{detailAgency.branch_count} Branches</span>
                <span className="px-3 py-1.5 rounded-xl bg-pearl-100 dark:bg-charcoal-800">{detailAgency.patient_count} Patients</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manage Panel Access Modal */}
      {panelAgency && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form onSubmit={handleSavePanels} className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 w-full max-w-md p-6 space-y-4 shadow-2xl animate-scaleIn text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Manage Panel Access — {panelAgency.name}</h3>
              <button type="button" onClick={() => setPanelAgency(null)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="space-y-2">
              {PANEL_OPTIONS.map((p) => {
                const checked = selectedPanels.includes(p.id);
                return (
                  <label key={p.id} className="flex items-center gap-3 p-3 rounded-xl border border-pearl-200 dark:border-charcoal-700 cursor-pointer font-bold">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedPanels(prev =>
                          checked ? prev.filter(x => x !== p.id) : [...prev, p.id]
                        )
                      }
                    />
                    <span>{p.label}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPanelAgency(null)} className="px-4 py-2 rounded-xl border border-pearl-200 font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-rose-600 text-white font-extrabold cursor-pointer">
                {saving ? 'Saving...' : 'Save Panels'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Subscription Modal */}
      {subAgency && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form onSubmit={handleAssignSubscription} className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 w-full max-w-md p-6 space-y-4 shadow-2xl animate-scaleIn text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Assign Subscription — {subAgency.name}</h3>
              <button type="button" onClick={() => setSubAgency(null)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <div>
              <label className="block font-bold mb-1">Subscription Plan *</label>
              <select
                required
                value={subForm.planId}
                onChange={(e) => setSubForm({ ...subForm, planId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              >
                <option value="">Select a plan...</option>
                {plans.filter(p => p.status === 'active').map(p => (
                  <option key={p.id} value={p.id}>{p.name} (${p.monthly_price}/mo)</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Start Date</label>
                <input
                  type="date"
                  value={subForm.startsAt}
                  onChange={(e) => setSubForm({ ...subForm, startsAt: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">End Date</label>
                <input
                  type="date"
                  value={subForm.endsAt}
                  onChange={(e) => setSubForm({ ...subForm, endsAt: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSubAgency(null)} className="px-4 py-2 rounded-xl border border-pearl-200 font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-rose-600 text-white font-extrabold cursor-pointer">
                {saving ? 'Assigning...' : 'Assign Plan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View Agency Admin Accounts Modal */}
      {adminsAgency && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-scaleIn text-xs">
            <div className="px-6 py-4 border-b border-pearl-200 dark:border-charcoal-700 flex items-center justify-between">
              <h3 className="text-sm font-black">Agency Accounts — {adminsAgency.name}</h3>
              <button type="button" onClick={() => setAdminsAgency(null)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-6 overflow-y-auto space-y-2.5">
              {subLoading ? (
                <div className="py-8 text-center text-slate-400">Loading agency accounts...</div>
              ) : agencyAdmins.length === 0 ? (
                <div className="py-8 text-center text-slate-400">No user accounts found for this agency.</div>
              ) : (
                agencyAdmins.map((u) => (
                  <div key={u.id} className="p-3 rounded-xl border border-pearl-200 dark:border-charcoal-700 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-extrabold text-slate-900 dark:text-white">{u.full_name}</div>
                      <div className="text-[11px] text-slate-500">{u.email} • {u.title || u.role}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pearl-100 dark:bg-charcoal-750 capitalize">
                        {u.status?.replace(/_/g, ' ')}
                      </span>
                      {u.role === 'admin' && u.status === 'pending_approval' && (
                        <button
                          type="button"
                          onClick={() => void handleResendInvite(adminsAgency)}
                          className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                        >
                          <Mail size={11} /> Resend Invite
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* View Agency Branches Modal */}
      {branchesAgency && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-charcoal-850 rounded-2xl border border-pearl-200 dark:border-charcoal-700 w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-scaleIn text-xs">
            <div className="px-6 py-4 border-b border-pearl-200 dark:border-charcoal-700 flex items-center justify-between">
              <h3 className="text-sm font-black">Agency Branches — {branchesAgency.name}</h3>
              <button type="button" onClick={() => setBranchesAgency(null)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-6 overflow-y-auto space-y-2.5">
              {subLoading ? (
                <div className="py-8 text-center text-slate-400">Loading agency branches...</div>
              ) : agencyBranches.length === 0 ? (
                <div className="py-8 text-center text-slate-400">No branches configured for this agency.</div>
              ) : (
                agencyBranches.map((b) => (
                  <div key={b.id} className="p-3 rounded-xl border border-pearl-200 dark:border-charcoal-700 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-extrabold text-slate-900 dark:text-white">
                        {b.branch_name} <span className="font-mono text-[10px] text-slate-400">({b.code})</span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        {b.address && <span>{b.address}</span>}
                        {b.phone && <span className="inline-flex items-center gap-1"><Phone size={10} /> {b.phone}</span>}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      b.status ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {b.status ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

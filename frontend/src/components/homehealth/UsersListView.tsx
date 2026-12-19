import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  Search,
  Plus,
  FileSpreadsheet,
  RefreshCw,
  Printer,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Shield,
  History,
  KeyRound,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface UsersListViewProps {
  onBack: () => void;
}

export interface UserListItem {
  id: string;
  name: string;
  title: string;
  email: string;
  phone: string;
  mobile: string;
  employmentType: string;
  created: string;
  status: 'Active' | 'Inactive' | 'Invitation Pending';
}

export const UsersListView: React.FC<UsersListViewProps> = ({ onBack }) => {
  const { organization, authUser, refreshDashboardData, clinicians } = useHealthcare();
  const isAgencyAdmin = ['admin', 'agency_admin', 'administrator'].includes((authUser?.role || '').toLowerCase());

  const [users, setUsers] = useState<UserListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isCreatingRosterEntry, setIsCreatingRosterEntry] = useState(false);
  const [rosterIsSaving, setRosterIsSaving] = useState(false);
  const [rosterForm, setRosterForm] = useState({ name: '', title: 'Registered Nurse', credentials: 'RN', discipline: 'Nursing' });
  const [isSaving, setIsSaving] = useState(false);
  const [credential, setCredential] = useState<{ name: string; email: string; password: string } | null>(null);
  const [form, setForm] = useState({ fullName: '', email: '', role: 'clinician', title: '', department: 'Clinical Operations', mobilePhone: '', moduleAccess: ['central', 'home_health', 'connect'] as string[] });
  const [selectedStatus, setSelectedStatus] = useState<'Active' | 'Inactive' | 'Invitation Pending' | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showAuditHistory, setShowAuditHistory] = useState(false);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; actor_role: string; admin_name: string; action: string; entity_type: string; entity_id: string; details: Record<string, unknown>; ip_address: string; created_at: string }>>([]);

  const loadUsers = async () => {
    setIsLoading(true);
    try {
      const response = await api.getAgencyUsers();
      setCurrentPage(1);
      setUsers(response.users.map((user) => ({
        id: user.id,
        name: user.full_name,
        title: user.title || user.department || 'Staff Member',
        email: user.email,
        phone: 'Not Available',
        mobile: user.mobile_phone || 'Not Available',
        employmentType: user.role,
        created: user.created_at ? new Date(user.created_at).toLocaleDateString() : 'Not Available',
        status: user.status === 'pending_approval' ? 'Invitation Pending' : user.status === 'active' && user.is_active ? 'Active' : 'Inactive',
      })));
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to load this agency’s users.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { if (isAgencyAdmin) void loadUsers(); else setIsLoading(false); }, [isAgencyAdmin]);

  const handleCreateUser = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const response = await api.createAgencyUser(form);
      setForm({ fullName: '', email: '', role: 'clinician', title: '', department: 'Clinical Operations', mobilePhone: '', moduleAccess: ['central', 'home_health', 'connect'] });
      setIsCreating(false);
      showToast(response.invitationSent ? `Invitation emailed to ${response.user.email}.` : 'Account created, but the invitation could not be emailed. Configure email delivery and resend it.');
      await loadUsers();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to create agency user.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateRosterEntry = async (event: React.FormEvent) => {
    event.preventDefault();
    setRosterIsSaving(true);
    try {
      const response = await api.createAgencyClinician(rosterForm);
      setRosterForm({ name: '', title: 'Registered Nurse', credentials: 'RN', discipline: 'Nursing' });
      setIsCreatingRosterEntry(false);
      await refreshDashboardData();
      showToast(`${response.clinician.name} added to ${organization.name}'s clinical roster.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to add roster member.');
    } finally {
      setRosterIsSaving(false);
    }
  };

  const handleResendInvitation = async (user: UserListItem) => {
    try {
      await api.resendAgencyInvitation(user.id);
      showToast(`Invitation sent to ${user.email}.`);
      await loadUsers();
    } catch (error) { showToast(error instanceof Error ? error.message : 'Failed to resend invitation.'); }
  };

  const handleToggleStatus = async (user: UserListItem) => {
    const nextStatus = user.status === 'Active' ? 'suspended' : 'active';
    try {
      await api.setAgencyUserStatus(user.id, nextStatus);
      showToast(`${user.name} ${nextStatus === 'active' ? 'activated' : 'suspended'}.`);
      await loadUsers();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to update user status.');
    }
  };

  const handleResetPassword = async (user: UserListItem) => {
    if (!window.confirm(`Issue a temporary password for ${user.name}? Their existing sessions will be blocked until they sign in and change it.`)) return;
    try {
      const response = await api.resetAgencyUserPassword(user.id);
      setCredential({ name: response.user.full_name, email: response.user.email, password: response.temporaryPassword });
      showToast('Temporary password generated. Share it securely with the account holder.');
      if (showAuditHistory) await loadAuditHistory();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to reset password.');
    }
  };

  const loadAuditHistory = async () => {
    try {
      const response = await api.getAgencyAuditLogs(50);
      setAuditLogs(response.logs);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to load audit history.');
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const filteredUsers = useMemo(() => {
    const existingNames = new Set(users.map((u) => u.name.trim().toLowerCase()));
    const rosterRows = (clinicians || [])
      .filter((c) => c.name && !existingNames.has(c.name.trim().toLowerCase()))
      .map((c) => ({
        id: `roster-${c.id}`,
        name: c.name,
        title: c.title || 'Clinical Roster',
        email: '—',
        phone: c.phone || '',
        mobile: c.phone || '—',
        employmentType: 'Clinical Roster',
        created: '—',
        status: (c.status === 'inactive' ? 'Inactive' : 'Active') as 'Active' | 'Inactive',
        role: 'clinician',
        moduleAccess: [],
        isActive: c.status !== 'inactive',
      }));

    return [...users, ...rosterRows].filter((u) => {
      if (selectedStatus !== 'All' && u.status !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          u.name.toLowerCase().includes(q) ||
          u.title.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.mobile.includes(q)
        );
      }
      return true;
    });
  }, [users, selectedStatus, searchQuery]);

  const totalResults = filteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
  const paginatedUsers = filteredUsers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const handleExportToExcel = () => {
    const headers = ['Name', 'Title', 'Email', 'Phone', 'Mobile', 'Role', 'Created', 'Status'];
    const rows = filteredUsers.map((u) => [
      `"${u.name}"`,
      `"${u.title}"`,
      `"${u.email}"`,
      `"${u.phone}"`,
      `"${u.mobile}"`,
      `"${u.employmentType}"`,
      `"${u.created}"`,
      `"${u.status}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `CareOrbit_Users_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Users List exported to Excel.');
  };

  if (!isAgencyAdmin) {
    return <div className="flex h-full min-h-0 flex-col items-center justify-center gap-3 bg-pearl-100 p-6 text-center dark:bg-charcoal-900">
      <Shield size={28} className="text-rose-500" />
      <div className="text-sm font-black">Agency administrator access required</div>
      <div className="max-w-md text-xs text-slate-500">Only an administrator for {organization.name} can manage agency staff accounts.</div>
      <button type="button" onClick={onBack} className="rounded-lg border border-pearl-300 px-3 py-2 text-xs font-bold dark:border-charcoal-700">Return</button>
    </div>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-pearl-100 font-sans text-slate-900 transition-colors dark:bg-charcoal-900 dark:text-slate-100">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-xl animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Contextual Header Strip */}
      <div className="flex min-h-[56px] shrink-0 items-center justify-between gap-3 border-b border-pearl-200/90 bg-white/80 px-4 py-2.5 backdrop-blur-xl dark:border-charcoal-700/80 dark:bg-charcoal-900/80 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-pearl-200 bg-pearl-50 text-slate-600 shadow-2xs transition hover:border-rose-300 hover:text-rose-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-300 cursor-pointer"
            title="Return to Dashboard"
            aria-label="Return to Dashboard"
          >
            <ArrowLeft size={15} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                CareOrbit Home Health
              </span>
              <span className="font-light text-slate-300 dark:text-charcoal-600">/</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                View
              </span>
              <span className="font-light text-slate-300 dark:text-charcoal-600">/</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Lists
              </span>
              <span className="font-light text-slate-300 dark:text-charcoal-600">/</span>
              <span className="truncate text-xs font-black text-slate-950 dark:text-white">
                Users
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Agency Staff, Clinicians & Permissions Directory
              </span>
              <span>•</span>
              <span className="truncate">{organization.name}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="flex h-8 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-pearl-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => { const next = !showAuditHistory; setShowAuditHistory(next); if (next) void loadAuditHistory(); }}
            className="flex h-8 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-pearl-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <History size={13} />
            <span>{showAuditHistory ? 'Hide Audit' : 'Audit History'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex h-8 items-center gap-1.5 rounded-xl border border-pearl-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-pearl-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-slate-200 cursor-pointer"
          >
            <Printer size={13} />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-4">
        {showAuditHistory && <section className="overflow-hidden rounded-2xl border border-pearl-200 bg-white dark:border-charcoal-700 dark:bg-charcoal-800">
          <div className="border-b border-pearl-200 px-4 py-3 text-xs font-black dark:border-charcoal-700">Recent agency account actions</div>
          {auditLogs.length === 0 ? <div className="p-4 text-xs text-slate-500">No account actions recorded yet.</div> : <div className="max-h-72 divide-y divide-pearl-100 overflow-y-auto dark:divide-charcoal-700">
            {auditLogs.map(log => <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[11px]">
              <div><span className="font-black">{log.action.replaceAll('_', ' ')}</span><span className="ml-2 text-slate-500">{log.entity_type} · {log.entity_id.slice(0, 8)}</span><div className="mt-0.5 text-slate-500">By {log.admin_name} ({log.actor_role.replaceAll('_', ' ')})</div></div>
              <time className="text-slate-500">{new Date(log.created_at).toLocaleString()}</time>
            </div>)}
          </div>}
        </section>}
        {/* Single Row Filter & Actions Bar */}
        <div className="rounded-2xl border border-pearl-200/80 bg-white/95 px-4 py-3 shadow-sm backdrop-blur-md dark:border-charcoal-700/80 dark:bg-charcoal-800/95 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left Filter */}
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 items-center gap-1.5 rounded-xl border border-pearl-300 bg-white px-3 shadow-2xs dark:border-charcoal-600 dark:bg-charcoal-750">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status:</span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value as any)}
                  className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none dark:text-slate-200 cursor-pointer"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Invitation Pending">Invitation Pending</option>
                  <option value="All">All</option>
                </select>
              </div>
            </div>

            {/* Right Actions */}
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              {isAgencyAdmin && <button
                type="button"
                onClick={() => setIsCreatingRosterEntry(current => !current)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 text-xs font-bold text-rose-700 shadow-sm transition hover:bg-rose-50 dark:border-rose-900 dark:bg-charcoal-800 dark:text-rose-300"
              >
                <Plus className="h-3.5 w-3.5" />
                {isCreatingRosterEntry ? 'Close Roster Form' : 'Add Clinical Roster Member'}
              </button>}
              <button
                type="button"
                onClick={() => setIsCreating((current) => !current)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 px-3.5 text-xs font-bold text-white shadow-sm transition active:scale-95 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {isCreating ? 'Close Form' : 'New User'}
              </button>
              <button
                type="button"
                onClick={handleExportToExcel}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 px-3.5 text-xs font-bold text-white shadow-sm transition active:scale-95 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export To Excel
              </button>
            </div>
          </div>
        </div>

        {isCreatingRosterEntry && isAgencyAdmin && <form onSubmit={handleCreateRosterEntry} className="rounded-2xl border border-rose-200 bg-white p-4 shadow-sm dark:border-rose-900/60 dark:bg-charcoal-800">
          <div className="mb-1 text-sm font-black">Add a clinical roster member for {organization.name}</div>
          <p className="mb-3 text-[11px] text-slate-500">Roster members appear in the patient admission fields for Clinical Manager, Case Manager, and Assign to Clinician. This does not create a login account.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">Full name<input required maxLength={255} value={rosterForm.name} onChange={event => setRosterForm(current => ({ ...current, name: event.target.value }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750" /></label>
            <label className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">Roster title<select value={rosterForm.title} onChange={event => setRosterForm(current => ({ ...current, title: event.target.value }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750"><option>Clinical Manager</option><option>Case Manager</option><option>Registered Nurse</option><option>Licensed Practical Nurse</option><option>Physical Therapist</option><option>Occupational Therapist</option><option>Speech Therapist</option><option>Medical Social Worker</option><option>Home Health Aide</option><option>Other Clinician</option></select></label>
            <label className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">Credentials<input maxLength={40} value={rosterForm.credentials} onChange={event => setRosterForm(current => ({ ...current, credentials: event.target.value }))} placeholder="RN, PT, MSW…" className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750" /></label>
            <label className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">Discipline<select value={rosterForm.discipline} onChange={event => setRosterForm(current => ({ ...current, discipline: event.target.value }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750"><option>Nursing</option><option>Physical Therapy</option><option>Occupational Therapy</option><option>Speech Therapy</option><option>Medical Social Work</option><option>Home Health Aide</option><option>Other</option></select></label>
          </div>
          <button disabled={rosterIsSaving} className="mt-3 rounded-lg bg-rose-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-60">{rosterIsSaving ? 'Adding…' : 'Add to clinical roster'}</button>
        </form>}

        {credential && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="flex items-center gap-2 text-xs font-black text-emerald-800 dark:text-emerald-300"><Shield size={15} /> Temporary password for {credential.name}</div>
          <div className="mt-1 text-xs text-emerald-800/80 dark:text-emerald-300/80">Share securely. It is shown only in this session and must be changed at sign-in.</div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs"><span>{credential.email}</span><code className="rounded bg-white px-2 py-1 font-bold dark:bg-charcoal-900">{credential.password}</code><button onClick={() => setCredential(null)} className="font-bold underline">Clear</button></div>
        </div>}

        {isCreating && <form onSubmit={handleCreateUser} className="rounded-2xl border border-pearl-200 bg-white p-4 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800">
          <div className="mb-3 text-sm font-black">Create an account in {organization.name}</div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">Full name<input required maxLength={255} value={form.fullName} onChange={event => setForm(current => ({ ...current, fullName: event.target.value }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750" /></label>
            <label className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">Work email<input required type="email" maxLength={255} value={form.email} onChange={event => setForm(current => ({ ...current, email: event.target.value }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750" /></label>
            <label className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">Role<select value={form.role} onChange={event => setForm(current => ({ ...current, role: event.target.value }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750"><option value="clinician">Clinician</option><option value="staff">Staff</option><option value="agency_admin">Agency Administrator</option><option value="clinical_manager">Clinical Manager</option><option value="case_manager">Case Manager</option><option value="rn">Registered Nurse (RN)</option><option value="lpn">LPN / LVN</option><option value="pt">Physical Therapist (PT)</option><option value="ot">Occupational Therapist (OT)</option><option value="st">Speech Therapist (ST)</option><option value="hha">Home Health Aide (HHA)</option><option value="intake_coordinator">Intake Coordinator</option><option value="scheduler">Scheduler</option><option value="billing_specialist">Billing Specialist</option><option value="qa_reviewer">QA Reviewer</option></select></label>
            <label className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">Title<input maxLength={150} value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} placeholder="e.g. Registered Nurse" className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750" /></label>
            <label className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">Department<input maxLength={100} value={form.department} onChange={event => setForm(current => ({ ...current, department: event.target.value }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750" /></label>
            <label className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">Mobile phone<input maxLength={50} value={form.mobilePhone} onChange={event => setForm(current => ({ ...current, mobilePhone: event.target.value }))} className="w-full rounded-lg border border-pearl-300 bg-white px-3 py-2 text-xs dark:border-charcoal-600 dark:bg-charcoal-750" /></label>
          </div>
          <fieldset className="mt-4"><legend className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Workspace access</legend><div className="mt-2 flex flex-wrap gap-4">{[['central','CareOrbit Central'],['home_health','CareOrbit Home Health'],['home_care','CareOrbit Home Care'],['connect','CareOrbit Connect']].map(([value,label]) => <label key={value} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={form.moduleAccess.includes(value)} onChange={event => setForm(current => ({ ...current, moduleAccess: event.target.checked ? [...current.moduleAccess, value] : current.moduleAccess.filter(module => module !== value) }))} />{label}</label>)}</div><p className="mt-1 text-[10px] text-slate-500">Select one or more workspaces the invited account may open.</p></fieldset>
          <p className="mt-3 text-[11px] text-slate-500">The new account belongs only to this agency. The invitee receives a single-use email link to set their password.</p>
          <button disabled={isSaving} className="mt-3 rounded-lg bg-rose-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-60">{isSaving ? 'Creating…' : 'Create account'}</button>
        </form>}

        {/* Search Bar - Separate compact row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search user by name, title, email, phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-full rounded-xl border border-pearl-300 bg-white pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 shadow-2xs focus:border-rose-500 focus:outline-none dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-100"
            />
          </div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Showing <span className="font-bold text-slate-800 dark:text-slate-200">{filteredUsers.length}</span> of {totalResults} agency accounts
          </div>
        </div>

        {/* Beautiful Users Table */}
        <div className="overflow-hidden rounded-2xl border border-pearl-200/80 bg-white/95 shadow-sm backdrop-blur-md dark:border-charcoal-700/80 dark:bg-charcoal-800/95">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[780px]">
              <thead>
                <tr className="border-b border-pearl-200 bg-pearl-100/70 text-[11px] font-bold text-slate-600 dark:border-charcoal-700 dark:bg-charcoal-750 dark:text-slate-300 whitespace-nowrap">
                  <th className="py-2.5 px-4 w-52">Name ▲</th>
                  <th className="py-2.5 px-4 w-48">Title</th>
                  <th className="py-2.5 px-4">Email</th>
                  <th className="py-2.5 px-4 w-36">Mobile</th>
                  <th className="py-2.5 px-3 w-28 text-center">Type</th>
                  <th className="py-2.5 px-3 w-28 text-center">Created</th>
                  <th className="py-2.5 pr-6 text-right w-48">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr><td colSpan={7} className="py-12 text-center text-slate-400">Loading agency users…</td></tr>
                ) : paginatedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      {users.length === 0 ? 'No staff accounts have been created for this agency yet.' : `No users found matching "${searchQuery}".`}
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-pearl-150 transition-colors hover:bg-pearl-50/70 dark:border-charcoal-700/60 dark:hover:bg-charcoal-750/50"
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white truncate">
                        {user.name}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 truncate">
                        {user.title}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 truncate">
                        {user.email}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {user.mobile}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex rounded-full bg-pearl-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-charcoal-700 dark:text-slate-200">
                          {user.employmentType}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {user.created}
                      </td>
                      <td className="py-3 pr-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {user.status === 'Invitation Pending' ? <button type="button" onClick={() => void handleResendInvitation(user)} className="rounded px-2 py-1 text-[10px] font-bold text-sky-700 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950/40">Resend invite</button> : <>
                            <button
                              type="button"
                              title="Generate a temporary password"
                              disabled={user.id === authUser?.id}
                              onClick={() => void handleResetPassword(user)}
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-rose-300 dark:hover:bg-rose-950/40"
                            >
                              <KeyRound size={11} /> Reset password
                            </button>
                            <button
                              type="button"
                              title={user.status === 'Active' ? 'Suspend user' : 'Activate user'}
                              disabled={user.id === authUser?.id}
                              onClick={() => void handleToggleStatus(user)}
                              className="rounded px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-pearl-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-charcoal-700"
                            >
                              {user.status === 'Active' ? 'Suspend' : 'Activate'}
                            </button>
                          </>}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-pearl-200 bg-pearl-50/50 px-4 py-3 text-xs text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-800/80">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-pearl-300 bg-white text-slate-600 disabled:opacity-40 hover:bg-pearl-100 dark:border-charcoal-600 dark:bg-charcoal-700 dark:text-slate-200 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                {Array.from({ length: Math.min(8, totalPages) }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold transition-all cursor-pointer ${currentPage === pageNum
                      ? 'bg-rose-700 text-white shadow-2xs'
                      : 'border border-pearl-300 bg-white text-slate-700 hover:bg-pearl-100 dark:border-charcoal-600 dark:bg-charcoal-700 dark:text-slate-200'
                      }`}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-pearl-300 bg-white text-slate-600 disabled:opacity-40 hover:bg-pearl-100 dark:border-charcoal-600 dark:bg-charcoal-700 dark:text-slate-200 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="font-bold text-slate-700 dark:text-slate-300">{totalResults} total results</span>
            </div>

            <div className="flex items-center gap-2">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-lg border border-pearl-300 bg-white px-2 py-1 text-xs text-slate-700 dark:border-charcoal-600 dark:bg-charcoal-700 dark:text-slate-200 cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
              <span>entries</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


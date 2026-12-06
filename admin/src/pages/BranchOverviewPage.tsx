import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  GitBranch,
  Search,
  RefreshCw,
  Building2,
  MapPin,
  Users,
  Eye,
  CheckCircle2,
  XCircle,
  Phone,
  Mail,
  X,
  Info,
  UserCheck,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import { AdminAgency, AdminAgencyBranch, AdminAgencyUser } from '../types/admin';

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export const BranchOverviewPage: React.FC = () => {
  const { showToast } = useAdmin();

  const [branches, setBranches] = useState<AdminAgencyBranch[]>([]);
  const [agencies, setAgencies] = useState<AdminAgency[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [selectedAgencyId, setSelectedAgencyId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Modals
  const [detailBranch, setDetailBranch] = useState<AdminAgencyBranch | null>(null);
  const [usersBranch, setUsersBranch] = useState<AdminAgencyBranch | null>(null);
  const [branchUsers, setBranchUsers] = useState<AdminAgencyUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  const loadData = useCallback(async (agencyFilterId?: string) => {
    try {
      setLoading(true);
      const targetAgency = agencyFilterId && agencyFilterId !== 'all' ? agencyFilterId : undefined;
      const [brRes, agRes] = await Promise.all([
        adminApi.getAllBranches(targetAgency),
        adminApi.getAgencies().catch(() => ({ success: true, agencies: [] as AdminAgency[] })),
      ]);
      if (brRes.success) setBranches(brRes.branches || []);
      if (agRes.success && (agRes.agencies || []).length > 0) setAgencies(agRes.agencies || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load branch overview', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData(selectedAgencyId);
  }, [loadData, selectedAgencyId]);

  const agencyOptions = useMemo(() => {
    if (agencies.length > 0) {
      return agencies.map(a => ({ id: a.id, name: a.display_name || a.name }));
    }
    const map = new Map<string, string>();
    for (const b of branches) {
      if (b.organization_id && !map.has(b.organization_id)) {
        map.set(b.organization_id, b.agency_name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [agencies, branches]);

  const filteredBranches = useMemo(() => {
    const q = search.toLowerCase().trim();
    return branches.filter(b => {
      if (statusFilter === 'active' && !b.status) return false;
      if (statusFilter === 'inactive' && b.status) return false;
      if (!q) return true;
      return (
        (b.code || '').toLowerCase().includes(q) ||
        (b.id || '').toLowerCase().includes(q) ||
        (b.branch_name || '').toLowerCase().includes(q) ||
        (b.agency_name || '').toLowerCase().includes(q) ||
        (b.branch_manager || '').toLowerCase().includes(q) ||
        (b.email || '').toLowerCase().includes(q) ||
        (b.city || '').toLowerCase().includes(q) ||
        (b.country || '').toLowerCase().includes(q)
      );
    });
  }, [branches, search, statusFilter]);

  const stats = useMemo(() => {
    const total = branches.length;
    const active = branches.filter(b => b.status).length;
    const inactive = total - active;
    const agenciesWithBranches = new Set(branches.map(b => b.organization_id)).size;
    return { total, active, inactive, agenciesWithBranches };
  }, [branches]);

  const handleOpenUsersModal = async (branch: AdminAgencyBranch) => {
    setUsersBranch(branch);
    setBranchUsers([]);
    try {
      setUsersLoading(true);
      const res = await adminApi.getBranchUsers(branch.id);
      if (res.success) setBranchUsers(res.users || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load branch users', 'error');
    } finally {
      setUsersLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
            <GitBranch className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Branch Overview
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Platform-wide monitoring of all healthcare agency branches, branch managers, and user counts.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadData(selectedAgencyId)}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Monitoring Note */}
      <div className="flex items-center gap-3 rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-3 text-xs text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200">
        <Info className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
        <span>
          <strong>Read-Only Monitoring:</strong> Branch creation, editing, and deletion are managed by each Agency Admin inside their agency workspace. Super Admin has platform-wide visibility across all registered branches.
        </span>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Total Branches', value: stats.total, icon: GitBranch, tone: 'text-crimson-600 bg-crimson-50 dark:bg-crimson-950/40' },
          { label: 'Active Branches', value: stats.active, icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' },
          { label: 'Inactive Branches', value: stats.inactive, icon: XCircle, tone: 'text-slate-600 bg-slate-100 dark:bg-charcoal-750' },
          { label: 'Agencies Covered', value: stats.agenciesWithBranches, icon: Building2, tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40' },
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
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search branch ID, name, agency, manager, city..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-crimson-500 focus:bg-white dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-100"
            />
          </div>

          <div className="sm:w-64">
            <select
              value={selectedAgencyId}
              onChange={(e) => setSelectedAgencyId(e.target.value)}
              aria-label="Filter by Agency"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none transition focus:border-crimson-500 focus:bg-white dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-100"
            >
              <option value="all">All Registered Agencies</option>
              {agencyOptions.map(ag => (
                <option key={ag.id} value={ag.id}>
                  {ag.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {(['all', 'active', 'inactive'] as const).map(status => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === status
                  ? 'bg-crimson-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-charcoal-750 dark:text-slate-300'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Branches Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
            Loading branches from PostgreSQL...
          </div>
        ) : filteredBranches.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
            No branches match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-750 dark:text-slate-300">
                  <th className="px-4 py-3">Branch ID</th>
                  <th className="px-4 py-3">Branch Name</th>
                  <th className="px-4 py-3">Agency Name</th>
                  <th className="px-4 py-3">Branch Manager</th>
                  <th className="px-4 py-3">Email & Phone</th>
                  <th className="px-4 py-3">City & Country</th>
                  <th className="px-4 py-3 text-center">Total Users</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-charcoal-700">
                {filteredBranches.map(branch => (
                  <tr
                    key={branch.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-charcoal-750/50"
                  >
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {branch.code || branch.id.slice(0, 8).toUpperCase()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">{branch.branch_name}</div>
                      {branch.address && (
                        <div className="mt-0.5 max-w-[200px] truncate text-[11px] text-slate-400">
                          {branch.address}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {branch.agency_name}
                      </div>
                      {branch.agency_code && (
                        <div className="text-[10px] text-slate-400">{branch.agency_code}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                      {branch.branch_manager || <span className="italic text-slate-400">Unassigned</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-700 dark:text-slate-200">{branch.email || '—'}</div>
                      <div className="text-[11px] text-slate-400">{branch.phone || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                      {branch.city || branch.country ? (
                        <span>
                          {[branch.city, branch.country].filter(Boolean).join(', ')}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                        <Users className="h-3 w-3" />
                        {branch.total_users}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          branch.status
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-300'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            branch.status ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {branch.status ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailBranch(branch)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
                        >
                          <Eye className="h-3 w-3" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOpenUsersModal(branch)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-800 dark:bg-crimson-600 dark:hover:bg-crimson-700"
                        >
                          <Users className="h-3 w-3" />
                          Users
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Branch Details Modal */}
      {detailBranch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-crimson-50 text-crimson-600 dark:bg-crimson-950/40">
                  <GitBranch className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {detailBranch.branch_name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {detailBranch.agency_name} • Code: {detailBranch.code}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailBranch(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-750"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
              {[
                { label: 'Branch ID', value: detailBranch.id, mono: true },
                { label: 'Branch Code', value: detailBranch.code, mono: true },
                { label: 'Agency Name', value: detailBranch.agency_name },
                { label: 'Branch Status', value: detailBranch.status ? 'Active' : 'Inactive' },
                { label: 'Branch Manager', value: detailBranch.branch_manager || 'Unassigned', icon: UserCheck },
                { label: 'Manager Email', value: detailBranch.email || '—', icon: Mail },
                { label: 'Phone', value: detailBranch.phone || '—', icon: Phone },
                { label: 'Total Agency Users', value: String(detailBranch.total_users), icon: Users },
                { label: 'City', value: detailBranch.city || '—', icon: MapPin },
                { label: 'Country', value: detailBranch.country || '—', icon: MapPin },
                { label: 'Created On', value: formatDate(detailBranch.created_at) },
                { label: 'Last Updated', value: formatDate(detailBranch.updated_at) },
              ].map(field => (
                <div
                  key={field.label}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-charcoal-700 dark:bg-charcoal-750/60"
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {field.label}
                  </p>
                  <p
                    className={`mt-1 truncate text-xs font-semibold text-slate-800 dark:text-slate-100 ${
                      field.mono ? 'font-mono' : ''
                    }`}
                  >
                    {field.value}
                  </p>
                </div>
              ))}

              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-charcoal-700 dark:bg-charcoal-750/60 sm:col-span-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Branch Address
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {detailBranch.address || 'No street address recorded.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <button
                type="button"
                onClick={() => {
                  const target = detailBranch;
                  setDetailBranch(null);
                  void handleOpenUsersModal(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-crimson-600 px-4 py-2 text-xs font-semibold text-white hover:bg-crimson-700"
              >
                <Users className="h-3.5 w-3.5" />
                View Branch Users ({detailBranch.total_users})
              </button>
              <button
                type="button"
                onClick={() => setDetailBranch(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-charcoal-600 dark:text-slate-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Branch Users Modal */}
      {usersBranch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Users — {usersBranch.branch_name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {usersBranch.agency_name} ({usersBranch.code})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUsersBranch(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-750"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto px-6 py-4">
              {usersLoading ? (
                <div className="flex items-center justify-center py-10 text-xs text-slate-500">
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
                  Loading users...
                </div>
              ) : branchUsers.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No users found for this agency branch.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-charcoal-700">
                  {branchUsers.map(u => (
                    <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{u.full_name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {u.email}
                          {u.title ? ` • ${u.title}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:bg-charcoal-750 dark:text-slate-300">
                          {u.role}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                          }`}
                        >
                          {u.status || (u.is_active ? 'active' : 'inactive')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end border-t border-slate-200 px-6 py-3.5 dark:border-charcoal-700">
              <button
                type="button"
                onClick={() => setUsersBranch(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-charcoal-600 dark:text-slate-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

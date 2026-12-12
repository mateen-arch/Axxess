import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyRound,
  Plus,
  Search,
  RefreshCw,
  ShieldCheck,
  Users,
  Edit3,
  UserPlus,
  Check,
  X,
  Lock,
  UserMinus,
  Info,
  Mail,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import {
  AdminPlatformRole,
  AdminPlatformUser,
  PlatformPermissionAction,
  PlatformRolePermissions,
} from '../types/admin';

const PLATFORM_MODULES: Array<{ key: string; label: string; group: string }> = [
  { key: 'dashboard', label: 'Dashboard', group: 'Overview' },
  { key: 'agencies', label: 'Agency Management', group: 'Platform Management' },
  { key: 'roles', label: 'Role & Permission Management', group: 'Platform Management' },
  { key: 'branches', label: 'Branch Overview', group: 'Platform Management' },
  { key: 'panels', label: 'Panel Management', group: 'Platform Management' },
  { key: 'sales_demos', label: 'Sales & Demo Management', group: 'Business Management' },
  { key: 'subscriptions', label: 'Subscription & Plans', group: 'Business Management' },
  { key: 'payments', label: 'Payments & Invoices', group: 'Business Management' },
  { key: 'analytics', label: 'Analytics & Reports', group: 'Business Management' },
  { key: 'support_tickets', label: 'Support Tickets', group: 'Support' },
  { key: 'notifications', label: 'Notifications', group: 'Support' },
  { key: 'settings', label: 'Global Settings', group: 'System' },
];

const PERMISSION_ACTIONS: Array<{ key: PlatformPermissionAction; label: string }> = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'delete', label: 'Delete' },
  { key: 'manage', label: 'Manage' },
];

const DEFAULT_ROLE_NAMES = new Set([
  'Platform Owner',
  'Sales Manager / Sales Executive',
  'Finance Manager',
  'Support Manager / Support Executive',
  'Operations Manager',
]);

function createEmptyMatrix(): PlatformRolePermissions {
  const matrix: PlatformRolePermissions = {};
  for (const mod of PLATFORM_MODULES) {
    matrix[mod.key] = {
      view: false,
      create: false,
      edit: false,
      delete: false,
      manage: false,
    };
  }
  return matrix;
}

function normalizeMatrix(raw?: PlatformRolePermissions | null): PlatformRolePermissions {
  const base = createEmptyMatrix();
  if (!raw || typeof raw !== 'object') return base;
  const wildcard = (raw as Record<string, Partial<Record<PlatformPermissionAction, boolean>>>)['*'];
  for (const mod of PLATFORM_MODULES) {
    const src = raw[mod.key] || wildcard || {};
    base[mod.key] = {
      view: Boolean(src.view),
      create: Boolean(src.create),
      edit: Boolean(src.edit),
      delete: Boolean(src.delete),
      manage: Boolean(src.manage),
    };
  }
  return base;
}

function countGrantedPermissions(perms?: PlatformRolePermissions | null): { granted: number; total: number } {
  const norm = normalizeMatrix(perms);
  let granted = 0;
  const total = PLATFORM_MODULES.length * PERMISSION_ACTIONS.length;
  for (const mod of PLATFORM_MODULES) {
    for (const act of PERMISSION_ACTIONS) {
      if (norm[mod.key]?.[act.key]) granted += 1;
    }
  }
  return { granted, total };
}

export const RolePermissionManagementPage: React.FC = () => {
  const { showToast } = useAdmin();

  const [roles, setRoles] = useState<AdminPlatformRole[]>([]);
  const [platformUsers, setPlatformUsers] = useState<AdminPlatformUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'enabled' | 'disabled'>('all');

  // Create / Edit Role Modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<AdminPlatformRole | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [roleEnabled, setRoleEnabled] = useState(true);
  const [matrix, setMatrix] = useState<PlatformRolePermissions>(createEmptyMatrix());

  // View Users Assigned Modal
  const [usersModalRole, setUsersModalRole] = useState<AdminPlatformRole | null>(null);

  // Assign Role / Invite Platform User Modal
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignMode, setAssignMode] = useState<'existing' | 'invite'>('existing');
  const [assignTargetRoleId, setAssignTargetRoleId] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [inviteFullName, setInviteFullName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [rolesRes, usersRes] = await Promise.all([
        adminApi.getPlatformRoles(),
        adminApi.getPlatformUsers(),
      ]);
      if (rolesRes.success) setRoles(rolesRes.roles || []);
      if (usersRes.success) setPlatformUsers(usersRes.users || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load platform roles', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Keep usersModalRole synced when roles refresh
  useEffect(() => {
    if (usersModalRole) {
      const updated = roles.find(r => r.id === usersModalRole.id);
      if (updated) setUsersModalRole(updated);
    }
  }, [roles, usersModalRole]);

  const filteredRoles = useMemo(() => {
    const q = search.toLowerCase().trim();
    return roles.filter(role => {
      if (statusFilter === 'enabled' && !role.is_enabled) return false;
      if (statusFilter === 'disabled' && role.is_enabled) return false;
      if (!q) return true;
      return (
        role.name.toLowerCase().includes(q) ||
        (role.description || '').toLowerCase().includes(q)
      );
    });
  }, [roles, search, statusFilter]);

  const stats = useMemo(() => {
    const totalRoles = roles.length;
    const enabledRoles = roles.filter(r => r.is_enabled).length;
    const totalUsers = platformUsers.length;
    const assignedUsers = platformUsers.filter(u => Boolean(u.role_id)).length;
    return { totalRoles, enabledRoles, totalUsers, assignedUsers };
  }, [roles, platformUsers]);

  const openCreateRoleModal = () => {
    setEditingRole(null);
    setRoleName('');
    setRoleDescription('');
    setRoleEnabled(true);
    setMatrix(createEmptyMatrix());
    setRoleModalOpen(true);
  };

  const openEditRoleModal = (role: AdminPlatformRole) => {
    setEditingRole(role);
    setRoleName(role.name);
    setRoleDescription(role.description || '');
    setRoleEnabled(role.is_enabled);
    setMatrix(normalizeMatrix(role.permissions));
    setRoleModalOpen(true);
  };

  const togglePermissionCell = (modKey: string, actionKey: PlatformPermissionAction) => {
    setMatrix(prev => ({
      ...prev,
      [modKey]: {
        ...prev[modKey],
        [actionKey]: !prev[modKey]?.[actionKey],
      },
    }));
  };

  const toggleModuleRow = (modKey: string) => {
    setMatrix(prev => {
      const current = prev[modKey] || {};
      const allOn = PERMISSION_ACTIONS.every(a => Boolean(current[a.key]));
      const nextVal = !allOn;
      return {
        ...prev,
        [modKey]: {
          view: nextVal,
          create: nextVal,
          edit: nextVal,
          delete: nextVal,
          manage: nextVal,
        },
      };
    });
  };

  const setAllPermissions = (value: boolean) => {
    const next: PlatformRolePermissions = {};
    for (const mod of PLATFORM_MODULES) {
      next[mod.key] = {
        view: value,
        create: value,
        edit: value,
        delete: value,
        manage: value,
      };
    }
    setMatrix(next);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim()) {
      showToast('Role name is required', 'warning');
      return;
    }
    try {
      setSaving(true);
      if (editingRole) {
        await adminApi.updatePlatformRole(editingRole.id, {
          name: roleName.trim(),
          description: roleDescription.trim(),
          permissions: matrix,
          isEnabled: roleEnabled,
        });
        showToast(`Updated "${roleName.trim()}" permissions`, 'success');
      } else {
        await adminApi.createPlatformRole({
          name: roleName.trim(),
          description: roleDescription.trim(),
          permissions: matrix,
          isEnabled: roleEnabled,
        });
        showToast(`Created platform role "${roleName.trim()}"`, 'success');
      }
      setRoleModalOpen(false);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save platform role', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRoleEnabled = async (role: AdminPlatformRole) => {
    try {
      await adminApi.togglePlatformRoleStatus(role.id, !role.is_enabled);
      showToast(
        `${role.name} ${!role.is_enabled ? 'enabled' : 'disabled'}`,
        'success'
      );
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update role status', 'error');
    }
  };

  const openAssignModal = (role?: AdminPlatformRole) => {
    const enabledRole = role || roles.find(r => r.is_enabled) || roles[0];
    setAssignTargetRoleId(enabledRole?.id || '');
    setAssignMode(platformUsers.length > 0 ? 'existing' : 'invite');
    setSelectedUserId(platformUsers[0]?.id || '');
    setInviteFullName('');
    setInviteEmail('');
    setAssignModalOpen(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTargetRoleId) {
      showToast('Please select a target platform role', 'warning');
      return;
    }
    try {
      setSaving(true);
      if (assignMode === 'existing') {
        if (!selectedUserId) {
          showToast('Please select a platform user', 'warning');
          return;
        }
        await adminApi.assignPlatformUserRole(selectedUserId, assignTargetRoleId);
        showToast('Platform user role updated', 'success');
      } else {
        if (!inviteFullName.trim() || !inviteEmail.trim()) {
          showToast('Full name and email are required', 'warning');
          return;
        }
        const res = await adminApi.invitePlatformUser({
          fullName: inviteFullName.trim(),
          email: inviteEmail.trim(),
          roleId: assignTargetRoleId,
        });
        showToast(
          res.invitationSent
            ? `Invited ${inviteFullName.trim()} and sent setup email`
            : `Created ${inviteFullName.trim()} (invitation email could not be sent)`,
          'success'
        );
      }
      setAssignModalOpen(false);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to assign platform user', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUnassignUser = async (userId: string, fullName: string) => {
    try {
      setSaving(true);
      await adminApi.assignPlatformUserRole(userId, null);
      showToast(`Unassigned ${fullName} from role`, 'success');
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to unassign user', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResendPlatformInvite = async (userId: string, fullName: string) => {
    try {
      setSaving(true);
      await adminApi.resendPlatformUserInvitation(userId);
      showToast(`Platform setup invitation resent to ${fullName}.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to resend platform setup invitation', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Role & Permission Management
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Configure internal platform team roles, granular module permissions, and staff role assignments.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => openAssignModal()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
          >
            <UserPlus className="h-3.5 w-3.5 text-crimson-600" />
            Assign / Invite User
          </button>
          <button
            type="button"
            onClick={openCreateRoleModal}
            className="inline-flex items-center gap-2 rounded-xl bg-crimson-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-crimson-700"
          >
            <Plus className="h-4 w-4" />
            Create New Role
          </button>
        </div>
      </div>

      {/* Scope Notice */}
      <div className="flex items-center gap-3 rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-3 text-xs text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200">
        <Info className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
        <span>
          <strong>Internal Platform Team Only:</strong> Roles configured here control access for CareOrbit&apos;s internal platform staff. Healthcare agency employee roles are managed separately by each Agency Admin.
        </span>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Total Platform Roles', value: stats.totalRoles, icon: ShieldCheck, tone: 'text-crimson-600 bg-crimson-50 dark:bg-crimson-950/40' },
          { label: 'Enabled Roles', value: stats.enabledRoles, icon: Check, tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' },
          { label: 'Internal Platform Users', value: stats.totalUsers, icon: Users, tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40' },
          { label: 'Assigned Team Members', value: stats.assignedUsers, icon: UserPlus, tone: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40' },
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

      {/* Search & Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search roles by name or responsibility..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-crimson-500 focus:bg-white dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-100"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(['all', 'enabled', 'disabled'] as const).map(status => (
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

      {/* Roles Grid */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200/80 bg-white py-16 text-sm text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-800">
          <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
          Loading platform roles from PostgreSQL...
        </div>
      ) : filteredRoles.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white py-14 text-center text-sm text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-800">
          No platform roles match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredRoles.map((role, index) => {
            const { granted, total } = countGrantedPermissions(role.permissions);
            const isDefault = DEFAULT_ROLE_NAMES.has(role.name);
            const assignedCount = role.users?.length || 0;
            const norm = normalizeMatrix(role.permissions);
            const enabledModules = PLATFORM_MODULES.filter(m =>
              PERMISSION_ACTIONS.some(a => norm[m.key]?.[a.key])
            );

            return (
              <div
                key={role.id}
                style={{ animationDelay: `${index * 45}ms` }}
                className="animate-slideUp flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-crimson-200 hover:shadow-md dark:border-charcoal-700 dark:bg-charcoal-800 dark:hover:border-crimson-900/60"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {role.name}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            isDefault
                              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-charcoal-700 dark:text-slate-300'
                          }`}
                        >
                          {isDefault ? 'Default' : 'Custom'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {role.description || 'No description provided.'}
                      </p>
                    </div>

                    {/* Enable / Disable Toggle */}
                    <button
                      type="button"
                      onClick={() => void handleToggleRoleEnabled(role)}
                      title={role.is_enabled ? 'Disable role' : 'Enable role'}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        role.is_enabled
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-400'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          role.is_enabled ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                      />
                      {role.is_enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  {/* Permission Coverage Bar */}
                  <div className="mt-4 rounded-xl bg-slate-50 p-3 dark:bg-charcoal-750/70">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        Permission Coverage
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        {granted} / {total} actions ({enabledModules.length} modules)
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-charcoal-700">
                      <div
                        className="h-full rounded-full bg-crimson-600 transition-all duration-300"
                        style={{ width: `${Math.round((granted / total) * 100)}%` }}
                      />
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {enabledModules.slice(0, 6).map(mod => (
                        <span
                          key={mod.key}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:border-charcoal-600 dark:bg-charcoal-800 dark:text-slate-300"
                        >
                          {mod.label}
                        </span>
                      ))}
                      {enabledModules.length > 6 && (
                        <span className="rounded-lg bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-charcoal-700 dark:text-slate-300">
                          +{enabledModules.length - 6} more
                        </span>
                      )}
                      {enabledModules.length === 0 && (
                        <span className="text-[11px] italic text-slate-400">
                          No module permissions granted yet
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-charcoal-700">
                  <button
                    type="button"
                    onClick={() => setUsersModalRole(role)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-charcoal-750"
                  >
                    <Users className="h-3.5 w-3.5 text-indigo-500" />
                    {assignedCount} Assigned {assignedCount === 1 ? 'User' : 'Users'}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openAssignModal(role)}
                      disabled={!role.is_enabled}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
                    >
                      <UserPlus className="h-3.5 w-3.5 text-crimson-600" />
                      Assign User
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditRoleModal(role)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-crimson-600 dark:hover:bg-crimson-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit & Permissions
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Role & Permission Matrix Modal */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-crimson-50 text-crimson-600 dark:bg-crimson-950/50">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {editingRole ? `Edit Role: ${editingRole.name}` : 'Create New Platform Role'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Assign module-level View, Create, Edit, Delete, and Manage permissions.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-charcoal-750"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-5 overflow-y-auto p-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Role Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={roleName}
                      onChange={(e) => setRoleName(e.target.value)}
                      placeholder="e.g. Compliance Auditor"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                  </div>
                  <div className="flex items-end justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-charcoal-600 dark:bg-charcoal-750">
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Role Status</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Disabled roles cannot be newly assigned
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRoleEnabled(prev => !prev)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        roleEnabled
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-300 text-slate-700 dark:bg-charcoal-600 dark:text-slate-200'
                      }`}
                    >
                      {roleEnabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={roleDescription}
                    onChange={(e) => setRoleDescription(e.target.value)}
                    placeholder="Describe this internal role's scope and responsibilities..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>

                {/* Permission Matrix */}
                <div>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Module Permission Matrix
                    </h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAllPermissions(true)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:text-slate-200"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllPermissions(false)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:text-slate-200"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-charcoal-700">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-750 dark:text-slate-300">
                          <th className="px-4 py-2.5">Platform Module</th>
                          {PERMISSION_ACTIONS.map(act => (
                            <th key={act.key} className="px-3 py-2.5 text-center">
                              {act.label}
                            </th>
                          ))}
                          <th className="px-3 py-2.5 text-right">Row</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-charcoal-700">
                        {PLATFORM_MODULES.map(mod => {
                          const row = matrix[mod.key] || {};
                          const allRowOn = PERMISSION_ACTIONS.every(a => Boolean(row[a.key]));
                          return (
                            <tr
                              key={mod.key}
                              className="transition hover:bg-slate-50/70 dark:hover:bg-charcoal-750/50"
                            >
                              <td className="px-4 py-2.5">
                                <div className="font-semibold text-slate-800 dark:text-slate-100">
                                  {mod.label}
                                </div>
                                <div className="text-[10px] text-slate-400">{mod.group}</div>
                              </td>
                              {PERMISSION_ACTIONS.map(act => {
                                const checked = Boolean(row[act.key]);
                                return (
                                  <td key={act.key} className="px-3 py-2.5 text-center">
                                    <button
                                      type="button"
                                      onClick={() => togglePermissionCell(mod.key, act.key)}
                                      className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition ${
                                        checked
                                          ? 'border-crimson-600 bg-crimson-600 text-white'
                                          : 'border-slate-300 bg-white text-transparent hover:border-crimson-400 dark:border-charcoal-600 dark:bg-charcoal-800'
                                      }`}
                                      aria-label={`${mod.label} ${act.label}`}
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </button>
                                  </td>
                                );
                              })}
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => toggleModuleRow(mod.key)}
                                  className="rounded-lg px-2 py-1 text-[11px] font-semibold text-crimson-600 hover:bg-crimson-50 dark:hover:bg-crimson-950/40"
                                >
                                  {allRowOn ? 'None' : 'All'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-4 dark:border-charcoal-700">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-charcoal-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-crimson-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-crimson-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingRole ? 'Save Role Changes' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Assigned Users Modal */}
      {usersModalRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Users Assigned to {usersModalRole.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Internal platform team members holding this role
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUsersModalRole(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-750"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto px-6 py-3 dark:divide-charcoal-700">
              {(usersModalRole.users || []).length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No platform users are currently assigned to this role.
                </div>
              ) : (
                usersModalRole.users.map(u => (
                  <div key={u.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{u.full_name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                          u.is_active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}
                      >
                        {u.status || (u.is_active ? 'active' : 'pending')}
                      </span>
                      {!u.is_active && u.status === 'pending_approval' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleResendPlatformInvite(u.id, u.full_name)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-200 px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-50 dark:border-sky-900/50 dark:text-sky-300 dark:hover:bg-sky-950/30"
                        >
                          <Mail className="h-3 w-3" />
                          Resend setup
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleUnassignUser(u.id, u.full_name)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                      >
                        <UserMinus className="h-3 w-3" />
                        Unassign
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3.5 dark:border-charcoal-700">
              <button
                type="button"
                disabled={!usersModalRole.is_enabled}
                onClick={() => {
                  const target = usersModalRole;
                  setUsersModalRole(null);
                  openAssignModal(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-crimson-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-crimson-700 disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Assign User to Role
              </button>
              <button
                type="button"
                onClick={() => setUsersModalRole(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-charcoal-600 dark:text-slate-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Role / Invite Platform User Modal */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="animate-scaleIn w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-charcoal-700 dark:bg-charcoal-800">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-charcoal-700">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Assign Platform Role to User
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Assign an existing internal team member or invite a new platform user.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-750"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="space-y-4 p-6">
              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-charcoal-750">
                <button
                  type="button"
                  onClick={() => setAssignMode('existing')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    assignMode === 'existing'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-charcoal-800 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Existing Platform User
                </button>
                <button
                  type="button"
                  onClick={() => setAssignMode('invite')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    assignMode === 'invite'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-charcoal-800 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Invite New User
                </button>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Target Platform Role *
                </label>
                <select
                  required
                  value={assignTargetRoleId}
                  onChange={(e) => setAssignTargetRoleId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                >
                  <option value="">Select a role...</option>
                  {roles.filter(r => r.is_enabled).map(r => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              {assignMode === 'existing' ? (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Internal Platform User *
                  </label>
                  {platformUsers.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-charcoal-600">
                      No internal platform staff accounts exist yet. Switch to &ldquo;Invite New User&rdquo; to add one.
                    </div>
                  ) : (
                    <select
                      required
                      value={selectedUserId}
                      onChange={(e) => setSelectedUserId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    >
                      <option value="">Select platform user...</option>
                      {platformUsers.map(u => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} ({u.email}){u.role_name ? ` — Current: ${u.role_name}` : ' — Unassigned'}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={inviteFullName}
                      onChange={(e) => setInviteFullName(e.target.value)}
                      placeholder="e.g. Jordan Rivera"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Work Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="jordan@careorbit.com"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-charcoal-700">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-charcoal-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || (assignMode === 'existing' && platformUsers.length === 0)}
                  className="rounded-xl bg-crimson-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-crimson-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : assignMode === 'existing' ? 'Assign Role' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

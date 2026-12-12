import {
  AdminAccountProfile,
  AdminAgency,
  AdminAgencyBranch,
  AdminAgencyUser,
  AdminAuthUser,
  AdminDemo,
  AdminInquiry,
  AdminInquiryFollowup,
  AdminNotification,
  AdminPayment,
  AdminPlatformRole,
  AdminPlatformUser,
  AdminSubscription,
  AdminSubscriptionPlan,
  AdminSupportAssignee,
  AdminSupportReply,
  AdminSupportTicket,
  AgencyStatus,
  DashboardDateRange,
  DashboardResponseData,
  GlobalPlatformSettings,
  PanelKey,
  PanelManagementAgency,
  PanelSummaryItem,
  PlatformRolePermissions,
} from '../types/admin';

const rawApiUrl = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://axxess-production-fb61b11f.up.railway.app' : '')
).trim();
const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');
const BASE_URL = `${API_BASE_URL}/api/admin`;

export async function adminRequest<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem('careorbit_admin_token');
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });

  if (!res.ok) {
    let errMsg = `Request failed: ${res.statusText}`;
    try {
      const errData = await res.json();
      errMsg = errData.error || errData.message || errMsg;
    } catch {
      // ignore parse errors
    }
    throw new Error(errMsg);
  }

  return res.json();
}

export const adminApi = {
  async loginAdmin(email: string, password: string): Promise<{
    success: boolean;
    token: string;
    admin: AdminAuthUser;
  }> {
    return adminRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async verifyAdminSession(token: string): Promise<{
    success: boolean;
    admin: AdminAuthUser;
  }> {
    return adminRequest('/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  async getDashboard(params: {
    range: DashboardDateRange;
    startDate?: string;
    endDate?: string;
  }): Promise<{ success: boolean; data: DashboardResponseData }> {
    const query = new URLSearchParams();
    query.set('range', params.range);
    if (params.range === 'custom' && params.startDate && params.endDate) {
      query.set('startDate', params.startDate);
      query.set('endDate', params.endDate);
    }
    return adminRequest(`/dashboard?${query.toString()}`);
  },

  async getAgencies(): Promise<{ success: boolean; agencies: AdminAgency[] }> {
    return adminRequest('/agencies');
  },

  async getSubscriptionPlans(): Promise<{ success: boolean; plans: AdminSubscriptionPlan[] }> {
    return adminRequest('/plans');
  },

  async createAgency(payload: {
    name: string;
    displayName?: string;
    legalName?: string;
    code: string;
    logoUrl?: string;
    website?: string;
    businessRegistrationNumber?: string;
    taxId?: string;
    ownerName: string;
    adminName: string;
    email: string;
    phone?: string;
    country?: string;
    state?: string;
    city?: string;
    address?: string;
    zipCode?: string;
    agencyType?: string;
    healthcareServices?: string[];
    businessLicenseNumber?: string;
    licenseExpiryDate?: string;
    subscriptionPlanId?: string;
    subscriptionStartDate?: string;
    subscriptionEndDate?: string;
    panelAccess: string[];
    status?: AgencyStatus;
  }): Promise<{ success: boolean; agency: AdminAgency; invitationSent: boolean }> {
    return adminRequest('/agencies', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateAgency(id: string, payload: Record<string, unknown>): Promise<{ success: boolean; agency: AdminAgency }> {
    return adminRequest(`/agencies/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async setAgencyStatus(id: string, status: AgencyStatus): Promise<{ success: boolean; agency: AdminAgency }> {
    return adminRequest(`/agencies/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async updateAgencyPanels(id: string, panels: string[]): Promise<{ success: boolean; agency: AdminAgency }> {
    return adminRequest(`/agencies/${encodeURIComponent(id)}/panels`, {
      method: 'PATCH',
      body: JSON.stringify({ panels }),
    });
  },

  async assignAgencySubscription(id: string, payload: {
    planId: string;
    startsAt?: string;
    endsAt?: string;
    status?: string;
  }): Promise<{ success: boolean }> {
    return adminRequest(`/agencies/${encodeURIComponent(id)}/subscriptions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getAgencyAdmins(id: string): Promise<{ success: boolean; admins: AdminAgencyUser[] }> {
    return adminRequest(`/agencies/${encodeURIComponent(id)}/admins`);
  },

  async getAgencyBranches(id: string): Promise<{ success: boolean; branches: AdminAgencyBranch[] }> {
    return adminRequest(`/branches?agencyId=${encodeURIComponent(id)}`);
  },

  async getAllBranches(agencyId?: string): Promise<{ success: boolean; branches: AdminAgencyBranch[] }> {
    const query = agencyId ? `?agencyId=${encodeURIComponent(agencyId)}` : '';
    return adminRequest(`/branches${query}`);
  },

  async getBranchUsers(branchId: string): Promise<{
    success: boolean;
    branch: { id: string; name: string; code: string; organization_id: string; agency_name: string };
    users: AdminAgencyUser[];
  }> {
    return adminRequest(`/branches/${encodeURIComponent(branchId)}/users`);
  },

  async resendAgencyAdminInvitation(id: string): Promise<{ success: boolean; invitationSent: boolean }> {
    return adminRequest(`/agencies/${encodeURIComponent(id)}/admin-invitation/resend`, {
      method: 'POST',
    });
  },

  // Role & Permission Management (Internal Platform Team)
  async getPlatformRoles(): Promise<{ success: boolean; roles: AdminPlatformRole[] }> {
    return adminRequest('/roles');
  },

  async createPlatformRole(payload: {
    name: string;
    description: string;
    permissions: PlatformRolePermissions;
    isEnabled?: boolean;
  }): Promise<{ success: boolean; role: AdminPlatformRole }> {
    return adminRequest('/roles', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updatePlatformRole(
    id: string,
    payload: {
      name: string;
      description: string;
      permissions: PlatformRolePermissions;
      isEnabled: boolean;
    }
  ): Promise<{ success: boolean; role: AdminPlatformRole }> {
    return adminRequest(`/roles/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async togglePlatformRoleStatus(
    id: string,
    isEnabled: boolean
  ): Promise<{ success: boolean; role: AdminPlatformRole }> {
    return adminRequest(`/roles/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isEnabled }),
    });
  },

  async getPlatformUsers(): Promise<{ success: boolean; users: AdminPlatformUser[] }> {
    return adminRequest('/platform-users');
  },

  async invitePlatformUser(payload: {
    fullName: string;
    email: string;
    roleId: string;
  }): Promise<{ success: boolean; user: AdminPlatformUser; invitationSent: boolean }> {
    return adminRequest('/platform-users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async assignPlatformUserRole(
    userId: string,
    roleId: string | null
  ): Promise<{ success: boolean; user: AdminPlatformUser }> {
    return adminRequest(`/platform-users/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ roleId }),
    });
  },

  async resendPlatformUserInvitation(userId: string): Promise<{ success: boolean; invitationSent: boolean }> {
    return adminRequest(`/platform-users/${encodeURIComponent(userId)}/invitation/resend`, { method: 'POST' });
  },

  // Panel Management
  async getPanelManagement(): Promise<{
    success: boolean;
    agencies: PanelManagementAgency[];
    panel_summary: PanelSummaryItem[];
  }> {
    return adminRequest('/panels');
  },

  async updateAgencyModuleAccess(
    agencyId: string,
    moduleAccess: Record<PanelKey, string[]>
  ): Promise<{ success: boolean; moduleAccess: Record<PanelKey, string[]> }> {
    return adminRequest(`/agencies/${encodeURIComponent(agencyId)}/modules`, {
      method: 'PATCH',
      body: JSON.stringify({ moduleAccess }),
    });
  },

  // Sales & Demo Management
  async getInquiries(params?: {
    search?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<{ success: boolean; inquiries: AdminInquiry[] }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminRequest(`/inquiries${suffix}`);
  },

  async updateInquiry(
    id: string,
    payload: Partial<{
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
      country: string;
      state: string;
      companyName: string;
      jobTitle: string;
      assignedTo: string | null;
      status: string;
    }>
  ): Promise<{ success: boolean; inquiry: AdminInquiry }> {
    return adminRequest(`/inquiries/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async getInquiryHistory(id: string): Promise<{
    success: boolean;
    followups: AdminInquiryFollowup[];
    demos: AdminDemo[];
  }> {
    return adminRequest(`/inquiries/${encodeURIComponent(id)}/history`);
  },

  async addInquiryFollowup(id: string, note: string): Promise<{ success: boolean; followup: AdminInquiryFollowup }> {
    return adminRequest(`/inquiries/${encodeURIComponent(id)}/followups`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    });
  },

  async scheduleInquiryDemo(
    id: string,
    payload: {
      scheduledAt: string;
      assignedTo?: string | null;
      meetingLink?: string;
      status?: string;
      notes?: string;
    }
  ): Promise<{ success: boolean; demo: AdminDemo }> {
    return adminRequest(`/inquiries/${encodeURIComponent(id)}/demos`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateDemo(
    demoId: string,
    payload: Partial<{
      scheduledAt: string;
      assignedTo: string | null;
      meetingLink: string | null;
      status: string;
      notes: string | null;
    }>
  ): Promise<{ success: boolean; demo: AdminDemo }> {
    return adminRequest(`/demos/${encodeURIComponent(demoId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async convertInquiryToAgency(
    id: string,
    payload: {
      name: string;
      displayName?: string;
      legalName?: string;
      code: string;
      adminName: string;
      email: string;
      phone?: string;
      country?: string;
      state?: string;
      city?: string;
      address?: string;
      agencyType?: string;
      subscriptionPlanId?: string;
      subscriptionStartDate?: string;
      subscriptionEndDate?: string;
      panelAccess?: string[];
    }
  ): Promise<{ success: boolean; agency: any; invitationSent: boolean }> {
    return adminRequest(`/inquiries/${encodeURIComponent(id)}/convert`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Subscription & Plans
  async createSubscriptionPlan(payload: {
    name: string;
    description: string;
    monthlyPrice: number;
    annualPrice: number;
    currency?: string;
    panels: string[];
    maxUsers?: number | null;
    maxBranches?: number | null;
    storageLimitGb?: number | null;
    features: string[];
    trialDays: number;
    status: string;
  }): Promise<{ success: boolean; plan: AdminSubscriptionPlan }> {
    return adminRequest('/plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateSubscriptionPlan(
    id: string,
    payload: {
      name: string;
      description: string;
      monthlyPrice: number;
      annualPrice: number;
      currency?: string;
      panels: string[];
      maxUsers?: number | null;
      maxBranches?: number | null;
      storageLimitGb?: number | null;
      features: string[];
      trialDays: number;
      status: string;
    }
  ): Promise<{ success: boolean; plan: AdminSubscriptionPlan }> {
    return adminRequest(`/plans/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async updatePlanStatus(
    id: string,
    status: 'active' | 'inactive' | 'archived'
  ): Promise<{ success: boolean; plan: AdminSubscriptionPlan }> {
    return adminRequest(`/plans/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async getSubscriptions(): Promise<{ success: boolean; subscriptions: AdminSubscription[] }> {
    return adminRequest('/subscriptions');
  },

  async updateSubscription(
    id: string,
    payload: Partial<{
      planId: string;
      status: string;
      startsAt: string;
      endsAt: string;
    }>
  ): Promise<{ success: boolean; subscription: AdminSubscription }> {
    return adminRequest(`/subscriptions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async getAgencySubscriptionHistory(
    agencyId: string
  ): Promise<{ success: boolean; history: AdminSubscription[] }> {
    return adminRequest(`/agencies/${encodeURIComponent(agencyId)}/subscriptions/history`);
  },

  // Payments & Invoices
  async getPayments(params?: {
    search?: string;
    agencyId?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<{ success: boolean; payments: AdminPayment[] }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.agencyId && params.agencyId !== 'all') qs.set('agencyId', params.agencyId);
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminRequest(`/payments${suffix}`);
  },

  async getAgencyPaymentHistory(agencyId: string): Promise<{ success: boolean; payments: AdminPayment[] }> {
    return adminRequest(`/agencies/${encodeURIComponent(agencyId)}/payments`);
  },

  async recordPayment(payload: {
    organizationId: string;
    subscriptionId?: string;
    transactionId: string;
    amount: number;
    currency?: string;
    status?: string;
    details?: Record<string, any>;
  }): Promise<{ success: boolean; payment: AdminPayment }> {
    return adminRequest('/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updatePaymentStatus(
    id: string,
    status: string,
    details?: Record<string, any>
  ): Promise<{ success: boolean; payment: AdminPayment }> {
    return adminRequest(`/payments/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, details }),
    });
  },

  // Analytics & Reports
  async getAnalyticsReports(params?: {
    startDate?: string;
    endDate?: string;
    agencyId?: string;
    planId?: string;
  }): Promise<{ success: boolean; reports: any }> {
    const qs = new URLSearchParams();
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    if (params?.agencyId && params.agencyId !== 'all') qs.set('agencyId', params.agencyId);
    if (params?.planId && params.planId !== 'all') qs.set('planId', params.planId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminRequest(`/analytics/reports${suffix}`);
  },

  // Support Tickets
  async getSupportTickets(params?: {
    search?: string;
    status?: string;
    agencyId?: string;
  }): Promise<{ success: boolean; tickets: AdminSupportTicket[] }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.agencyId && params.agencyId !== 'all') qs.set('agencyId', params.agencyId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminRequest(`/support-tickets${suffix}`);
  },

  async getSupportAssignees(): Promise<{ success: boolean; assignees: AdminSupportAssignee[] }> {
    return adminRequest('/support-tickets/assignees');
  },

  async getSupportTicketDetail(id: string): Promise<{
    success: boolean;
    ticket: AdminSupportTicket;
    replies: AdminSupportReply[];
  }> {
    return adminRequest(`/support-tickets/${encodeURIComponent(id)}`);
  },

  async updateSupportTicket(
    id: string,
    payload: Partial<{
      status: string;
      priority: string;
      assignedTo: string | null;
      resolution: string;
      reply: string;
      internalNote: string;
    }>
  ): Promise<{ success: boolean; ticket: AdminSupportTicket }> {
    return adminRequest(`/support-tickets/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // Notifications
  async getNotifications(params?: {
    type?: string;
    status?: string;
  }): Promise<{ success: boolean; notifications: AdminNotification[]; unreadCount: number }> {
    const qs = new URLSearchParams();
    if (params?.type && params.type !== 'all') qs.set('type', params.type);
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminRequest(`/notifications${suffix}`);
  },

  async markAllNotificationsRead(): Promise<{ success: boolean }> {
    return adminRequest('/notifications/mark-all-read', { method: 'PATCH' });
  },

  async updateNotification(
    id: string,
    payload: { isRead?: boolean; isDeleted?: boolean }
  ): Promise<{ success: boolean; notification: AdminNotification }> {
    return adminRequest(`/notifications/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // Global Settings
  async getGlobalSettings(): Promise<{
    success: boolean;
    settings: Array<{ key: string; value: any; updated_at: string }>;
  }> {
    return adminRequest('/settings');
  },

  async saveGlobalSettings(
    payload: Partial<GlobalPlatformSettings>
  ): Promise<{ success: boolean; settings: Array<{ key: string; value: any; updated_at: string }> }> {
    return adminRequest('/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // My Account
  async getMyProfile(): Promise<{ success: boolean; profile: AdminAccountProfile }> {
    return adminRequest('/account/profile');
  },

  async updateMyProfile(payload: {
    fullName: string;
    email: string;
    phone?: string;
    profilePicture?: string | null;
  }): Promise<{ success: boolean; profile: AdminAccountProfile }> {
    return adminRequest('/account/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async changeMyPassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ success: boolean }> {
    return adminRequest('/account/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

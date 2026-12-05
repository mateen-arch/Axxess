import {
  AdminUser,
  ModerationReport,
  AdminApproval,
  ModuleConfig,
  AdminAuditLog,
  DashboardStats,
  SystemModuleKey,
  AdminPatient,
  AdminClinician,
  AdminVisit,
  AdminEpisode,
  AdminOrder,
  AdminDirectoryItem,
  AdminReportItem,
  AdminCensusStats
} from '../types/admin';

const rawApiUrl = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://axxess-production-fb61b11f.up.railway.app' : '')
).trim();
const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');
const BASE_URL = `${API_BASE_URL}/api/admin`;

async function adminFetch(endpoint: string, options?: RequestInit): Promise<Response> {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('careorbit_admin_token') : null;
  const headers = new Headers(options?.headers);
  if (!headers.has('Authorization') && token && endpoint !== '/auth/login') {
    headers.set('Authorization', `Bearer ${token}`);
  }
  headers.set('Content-Type', 'application/json');
  const response = await fetch(`${BASE_URL}${endpoint}`, { ...options, headers });
  if (response.status === 401 && token && endpoint !== '/auth/login') {
    localStorage.removeItem('careorbit_admin_token');
    localStorage.removeItem('careorbit_admin_user');
    if (typeof window !== 'undefined') window.location.assign('/login');
  }
  return response;
}

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await adminFetch(endpoint, options);

  if (!res.ok) {
    let errMsg = `Request failed: ${res.statusText}`;
    try {
      const errData = await res.json();
      errMsg = errData.error || errData.message || errMsg;
    } catch {
      // fallback
    }
    throw new Error(errMsg);
  }

  return res.json();
}

export const adminApi = {
  async getSupportAccess(): Promise<{ success: boolean; access: { id: string; target_organization_id: string; agency_name: string; reason: string; started_at: string; expires_at: string } | null }> {
    return request('/support-access');
  },

  async startSupportAccess(reason: string, organizationId: string): Promise<{ success: boolean; access: { id: string; target_organization_id: string; agency_name: string; reason: string; started_at: string; expires_at: string } }> {
    return request('/support-access', { method: 'POST', body: JSON.stringify({ reason, organizationId }) });
  },

  async endSupportAccess(): Promise<{ success: boolean; ended: number }> {
    return request('/support-access/end', { method: 'POST', body: JSON.stringify({}) });
  },

  async getAgencies(): Promise<{ success: boolean; agencies: Array<{ id: string; name: string; code: string; is_active: boolean; user_count: number; branch_count: number; patient_count: number; first_admin_id?: string | null; first_admin_email?: string | null; first_admin_status?: string | null }> }> {
    return request('/agencies');
  },

  async createAgency(payload: Record<string, unknown> & { name: string; code: string; adminName: string; email: string }): Promise<{
    success: boolean;
    agency: { id: string; name: string; code: string; is_active: boolean };
    admin: { id: string; email: string; full_name: string; role: string };
    invitationSent: boolean;
  }> {
    return request('/agencies', { method: 'POST', body: JSON.stringify(payload) });
  },

  async resendAgencyAdminInvitation(id: string): Promise<{ success: boolean; invitationSent: boolean }> {
    return request(`/agencies/${encodeURIComponent(id)}/admin-invitation/resend`, { method: 'POST' });
  },

  async setAgencyStatus(id: string, isActive: boolean): Promise<{ success: boolean }> {
    return request(`/agencies/${encodeURIComponent(id)}/status`, {
      method: 'PATCH', body: JSON.stringify({ isActive }),
    });
  },

  async getSupportTickets(filters?: { search?: string; status?: string; agencyId?: string }) {
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.agencyId) params.set('agencyId', filters.agencyId);
    return request<{ success: boolean; tickets: any[] }>(`/support-tickets?${params.toString()}`);
  },
  async getSupportAssignees() { return request<{ success: boolean; assignees: Array<{id:string;full_name:string;email:string}> }>('/support-tickets/assignees'); },

  async getSupportTicket(id: string) { return request<{ success: boolean; ticket: any; replies: any[] }>(`/support-tickets/${encodeURIComponent(id)}`); },

  async updateSupportTicket(id: string, payload: { status?: string; priority?: string; assignedTo?: string | null; resolution?: string; reply?: string; internalNote?: string }) {
    return request<{ success: boolean; ticket: any }>(`/support-tickets/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },

  async getPlatformResource(resource: string) { return request<any>(`/${resource}`); },
  async createPlatformResource(resource: string,payload: any) { return request<any>(`/${resource}`,{method:'POST',body:JSON.stringify(payload)}); },
  async updatePlatformResource(resource: string,id: string,payload: any) { return request<any>(`/${resource}/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify(payload)}); },
  async patchPlatformResource(resource: string,id: string,payload: any) { return request<any>(`/${resource}/${encodeURIComponent(id)}`,{method:'PATCH',body:JSON.stringify(payload)}); },
  async assignAgencySubscription(agencyId:string,payload:any) { return request<any>(`/agencies/${encodeURIComponent(agencyId)}/subscriptions`,{method:'POST',body:JSON.stringify(payload)}); },
  async updateAgencyPanels(agencyId:string,panels:string[]) { return request<any>(`/agencies/${encodeURIComponent(agencyId)}/panels`,{method:'PATCH',body:JSON.stringify({panels})}); },
  async invitePlatformUser(payload:any) { return request<any>('/platform-users',{method:'POST',body:JSON.stringify(payload)}); },
  async patchPlatformUserRole(id:string,roleId:string|null) { return request<any>(`/platform-users/${encodeURIComponent(id)}/role`,{method:'PATCH',body:JSON.stringify({roleId})}); },
  async savePlatformSetting(key:string,value:unknown) { return request<any>(`/settings/${encodeURIComponent(key)}`,{method:'PUT',body:JSON.stringify({value})}); },

  // 0. Super Admin Auth
  async loginAdmin(email: string, password: string): Promise<{
    success: boolean;
    token: string;
    admin: { id: string; email: string; fullName: string; role: string; title: string };
  }> {
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async verifyAdminSession(token: string): Promise<{
    success: boolean;
    admin: { id: string; email: string; fullName: string; role: string; title: string };
  }> {
    return request('/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  // 1. Dashboard
  async getDashboard(): Promise<{ success: boolean; data: DashboardStats }> {
    return request('/dashboard');
  },

  // 2. Users Management
  async getUsers(filters?: {
    search?: string;
    role?: string;
    status?: string;
    module?: string;
  }): Promise<{ success: boolean; users: AdminUser[]; total: number }> {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.role) params.append('role', filters.role);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.module) params.append('module', filters.module);

    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/users${query}`);
  },

  async createUser(payload: {
    fullName: string;
    email: string;
    role: string;
    department?: string;
    title?: string;
    moduleAccess?: SystemModuleKey[];
    licenseNumber?: string;
    licenseState?: string;
    licenseStatus?: string;
    status?: string;
    phone?: string;
    isSuperAdmin?: boolean;
  }): Promise<{ success: boolean; user: AdminUser }> {
    return request('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateUser(id: string, payload: Partial<AdminUser> & { moduleAccess?: SystemModuleKey[] }): Promise<{ success: boolean; user: AdminUser }> {
    return request(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async approveUser(id: string, adminNotes?: string): Promise<{ success: boolean; message: string; user: AdminUser }> {
    return request(`/users/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ adminNotes }),
    });
  },

  async blockUser(id: string, reason: string): Promise<{ success: boolean; message: string; user: AdminUser }> {
    return request(`/users/${id}/block`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async unblockUser(id: string): Promise<{ success: boolean; message: string; user: AdminUser }> {
    return request(`/users/${id}/unblock`, {
      method: 'POST',
    });
  },

  async updateUserStatus(id: string, status: string, reason?: string): Promise<{ success: boolean; user: AdminUser }> {
    return request(`/users/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, reason }),
    });
  },

  async deleteUser(id: string): Promise<{ success: boolean; message: string }> {
    return request(`/users/${id}`, {
      method: 'DELETE',
    });
  },

  // 3. Moderation & Safety
  async getModerationReports(filters?: {
    status?: string;
    type?: string;
    severity?: string;
  }): Promise<{ success: boolean; reports: ModerationReport[]; total: number }> {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.type) params.append('type', filters.type);
    if (filters?.severity) params.append('severity', filters.severity);

    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/moderation/reports${query}`);
  },

  async fileReport(payload: {
    reportType: string;
    reporterId?: string;
    reporterName: string;
    reportedUserId?: string;
    reportedUserName: string;
    reportedMessageId?: string;
    messageContent?: string;
    reason: string;
    severity?: string;
  }): Promise<{ success: boolean; report: ModerationReport }> {
    return request('/moderation/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async resolveReport(id: string, payload: {
    actionTaken: string;
    adminNotes: string;
    status?: string;
  }): Promise<{ success: boolean; report: ModerationReport }> {
    return request(`/moderation/reports/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getBlockedUsers(): Promise<{ success: boolean; blockedUsers: AdminUser[]; total: number }> {
    return request('/moderation/blocked');
  },

  async getMessagesForAudit(search?: string, limit = 50): Promise<{ success: boolean; messages: any[]; total: number }> {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    params.append('limit', String(limit));
    return request(`/moderation/messages?${params.toString()}`);
  },

  async deleteMessage(messageId: string): Promise<{ success: boolean; message: string }> {
    return request(`/moderation/messages/${messageId}`, {
      method: 'DELETE',
    });
  },

  // 4. Approvals Queue
  async getApprovals(filters?: {
    module?: string;
    status?: string;
    type?: string;
  }): Promise<{ success: boolean; approvals: AdminApproval[]; total: number }> {
    const params = new URLSearchParams();
    if (filters?.module) params.append('module', filters.module);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.type) params.append('type', filters.type);

    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/approvals${query}`);
  },

  async submitApprovalDecision(id: string, decision: 'approved' | 'rejected', reviewNotes?: string): Promise<{ success: boolean; approval: AdminApproval }> {
    return request(`/approvals/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, reviewNotes }),
    });
  },

  // 5. Separate Modules Management (Central, Home Health, Connect)
  async getModules(): Promise<{ success: boolean; modules: ModuleConfig[] }> {
    return request('/modules');
  },

  async updateModuleConfig(moduleKey: SystemModuleKey, payload: {
    status?: 'operational' | 'maintenance' | 'restricted';
    settings?: Record<string, any>;
  }): Promise<{ success: boolean; module: ModuleConfig }> {
    return request(`/modules/${moduleKey}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // 6. Audit Logs
  async getAuditLogs(filters?: {
    search?: string;
    module?: string;
    action?: string;
    limit?: number;
  }): Promise<{ success: boolean; logs: AdminAuditLog[]; total: number }> {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.module) params.append('module', filters.module);
    if (filters?.action) params.append('action', filters.action);
    if (filters?.limit) params.append('limit', String(filters.limit));

    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/audit-logs${query}`);
  },

  // 7. Patients Governance
  async getPatients(filters?: {
    search?: string;
    serviceLine?: string;
    approvalStatus?: string;
    branch?: string;
  }): Promise<{ success: boolean; patients: AdminPatient[]; total: number }> {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.serviceLine) params.append('serviceLine', filters.serviceLine);
    if (filters?.approvalStatus) params.append('approvalStatus', filters.approvalStatus);
    if (filters?.branch) params.append('branch', filters.branch);

    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/patients${query}`);
  },

  async approvePatient(id: string): Promise<{ success: boolean; patient: AdminPatient }> {
    return request(`/patients/${id}/approve`, { method: 'POST' });
  },

  async rejectPatient(id: string, reason?: string): Promise<{ success: boolean; patient: AdminPatient }> {
    return request(`/patients/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async deletePatient(id: string): Promise<{ success: boolean; message: string }> {
    return request(`/patients/${id}`, { method: 'DELETE' });
  },

  // 8. Clinicians Governance
  async getClinicians(filters?: {
    search?: string;
    discipline?: string;
    branch?: string;
  }): Promise<{ success: boolean; clinicians: AdminClinician[]; total: number }> {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.discipline) params.append('discipline', filters.discipline);
    if (filters?.branch) params.append('branch', filters.branch);

    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/clinicians${query}`);
  },

  async createClinician(payload: {
    name: string;
    title?: string;
    credentials?: string;
    discipline?: string;
    branch?: string;
    phone?: string;
    email?: string;
    licenseNumber?: string;
    licenseState?: string;
    licenseStatus?: string;
    workStatus?: string;
    serviceLines?: string[];
    currentAddress?: string;
  }): Promise<{ success: boolean; clinician: AdminClinician }> {
    return request('/clinicians', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteClinician(id: string): Promise<{ success: boolean; message: string }> {
    return request(`/clinicians/${id}`, { method: 'DELETE' });
  },

  // 9. Scheduling & EVV Visits Governance
  async getVisits(filters?: {
    search?: string;
    status?: string;
    evvStatus?: string;
  }): Promise<{ success: boolean; visits: AdminVisit[]; total: number }> {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.evvStatus) params.append('evvStatus', filters.evvStatus);

    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/visits${query}`);
  },

  // 10. Clinical EMR (Episodes, Orders, Directory)
  async getEpisodes(): Promise<{ success: boolean; episodes: AdminEpisode[]; total: number }> {
    return request('/episodes');
  },

  async approveEpisode(id: string): Promise<{ success: boolean; message: string }> {
    return request(`/episodes/${id}/approve`, { method: 'POST' });
  },

  async getOrders(): Promise<{ success: boolean; orders: AdminOrder[]; total: number }> {
    return request('/orders');
  },

  async approveOrder(id: string): Promise<{ success: boolean; message: string }> {
    return request(`/orders/${id}/approve`, { method: 'POST' });
  },

  async getDirectoryItems(type: 'pharmacies' | 'facilities' | 'physicians' | 'payers'): Promise<{ success: boolean; items: AdminDirectoryItem[]; total: number }> {
    return request(`/directory/${type}`);
  },

  async approveDirectoryItem(type: 'pharmacies' | 'facilities' | 'physicians' | 'payers', id: string): Promise<{ success: boolean; message: string }> {
    return request(`/directory/${type}/${id}/approve`, { method: 'POST' });
  },

  // 11. Reports & Census Governance
  async getReports(): Promise<{ success: boolean; reports: AdminReportItem[]; total: number }> {
    return request('/reports');
  },

  async createReport(payload: {
    report_name: string;
    category_name: string;
    description?: string;
    file_format?: string;
    requested_by?: string;
    approval_status?: string;
    file_name?: string;
    file_data_base64?: string;
  }): Promise<{ success: boolean; message: string; report: AdminReportItem }> {
    return request('/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateReport(id: string, payload: {
    report_name?: string;
    category_name?: string;
    description?: string;
    file_format?: string;
    requested_by?: string;
    approval_status?: string;
    file_name?: string;
    file_data_base64?: string;
  }): Promise<{ success: boolean; message: string; report: AdminReportItem }> {
    return request(`/reports/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async approveReport(id: string): Promise<{ success: boolean; message: string }> {
    return request(`/reports/${id}/approve`, { method: 'POST' });
  },

  async deleteReport(id: string): Promise<{ success: boolean; message: string }> {
    return request(`/reports/${id}`, { method: 'DELETE' });
  },

  async downloadReportBlob(id: string): Promise<Blob> {
    const res = await adminFetch(`/reports/${id}/download`);
    if (!res.ok) {
      let errMsg = 'Download failed';
      try {
        const errData = await res.json();
        errMsg = errData.error || errData.message || errMsg;
      } catch {
        // ignore
      }
      throw new Error(errMsg);
    }
    return await res.blob();
  },

  async getCensus(): Promise<{ success: boolean } & AdminCensusStats> {
    return request('/census');
  },
};

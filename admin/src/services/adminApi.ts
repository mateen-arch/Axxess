import { AdminAuthUser, DashboardDateRange, DashboardResponseData } from '../types/admin';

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
};

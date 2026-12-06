export interface AdminAuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  title: string;
}

export type DashboardDateRange = 'today' | 'week' | 'month' | 'custom';

export interface DashboardStats {
  totalAgencies: number;
  activeAgencies: number;
  inactiveAgencies: number;
  totalUsers: number;
  activeSubscriptions: number;
  expiringSubscriptions: number;
  monthlySubscriptionRevenue: number;
}

export interface DashboardSections {
  recentlyRegisteredAgencies: Array<{
    id: string;
    name: string;
    code: string;
    is_active: boolean;
    agency_type?: string | null;
    city?: string | null;
    state?: string | null;
    created_at: string;
  }>;
  recentlyAddedUsers: Array<{
    id: string;
    full_name: string;
    email: string;
    role: string;
    title?: string | null;
    status: string;
    agency_name?: string | null;
    created_at: string;
  }>;
  upcomingSubscriptionExpiry: Array<{
    id: string;
    agency_name: string;
    plan_name?: string | null;
    status: string;
    ends_at: string;
    days_remaining: number;
  }>;
  recentPayments: Array<{
    id: string;
    agency_name: string;
    transaction_id: string;
    amount: string | number;
    currency: string;
    status: string;
    paid_at: string;
  }>;
  pendingSupportTickets: Array<{
    id: string;
    subject: string;
    category: string;
    priority: string;
    status: string;
    agency_name: string;
    created_at: string;
  }>;
  agencyPanelUsage: Array<{
    id: string;
    name: string;
    code: string;
    is_active: boolean;
    panel_access: string[] | null;
    user_count: number;
    branch_count: number;
    patient_count: number;
  }>;
  recentWebsiteInquiries: Array<{
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    company_name: string;
    status: string;
    created_at: string;
  }>;
  upcomingScheduledDemos: Array<{
    id: string;
    scheduled_at: string;
    status: string;
    meeting_link?: string | null;
    first_name: string;
    last_name: string;
    company_name: string;
    email: string;
  }>;
}

export interface DashboardResponseData {
  filter: {
    range: string;
    startDate: string | null;
    endDate: string | null;
  };
  stats: DashboardStats;
  sections: DashboardSections;
}

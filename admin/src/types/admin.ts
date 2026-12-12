export interface AdminAuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  title: string;
  isSuperAdmin?: boolean;
  platformPermissions?: PlatformRolePermissions;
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

export type AgencyStatus = 'pending' | 'active' | 'suspended' | 'inactive';

export interface AdminSubscriptionPlan {
  id: string;
  name: string;
  description: string;
  monthly_price: string | number;
  annual_price: string | number;
  currency: string;
  panels: string[];
  max_users?: number | null;
  max_branches?: number | null;
  storage_limit_gb?: string | number | null;
  features?: string[];
  trial_days?: number;
  status: string;
  active_subscribers?: number;
  archived_at?: string | null;
  created_at?: string;
}

export type SubscriptionStatus =
  | 'trial'
  | 'active'
  | 'expiring_soon'
  | 'expired'
  | 'cancelled'
  | 'suspended';

export interface AdminSubscription {
  id: string;
  organization_id: string;
  agency_name: string;
  agency_code?: string;
  plan_id: string | null;
  plan_name: string | null;
  monthly_price?: string | number | null;
  annual_price?: string | number | null;
  currency?: string;
  plan_panels?: string[];
  status: SubscriptionStatus;
  effective_status?: SubscriptionStatus;
  starts_at: string | null;
  ends_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminAgency {
  id: string;
  name: string;
  display_name?: string | null;
  legal_name?: string | null;
  code: string;
  logo_url?: string | null;
  website?: string | null;
  business_registration_number?: string | null;
  tax_id?: string | null;
  owner_name?: string | null;
  official_email?: string | null;
  phone?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  address?: string | null;
  zip_code?: string | null;
  agency_type?: string | null;
  healthcare_services?: string[] | null;
  business_license_number?: string | null;
  license_expiry_date?: string | null;
  panel_access?: string[] | null;
  is_active: boolean;
  agency_status: AgencyStatus;
  created_at: string;
  user_count: number;
  branch_count: number;
  patient_count: number;
  first_admin_id?: string | null;
  first_admin_name?: string | null;
  first_admin_email?: string | null;
  first_admin_status?: string | null;
  subscription_id?: string | null;
  plan_id?: string | null;
  subscription_plan_name?: string | null;
  subscription_status?: string | null;
  subscription_start?: string | null;
  subscription_end?: string | null;
}

export interface AdminAgencyUser {
  id: string;
  full_name: string;
  email: string;
  role: string;
  title?: string | null;
  status: string;
  is_active: boolean;
  module_access?: string[];
  mobile_phone?: string | null;
  created_at: string;
}

export interface AdminAgencyBranch {
  id: string;
  branch_name: string;
  agency_name: string;
  agency_code?: string | null;
  organization_id: string;
  code: string;
  address?: string | null;
  phone?: string | null;
  status: boolean;
  branch_manager?: string | null;
  email?: string | null;
  city?: string | null;
  country?: string | null;
  total_users: number;
  created_at?: string | null;
  updated_at?: string | null;
}

export type PlatformPermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'manage';

export type PlatformRolePermissions = Record<string, Partial<Record<PlatformPermissionAction, boolean>>>;

export interface PlatformRoleAssignedUser {
  id: string;
  full_name: string;
  email: string;
  status?: string;
  is_active?: boolean;
}

export interface AdminPlatformRole {
  id: string;
  name: string;
  description: string | null;
  permissions: PlatformRolePermissions;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
  users: PlatformRoleAssignedUser[];
}

export interface AdminPlatformUser {
  id: string;
  full_name: string;
  email: string;
  status: string;
  is_active: boolean;
  created_at: string;
  role_id: string | null;
  role_name: string | null;
}

export type PanelKey = 'central' | 'home_health' | 'home_care';

export interface PanelManagementAgency {
  id: string;
  name: string;
  display_name: string;
  code: string;
  is_active: boolean;
  agency_status: string;
  configured_panels: PanelKey[];
  effective_panels: PanelKey[];
  access_restricted: boolean;
  restriction_reason: string | null;
  subscription: {
    id: string | null;
    plan_id: string | null;
    plan_name: string | null;
    status: string | null;
    starts_at: string | null;
    ends_at: string | null;
    plan_panels: PanelKey[];
  };
  module_access: Record<PanelKey, string[]>;
  usage: {
    total_users: number;
    central_users: number;
    home_health_users: number;
    home_care_users: number;
    patient_count: number;
    visit_count: number;
  };
}

export interface PanelSummaryItem {
  panel: PanelKey;
  enabled_agencies: number;
  disabled_agencies: number;
  restricted_agencies: number;
  active_users: number;
}

export type InquiryStatus =
  | 'new'
  | 'contacted'
  | 'demo_scheduled'
  | 'demo_completed'
  | 'follow_up_required'
  | 'converted'
  | 'lost';

export type DemoStatus = 'scheduled' | 'rescheduled' | 'completed' | 'cancelled' | 'no_show';

export interface AdminInquiry {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  country: string;
  state: string;
  company_name: string;
  job_title: string | null;
  assigned_to: string | null;
  assigned_sales_executive: string | null;
  status: InquiryStatus;
  details: Record<string, any> | null;
  next_demo_id: string | null;
  next_demo_at: string | null;
  next_demo_status: DemoStatus | null;
  next_demo_link: string | null;
  demos_count: number;
  created_at: string;
  updated_at: string;
}

export interface AdminInquiryFollowup {
  id: string;
  inquiry_id: string;
  author_id: string | null;
  author: string | null;
  note: string;
  created_at: string;
}

export interface AdminDemo {
  id: string;
  inquiry_id: string;
  scheduled_at: string;
  assigned_to: string | null;
  assigned_name: string | null;
  meeting_link: string | null;
  status: DemoStatus;
  notes: string | null;
  created_at: string;
}

export type PaymentStatus = 'paid' | 'pending' | 'failed' | 'refunded';

export interface AdminPayment {
  id: string;
  organization_id: string;
  agency_name: string;
  agency_code?: string | null;
  subscription_id: string | null;
  plan_name: string | null;
  subscription_starts_at?: string | null;
  subscription_ends_at?: string | null;
  transaction_id: string;
  amount: string | number;
  currency: string;
  status: PaymentStatus;
  paid_at: string | null;
  details: Record<string, any> | null;
  created_at: string;
}

export type TicketStatus = 'open' | 'in_progress' | 'waiting_for_response' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface AdminSupportTicket {
  id: string;
  organization_id: string;
  agency_name: string;
  created_by: string | null;
  subject: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  description?: string;
  resolution?: string | null;
  attachments?: Array<{ name: string; url: string }> | null;
  assigned_to: string | null;
  assigned_support_member: string | null;
  reply_count?: number;
  created_at: string;
  updated_at: string;
}

export interface AdminSupportReply {
  id: string;
  author_name: string;
  body: string;
  internal: boolean;
  created_at: string;
}

export interface AdminSupportAssignee {
  id: string;
  full_name: string;
  email: string;
}

export interface AdminNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  organization_id: string | null;
  agency_name?: string | null;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  is_deleted: boolean;
  created_at: string;
}

export interface GlobalPlatformSettings {
  platform_name: string;
  platform_logo: string;
  platform_email: string;
  support_email: string;
  contact_number: string;
}

export interface AdminAccountProfile {
  id: string;
  full_name: string;
  email: string;
  mobile_phone: string | null;
  title: string | null;
  department: string | null;
  role: string;
  status: string;
  is_active: boolean;
  profile_picture: string | null;
  created_at: string;
}

export interface AdminNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  organization_id: string | null;
  agency_name?: string | null;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  is_deleted: boolean;
  created_at: string;
}

export interface GlobalPlatformSettings {
  platform_name: string;
  platform_logo: string;
  platform_email: string;
  support_email: string;
  contact_number: string;
}

export interface AdminAccountProfile {
  id: string;
  full_name: string;
  email: string;
  mobile_phone: string | null;
  title: string | null;
  department: string | null;
  role: string;
  status: string;
  is_active: boolean;
  profile_picture: string | null;
  created_at: string;
}

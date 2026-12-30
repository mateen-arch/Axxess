import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { adminApi } from '../services/adminApi';
import { AdminAuthUser, PlatformRolePermissions } from '../types/admin';

export type { AdminAuthUser };

export type AdminTab =
  | 'dashboard'
  | 'agency-management'
  | 'role-permission-management'
  | 'branch-overview'
  | 'panel-management'
  | 'sales-demo-management'
  | 'subscription-plans'
  | 'payments-invoices'
  | 'analytics-reports'
  | 'support-tickets'
  | 'notifications'
  | 'global-settings'
  | 'my-account';

const ADMIN_TAB_PERMISSION: Partial<Record<AdminTab, string>> = {
  dashboard: 'dashboard',
  'agency-management': 'agencies',
  'role-permission-management': 'roles',
  'branch-overview': 'branches',
  'panel-management': 'panels',
  'sales-demo-management': 'sales_demos',
  'subscription-plans': 'subscriptions',
  'payments-invoices': 'payments',
  'analytics-reports': 'analytics',
  'support-tickets': 'support_tickets',
  notifications: 'notifications',
  'global-settings': 'settings',
};

export function canAccessAdminTab(user: AdminAuthUser | null, tab: AdminTab): boolean {
  if (!user) return false;
  if (user.isSuperAdmin && user.role === 'super_admin') return true;
  if (tab === 'my-account') return true;
  const module = ADMIN_TAB_PERMISSION[tab];
  if (!module) return false;
  const permissions = user.platformPermissions as PlatformRolePermissions | undefined;
  const modPerms = permissions?.[module];
  if (!modPerms || typeof modPerms !== 'object') return false;
  return modPerms.view === true || modPerms.manage === true;
}

const ADMIN_TAB_ORDER: AdminTab[] = [
  'dashboard', 'agency-management', 'role-permission-management', 'branch-overview', 'panel-management',
  'sales-demo-management', 'subscription-plans', 'payments-invoices', 'analytics-reports',
  'support-tickets', 'notifications', 'global-settings',
];

export const ADMIN_TAB_ROUTES: Record<AdminTab, string> = {
  dashboard: '/dashboard',
  'agency-management': '/agency-management',
  'role-permission-management': '/role-permission-management',
  'branch-overview': '/branch-overview',
  'panel-management': '/panel-management',
  'sales-demo-management': '/sales-demo-management',
  'subscription-plans': '/subscription-plans',
  'payments-invoices': '/payments-invoices',
  'analytics-reports': '/analytics-reports',
  'support-tickets': '/support-tickets',
  notifications: '/notifications',
  'global-settings': '/global-settings',
  'my-account': '/my-account',
};

function parseAdminTabFromPath(pathname: string): AdminTab {
  const clean = pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!clean || clean === 'login' || clean === 'dashboard' || clean === 'overview') {
    return 'dashboard';
  }
  for (const [tab, route] of Object.entries(ADMIN_TAB_ROUTES)) {
    if (clean === route.replace(/^\/+/, '').toLowerCase() || clean === tab.toLowerCase()) {
      return tab as AdminTab;
    }
  }
  return 'dashboard';
}

interface Toast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title?: string;
  message: string;
}

interface AdminContextType {
  adminUser: AdminAuthUser | null;
  isAuthChecking: boolean;
  setAdminSession: (admin: AdminAuthUser, token: string) => void;
  logoutAdmin: () => void;
  activeTab: AdminTab;
  setActiveTab: (tab: AdminTab) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  toasts: Toast[];
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning', title?: string) => void;
  removeToast: (id: string) => void;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export const AdminProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [adminUser, setAdminUser] = useState<AdminAuthUser | null>(() => {
    try {
      const raw = localStorage.getItem('careorbit_admin_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [activeTab, setActiveTabState] = useState<AdminTab>(() =>
    typeof window !== 'undefined' ? parseAdminTabFromPath(window.location.pathname) : 'dashboard'
  );
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('careorbit_admin_dark_mode') === 'true';
  });
  const [toasts, setToasts] = useState<Toast[]>([]);

  const setActiveTab = (tab: AdminTab) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      const targetPath = ADMIN_TAB_ROUTES[tab] || '/dashboard';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ tab }, '', targetPath);
      }
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      setActiveTabState(parseAdminTabFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (isAuthChecking || typeof window === 'undefined') return;
    if (!adminUser) {
      if (window.location.pathname !== '/login') {
        window.history.replaceState(null, '', '/login');
      }
    } else {
      const currentPath = window.location.pathname;
      if (currentPath === '/' || currentPath === '/login') {
        const targetPath = ADMIN_TAB_ROUTES[activeTab] || '/dashboard';
        window.history.replaceState({ tab: activeTab }, '', targetPath);
      }
    }
  }, [adminUser, isAuthChecking, activeTab]);

  useEffect(() => {
    const token = localStorage.getItem('careorbit_admin_token');
    if (!token) {
      setAdminUser(null);
      setIsAuthChecking(false);
      return;
    }
    adminApi.verifyAdminSession(token)
      .then((res) => {
        if (res.success && res.admin) {
          setAdminUser(res.admin);
          localStorage.setItem('careorbit_admin_user', JSON.stringify(res.admin));
        } else {
          localStorage.removeItem('careorbit_admin_token');
          localStorage.removeItem('careorbit_admin_user');
          setAdminUser(null);
        }
      })
      .catch(() => {
        localStorage.removeItem('careorbit_admin_token');
        localStorage.removeItem('careorbit_admin_user');
        setAdminUser(null);
      })
      .finally(() => setIsAuthChecking(false));
  }, []);

  useEffect(() => {
    if (isAuthChecking || !adminUser || canAccessAdminTab(adminUser, activeTab)) return;
    const firstAllowed = ADMIN_TAB_ORDER.find((tab) => canAccessAdminTab(adminUser, tab));
    if (firstAllowed) {
      setActiveTabState(firstAllowed);
      if (typeof window !== 'undefined') window.history.replaceState({ tab: firstAllowed }, '', ADMIN_TAB_ROUTES[firstAllowed]);
    }
  }, [adminUser, isAuthChecking, activeTab]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('careorbit_admin_dark_mode', String(isDarkMode));
  }, [isDarkMode]);

  const setAdminSession = (admin: AdminAuthUser, token: string) => {
    localStorage.setItem('careorbit_admin_token', token);
    localStorage.setItem('careorbit_admin_user', JSON.stringify(admin));
    setAdminUser(admin);
  };

  const logoutAdmin = () => {
    localStorage.removeItem('careorbit_admin_token');
    localStorage.removeItem('careorbit_admin_user');
    setAdminUser(null);
  };

  const toggleDarkMode = () => setIsDarkMode(prev => !prev);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' | 'warning' = 'success', title?: string) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts(prev => [...prev, { id, type, message, title }]);
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, 4500);
    },
    []
  );

  return (
    <AdminContext.Provider
      value={{
        adminUser,
        isAuthChecking,
        setAdminSession,
        logoutAdmin,
        activeTab,
        setActiveTab,
        isDarkMode,
        toggleDarkMode,
        toasts,
        showToast,
        removeToast,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
};

export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error('useAdmin must be used within AdminProvider');
  }
  return context;
};

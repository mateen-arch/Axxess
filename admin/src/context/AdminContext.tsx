import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { adminApi } from '../services/adminApi';
import { AdminAuthUser } from '../types/admin';

export type { AdminAuthUser };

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
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('careorbit_admin_dark_mode') === 'true';
  });
  const [toasts, setToasts] = useState<Toast[]>([]);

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

  const showToast = (message: string, type: 'success' | 'error' | 'info' | 'warning' = 'success', title?: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, type, message, title }]);
    setTimeout(() => {
      removeToast(id);
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  return (
    <AdminContext.Provider
      value={{
        adminUser,
        isAuthChecking,
        setAdminSession,
        logoutAdmin,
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

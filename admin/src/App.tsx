import React from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { ToastContainer } from './components/common/ToastContainer';
import { AdminLoginPage } from './pages/AdminLoginPage';

const AdminShell: React.FC = () => {
  const { adminUser, logoutAdmin } = useAdmin();

  return (
    <div className="min-h-screen w-full bg-pearl-50 text-slate-900 dark:bg-charcoal-900 dark:text-slate-100 font-sans flex flex-col">
      <header className="h-16 px-6 bg-white dark:bg-charcoal-850 border-b border-pearl-200 dark:border-charcoal-700 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center">
            <ShieldCheck size={20} />
          </div>
          <div>
            <div className="text-sm font-black tracking-tight">CareOrbit Super Admin</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Signed in as {adminUser?.fullName}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={logoutAdmin}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-pearl-200 dark:border-charcoal-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-rose-300 hover:text-rose-600 transition cursor-pointer"
        >
          <LogOut size={14} />
          <span>Sign Out</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-pearl-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-850 p-8 text-center shadow-xs">
          <ShieldCheck size={32} className="mx-auto text-rose-600 mb-3" />
          <h1 className="text-lg font-black tracking-tight">Super Admin Authenticated</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Clean slate ready. Tell me what modules you want to build and every view will be backed by live PostgreSQL data.
          </p>
        </div>
      </main>
      <ToastContainer />
    </div>
  );
};

const AdminAuthGate: React.FC = () => {
  const { adminUser, isAuthChecking } = useAdmin();

  if (isAuthChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm font-bold text-white">
        Verifying administrator session...
      </div>
    );
  }

  if (!adminUser) {
    return (
      <>
        <AdminLoginPage />
        <ToastContainer />
      </>
    );
  }

  return <AdminShell />;
};

export const App: React.FC = () => (
  <AdminProvider>
    <AdminAuthGate />
  </AdminProvider>
);

export default App;

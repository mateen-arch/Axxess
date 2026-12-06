import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  RefreshCw,
  ShieldAlert,
  Building2,
  Stethoscope,
  MessageSquareText,
  KeyRound,
  CalendarCheck2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useHealthcare } from '../../context/HealthcareContext';
import { CareOrbitLogo } from '../../assets/CareOrbitLogo';
import { BookDemoModal } from '../portal/DemoRequestPage';

export const ModulesAuthPage: React.FC = () => {
  const { setAuthSession } = useHealthcare();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingPasswordChange, setPendingPasswordChange] = useState<{ token: string; user: any } | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [demoModalOpen, setDemoModalOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await api.loginModuleUser(email.trim(), password);
      if (res.success && res.token && res.user) {
        if (res.mustChangePassword) {
          setPendingPasswordChange({ token: res.token, user: res.user });
          setCurrentPassword(password);
        } else {
          setAuthSession(res.user, res.token);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInitialPasswordChange = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (newPassword.length < 12) {
      setError('Choose a password with at least 12 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    try {
      setIsSubmitting(true);
      const result = await api.changeInitialPassword(pendingPasswordChange!.token, currentPassword, newPassword);
      setAuthSession(result.user, result.token);
      setPendingPasswordChange(null);
    } catch (err: any) {
      setError(err.message || 'Could not change the initial password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (pendingPasswordChange) {
    return <div className="min-h-screen flex items-center justify-center bg-pearl-100 p-4 dark:bg-charcoal-950">
      <form onSubmit={handleInitialPasswordChange} className="w-full max-w-md space-y-4 rounded-3xl border border-pearl-200 bg-white p-7 shadow-xl dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"><KeyRound size={22} /></div>
        <div><h1 className="text-xl font-black text-slate-900 dark:text-white">Set your password</h1><p className="mt-1 text-sm text-slate-500">For account security, change the temporary password before using CareOrbit.</p></div>
        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">{error}</div>}
        <label className="block space-y-1 text-xs font-bold text-slate-600 dark:text-slate-300">Temporary password<input required type="password" autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} className="w-full rounded-xl border border-pearl-200 bg-pearl-50 px-3 py-2.5 dark:border-charcoal-700 dark:bg-charcoal-900" /></label>
        <label className="block space-y-1 text-xs font-bold text-slate-600 dark:text-slate-300">New password (12+ characters)<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} className="w-full rounded-xl border border-pearl-200 bg-pearl-50 px-3 py-2.5 dark:border-charcoal-700 dark:bg-charcoal-900" /></label>
        <label className="block space-y-1 text-xs font-bold text-slate-600 dark:text-slate-300">Confirm new password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} className="w-full rounded-xl border border-pearl-200 bg-pearl-50 px-3 py-2.5 dark:border-charcoal-700 dark:bg-charcoal-900" /></label>
        <button disabled={isSubmitting} className="w-full rounded-xl bg-rose-700 px-4 py-3 text-sm font-black text-white disabled:opacity-60">{isSubmitting ? 'Updating…' : 'Change password and continue'}</button>
      </form>
    </div>;
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-pearl-100 via-white to-rose-50 dark:from-charcoal-950 dark:via-charcoal-900 dark:to-rose-950/30 p-4 font-sans">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 bg-white dark:bg-charcoal-850 rounded-3xl shadow-2xl border border-pearl-200 dark:border-charcoal-700 overflow-hidden">
        {/* Left Branding & Modules Column */}
        <div className="lg:col-span-2 bg-gradient-to-br from-rose-700 via-rose-800 to-slate-900 p-8 text-white flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-6">
              <div className="bg-white rounded-xl p-1.5 shadow-sm">
                <CareOrbitLogo size="sm" />
              </div>
              <div>
                <div className="text-sm font-black tracking-tight">CareOrbit</div>
                <div className="text-[10px] font-semibold text-rose-200 uppercase tracking-wider">
                  Healthcare Suite
                </div>
              </div>
            </div>

            <h2 className="text-2xl font-black tracking-tight leading-snug mb-3">
              Unified Clinical &amp; Operations Access
            </h2>
            <p className="text-xs text-rose-100/90 leading-relaxed mb-6">
              Sign in to access the CareOrbit workspaces assigned to your agency account.
            </p>

            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs">
                <Building2 size={18} className="text-rose-200 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold">CareOrbit Central</div>
                  <div className="text-[10px] text-rose-100/80">Census, Intake, Charts &amp; Reports</div>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs">
                <Stethoscope size={18} className="text-rose-200 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold">CareOrbit Home Health</div>
                  <div className="text-[10px] text-rose-100/80">Clinical EHR, OASIS-E &amp; Billing</div>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs">
                <MessageSquareText size={18} className="text-rose-200 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold">CareOrbit Connect</div>
                  <div className="text-[10px] text-rose-100/80">HIPAA Care Team Messaging &amp; Routes</div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-3">
            <button
              type="button"
              onClick={() => setDemoModalOpen(true)}
              className="w-full text-left p-3.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 transition flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <CalendarCheck2 size={18} className="text-rose-100 shrink-0" />
                <div>
                  <div className="text-xs font-black text-white">New Agency? Book a Demo</div>
                  <div className="text-[10px] text-rose-100/85">Schedule a live platform walkthrough</div>
                </div>
              </div>
              <ArrowRight size={15} className="text-white shrink-0" />
            </button>
            <div className="pt-3 border-t border-white/15 text-[10px] text-rose-100/75">
              HIPAA-Compliant Session • Authorized Personnel Only
            </div>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="lg:col-span-3 p-7 sm:p-9 flex flex-col justify-center">
          <div className="mb-6 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200">
            Staff accounts are created by your agency administrator. Agency administrator accounts are provisioned by the CareOrbit platform administrator. Contact your administrator if you need access.
          </div>

          <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight mb-1">
            Welcome back
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Enter your authorized CareOrbit credentials to continue.
          </p>

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300 font-semibold">
              <ShieldAlert size={16} className="shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Work Email *
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@standardshomecare.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Password *
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-pearl-200 dark:border-charcoal-700 bg-pearl-50/50 dark:bg-charcoal-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white font-black text-xs shadow-lg shadow-rose-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw size={15} className="animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In to CareOrbit</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-pearl-200 dark:border-charcoal-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                Interested in CareOrbit for your agency?
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Request a personalized walkthrough with our team.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDemoModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 text-xs font-extrabold transition cursor-pointer shrink-0"
            >
              <CalendarCheck2 size={14} />
              <span>Book a Demo</span>
            </button>
          </div>
        </div>
      </div>

      <BookDemoModal isOpen={demoModalOpen} onClose={() => setDemoModalOpen(false)} />
    </div>
  );
};

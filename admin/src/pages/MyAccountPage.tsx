import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  UserCircle,
  RefreshCw,
  Save,
  KeyRound,
  Camera,
  Trash2,
  Mail,
  Phone,
  User,
  ShieldCheck,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import { AdminAccountProfile } from '../types/admin';

export const MyAccountPage: React.FC = () => {
  const { adminUser, setAdminSession, showToast } = useAdmin();

  const [profile, setProfile] = useState<AdminAccountProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [profilePicture, setProfilePicture] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getMyProfile();
      if (res.success && res.profile) {
        setProfile(res.profile);
        setFullName(res.profile.full_name || '');
        setEmail(res.profile.email || '');
        setPhone(res.profile.mobile_phone || '');
        setProfilePicture(res.profile.profile_picture || '');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load profile', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      showToast('Profile picture must be under 1 MB', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProfilePicture(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      showToast('Name and email are required', 'warning');
      return;
    }
    try {
      setSavingProfile(true);
      const res = await adminApi.updateMyProfile({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        profilePicture,
      });
      if (res.success && res.profile) {
        setProfile(res.profile);
        const token = localStorage.getItem('careorbit_admin_token');
        if (token && adminUser) {
          setAdminSession(
            {
              ...adminUser,
              fullName: res.profile.full_name,
              email: res.profile.email,
            },
            token
          );
        }
        showToast('Profile updated successfully', 'success');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('New password must be at least 8 characters', 'warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New password and confirmation do not match', 'warning');
      return;
    }
    try {
      setSavingPassword(true);
      await adminApi.changeMyPassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password changed successfully', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to change password', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const initials = (fullName || adminUser?.fullName || 'SA')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
            <UserCircle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              My Account
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              View and edit your Superadmin profile, contact details, profile picture, and password.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadProfile()}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200/80 bg-white py-16 text-sm text-slate-500 dark:border-charcoal-700 dark:bg-charcoal-800">
          <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
          Loading profile from PostgreSQL...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Profile Card */}
          <form
            onSubmit={handleSaveProfile}
            className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 lg:col-span-7"
          >
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 dark:border-charcoal-700 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-crimson-600 text-lg font-extrabold text-white shadow-sm">
                  {profilePicture ? (
                    <img src={profilePicture} alt={fullName} className="h-full w-full object-cover" />
                  ) : (
                    initials
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {profile?.full_name || adminUser?.fullName}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <ShieldCheck className="h-3 w-3" />
                      {profile?.title || 'Platform Super Admin'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {profile?.email} • Member since{' '}
                    {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : '—'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Photo
                </button>
                {profilePicture && (
                  <button
                    type="button"
                    onClick={() => setProfilePicture('')}
                    className="rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-charcoal-700">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-xl bg-crimson-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-crimson-700 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>

          {/* Change Password Card */}
          <form
            onSubmit={handleChangePassword}
            className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 lg:col-span-5"
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-charcoal-700">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Change Password</h2>
                <p className="text-xs text-slate-500">Minimum 8 characters</p>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Current Password *
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                New Password *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Confirm New Password *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
              />
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-charcoal-700">
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-crimson-600 dark:hover:bg-crimson-700"
              >
                <KeyRound className="h-4 w-4" />
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

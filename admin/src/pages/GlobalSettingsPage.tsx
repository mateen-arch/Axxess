import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Settings,
  RefreshCw,
  Save,
  Upload,
  Trash2,
  Mail,
  Phone,
  Globe,
  LifeBuoy,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdmin } from '../context/AdminContext';
import { GlobalPlatformSettings } from '../types/admin';

const DEFAULT_SETTINGS: GlobalPlatformSettings = {
  platform_name: 'CareOrbit Healthcare SaaS',
  platform_logo: '',
  platform_email: 'platform@careorbit.com',
  support_email: 'support@careorbit.com',
  contact_number: '+1 (800) 555-0199',
};

export const GlobalSettingsPage: React.FC = () => {
  const { showToast } = useAdmin();
  const [form, setForm] = useState<GlobalPlatformSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getGlobalSettings();
      if (res.success && Array.isArray(res.settings)) {
        const next: GlobalPlatformSettings = { ...DEFAULT_SETTINGS };
        let latest: string | null = null;
        for (const item of res.settings) {
          if (item.key in next) {
            (next as any)[item.key] = typeof item.value === 'string' ? item.value : String(item.value ?? '');
          }
          if (item.updated_at && (!latest || item.updated_at > latest)) {
            latest = item.updated_at;
          }
        }
        setForm(next);
        setLastUpdated(latest);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load global settings', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      showToast('Logo image must be under 1 MB', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, platform_logo: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.platform_name.trim()) {
      showToast('Platform Name is required', 'warning');
      return;
    }
    try {
      setSaving(true);
      await adminApi.saveGlobalSettings({
        platform_name: form.platform_name.trim(),
        platform_logo: form.platform_logo.trim(),
        platform_email: form.platform_email.trim(),
        support_email: form.support_email.trim(),
        contact_number: form.contact_number.trim(),
      });
      showToast('Global platform settings saved to PostgreSQL', 'success');
      await loadSettings();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save global settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Global Settings
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Manage platform-wide branding, official contact channels, and support details.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadSettings()}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-slate-200 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* General Settings Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-charcoal-700 dark:bg-charcoal-800"
      >
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4 dark:border-charcoal-700">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">General Platform Settings</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lastUpdated
                ? `Last updated ${new Date(lastUpdated).toLocaleString()}`
                : 'Configure core SaaS platform identity and contact channels.'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-14 text-sm text-slate-500">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin text-crimson-600" />
            Loading global settings...
          </div>
        ) : (
          <div className="space-y-5">
            {/* Platform Logo */}
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-charcoal-700 dark:bg-charcoal-750 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-charcoal-600 dark:bg-charcoal-800">
                  {form.platform_logo ? (
                    <img
                      src={form.platform_logo}
                      alt="Platform Logo"
                      className="h-full w-full object-contain p-1.5"
                    />
                  ) : (
                    <Globe className="h-7 w-7 text-crimson-600" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">Platform Logo</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    PNG, SVG, or JPG (max 1 MB), or paste an image URL below.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-charcoal-600 dark:bg-charcoal-800 dark:text-slate-200"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Logo
                </button>
                {form.platform_logo && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, platform_logo: '' }))}
                    className="rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Platform Name *
                </label>
                <div className="relative">
                  <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={form.platform_name}
                    onChange={(e) => setForm((p) => ({ ...p, platform_name: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Platform Logo URL (optional)
                </label>
                <input
                  type="text"
                  value={form.platform_logo}
                  onChange={(e) => setForm((p) => ({ ...p, platform_logo: e.target.value }))}
                  placeholder="https://.../logo.png"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Platform Email *
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={form.platform_email}
                    onChange={(e) => setForm((p) => ({ ...p, platform_email: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Support Email *
                </label>
                <div className="relative">
                  <LifeBuoy className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={form.support_email}
                    onChange={(e) => setForm((p) => ({ ...p, support_email: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Contact Number *
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={form.contact_number}
                    onChange={(e) => setForm((p) => ({ ...p, contact_number: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-crimson-500 dark:border-charcoal-600 dark:bg-charcoal-750 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-charcoal-700">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-crimson-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-crimson-700 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Global Settings'}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};

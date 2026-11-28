import React, { useState } from 'react';
import { api } from '../../services/api';

export const AcceptInvitationPage: React.FC<{ token: string }> = ({ token }) => {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (password !== confirmation) { setError('The passwords do not match.'); return; }
    setSaving(true);
    try {
      await api.acceptInvitation(token, password);
      setComplete(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not accept this invitation.'); }
    finally { setSaving(false); }
  };

  return <main className="min-h-screen flex items-center justify-center bg-pearl-100 px-4 dark:bg-charcoal-900">
    <section className="w-full max-w-md rounded-2xl border border-pearl-200 bg-white p-7 shadow-xl dark:border-charcoal-700 dark:bg-charcoal-800">
      <p className="text-xs font-black uppercase tracking-widest text-rose-700">CareOrbit</p>
      <h1 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{complete ? 'Invitation accepted' : 'Set up your account'}</h1>
      {complete ? <><p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Your account is ready. Sign in with your email and new password.</p><a href="/login" className="mt-6 inline-flex rounded-xl bg-rose-700 px-4 py-3 text-sm font-bold text-white">Go to sign in</a></> : <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="block text-sm font-bold">New password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-pearl-300 bg-transparent px-3 py-2.5" /></label>
        <label className="block text-sm font-bold">Confirm password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} className="mt-1 w-full rounded-xl border border-pearl-300 bg-transparent px-3 py-2.5" /></label>
        <p className="text-xs text-slate-500">Use 12–128 characters. This invitation link can only be used once.</p>
        {error && <p role="alert" className="text-sm font-semibold text-rose-700">{error}</p>}
        <button disabled={saving} className="w-full rounded-xl bg-rose-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-60">{saving ? 'Setting up…' : 'Accept invitation'}</button>
      </form>}
    </section>
  </main>;
};

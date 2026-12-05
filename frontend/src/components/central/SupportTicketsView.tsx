import React, { useCallback, useEffect, useState } from 'react';
import { LifeBuoy, Plus, RefreshCw, Send, X } from 'lucide-react';
import { api } from '../../services/api';

type Ticket = { id: string; subject: string; category: string; priority: string; status: string; description: string; createdAt: string; updatedAt: string; createdBy?: string; replyCount?: number };
type Reply = { id: string; authorName: string; body: string; createdAt: string };

export const SupportTicketsView: React.FC = () => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [form, setForm] = useState({ subject: '', category: 'Technical issue', priority: 'normal', description: '' });

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try { const data = await api.getCentralSupportTickets(); setTickets(data.tickets || []); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load tickets.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadTickets(); }, [loadTickets]);

  const openTicket = async (ticket: Ticket) => {
    try { const data = await api.getCentralSupportTicket(ticket.id); setSelected(data.ticket); setReplies(data.replies || []); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load ticket details.'); }
  };

  const createTicket = async (event: React.FormEvent) => {
    event.preventDefault(); setSending(true); setError('');
    try { const data = await api.createCentralSupportTicket(form); setForm({ subject: '', category: 'Technical issue', priority: 'normal', description: '' }); setCreating(false); await loadTickets(); await openTicket(data.ticket); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not submit ticket.'); }
    finally { setSending(false); }
  };

  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault(); if (!selected || !reply.trim()) return; setSending(true); setError('');
    try { await api.replyToCentralSupportTicket(selected.id, reply.trim()); setReply(''); await openTicket(selected); await loadTickets(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not send reply.'); }
    finally { setSending(false); }
  };

  const badge = (status: string) => status.replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-7">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-rose-700"><LifeBuoy size={16} /> Agency Support</div><h1 className="mt-1 text-2xl font-black">Support tickets</h1><p className="mt-1 text-sm text-slate-500">Submit an issue to CareOrbit support and track its response.</p></div><div className="flex gap-2"><button onClick={() => void loadTickets()} aria-label="Refresh tickets" className="rounded-xl border border-pearl-300 bg-white p-2 dark:border-charcoal-700 dark:bg-charcoal-800"><RefreshCw size={16} /></button><button onClick={() => setCreating(true)} className="flex items-center gap-1.5 rounded-xl bg-rose-700 px-3 py-2 text-xs font-bold text-white"><Plus size={15} /> New support ticket</button></div></header>
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
    <div className="grid gap-5 xl:grid-cols-[minmax(300px,0.85fr)_minmax(0,1.15fr)]">
      <section className="overflow-hidden rounded-2xl border border-pearl-200 bg-white dark:border-charcoal-700 dark:bg-charcoal-850"><div className="border-b border-pearl-100 p-4 text-sm font-black dark:border-charcoal-700">Agency tickets</div>{loading ? <p className="p-8 text-center text-sm text-slate-500">Loading tickets…</p> : tickets.length ? <div className="divide-y divide-pearl-100 dark:divide-charcoal-700">{tickets.map(ticket => <button key={ticket.id} onClick={() => void openTicket(ticket)} className={`w-full p-4 text-left hover:bg-pearl-50 dark:hover:bg-charcoal-800 ${selected?.id === ticket.id ? 'bg-rose-50/70 dark:bg-rose-950/20' : ''}`}><div className="flex items-start justify-between gap-2"><span className="text-sm font-bold">{ticket.subject}</span><span className="rounded-full bg-pearl-100 px-2 py-1 text-[10px] font-bold dark:bg-charcoal-700">{badge(ticket.status)}</span></div><div className="mt-1 text-xs text-slate-500">{ticket.category} · {badge(ticket.priority)} · {new Date(ticket.createdAt).toLocaleDateString()}</div></button>)}</div> : <p className="p-8 text-center text-sm text-slate-500">No support tickets yet.</p>}</section>
      <section className="min-h-72 rounded-2xl border border-pearl-200 bg-white p-5 dark:border-charcoal-700 dark:bg-charcoal-850">{selected ? <><div className="flex items-start justify-between gap-3 border-b border-pearl-100 pb-4 dark:border-charcoal-700"><div><h2 className="text-lg font-black">{selected.subject}</h2><p className="mt-1 text-xs text-slate-500">{selected.category} · {badge(selected.priority)} · {badge(selected.status)}</p></div><button onClick={() => setSelected(null)} aria-label="Close ticket details" className="text-slate-400"><X size={18} /></button></div><p className="whitespace-pre-wrap py-4 text-sm text-slate-700 dark:text-slate-200">{selected.description}</p><div className="space-y-3 border-t border-pearl-100 pt-4 dark:border-charcoal-700">{replies.map(item => <article key={item.id} className="rounded-xl bg-pearl-50 p-3 dark:bg-charcoal-800"><div className="flex justify-between text-xs font-bold"><span>{item.authorName}</span><time className="font-normal text-slate-400">{new Date(item.createdAt).toLocaleString()}</time></div><p className="mt-2 whitespace-pre-wrap text-sm">{item.body}</p></article>)}</div>{!['closed','resolved'].includes(selected.status.toLowerCase()) && <form onSubmit={sendReply} className="mt-4 flex gap-2 border-t border-pearl-100 pt-4 dark:border-charcoal-700"><textarea required value={reply} onChange={event => setReply(event.target.value)} rows={2} placeholder="Reply to support…" className="min-w-0 flex-1 rounded-xl border border-pearl-300 bg-white p-3 text-sm dark:border-charcoal-700 dark:bg-charcoal-800" /><button disabled={sending} className="self-end rounded-xl bg-rose-700 p-3 text-white disabled:opacity-60" aria-label="Send reply"><Send size={16} /></button></form>}</> : <div className="flex h-full min-h-64 flex-col items-center justify-center text-center text-slate-500"><LifeBuoy size={30} className="text-rose-600" /><p className="mt-3 text-sm font-bold">Select a ticket to view its conversation</p><p className="mt-1 text-xs">Replies from support will appear here.</p></div>}</section>
    </div>
    {creating && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4"><form onSubmit={createTicket} className="w-full max-w-xl space-y-4 rounded-2xl bg-white p-5 shadow-2xl dark:bg-charcoal-850"><div className="flex justify-between"><div><h2 className="text-lg font-black">Create support ticket</h2><p className="mt-1 text-xs text-slate-500">Your ticket will be visible to the CareOrbit support team.</p></div><button type="button" onClick={() => setCreating(false)} aria-label="Close" className="text-slate-400"><X size={18} /></button></div><label className="block text-xs font-bold">Subject<input required maxLength={255} value={form.subject} onChange={event => setForm(current => ({ ...current, subject: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-pearl-300 p-2.5 text-sm dark:border-charcoal-700 dark:bg-charcoal-800" /></label><div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-bold">Issue category<select value={form.category} onChange={event => setForm(current => ({ ...current, category: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-pearl-300 p-2.5 text-sm dark:border-charcoal-700 dark:bg-charcoal-800">{['Technical issue','Access and permissions','Billing','Data issue','Request','Other'].map(item => <option key={item}>{item}</option>)}</select></label><label className="block text-xs font-bold">Priority<select value={form.priority} onChange={event => setForm(current => ({ ...current, priority: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-pearl-300 p-2.5 text-sm dark:border-charcoal-700 dark:bg-charcoal-800"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label></div><label className="block text-xs font-bold">Issue description<textarea required rows={5} value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-pearl-300 p-3 text-sm dark:border-charcoal-700 dark:bg-charcoal-800" /></label><div className="flex justify-end gap-2"><button type="button" onClick={() => setCreating(false)} className="rounded-lg border border-pearl-300 px-4 py-2 text-xs font-bold dark:border-charcoal-700">Cancel</button><button disabled={sending} className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-bold text-white">{sending ? 'Submitting…' : 'Submit ticket'}</button></div></form></div>}
  </div>;
};

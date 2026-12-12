import React, { useState, useRef } from 'react';
import {
  Mail,
  Send,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Paperclip,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { api } from '../../services/api';

interface HomeCareNewMessagePageProps {
  onCancel?: () => void;
  onSuccess?: () => void;
}

export const HomeCareNewMessagePage: React.FC<HomeCareNewMessagePageProps> = ({
  onCancel,
  onSuccess,
}) => {
  const { patients, clinicians, authUser } = useHealthcare();

  const [recipientInput, setRecipientInput] = useState('');
  const [recipients, setRecipients] = useState<string[]>([]);
  const [subject, setSubject] = useState('');
  const [regardingClientId, setRegardingClientId] = useState('');
  const [readReceipt, setReadReceipt] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [fontFamily, setFontFamily] = useState('Arial');
  const [fontSize, setFontSize] = useState('3');

  const editorRef = useRef<HTMLDivElement>(null);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const addRecipient = (val: string) => {
    const trimmed = val.trim().replace(/,$/, '');
    if (!trimmed) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      showToast('error', 'Please enter a valid email address in the To field.');
      return;
    }
    if (!recipients.includes(trimmed)) {
      setRecipients((prev) => [...prev, trimmed]);
    }
    setRecipientInput('');
  };

  const execCmd = (cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
    editorRef.current?.focus();
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalRecipients = recipientInput.trim()
      ? [...recipients, recipientInput.trim()]
      : recipients;

    if (finalRecipients.length === 0) {
      showToast('error', 'Please enter at least one recipient.');
      return;
    }

    const htmlBody = editorRef.current?.innerHTML || '';
    const senderName =
      (authUser as any)?.fullName || (authUser as any)?.name || authUser?.email || 'Agency User';

    setSending(true);
    try {
      await api.createMessage({
        to: finalRecipients.join(', '),
        toName: finalRecipients.join(', '),
        from: authUser?.email || senderName,
        fromName: senderName,
        subject: subject.trim() || '(No Subject)',
        body: htmlBody,
        htmlBody,
        patientId: regardingClientId || undefined,
        readReceipt,
        attachmentNames: attachments.map((f) => f.name),
        folder: 'inbox',
        serviceLine: 'home_care',
      });

      showToast('success', 'Message sent successfully!');
      setRecipients([]);
      setRecipientInput('');
      setSubject('');
      setRegardingClientId('');
      setReadReceipt(false);
      setAttachments([]);
      if (editorRef.current) editorRef.current.innerHTML = '';
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Failed to send message:', err);
      showToast('error', 'Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-semibold text-white flex items-center gap-2 ${
            toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {toast.text}
        </div>
      )}

      {/* 1. HEADER matching Alert Center */}
      <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <Mail size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-950 dark:text-white">New Message</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Compose and send a secure message to care-team members.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onCancel && onCancel()}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>

      {/* 2. COMPOSE FIELDS & 3. MESSAGE EDITOR */}
      <form
        onSubmit={handleSend}
        className="rounded-2xl border border-pearl-200/90 bg-white p-6 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-5"
      >
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {/* Send button beside fields */}
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm disabled:opacity-50 shrink-0"
          >
            <Send className="w-4 h-4" />
            {sending ? 'Sending...' : 'Send'}
          </button>

          <div className="flex-1 w-full space-y-3">
            {/* To */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <label className="sm:col-span-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                To:
              </label>
              <div className="sm:col-span-10 flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                {recipients.map((r) => (
                  <span
                    key={r}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 text-xs font-medium"
                  >
                    {r}
                    <button
                      type="button"
                      onClick={() => setRecipients((prev) => prev.filter((x) => x !== r))}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  list="homecare-msg-recipients"
                  value={recipientInput}
                  onChange={(e) => setRecipientInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      addRecipient(recipientInput);
                    }
                  }}
                  onBlur={() => {
                    if (recipientInput.trim()) addRecipient(recipientInput);
                  }}
                  placeholder="Type recipient name or email and press Enter..."
                  className="flex-1 min-w-[180px] bg-transparent text-xs py-1 focus:outline-none"
                />
                <datalist id="homecare-msg-recipients">
                  {(clinicians || []).map((c: any) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Subject */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <label className="sm:col-span-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Subject:
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Enter subject..."
                className="sm:col-span-10 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            {/* Regarding */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <label className="sm:col-span-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Regarding:
              </label>
              <select
                value={regardingClientId}
                onChange={(e) => setRegardingClientId(e.target.value)}
                className="sm:col-span-10 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">-- Select Client --</option>
                {(() => {
                  const order = ['Active', 'Pending', 'Discharged', 'Hospitalized', 'Referral', 'Non-Admitted'];
                  const groups = new Map<string, any[]>();
                  (patients || []).forEach((p: any) => {
                    const raw = String(p.status || 'Active').trim();
                    const label = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
                    if (!groups.has(label)) groups.set(label, []);
                    groups.get(label)!.push(p);
                  });
                  const sortedKeys = Array.from(groups.keys()).sort((a, b) => {
                    const ia = order.indexOf(a);
                    const ib = order.indexOf(b);
                    if (ia !== -1 && ib !== -1) return ia - ib;
                    if (ia !== -1) return -1;
                    if (ib !== -1) return 1;
                    return a.localeCompare(b);
                  });
                  return sortedKeys.map((statusLabel) => {
                    const list = (groups.get(statusLabel) || []).slice().sort((a, b) =>
                      `${a.lastName || ''}, ${a.firstName || ''}`.localeCompare(`${b.lastName || ''}, ${b.firstName || ''}`)
                    );
                    return (
                      <optgroup key={statusLabel} label={statusLabel}>
                        {list.map((p: any) => (
                          <option key={p.id} value={p.id}>
                            {p.lastName}, {p.firstName}{p.mrn ? ` (${p.mrn})` : ''}
                          </option>
                        ))}
                      </optgroup>
                    );
                  });
                })()}
              </select>
            </div>

            {/* Read Receipt & Attachments */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center pt-1">
              <div className="sm:col-span-2" />
              <div className="sm:col-span-10 flex flex-wrap items-center justify-between gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={readReceipt}
                    onChange={(e) => setReadReceipt(e.target.checked)}
                    className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  Request a Read Receipt
                </label>

                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100">
                  <Paperclip className="w-3.5 h-3.5 text-rose-600" />
                  <span>Attachments ({attachments.length})</span>
                  <input
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      setAttachments((prev) => [...prev, ...files]);
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* 3. MESSAGE EDITOR */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {/* Rich Text Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
            <select
              value={fontFamily}
              onChange={(e) => {
                setFontFamily(e.target.value);
                execCmd('fontName', e.target.value);
              }}
              className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="Arial">Arial</option>
              <option value="Georgia">Georgia</option>
              <option value="Times New Roman">Times New Roman</option>
              <option value="Verdana">Verdana</option>
            </select>

            <select
              value={fontSize}
              onChange={(e) => {
                setFontSize(e.target.value);
                execCmd('fontSize', e.target.value);
              }}
              className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="2">Small</option>
              <option value="3">Normal</option>
              <option value="4">Medium</option>
              <option value="5">Large</option>
            </select>

            <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 mx-1" />

            <button type="button" onClick={() => execCmd('bold')} title="Bold" className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => execCmd('italic')} title="Italic" className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => execCmd('underline')} title="Underline" className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">
              <Underline className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => execCmd('strikeThrough')} title="Strikethrough" className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">
              <Strikethrough className="w-3.5 h-3.5" />
            </button>

            <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 mx-1" />

            <button type="button" onClick={() => execCmd('insertUnorderedList')} title="Bullet List" className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">
              <List className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => execCmd('insertOrderedList')} title="Numbered List" className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">
              <ListOrdered className="w-3.5 h-3.5" />
            </button>

            <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 mx-1" />

            <button type="button" onClick={() => execCmd('justifyLeft')} title="Align Left" className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => execCmd('justifyCenter')} title="Align Center" className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">
              <AlignCenter className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => execCmd('justifyRight')} title="Align Right" className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">
              <AlignRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Resizable Editor Area */}
          <div
            ref={editorRef}
            contentEditable
            className="min-h-[260px] max-h-[600px] overflow-y-auto resize-y p-4 text-sm text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 focus:outline-none [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
          />
        </div>
      </form>
    </div>
  );
};

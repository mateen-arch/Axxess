import crypto from 'crypto';
import nodemailer from 'nodemailer';
type InvitationQuery = { query: (sql: string, values?: unknown[]) => Promise<any> };

export async function sendCareMessageEmail(input: {
  to: string[];
  subject: string;
  html: string;
  text: string;
  attachments?: Array<{ name?: string; type?: string; dataUrl?: string }>;
}) {
  const smtpUser = String(process.env.SMTP_USER || '').trim();
  const smtpPass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();
  if (!smtpUser || !smtpPass) throw new Error('SMTP email delivery is not configured.');
  const port = Number(process.env.SMTP_PORT || 465);
  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const attachments = (input.attachments || []).flatMap((file) => {
    const match = /^data:([^;,]+)?;base64,([a-z\d+/=]+)$/i.exec(file.dataUrl || '');
    if (!match) return [];
    return [{ filename: file.name || 'attachment', content: Buffer.from(match[2], 'base64'), contentType: file.type || match[1] || 'application/octet-stream' }];
  });
  const mailOptions = {
    from: String(process.env.SMTP_FROM || process.env.EMAIL_FROM || `CareOrbit <${smtpUser}>`).trim(),
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
    attachments,
  };
  const sendWithPort = async (targetPort: number) => {
    const transporter = nodemailer.createTransport({
      host,
      port: targetPort,
      secure: targetPort === 465,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      auth: { user: smtpUser, pass: smtpPass },
    });
    return transporter.sendMail(mailOptions);
  };
  try {
    const sent = await sendWithPort(port);
    return { providerMessageId: sent.messageId || null };
  } catch (err: any) {
    if (port === 465 && /timeout|ETIMEDOUT|ECONNREFUSED/i.test(String(err?.message || err?.code || ''))) {
      try {
        const sent = await sendWithPort(587);
        return { providerMessageId: sent.messageId || null };
      } catch (err587: any) {
        err = err587;
      }
    }
    const resendKey = String(process.env.RESEND_API_KEY || '').trim();
    if (resendKey) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: String(process.env.RESEND_FROM || 'CareOrbit <onboarding@resend.dev>').trim(),
          to: mailOptions.to,
          subject: mailOptions.subject,
          html: mailOptions.html,
          text: mailOptions.text,
        }),
      });
      const json: any = await res.json().catch(() => ({}));
      if (res.ok) return { providerMessageId: json.id || null };
    }
    throw err;
  }
}

const INVITATION_TTL_HOURS = 24;

function getBaseUrl() {
  const raw = String(process.env.APP_BASE_URL || '').trim();
  if (!raw) throw new Error('Email invitations are not configured: APP_BASE_URL is missing.');
  let parsed: URL;
  try { parsed = new URL(raw); } catch { throw new Error('Email invitations are not configured: APP_BASE_URL must be a valid URL.'); }
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw new Error('Email invitations require APP_BASE_URL to use HTTPS in production.');
  }
  return parsed.origin;
}

export function hashInvitationToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function createInvitationRecord(client: InvitationQuery, input: {
  organizationId: string | null;
  userId: string;
  email: string;
  invitedById: string;
  invitationType: 'agency_admin' | 'agency_staff' | 'platform_user';
}) {
  const token = crypto.randomBytes(32).toString('base64url');
  await client.query(`
    UPDATE user_invitations SET revoked_at = NOW()
    WHERE target_user_id = $1 AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > NOW()
  `, [input.userId]);
  const result = await client.query(`
    INSERT INTO user_invitations (
      organization_id, target_user_id, email, invited_by_id, invitation_type,
      token_hash, expires_at
    ) VALUES ($1, $2, $3, $4, $5, $6, NOW() + ($7 || ' hours')::interval)
    RETURNING id, expires_at
  `, [input.organizationId, input.userId, input.email, input.invitedById, input.invitationType, hashInvitationToken(token), String(INVITATION_TTL_HOURS)]);
  return { id: String(result.rows[0].id), token, expiresAt: result.rows[0].expires_at };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]!));
}

export async function sendInvitationEmail(input: { email: string; name: string; agencyName: string; token: string }) {
  const inviteUrl = `${getBaseUrl()}/invite/${encodeURIComponent(input.token)}`;
  const safeName = escapeHtml(input.name);
  const safeAgency = escapeHtml(input.agencyName);
  const safeUrl = escapeHtml(inviteUrl);
  const subject = `Your ${input.agencyName} CareOrbit account invitation`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#172033"><h1 style="font-size:22px">You are invited to CareOrbit</h1><p>Hello ${safeName},</p><p>${safeAgency} invited you to create your CareOrbit account.</p><p><a href="${safeUrl}" style="display:inline-block;background:#be123c;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Accept invitation</a></p><p>This link expires in ${INVITATION_TTL_HOURS} hours and can only be used once. If you were not expecting this invitation, you can ignore this email.</p><p style="font-size:12px;color:#64748b">If the button does not work, copy this URL into your browser:<br>${safeUrl}</p></div>`;
  const text = `Hello ${input.name},\n\n${input.agencyName} invited you to create your CareOrbit account. Accept the invitation here: ${inviteUrl}\n\nThis link expires in ${INVITATION_TTL_HOURS} hours and can only be used once. If you were not expecting this invitation, ignore this email.`;

  // 0. Prefer HTTPS Email Webhook (e.g., free Google Apps Script Gmail relay over HTTPS port 443)
  const webhookUrl = String(process.env.EMAIL_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    const webhookSecret = String(process.env.EMAIL_WEBHOOK_SECRET || '').trim();
    const webhookRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: webhookSecret,
        to: input.email,
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const webhookBody = await webhookRes.json().catch(() => ({}));
    if (!webhookRes.ok || webhookBody?.ok === false) {
      console.error('[Email] Webhook delivery failed:', webhookRes.status, webhookBody);
      throw new Error(webhookBody?.error || 'Email webhook delivery failed.');
    }
    return { providerMessageId: typeof webhookBody?.id === 'string' ? webhookBody.id : 'webhook-sent' };
  }

  // 1. Prefer Brevo HTTP API (HTTPS port 443 — never blocked on Railway, no custom domain needed)
  const brevoApiKey = String(process.env.BREVO_API_KEY || '').trim();
  const fromEmail = String(process.env.EMAIL_FROM || process.env.SMTP_USER || '').trim();
  if (brevoApiKey && fromEmail) {
    const senderMatch = fromEmail.match(/^(.*)<([^>]+)>$/);
    const senderObj = senderMatch
      ? { name: senderMatch[1].trim() || 'CareOrbit', email: senderMatch[2].trim() }
      : { name: 'CareOrbit', email: fromEmail };

    const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: senderObj,
        to: [{ email: input.email, name: input.name }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const brevoBody = await brevoRes.json().catch(() => ({}));
    if (!brevoRes.ok) {
      console.error('[Email] Brevo delivery failed:', brevoRes.status, brevoBody);
      const msg = typeof brevoBody?.message === 'string' ? brevoBody.message : '';
      throw new Error(msg || 'Brevo email delivery failed.');
    }
    return { providerMessageId: typeof brevoBody.messageId === 'string' ? brevoBody.messageId : null };
  }

  // 2. Try SMTP (note: Railway Free/Hobby plans block outbound SMTP ports 465/587)
  const smtpUser = String(process.env.SMTP_USER || '').trim();
  const smtpPass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.EMAIL_FROM || '').trim();

  if (smtpUser && smtpPass) {
    const smtpHost = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const smtpFrom = String(process.env.SMTP_FROM || process.env.EMAIL_FROM || `CareOrbit <${smtpUser}>`).trim();

    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        connectionTimeout: 8_000,
        greetingTimeout: 8_000,
        socketTimeout: 10_000,
        auth: { user: smtpUser, pass: smtpPass },
      });

      const info = await transporter.sendMail({
        from: smtpFrom,
        to: input.email,
        subject,
        html,
        text,
      });
      return { providerMessageId: info.messageId || null };
    } catch (smtpErr: any) {
      console.error('[Email] SMTP delivery failed (port may be blocked by host):', smtpErr?.message || smtpErr);
      if (!apiKey || !from) {
        throw new Error(
          'SMTP connection timed out (Railway blocks outbound SMTP ports 465/587). Use an HTTPS email API such as Brevo (BREVO_API_KEY) or Resend (RESEND_API_KEY).'
        );
      }
      // Fall through to Resend HTTPS API
    }
  }

  // 3. Fallback to Resend HTTP API (HTTPS port 443)
  if (!apiKey || !from) throw new Error('Email invitations are not configured: BREVO_API_KEY, RESEND_API_KEY, or SMTP credentials are required.');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `careorbit-invitation/${hashInvitationToken(input.token)}`,
    },
    body: JSON.stringify({
      from,
      to: [input.email],
      subject,
      html,
      text,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const responseBody = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('[Email] Invitation delivery failed with provider status', response.status, responseBody);
    const providerMsg = typeof responseBody?.message === 'string' ? responseBody.message : '';
    throw new Error(providerMsg || 'The invitation email could not be delivered. Check email provider configuration and sender verification.');
  }
  return { providerMessageId: typeof responseBody.id === 'string' ? responseBody.id : null };
}

export async function sendDemoScheduledEmail(input: {
  email: string;
  name: string;
  companyName: string;
  scheduledAt: string;
  meetingLink?: string | null;
  notes?: string | null;
}) {
  const date = new Date(input.scheduledAt);
  const dateText = date.toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC';
  const safe = (value: string) => escapeHtml(value);
  const subject = 'Your CareOrbit product demo is scheduled';
  const link = input.meetingLink?.trim();
  const noteText = input.notes?.trim();
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#172033"><h1 style="font-size:22px">Your CareOrbit demo is scheduled</h1><p>Hello ${safe(input.name)},</p><p>We look forward to showing ${safe(input.companyName)} how CareOrbit can help.</p><p><strong>When:</strong> ${safe(dateText)}</p>${link ? `<p><strong>Join the demo:</strong> <a href="${safe(link)}">${safe(link)}</a></p>` : ''}${noteText ? `<p><strong>Notes:</strong> ${safe(noteText)}</p>` : ''}<p>If you have questions or need to make a change, reply to this email.</p></div>`;
  const text = `Hello ${input.name},\n\nYour CareOrbit demo for ${input.companyName} is scheduled for ${dateText}.${link ? `\nJoin: ${link}` : ''}${noteText ? `\nNotes: ${noteText}` : ''}\n\nIf you have questions or need to make a change, reply to this email.`;

  const webhookUrl = String(process.env.EMAIL_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: String(process.env.EMAIL_WEBHOOK_SECRET || '').trim(), to: input.email, subject, html, text }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body?.ok === false) throw new Error(body?.error || 'Email webhook delivery failed.');
    return { providerMessageId: typeof body?.id === 'string' ? body.id : 'webhook-sent' };
  }

  const brevoApiKey = String(process.env.BREVO_API_KEY || '').trim();
  const fromEmail = String(process.env.EMAIL_FROM || process.env.SMTP_USER || '').trim();
  if (brevoApiKey && fromEmail) {
    const senderMatch = fromEmail.match(/^(.*)<([^>]+)>$/);
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': brevoApiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: senderMatch ? { name: senderMatch[1].trim() || 'CareOrbit', email: senderMatch[2].trim() } : { name: 'CareOrbit', email: fromEmail },
        to: [{ email: input.email, name: input.name }], subject, htmlContent: html, textContent: text,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof body?.message === 'string' ? body.message : 'Brevo email delivery failed.');
    return { providerMessageId: typeof body?.messageId === 'string' ? body.messageId : null };
  }

  const smtpUser = String(process.env.SMTP_USER || '').trim();
  const smtpPass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();
  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.EMAIL_FROM || '').trim();
  if (smtpUser && smtpPass) {
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    try {
      const transporter = nodemailer.createTransport({
        host: String(process.env.SMTP_HOST || 'smtp.gmail.com').trim(), port: smtpPort, secure: smtpPort === 465,
        connectionTimeout: 8_000, greetingTimeout: 8_000, socketTimeout: 10_000,
        auth: { user: smtpUser, pass: smtpPass },
      });
      const info = await transporter.sendMail({
        from: String(process.env.SMTP_FROM || process.env.EMAIL_FROM || `CareOrbit <${smtpUser}>`).trim(),
        to: input.email, subject, html, text,
      });
      return { providerMessageId: info.messageId || null };
    } catch (error) {
      if (!resendKey || !from) throw error;
      console.error('[Email] Demo SMTP delivery failed; falling back to Resend:', (error as Error)?.message);
    }
  }
  if (!resendKey || !from) throw new Error('Email delivery is not configured.');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [input.email], subject, html, text }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body?.message === 'string' ? body.message : 'Resend email delivery failed.');
  return { providerMessageId: typeof body?.id === 'string' ? body.id : null };
}

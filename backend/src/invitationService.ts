import crypto from 'crypto';
import nodemailer from 'nodemailer';
type InvitationQuery = { query: (sql: string, values?: unknown[]) => Promise<any> };

// ---------------------------------------------------------------------------
// Unified outbound email pipeline
// ---------------------------------------------------------------------------
// Every email the platform sends (care-team messages, invitations, demo
// confirmations) goes through deliverEmail(). Providers are tried in order and
// the first one that succeeds wins:
//   1. EMAIL_WEBHOOK_URL  - Gmail relay (Google Apps Script) over HTTPS/443
//   2. BREVO_API_KEY      - Brevo transactional API over HTTPS/443
//   3. SMTP_USER/SMTP_PASS - direct SMTP (skipped on Railway, which blocks
//                            outbound SMTP ports 25/465/587 on non-Pro plans)
//   4. RESEND_API_KEY     - Resend API over HTTPS/443
// If every configured provider fails, the combined reasons are thrown so the
// caller can surface a precise error instead of a generic timeout.

type OutboundAttachment = { filename: string; contentType: string; contentBase64: string };
type OutboundEmail = {
  to: string[];
  subject: string;
  html: string;
  text: string;
  attachments?: OutboundAttachment[];
  idempotencyKey?: string;
};
type DeliveryResult = { providerMessageId: string | null; provider: string };

const isRailwayHost = () =>
  Boolean(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_ENVIRONMENT_NAME || process.env.RAILWAY_PROJECT_ID);

function parseSender(value: string) {
  const match = value.match(/^(.*)<([^>]+)>$/);
  return match
    ? { name: match[1].trim().replace(/^"|"$/g, '') || 'CareOrbit', email: match[2].trim() }
    : { name: 'CareOrbit', email: value.trim() };
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error || 'Unknown error'));

async function sendViaWebhook(url: string, message: OutboundEmail): Promise<string> {
  const secret = String(process.env.EMAIL_WEBHOOK_SECRET || '').trim();
  const ids: string[] = [];
  // One request per recipient keeps the relay contract simple (single "to").
  for (const recipient of message.to) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret,
        to: recipient,
        subject: message.subject,
        html: message.html,
        text: message.text,
        attachments: (message.attachments || []).map((file) => ({
          name: file.filename,
          mimeType: file.contentType,
          contentBase64: file.contentBase64,
        })),
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const body: any = await response.json().catch(() => ({}));
    if (!response.ok || body?.ok === false) {
      throw new Error(body?.error || `Gmail relay returned HTTP ${response.status}`);
    }
    if (typeof body?.id === 'string') ids.push(body.id);
  }
  return ids[0] || 'webhook-sent';
}

async function sendViaBrevo(apiKey: string, fromValue: string, message: OutboundEmail): Promise<string | null> {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: parseSender(fromValue),
      to: message.to.map((email) => ({ email })),
      subject: message.subject,
      htmlContent: message.html,
      textContent: message.text,
      ...(message.attachments?.length
        ? { attachment: message.attachments.map((file) => ({ name: file.filename, content: file.contentBase64 })) }
        : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body: any = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body?.message === 'string' ? body.message : `Brevo returned HTTP ${response.status}`);
  return typeof body?.messageId === 'string' ? body.messageId : null;
}

async function sendViaSmtp(message: OutboundEmail): Promise<string | null> {
  const smtpUser = String(process.env.SMTP_USER || '').trim();
  const smtpPass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();
  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const configuredPort = Number(process.env.SMTP_PORT || 465);
  const mailOptions = {
    from: String(process.env.SMTP_FROM || process.env.EMAIL_FROM || `CareOrbit <${smtpUser}>`).trim(),
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
    attachments: (message.attachments || []).map((file) => ({
      filename: file.filename,
      content: Buffer.from(file.contentBase64, 'base64'),
      contentType: file.contentType,
    })),
  };
  const sendWithPort = async (port: number) => {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 15_000,
      auth: { user: smtpUser, pass: smtpPass },
    });
    return transporter.sendMail(mailOptions);
  };
  try {
    return (await sendWithPort(configuredPort)).messageId || null;
  } catch (error: any) {
    const networkFailure = /timeout|ETIMEDOUT|ECONNREFUSED|ENETUNREACH/i.test(`${error?.message || ''} ${error?.code || ''}`);
    if (configuredPort === 465 && networkFailure) return (await sendWithPort(587)).messageId || null;
    throw error;
  }
}

async function sendViaResend(apiKey: string, message: OutboundEmail): Promise<string | null> {
  const from = String(process.env.RESEND_FROM || process.env.EMAIL_FROM || 'CareOrbit <onboarding@resend.dev>').trim();
  const replyTo = String(process.env.SMTP_USER || '').trim();
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(message.idempotencyKey ? { 'Idempotency-Key': message.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(replyTo ? { reply_to: replyTo } : {}),
      ...(message.attachments?.length
        ? { attachments: message.attachments.map((file) => ({ filename: file.filename, content: file.contentBase64 })) }
        : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body: any = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body?.message === 'string' ? body.message : `Resend returned HTTP ${response.status}`);
  return typeof body?.id === 'string' ? body.id : null;
}

export async function deliverEmail(input: OutboundEmail): Promise<DeliveryResult> {
  const recipients = [...new Set((input.to || []).map((email) => String(email).trim()).filter(Boolean))];
  if (!recipients.length) throw new Error('No email recipients were provided.');
  const message: OutboundEmail = { ...input, to: recipients };
  const failures: string[] = [];

  const webhookUrl = String(process.env.EMAIL_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    try {
      return { providerMessageId: await sendViaWebhook(webhookUrl, message), provider: 'gmail-webhook' };
    } catch (error) {
      console.error('[Email] Gmail relay webhook failed:', errorText(error));
      failures.push(`Gmail relay: ${errorText(error)}`);
    }
  }

  const brevoApiKey = String(process.env.BREVO_API_KEY || '').trim();
  const brevoFrom = String(process.env.EMAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || '').trim();
  if (brevoApiKey && brevoFrom) {
    try {
      return { providerMessageId: await sendViaBrevo(brevoApiKey, brevoFrom, message), provider: 'brevo' };
    } catch (error) {
      console.error('[Email] Brevo delivery failed:', errorText(error));
      failures.push(`Brevo: ${errorText(error)}`);
    }
  }

  const smtpConfigured = Boolean(String(process.env.SMTP_USER || '').trim() && String(process.env.SMTP_PASS || '').trim());
  if (smtpConfigured) {
    if (isRailwayHost() && String(process.env.SMTP_ALLOW_ON_RAILWAY || '').toLowerCase() !== 'true') {
      failures.push('SMTP: skipped because Railway blocks outbound SMTP ports (25/465/587) on Free/Hobby plans');
    } else {
      try {
        return { providerMessageId: await sendViaSmtp(message), provider: 'smtp' };
      } catch (error) {
        console.error('[Email] SMTP delivery failed:', errorText(error));
        failures.push(`SMTP: ${errorText(error)}`);
      }
    }
  }

  const resendApiKey = String(process.env.RESEND_API_KEY || '').trim();
  if (resendApiKey) {
    try {
      return { providerMessageId: await sendViaResend(resendApiKey, message), provider: 'resend' };
    } catch (error) {
      console.error('[Email] Resend delivery failed:', errorText(error));
      failures.push(`Resend: ${errorText(error)}`);
    }
  }

  if (!failures.length) {
    throw new Error('Email delivery is not configured. Set EMAIL_WEBHOOK_URL, BREVO_API_KEY, SMTP_USER/SMTP_PASS, or RESEND_API_KEY.');
  }
  throw new Error(failures.join(' | '));
}

export async function sendCareMessageEmail(input: {
  to: string[];
  subject: string;
  html: string;
  text: string;
  attachments?: Array<{ name?: string; type?: string; dataUrl?: string }>;
}) {
  const attachments: OutboundAttachment[] = (input.attachments || []).flatMap((file) => {
    const match = /^data:([^;,]+)?;base64,([a-z\d+/=]+)$/i.exec(file.dataUrl || '');
    if (!match) return [];
    return [{ filename: file.name || 'attachment', contentType: file.type || match[1] || 'application/octet-stream', contentBase64: match[2] }];
  });
  const result = await deliverEmail({ to: input.to, subject: input.subject, html: input.html, text: input.text, attachments });
  return { providerMessageId: result.providerMessageId, provider: result.provider };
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

  const result = await deliverEmail({
    to: [input.email],
    subject,
    html,
    text,
    idempotencyKey: `careorbit-invitation/${hashInvitationToken(input.token)}`,
  });
  return { providerMessageId: result.providerMessageId };
}

export async function sendDemoScheduledEmail(input: {
  email: string;
  name: string;
  companyName: string;
  scheduledAt: string;
  timeZone?: string | null;
  scheduledAtDisplay?: string | null;
  meetingLink?: string | null;
  notes?: string | null;
}) {
  const date = new Date(input.scheduledAt);
  const tz = input.timeZone?.trim() || 'UTC';
  let dateText = input.scheduledAtDisplay?.trim() || '';
  if (!dateText) {
    try {
      dateText = date.toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short', timeZone: tz }) + ` (${tz})`;
    } catch {
      dateText = date.toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC';
    }
  } else if (input.timeZone && !dateText.includes(input.timeZone)) {
    dateText = `${dateText} (${input.timeZone})`;
  }
  const safe = (value: string) => escapeHtml(value);
  const subject = 'Your CareOrbit product demo is scheduled';
  const link = input.meetingLink?.trim();
  const noteText = input.notes?.trim();
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#172033"><h1 style="font-size:22px">Your CareOrbit demo is scheduled</h1><p>Hello ${safe(input.name)},</p><p>We look forward to showing ${safe(input.companyName)} how CareOrbit can help.</p><p><strong>When:</strong> ${safe(dateText)}</p>${link ? `<p><strong>Join the demo:</strong> <a href="${safe(link)}">${safe(link)}</a></p>` : ''}${noteText ? `<p><strong>Notes:</strong> ${safe(noteText)}</p>` : ''}<p>If you have questions or need to make a change, reply to this email.</p></div>`;
  const text = `Hello ${input.name},\n\nYour CareOrbit demo for ${input.companyName} is scheduled for ${dateText}.${link ? `\nJoin: ${link}` : ''}${noteText ? `\nNotes: ${noteText}` : ''}\n\nIf you have questions or need to make a change, reply to this email.`;

  const result = await deliverEmail({ to: [input.email], subject, html, text });
  return { providerMessageId: result.providerMessageId };
}

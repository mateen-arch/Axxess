import crypto from 'crypto';
type InvitationQuery = { query: (sql: string, values?: unknown[]) => Promise<any> };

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
  organizationId: string;
  userId: string;
  email: string;
  invitedById: string;
  invitationType: 'agency_admin' | 'agency_staff';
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
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.EMAIL_FROM || '').trim();
  if (!apiKey || !from) throw new Error('Email invitations are not configured: RESEND_API_KEY and EMAIL_FROM are required.');
  const inviteUrl = `${getBaseUrl()}/invite/${encodeURIComponent(input.token)}`;
  const safeName = escapeHtml(input.name);
  const safeAgency = escapeHtml(input.agencyName);
  const safeUrl = escapeHtml(inviteUrl);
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
      subject: `Your ${input.agencyName} CareOrbit account invitation`,
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#172033"><h1 style="font-size:22px">You are invited to CareOrbit</h1><p>Hello ${safeName},</p><p>${safeAgency} invited you to create your CareOrbit account.</p><p><a href="${safeUrl}" style="display:inline-block;background:#be123c;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Accept invitation</a></p><p>This link expires in ${INVITATION_TTL_HOURS} hours and can only be used once. If you were not expecting this invitation, you can ignore this email.</p><p style="font-size:12px;color:#64748b">If the button does not work, copy this URL into your browser:<br>${safeUrl}</p></div>`,
      text: `Hello ${input.name},\n\n${input.agencyName} invited you to create your CareOrbit account. Accept the invitation here: ${inviteUrl}\n\nThis link expires in ${INVITATION_TTL_HOURS} hours and can only be used once. If you were not expecting this invitation, ignore this email.`,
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

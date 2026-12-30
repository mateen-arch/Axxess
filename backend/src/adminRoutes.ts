import { Router, Request, Response, NextFunction } from 'express';
import { pool, withTenantDatabaseContext } from './db';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import * as XLSX from 'xlsx';
import { hashPassword, verifyPassword, signToken, verifyToken } from './authUtils';
import { requirePlatformAdmin, requirePlatformPermission } from './authMiddleware';
import { createInvitationRecord, sendDemoScheduledEmail, sendInvitationEmail } from './invitationService';

const ADMIN_STORAGE_DIR = path.join(process.cwd(), 'storage', 'reports');
if (!fs.existsSync(ADMIN_STORAGE_DIR)) {
  fs.mkdirSync(ADMIN_STORAGE_DIR, { recursive: true });
}

export const adminRouter = Router();

const ALL_PLATFORM_PERMISSIONS = {
  '*': { view: true, create: true, edit: true, delete: true, manage: true },
};

// =====================================================================
// SUPER ADMIN AUTHENTICATION (Strict Single-Admin Role Gate)
// =====================================================================

adminRouter.post('/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required.' });
    }

    const result = await pool.query(
      `SELECT id, email, password_hash, full_name, role, title, status, is_active, is_super_admin, platform_role_id
       FROM users
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [String(email).toLowerCase().trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, error: 'Invalid administrator credentials.' });
    }

    const user = result.rows[0];
    const valid = verifyPassword(String(password), user.password_hash);
    if (!valid) {
      return res.status(401).json({ success: false, error: 'Invalid administrator credentials.' });
    }

    const assignedPlatformRole = user.platform_role_id
      ? await pool.query('SELECT id, permissions FROM platform_roles WHERE id=$1 AND is_enabled=true', [user.platform_role_id])
      : { rows: [] };
    if ((!user.is_super_admin || user.role !== 'super_admin') && !assignedPlatformRole.rows.length) {
      return res.status(403).json({
        success: false,
        error: 'This account has no active platform role. Ask a Super Administrator to assign an enabled role.'
      });
    }

    if (user.status !== 'active' || user.is_active === false) {
      return res.status(403).json({
        success: false,
        error: user.status === 'pending_approval'
          ? 'Accept the platform setup invitation and create your password before signing in.'
          : 'Administrator account is not active.',
      });
    }

    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role,
      isSuperAdmin: Boolean(user.is_super_admin && user.role === 'super_admin'),
      fullName: user.full_name,
    }, 8);

    res.json({
      success: true,
      token,
      admin: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.is_super_admin ? user.role : 'platform_staff',
        title: user.title || 'Chief Medical & Compliance Officer',
        isSuperAdmin: Boolean(user.is_super_admin && user.role === 'super_admin'),
        platformPermissions: user.is_super_admin && user.role === 'super_admin'
          ? ALL_PLATFORM_PERMISSIONS
          : Object.fromEntries(
              Object.entries((assignedPlatformRole.rows[0]?.permissions || {}) as Record<string, any>).filter(
                ([key]) => key !== '*'
              )
            ),
      }
    });
  } catch (err: any) {
    console.error('Error during admin login:', err);
    res.status(500).json({ success: false, error: 'Admin authentication failed.' });
  }
});

adminRouter.get('/auth/me', async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const payload = verifyToken(token);
    if (!payload?.id) {
      return res.status(401).json({ success: false, error: 'Unauthorized admin session.' });
    }

    const result = await pool.query(
      `SELECT id, email, full_name, role, title, status, is_active, is_super_admin, platform_role_id
       FROM users
       WHERE id::text = $1
         AND status = 'active' AND is_active = true
       LIMIT 1`,
      [payload.id]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, error: 'Admin session no longer valid.' });
    }

    const admin = result.rows[0];
    const assignedRole = admin.platform_role_id ? await pool.query('SELECT id, permissions FROM platform_roles WHERE id=$1 AND is_enabled=true',[admin.platform_role_id]) : { rows: [] };
    if (!(admin.is_super_admin && admin.role === 'super_admin') && !assignedRole.rows.length) return res.status(403).json({ success:false,error:'Platform role is no longer active.' });
    res.json({
      success: true,
      admin: {
        id: admin.id,
        email: admin.email,
        fullName: admin.full_name,
        role: admin.is_super_admin ? admin.role : 'platform_staff',
        title: admin.title || 'Chief Medical & Compliance Officer',
        isSuperAdmin: Boolean(admin.is_super_admin && admin.role === 'super_admin'),
        platformPermissions: admin.is_super_admin && admin.role === 'super_admin'
          ? ALL_PLATFORM_PERMISSIONS
          : Object.fromEntries(
              Object.entries((assignedRole.rows[0]?.permissions || {}) as Record<string, any>).filter(
                ([key]) => key !== '*'
              )
            ),
      }
    });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to verify admin session.' });
  }
});

// Every platform data or mutation route below this line requires a live,
// database-verified super-admin session. Login and session verification stay public.
adminRouter.use(requirePlatformAdmin);
adminRouter.use(requirePlatformPermission);

adminRouter.get('/support-tickets', async (req: Request, res: Response) => {
  try {
    const values: any[] = [];
    const clauses: string[] = [];
    if (req.query.status && req.query.status !== 'all') { values.push(String(req.query.status)); clauses.push(`t.status=$${values.length}`); }
    if (req.query.agencyId) { values.push(String(req.query.agencyId)); clauses.push(`t.organization_id::text=$${values.length}`); }
    if (req.query.search) { values.push(`%${String(req.query.search).trim()}%`); clauses.push(`(t.subject ILIKE $${values.length} OR t.description ILIKE $${values.length} OR o.name ILIKE $${values.length})`); }
    const result = await pool.query(`SELECT t.id, t.organization_id, o.name as agency_name, u.full_name as created_by, t.subject, t.category,
      t.priority, t.status, t.assigned_to, assignee.full_name as assigned_support_member, t.created_at, t.updated_at,
      (SELECT COUNT(*)::int FROM platform_support_replies r WHERE r.ticket_id=t.id) as reply_count
      FROM platform_support_tickets t JOIN organizations o ON o.id=t.organization_id LEFT JOIN users u ON u.id=t.created_by
      LEFT JOIN users assignee ON assignee.id=t.assigned_to ${clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''} ORDER BY t.updated_at DESC`, values);
    return res.json({ success: true, tickets: result.rows });
  } catch (error) { console.error('Failed to list platform support tickets:', error); return res.status(500).json({ success: false, error: 'Failed to load support tickets.' }); }
});

adminRouter.get('/support-tickets/assignees', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`SELECT id,full_name,email FROM users WHERE organization_id IS NULL AND COALESCE(is_super_admin,false)=false AND status='active' AND is_active=true AND platform_role_id IS NOT NULL ORDER BY full_name`);
    return res.json({ success: true, assignees: result.rows });
  } catch (error) { console.error('Failed to list support assignees:', error); return res.status(500).json({ success: false, error: 'Failed to load support assignees.' }); }
});

adminRouter.get('/support-tickets/:id', async (req: Request, res: Response) => {
  try {
    const ticket = await pool.query(`SELECT t.*, o.name as agency_name, u.full_name as created_by, assignee.full_name as assigned_support_member
      FROM platform_support_tickets t JOIN organizations o ON o.id=t.organization_id LEFT JOIN users u ON u.id=t.created_by LEFT JOIN users assignee ON assignee.id=t.assigned_to
      WHERE t.id::text=$1`, [req.params.id]);
    if (!ticket.rows[0]) return res.status(404).json({ success: false, error: 'Support ticket not found.' });
    const replies = await pool.query('SELECT id,author_name,body,internal,created_at FROM platform_support_replies WHERE ticket_id=$1 ORDER BY created_at', [ticket.rows[0].id]);
    return res.json({ success: true, ticket: ticket.rows[0], replies: replies.rows });
  } catch (error) { console.error('Failed to read platform ticket:', error); return res.status(500).json({ success: false, error: 'Failed to load support ticket.' }); }
});

adminRouter.patch('/support-tickets/:id', async (req: Request, res: Response) => {
  const statuses = new Set(['open','in_progress','waiting_for_response','resolved','closed']);
  const priorities = new Set(['low','normal','high','urgent']);
  try {
    const result = await pool.query(`UPDATE platform_support_tickets SET
      status=COALESCE($1,status), priority=COALESCE($2,priority), assigned_to=CASE WHEN $3 THEN $4::uuid ELSE assigned_to END,
      resolution=COALESCE($5,resolution), updated_at=NOW()
      WHERE id::text=$6 RETURNING *`, [req.body.status && statuses.has(req.body.status) ? req.body.status : null,
      req.body.priority && priorities.has(req.body.priority) ? req.body.priority : null,
      Object.prototype.hasOwnProperty.call(req.body,'assignedTo'), req.body.assignedTo || null,
      req.body.resolution ?? null, req.params.id]);
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Support ticket not found.' });
    const ticket = result.rows[0];
    if (req.body.reply || req.body.internalNote) {
      const body = String(req.body.internalNote || req.body.reply).trim();
      if (body) await pool.query('INSERT INTO platform_support_replies(ticket_id,author_id,author_name,body,internal) VALUES($1,$2,$3,$4,$5)', [ticket.id, req.auth!.id, req.auth!.fullName, body, Boolean(req.body.internalNote)]);
    }
    await pool.query('INSERT INTO platform_notifications(type,title,body,organization_id,entity_type,entity_id) VALUES(\'support_ticket_update\',$1,$2,$3,\'support_ticket\',$4)', [`Support ticket ${ticket.subject} updated`, req.body.internalNote ? 'Support added an internal note.' : 'Support updated your ticket.', ticket.organization_id, String(ticket.id)]);
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'SUPPORT_TICKET_UPDATED', 'support', 'support_ticket', String(ticket.id), { status: ticket.status, priority: ticket.priority }, req, String(ticket.organization_id));
    return res.json({ success: true, ticket });
  } catch (error) { console.error('Failed to update support ticket:', error); return res.status(500).json({ success: false, error: 'Failed to update support ticket.' }); }
});

const DEFAULT_PLATFORM_MODULES = [
  'dashboard',
  'agencies',
  'roles',
  'branches',
  'panels',
  'sales_demos',
  'subscriptions',
  'payments',
  'analytics',
  'support_tickets',
  'notifications',
  'settings',
] as const;

type PlatformAction = 'view' | 'create' | 'edit' | 'delete' | 'manage';
type PermissionMatrix = Record<string, Record<PlatformAction, boolean>>;

function buildPermissionsMatrix(
  grants: Partial<Record<(typeof DEFAULT_PLATFORM_MODULES)[number], PlatformAction[]>>
): PermissionMatrix {
  const matrix: PermissionMatrix = {};
  for (const mod of DEFAULT_PLATFORM_MODULES) {
    const allowed = new Set(grants[mod] || []);
    matrix[mod] = {
      view: allowed.has('view'),
      create: allowed.has('create'),
      edit: allowed.has('edit'),
      delete: allowed.has('delete'),
      manage: allowed.has('manage'),
    };
  }
  return matrix;
}

const ALL_ACTIONS: PlatformAction[] = ['view', 'create', 'edit', 'delete', 'manage'];

const DEFAULT_PLATFORM_ROLES: Array<{
  name: string;
  description: string;
  permissions: PermissionMatrix;
}> = [
  {
    name: 'Platform Owner',
    description: 'Complete access to all platform modules and settings.',
    permissions: buildPermissionsMatrix(
      Object.fromEntries(DEFAULT_PLATFORM_MODULES.map((mod) => [mod, ALL_ACTIONS]))
    ),
  },
  {
    name: 'Sales Manager / Sales Executive',
    description: 'Manage website inquiries, leads, follow-ups and demo scheduling.',
    permissions: buildPermissionsMatrix({
      dashboard: ['view'],
      agencies: ['view', 'create'],
      sales_demos: ['view', 'create', 'edit', 'delete', 'manage'],
      subscriptions: ['view'],
      analytics: ['view'],
      notifications: ['view'],
    }),
  },
  {
    name: 'Finance Manager',
    description: 'Manage subscriptions, payments, invoices and financial reports.',
    permissions: buildPermissionsMatrix({
      dashboard: ['view'],
      agencies: ['view'],
      subscriptions: ['view', 'create', 'edit', 'manage'],
      payments: ['view', 'create', 'edit', 'delete', 'manage'],
      analytics: ['view', 'manage'],
      notifications: ['view'],
    }),
  },
  {
    name: 'Support Manager / Support Executive',
    description: 'Manage agency support tickets and customer support activities.',
    permissions: buildPermissionsMatrix({
      dashboard: ['view'],
      agencies: ['view'],
      branches: ['view'],
      panels: ['view'],
      support_tickets: ['view', 'create', 'edit', 'delete', 'manage'],
      notifications: ['view', 'create', 'manage'],
    }),
  },
  {
    name: 'Operations Manager',
    description: 'Manage agency onboarding, operational activities and platform coordination.',
    permissions: buildPermissionsMatrix({
      dashboard: ['view'],
      agencies: ['view', 'create', 'edit', 'manage'],
      branches: ['view', 'create', 'edit', 'manage'],
      panels: ['view', 'edit', 'manage'],
      subscriptions: ['view', 'edit'],
      support_tickets: ['view', 'edit'],
      notifications: ['view', 'create'],
      analytics: ['view'],
    }),
  },
];

async function ensureDefaultPlatformRoles() {
  for (const role of DEFAULT_PLATFORM_ROLES) {
    await pool.query(
      `INSERT INTO platform_roles (name, description, permissions, is_enabled)
       VALUES ($1, $2, $3::jsonb, true)
       ON CONFLICT (name) DO NOTHING`,
      [role.name, role.description, JSON.stringify(role.permissions)]
    );
  }
}

adminRouter.get('/roles', async (_req: Request, res: Response) => {
  try {
    await ensureDefaultPlatformRoles();
    const result = await pool.query(
      `SELECT r.id, r.name, r.description, r.permissions, r.is_enabled, r.created_at, r.updated_at,
        COALESCE(
          json_agg(
            json_build_object(
              'id', u.id,
              'full_name', u.full_name,
              'email', u.email,
              'status', u.status,
              'is_active', u.is_active
            ) ORDER BY u.full_name
          ) FILTER (WHERE u.id IS NOT NULL),
          '[]'::json
        ) AS users
       FROM platform_roles r
       LEFT JOIN users u ON u.platform_role_id = r.id
       GROUP BY r.id
       ORDER BY r.created_at ASC, r.name ASC`
    );
    return res.json({ success: true, roles: result.rows });
  } catch (error) {
    console.error('Failed to list platform roles:', error);
    return res.status(500).json({ success: false, error: 'Failed to load platform roles.' });
  }
});

adminRouter.post('/roles', async (req: Request, res: Response) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ success: false, error: 'Role name is required.' });
  try {
    const result = await pool.query(
      'INSERT INTO platform_roles(name, description, permissions, is_enabled) VALUES($1, $2, $3::jsonb, $4) RETURNING *',
      [
        name,
        String(req.body.description || ''),
        JSON.stringify(req.body.permissions || {}),
        req.body.isEnabled !== false,
      ]
    );
    await recordAuditLog(
      req.auth!.fullName,
      req.auth!.email,
      'PLATFORM_ROLE_CREATED',
      'roles',
      'platform_role',
      String(result.rows[0].id),
      { name },
      req
    );
    return res.status(201).json({ success: true, role: result.rows[0] });
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(409).json({ success: false, error: 'A platform role with that name already exists.' });
    }
    console.error('Failed to create platform role:', error);
    return res.status(500).json({ success: false, error: 'Failed to create platform role.' });
  }
});

adminRouter.put('/roles/:id', async (req: Request, res: Response) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ success: false, error: 'Role name is required.' });
  try {
    const result = await pool.query(
      'UPDATE platform_roles SET name=$1, description=$2, permissions=$3::jsonb, is_enabled=$4, updated_at=NOW() WHERE id::text=$5 RETURNING *',
      [
        name,
        String(req.body.description || ''),
        JSON.stringify(req.body.permissions || {}),
        req.body.isEnabled !== false,
        req.params.id,
      ]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, error: 'Platform role not found.' });
    }
    await recordAuditLog(
      req.auth!.fullName,
      req.auth!.email,
      'PLATFORM_ROLE_UPDATED',
      'roles',
      'platform_role',
      String(result.rows[0].id),
      { name, isEnabled: req.body.isEnabled !== false },
      req
    );
    return res.json({ success: true, role: result.rows[0] });
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(409).json({ success: false, error: 'A platform role with that name already exists.' });
    }
    console.error('Failed to update platform role:', error);
    return res.status(500).json({ success: false, error: 'Failed to update platform role.' });
  }
});

adminRouter.patch('/roles/:id/status', async (req: Request, res: Response) => {
  const isEnabled = Boolean(req.body.isEnabled);
  try {
    const result = await pool.query(
      'UPDATE platform_roles SET is_enabled=$1, updated_at=NOW() WHERE id::text=$2 RETURNING *',
      [isEnabled, req.params.id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, error: 'Platform role not found.' });
    }
    await recordAuditLog(
      req.auth!.fullName,
      req.auth!.email,
      'PLATFORM_ROLE_STATUS_UPDATED',
      'roles',
      'platform_role',
      String(result.rows[0].id),
      { isEnabled },
      req
    );
    return res.json({ success: true, role: result.rows[0] });
  } catch (error) {
    console.error('Failed to toggle platform role status:', error);
    return res.status(500).json({ success: false, error: 'Failed to update role status.' });
  }
});

adminRouter.get('/platform-users', async (_req: Request,res: Response) => {
  try { const result=await pool.query(`SELECT u.id,u.full_name,u.email,u.status,u.is_active,u.created_at,r.id as role_id,r.name as role_name FROM users u LEFT JOIN platform_roles r ON r.id=u.platform_role_id WHERE u.organization_id IS NULL AND COALESCE(u.is_super_admin,false)=false ORDER BY u.full_name`); return res.json({success:true,users:result.rows}); }
  catch(error){console.error('Failed to list platform users:',error);return res.status(500).json({success:false,error:'Failed to load platform users.'});}
});

adminRouter.post('/platform-users', async (req: Request,res: Response) => {
  const fullName=String(req.body.fullName||'').trim(), email=String(req.body.email||'').trim().toLowerCase(), roleId=String(req.body.roleId||'');
  if(!fullName||!/^\S+@\S+\.\S+$/.test(email)||!roleId)return res.status(400).json({success:false,error:'Name, valid email, and platform role are required.'});
  const client=await pool.connect();
  try { await client.query('BEGIN'); const role=await client.query('SELECT name FROM platform_roles WHERE id::text=$1 AND is_enabled=true',[roleId]); if(!role.rows[0]){await client.query('ROLLBACK');return res.status(404).json({success:false,error:'Enabled platform role not found.'});} const exists=await client.query('SELECT 1 FROM users WHERE LOWER(email)=LOWER($1)',[email]); if(exists.rows.length){await client.query('ROLLBACK');return res.status(409).json({success:false,error:'An account with this email already exists.'});}
    const temp=crypto.randomBytes(32).toString('base64url'); const user=await client.query(`INSERT INTO users(organization_id,email,password_hash,full_name,role,title,department,status,is_active,is_super_admin,module_access,platform_role_id,must_change_password)
      VALUES(NULL,$1,$2,$3,'platform_staff',$4,'Platform Operations','pending_approval',false,false,ARRAY[]::text[],$5,true) RETURNING id,email,full_name,role`,[email,hashPassword(temp),fullName,role.rows[0].name,roleId]);
    const invitation=await createInvitationRecord(client,{organizationId:null,userId:String(user.rows[0].id),email,invitedById:req.auth!.id,invitationType:'platform_user'}); await client.query('COMMIT'); let invitationSent=false; try{await sendInvitationEmail({email,name:fullName,agencyName:'CareOrbit Platform',token:invitation.token});invitationSent=true;}catch(error){console.error('Platform-user invitation email failed:',error);} await recordAuditLog(req.auth!.fullName,req.auth!.email,'PLATFORM_USER_INVITED','roles','user',String(user.rows[0].id),{role:role.rows[0].name,invitationSent},req); return res.status(201).json({success:true,user:user.rows[0],invitationSent});
  }catch(error){try{await client.query('ROLLBACK');}catch{}console.error('Failed to invite platform user:',error);return res.status(500).json({success:false,error:'Could not invite platform user.'});}finally{client.release();}
});

adminRouter.patch('/platform-users/:id/role', async (req: Request,res: Response) => {
  try {
    const roleId = req.body.roleId ? String(req.body.roleId) : null;
    if (roleId) {
      const role = await pool.query('SELECT id FROM platform_roles WHERE id::text=$1 AND is_enabled=true', [roleId]);
      if (!role.rows[0]) return res.status(404).json({ success: false, error: 'Enabled platform role not found.' });
    }
    const result = await pool.query(`UPDATE users SET platform_role_id=$1::uuid, role='platform_staff', updated_at=NOW() WHERE id::text=$2 AND organization_id IS NULL AND COALESCE(is_super_admin,false)=false RETURNING id,email,full_name,platform_role_id`,[roleId,req.params.id]);
    if(!result.rows[0])return res.status(404).json({success:false,error:'Platform user not found.'});
    return res.json({success:true,user:result.rows[0]});
  }
  catch(error){console.error('Failed to change platform user role:',error);return res.status(500).json({success:false,error:'Failed to update platform user role.'});}
});

adminRouter.post('/platform-users/:id/invitation/resend', async (req: Request, res: Response) => {
  try {
    const found = await pool.query(`
      SELECT u.id, u.email, u.full_name, r.name AS role_name
      FROM users u JOIN platform_roles r ON r.id = u.platform_role_id AND r.is_enabled = true
      WHERE u.id::text = $1 AND u.organization_id IS NULL AND COALESCE(u.is_super_admin, false) = false
        AND u.status = 'pending_approval' AND u.is_active = false
      LIMIT 1
    `, [req.params.id]);
    if (!found.rows[0]) return res.status(404).json({ success: false, error: 'Pending platform user with an enabled role was not found.' });
    const user = found.rows[0];
    const invitation = await createInvitationRecord(pool, {
      organizationId: null,
      userId: String(user.id),
      email: user.email,
      invitedById: req.auth!.id,
      invitationType: 'platform_user',
    });
    await sendInvitationEmail({ email: user.email, name: user.full_name, agencyName: 'CareOrbit Platform', token: invitation.token });
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'PLATFORM_USER_INVITATION_RESENT', 'roles', 'user', String(user.id), { role: user.role_name }, req);
    return res.json({ success: true, invitationSent: true });
  } catch (error) {
    console.error('Failed to resend platform user invitation:', error);
    return res.status(503).json({ success: false, invitationSent: false, error: error instanceof Error ? error.message : 'Could not resend platform user invitation.' });
  }
});

adminRouter.get('/inquiries', async (req: Request, res: Response) => {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const startDate = String(req.query.startDate || '').trim();
    const endDate = String(req.query.endDate || '').trim();

    const params: any[] = [];
    const where: string[] = [];
    if (search) {
      params.push(`%${search}%`);
      where.push(
        `(i.first_name || ' ' || i.last_name ILIKE $${params.length} OR i.company_name ILIKE $${params.length} OR i.email ILIKE $${params.length} OR i.phone ILIKE $${params.length} OR i.country ILIKE $${params.length} OR i.id::text ILIKE $${params.length})`
      );
    }
    if (status && status !== 'all') {
      params.push(status);
      where.push(`i.status = $${params.length}`);
    }
    if (startDate && Number.isFinite(Date.parse(startDate))) {
      params.push(startDate);
      where.push(`i.created_at::date >= $${params.length}::date`);
    }
    if (endDate && Number.isFinite(Date.parse(endDate))) {
      params.push(endDate);
      where.push(`i.created_at::date <= $${params.length}::date`);
    }

    const result = await pool.query(
      `SELECT i.*,
              u.full_name AS assigned_sales_executive,
              latest_demo.id AS next_demo_id,
              latest_demo.scheduled_at AS next_demo_at,
              latest_demo.status AS next_demo_status,
              latest_demo.meeting_link AS next_demo_link,
              COALESCE(dc.cnt, 0)::int AS demos_count
       FROM platform_inquiries i
       LEFT JOIN users u ON u.id = i.assigned_to
       LEFT JOIN LATERAL (
         SELECT d.id, d.scheduled_at, d.status, d.meeting_link
         FROM platform_demos d
         WHERE d.inquiry_id = i.id
         ORDER BY d.scheduled_at DESC
         LIMIT 1
       ) latest_demo ON true
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS cnt FROM platform_demos d WHERE d.inquiry_id = i.id
       ) dc ON true
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY i.created_at DESC`,
      params
    );
    return res.json({ success: true, inquiries: result.rows });
  } catch (error) {
    console.error('Failed to list website inquiries:', error);
    return res.status(500).json({ success: false, error: 'Failed to load inquiries.' });
  }
});

adminRouter.patch('/inquiries/:id', async (req: Request, res: Response) => {
  const statuses = new Set([
    'new',
    'contacted',
    'demo_scheduled',
    'demo_completed',
    'follow_up_required',
    'converted',
    'lost',
  ]);
  try {
    const result = await pool.query(
      `UPDATE platform_inquiries
       SET first_name = COALESCE($1, first_name),
           last_name = COALESCE($2, last_name),
           email = COALESCE($3, email),
           phone = COALESCE($4, phone),
           country = COALESCE($5, country),
           state = COALESCE($6, state),
           company_name = COALESCE($7, company_name),
           job_title = COALESCE($8, job_title),
           assigned_to = CASE WHEN $9 THEN $10::uuid ELSE assigned_to END,
           status = COALESCE($11, status),
           updated_at = NOW()
       WHERE id::text = $12
       RETURNING *`,
      [
        req.body.firstName || null,
        req.body.lastName || null,
        req.body.email || null,
        req.body.phone || null,
        req.body.country || null,
        req.body.state || null,
        req.body.companyName || null,
        req.body.jobTitle ?? null,
        Object.hasOwn(req.body, 'assignedTo'),
        req.body.assignedTo || null,
        statuses.has(req.body.status) ? req.body.status : null,
        req.params.id,
      ]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Inquiry not found.' });
    return res.json({ success: true, inquiry: result.rows[0] });
  } catch (error) {
    console.error('Failed to update inquiry:', error);
    return res.status(500).json({ success: false, error: 'Failed to update inquiry.' });
  }
});

adminRouter.post('/inquiries/:id/followups', async (req: Request, res: Response) => {
  const note = String(req.body.note || '').trim();
  if (!note) return res.status(400).json({ success: false, error: 'Follow-up note is required.' });
  try {
    const result = await pool.query(
      'INSERT INTO platform_inquiry_followups(inquiry_id, author_id, note) SELECT id, $2, $3 FROM platform_inquiries WHERE id::text = $1 RETURNING *',
      [req.params.id, req.auth!.id, note]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Inquiry not found.' });
    return res.status(201).json({ success: true, followup: result.rows[0] });
  } catch (error) {
    console.error('Failed to save inquiry follow-up:', error);
    return res.status(500).json({ success: false, error: 'Failed to save follow-up.' });
  }
});

adminRouter.get('/inquiries/:id/history', async (req: Request, res: Response) => {
  try {
    const [notes, demos] = await Promise.all([
      pool.query(
        'SELECT f.*, u.full_name AS author FROM platform_inquiry_followups f LEFT JOIN users u ON u.id = f.author_id WHERE inquiry_id = (SELECT id FROM platform_inquiries WHERE id::text = $1) ORDER BY f.created_at DESC',
        [req.params.id]
      ),
      pool.query(
        'SELECT d.*, u.full_name AS assigned_name FROM platform_demos d LEFT JOIN users u ON u.id = d.assigned_to WHERE inquiry_id = (SELECT id FROM platform_inquiries WHERE id::text = $1) ORDER BY scheduled_at DESC',
        [req.params.id]
      ),
    ]);
    return res.json({ success: true, followups: notes.rows, demos: demos.rows });
  } catch (error) {
    console.error('Failed to load inquiry history:', error);
    return res.status(500).json({ success: false, error: 'Failed to load inquiry history.' });
  }
});

adminRouter.post('/inquiries/:id/demos', async (req: Request, res: Response) => {
  const scheduledAt = String(req.body.scheduledAt || '');
  if (!Number.isFinite(Date.parse(scheduledAt))) {
    return res.status(400).json({ success: false, error: 'A valid demo date and time are required.' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO platform_demos(inquiry_id, scheduled_at, assigned_to, meeting_link, status, notes)
       SELECT id, $2, $3::uuid, $4, $5, $6 FROM platform_inquiries WHERE id::text = $1 RETURNING *`,
      [
        req.params.id,
        scheduledAt,
        req.body.assignedTo || null,
        req.body.meetingLink || null,
        req.body.status || 'scheduled',
        req.body.notes || null,
      ]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Inquiry not found.' });
    await pool.query("UPDATE platform_inquiries SET status = 'demo_scheduled', updated_at = NOW() WHERE id = $1", [
      result.rows[0].inquiry_id,
    ]);
    await pool.query(
      "INSERT INTO platform_notifications(type, title, body, entity_type, entity_id) VALUES('demo_scheduled', 'Demo scheduled', 'A website inquiry demo was scheduled.', 'inquiry', $1)",
      [req.params.id]
    );
    const inquiry = await pool.query(
      'SELECT email, first_name, last_name, company_name FROM platform_inquiries WHERE id = $1',
      [result.rows[0].inquiry_id]
    );
    const recipient = inquiry.rows[0];
    if (recipient?.email) {
      try {
        await sendDemoScheduledEmail({
          email: recipient.email,
          name: `${recipient.first_name} ${recipient.last_name}`.trim(),
          companyName: recipient.company_name,
          scheduledAt,
          timeZone: req.body.timeZone ? String(req.body.timeZone) : null,
          scheduledAtDisplay: req.body.scheduledAtDisplay ? String(req.body.scheduledAtDisplay) : null,
          meetingLink: result.rows[0].meeting_link,
          notes: result.rows[0].notes,
        });
      } catch (emailError) {
        console.error('Demo was scheduled, but its confirmation email failed:', emailError);
        return res.status(502).json({ success: false, error: 'Demo was scheduled, but the confirmation email could not be sent. Check email configuration and try again.' });
      }
    }
    return res.status(201).json({ success: true, demo: result.rows[0] });
  } catch (error) {
    console.error('Failed to schedule demo:', error);
    return res.status(500).json({ success: false, error: 'Failed to schedule demo.' });
  }
});

adminRouter.patch('/demos/:demoId', async (req: Request, res: Response) => {
  const validStatuses = new Set(['scheduled', 'rescheduled', 'completed', 'cancelled', 'no_show']);
  try {
    const scheduledAt = req.body.scheduledAt ? String(req.body.scheduledAt) : null;
    if (scheduledAt && !Number.isFinite(Date.parse(scheduledAt))) {
      return res.status(400).json({ success: false, error: 'Invalid demo date/time.' });
    }
    const status = req.body.status && validStatuses.has(req.body.status) ? String(req.body.status) : null;
    const result = await pool.query(
      `UPDATE platform_demos
       SET scheduled_at = COALESCE($1::timestamptz, scheduled_at),
           assigned_to = CASE WHEN $2 THEN $3::uuid ELSE assigned_to END,
           meeting_link = CASE WHEN $4 THEN $5 ELSE meeting_link END,
           status = COALESCE($6, status),
           notes = CASE WHEN $7 THEN $8 ELSE notes END
       WHERE id::text = $9
       RETURNING *`,
      [
        scheduledAt,
        Object.hasOwn(req.body, 'assignedTo'),
        req.body.assignedTo || null,
        Object.hasOwn(req.body, 'meetingLink'),
        req.body.meetingLink || null,
        status,
        Object.hasOwn(req.body, 'notes'),
        req.body.notes || null,
        req.params.demoId,
      ]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Demo not found.' });
    const demo = result.rows[0];
    if (status === 'completed') {
      await pool.query("UPDATE platform_inquiries SET status = 'demo_completed', updated_at = NOW() WHERE id = $1", [
        demo.inquiry_id,
      ]);
    } else if (status === 'rescheduled' || scheduledAt) {
      await pool.query("UPDATE platform_inquiries SET status = 'demo_scheduled', updated_at = NOW() WHERE id = $1", [
        demo.inquiry_id,
      ]);
    }
    return res.json({ success: true, demo });
  } catch (error) {
    console.error('Failed to update demo:', error);
    return res.status(500).json({ success: false, error: 'Failed to update demo.' });
  }
});

adminRouter.post('/inquiries/:id/convert', async (req: Request, res: Response) => {
  const name = String(req.body.name || '').trim();
  const displayName = String(req.body.displayName || name).trim();
  const legalName = String(req.body.legalName || name).trim();
  const code = String(req.body.code || '').trim().toUpperCase();
  const adminName = String(req.body.adminName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const panelAccess: string[] = Array.isArray(req.body.panelAccess)
    ? Array.from(new Set((req.body.panelAccess as unknown[]).map(String).filter((p) => ['central', 'home_health', 'home_care'].includes(p))))
    : ['central', 'home_health'];

  if (!name || !code || !adminName || !email || !/^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(code) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({
      success: false,
      error: 'Provide valid agency name, agency code (letters/numbers/hyphens), admin name, and email.',
    });
  }

  const client = await pool.connect();
  try {
    await ensureAgencyColumns();
    await client.query('BEGIN');
    const inqRes = await client.query('SELECT * FROM platform_inquiries WHERE id::text = $1 FOR UPDATE', [req.params.id]);
    if (!inqRes.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Inquiry not found.' });
    }
    if (inqRes.rows[0].status === 'converted') {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: 'This inquiry has already been converted into an agency.' });
    }

    const existing = await client.query(
      'SELECT 1 FROM organizations WHERE LOWER(code) = LOWER($1) UNION ALL SELECT 1 FROM users WHERE LOWER(email) = $2 LIMIT 1',
      [code, email]
    );
    if (existing.rows.length) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        error: 'An agency with that code or a user with that email already exists.',
      });
    }

    const agency = await insertAgencyOrganization(client, {
      name, displayName, legalName, code,
      ownerName: String(req.body.ownerName || adminName).trim(),
      officialEmail: email,
      phone: req.body.phone ? String(req.body.phone).trim() : inqRes.rows[0].phone,
      country: req.body.country ? String(req.body.country).trim() : inqRes.rows[0].country,
      state: req.body.state ? String(req.body.state).trim() : inqRes.rows[0].state,
      city: req.body.city ? String(req.body.city).trim() : null,
      address: req.body.address ? String(req.body.address).trim() : null,
      agencyType: req.body.agencyType ? String(req.body.agencyType).trim() : 'Home Health Agency',
      panelAccess,
      status: 'active',
      agencyStatus: 'active',
      isActive: true,
    });

    const tempPassword = crypto.randomBytes(32).toString('base64url');
    const userRes = await client.query(
      `INSERT INTO users
        (organization_id, email, password_hash, full_name, role, title, department, status, is_active, is_super_admin, module_access, must_change_password)
       VALUES ($1, $2, $3, $4, 'admin', 'Agency Administrator', 'Administration', 'pending_approval', false, false, $5::text[], true)
       RETURNING id, email, full_name`,
      [agency.id, email, hashPassword(tempPassword), adminName, panelAccess]
    );
    const adminUser = userRes.rows[0];

    if (req.body.subscriptionPlanId) {
      await client.query(
        `INSERT INTO platform_subscriptions (organization_id, plan_id, status, starts_at, ends_at)
         VALUES ($1, $2::uuid, 'active', COALESCE($3::date, CURRENT_DATE), $4::date)`,
        [
          agency.id,
          String(req.body.subscriptionPlanId),
          req.body.subscriptionStartDate || null,
          req.body.subscriptionEndDate || null,
        ]
      );
    }

    const invitation = await createInvitationRecord(client, {
      organizationId: String(agency.id),
      userId: String(adminUser.id),
      email,
      invitedById: req.auth!.id,
      invitationType: 'agency_admin',
    });

    await client.query(
      `UPDATE platform_inquiries
       SET status = 'converted',
           details = COALESCE(details, '{}'::jsonb) || jsonb_build_object('converted_agency_id', $2::text, 'converted_at', NOW()::text),
           updated_at = NOW()
       WHERE id = $1`,
      [inqRes.rows[0].id, String(agency.id)]
    );

    await client.query('COMMIT');

    let invitationSent = false;
    try {
      await sendInvitationEmail({
        email,
        name: adminName,
        agencyName: displayName,
        token: invitation.token,
      });
      invitationSent = true;
    } catch (mailErr) {
      console.error('Converted agency admin invitation email failed:', mailErr);
    }

    await recordAuditLog(
      req.auth!.fullName,
      req.auth!.email,
      'INQUIRY_CONVERTED_TO_AGENCY',
      'sales',
      'organization',
      String(agency.id),
      { inquiryId: req.params.id, code, invitationSent },
      req,
      String(agency.id)
    );

    return res.status(201).json({
      success: true,
      agency,
      adminUser,
      invitationSent,
    });
  } catch (error: any) {
    try {
      await client.query('ROLLBACK');
    } catch {}
    console.error('Failed to convert inquiry to agency:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to convert inquiry into agency.',
    });
  } finally {
    client.release();
  }
});

adminRouter.get('/plans', async (_req: Request, res: Response) => {
  try {
    const rows = await pool.query(`
      SELECT p.*,
             COALESCE(sc.cnt, 0)::int AS active_subscribers
      FROM platform_subscription_plans p
      LEFT JOIN LATERAL (
        SELECT COUNT(*)::int AS cnt
        FROM platform_subscriptions s
        WHERE s.plan_id = p.id AND s.status IN ('active', 'trial', 'expiring_soon')
      ) sc ON true
      ORDER BY p.created_at DESC
    `);
    return res.json({ success: true, plans: rows.rows });
  } catch (error) {
    console.error('Failed to list plans:', error);
    return res.status(500).json({ success: false, error: 'Failed to load subscription plans.' });
  }
});

adminRouter.post('/plans', async (req: Request, res: Response) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ success: false, error: 'Plan name is required.' });
  try {
    const result = await pool.query(
      `INSERT INTO platform_subscription_plans(name, description, monthly_price, annual_price, currency, panels, max_users, max_branches, storage_limit_gb, features, trial_days, status)
       VALUES($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10::jsonb, $11, $12) RETURNING *`,
      [
        name,
        req.body.description || '',
        Number(req.body.monthlyPrice || 0),
        Number(req.body.annualPrice || 0),
        req.body.currency || 'USD',
        JSON.stringify(req.body.panels || []),
        req.body.maxUsers ? Number(req.body.maxUsers) : null,
        req.body.maxBranches ? Number(req.body.maxBranches) : null,
        req.body.storageLimitGb ? Number(req.body.storageLimitGb) : null,
        JSON.stringify(req.body.features || []),
        Number(req.body.trialDays || 0),
        req.body.status || 'active',
      ]
    );
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'SUBSCRIPTION_PLAN_CREATED', 'subscriptions', 'plan', String(result.rows[0].id), { name }, req);
    return res.status(201).json({ success: true, plan: result.rows[0] });
  } catch (error: any) {
    if (error?.code === '23505') return res.status(409).json({ success: false, error: 'A plan with that name already exists.' });
    console.error('Failed to create plan:', error);
    return res.status(500).json({ success: false, error: 'Failed to create subscription plan.' });
  }
});

adminRouter.put('/plans/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `UPDATE platform_subscription_plans
       SET name=$1, description=$2, monthly_price=$3, annual_price=$4, currency=$5, panels=$6::jsonb,
           max_users=$7, max_branches=$8, storage_limit_gb=$9, features=$10::jsonb, trial_days=$11, status=$12, updated_at=NOW()
       WHERE id::text=$13 RETURNING *`,
      [
        String(req.body.name || '').trim(),
        req.body.description || '',
        Number(req.body.monthlyPrice || 0),
        Number(req.body.annualPrice || 0),
        req.body.currency || 'USD',
        JSON.stringify(req.body.panels || []),
        req.body.maxUsers ? Number(req.body.maxUsers) : null,
        req.body.maxBranches ? Number(req.body.maxBranches) : null,
        req.body.storageLimitGb ? Number(req.body.storageLimitGb) : null,
        JSON.stringify(req.body.features || []),
        Number(req.body.trialDays || 0),
        req.body.status || 'active',
        req.params.id,
      ]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Plan not found.' });
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'SUBSCRIPTION_PLAN_UPDATED', 'subscriptions', 'plan', req.params.id, { name: result.rows[0].name }, req);
    return res.json({ success: true, plan: result.rows[0] });
  } catch (error) {
    console.error('Failed to update plan:', error);
    return res.status(500).json({ success: false, error: 'Failed to update subscription plan.' });
  }
});

adminRouter.patch('/plans/:id/status', async (req: Request, res: Response) => {
  const status = String(req.body.status || '').toLowerCase();
  if (!['active', 'inactive', 'archived'].includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid plan status.' });
  }
  try {
    const result = await pool.query(
      `UPDATE platform_subscription_plans
       SET status = $1,
           archived_at = CASE WHEN $1 = 'archived' THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id::text = $2
       RETURNING *`,
      [status, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Plan not found.' });
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'SUBSCRIPTION_PLAN_STATUS_UPDATED', 'subscriptions', 'plan', req.params.id, { status }, req);
    return res.json({ success: true, plan: result.rows[0] });
  } catch (error) {
    console.error('Failed to update plan status:', error);
    return res.status(500).json({ success: false, error: 'Failed to update plan status.' });
  }
});

adminRouter.post('/plans/:id/archive', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      "UPDATE platform_subscription_plans SET status='archived', archived_at=NOW(), updated_at=NOW() WHERE id::text=$1 RETURNING *",
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Plan not found.' });
    return res.json({ success: true, plan: result.rows[0] });
  } catch (error) {
    console.error('Failed to archive plan:', error);
    return res.status(500).json({ success: false, error: 'Failed to archive plan.' });
  }
});

adminRouter.get('/subscriptions', async (_req: Request, res: Response) => {
  try {
    const rows = await pool.query(`
      SELECT s.*,
             o.name AS agency_name,
             o.code AS agency_code,
             p.name AS plan_name,
             p.monthly_price,
             p.annual_price,
             p.currency,
             p.panels AS plan_panels,
             CASE
               WHEN s.status IN ('cancelled', 'suspended', 'expired') THEN s.status
               WHEN s.ends_at IS NOT NULL AND s.ends_at < CURRENT_DATE THEN 'expired'
               WHEN s.ends_at IS NOT NULL AND s.ends_at <= CURRENT_DATE + INTERVAL '14 days' THEN 'expiring_soon'
               ELSE s.status
             END AS effective_status
      FROM platform_subscriptions s
      JOIN organizations o ON o.id = s.organization_id
      LEFT JOIN platform_subscription_plans p ON p.id = s.plan_id
      ORDER BY s.created_at DESC
    `);
    return res.json({ success: true, subscriptions: rows.rows });
  } catch (error) {
    console.error('Failed to list subscriptions:', error);
    return res.status(500).json({ success: false, error: 'Failed to load subscriptions.' });
  }
});

adminRouter.get('/agencies/:id/subscriptions/history', async (req: Request, res: Response) => {
  try {
    const rows = await pool.query(
      `SELECT s.*, p.name AS plan_name, p.monthly_price, p.annual_price, p.currency
       FROM platform_subscriptions s
       LEFT JOIN platform_subscription_plans p ON p.id = s.plan_id
       WHERE s.organization_id::text = $1
       ORDER BY s.created_at DESC`,
      [req.params.id]
    );
    return res.json({ success: true, history: rows.rows });
  } catch (error) {
    console.error('Failed to load subscription history:', error);
    return res.status(500).json({ success: false, error: 'Failed to load subscription history.' });
  }
});

adminRouter.post('/agencies/:id/subscriptions', async (req: Request, res: Response) => {
  const planId = String(req.body.planId || '');
  try {
    const plan = await pool.query("SELECT id, name FROM platform_subscription_plans WHERE id::text=$1 AND status='active'", [planId]);
    if (!plan.rows[0]) return res.status(404).json({ success: false, error: 'Active subscription plan not found.' });
    const result = await pool.query(
      `INSERT INTO platform_subscriptions(organization_id, plan_id, status, starts_at, ends_at)
       VALUES($1, $2, $3, $4::date, $5::date) RETURNING *`,
      [req.params.id, planId, req.body.status || 'active', req.body.startsAt || null, req.body.endsAt || null]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Agency not found.' });
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'SUBSCRIPTION_ASSIGNED', 'subscriptions', 'subscription', String(result.rows[0].id), { plan: plan.rows[0].name }, req, req.params.id);
    return res.status(201).json({ success: true, subscription: result.rows[0] });
  } catch (error) {
    console.error('Failed to assign subscription:', error);
    return res.status(500).json({ success: false, error: 'Failed to assign subscription.' });
  }
});

adminRouter.patch('/subscriptions/:id', async (req: Request, res: Response) => {
  const statuses = new Set(['trial', 'active', 'expiring_soon', 'expired', 'cancelled', 'suspended']);
  try {
    const result = await pool.query(
      `UPDATE platform_subscriptions
       SET plan_id = COALESCE($1::uuid, plan_id),
           status = COALESCE($2, status),
           starts_at = COALESCE($3::date, starts_at),
           ends_at = COALESCE($4::date, ends_at),
           cancelled_at = CASE WHEN $2 = 'cancelled' THEN NOW() ELSE cancelled_at END,
           updated_at = NOW()
       WHERE id::text = $5
       RETURNING *`,
      [
        req.body.planId || null,
        statuses.has(req.body.status) ? req.body.status : null,
        req.body.startsAt || null,
        req.body.endsAt || null,
        req.params.id,
      ]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Subscription not found.' });
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'SUBSCRIPTION_UPDATED', 'subscriptions', 'subscription', req.params.id, { status: req.body.status, planId: req.body.planId }, req, String(result.rows[0].organization_id));
    return res.json({ success: true, subscription: result.rows[0] });
  } catch (error) {
    console.error('Failed to update subscription:', error);
    return res.status(500).json({ success: false, error: 'Failed to update subscription.' });
  }
});

adminRouter.get('/payments', async (req: Request, res: Response) => {
  try {
    const search = String(req.query.search || '').trim();
    const agencyId = String(req.query.agencyId || '').trim();
    const status = String(req.query.status || '').trim();
    const startDate = String(req.query.startDate || '').trim();
    const endDate = String(req.query.endDate || '').trim();

    const params: any[] = [];
    const where: string[] = [];
    if (search) {
      params.push(`%${search}%`);
      where.push(`(pay.transaction_id ILIKE $${params.length} OR o.name ILIKE $${params.length} OR COALESCE(p.name, '') ILIKE $${params.length})`);
    }
    if (agencyId && agencyId !== 'all') {
      params.push(agencyId);
      where.push(`pay.organization_id::text = $${params.length}`);
    }
    if (status && status !== 'all') {
      params.push(status);
      where.push(`pay.status = $${params.length}`);
    }
    if (startDate && Number.isFinite(Date.parse(startDate))) {
      params.push(startDate);
      where.push(`COALESCE(pay.paid_at, pay.created_at)::date >= $${params.length}::date`);
    }
    if (endDate && Number.isFinite(Date.parse(endDate))) {
      params.push(endDate);
      where.push(`COALESCE(pay.paid_at, pay.created_at)::date <= $${params.length}::date`);
    }

    const rows = await pool.query(
      `SELECT pay.*,
              o.name AS agency_name,
              o.code AS agency_code,
              p.name AS plan_name,
              s.starts_at AS subscription_starts_at,
              s.ends_at AS subscription_ends_at
       FROM platform_payments pay
       JOIN organizations o ON o.id = pay.organization_id
       LEFT JOIN platform_subscriptions s ON s.id = pay.subscription_id
       LEFT JOIN platform_subscription_plans p ON p.id = s.plan_id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY COALESCE(pay.paid_at, pay.created_at) DESC`,
      params
    );
    return res.json({ success: true, payments: rows.rows });
  } catch (error) {
    console.error('Failed to list payments:', error);
    return res.status(500).json({ success: false, error: 'Failed to load payments.' });
  }
});

adminRouter.get('/agencies/:id/payments', async (req: Request, res: Response) => {
  try {
    const rows = await pool.query(
      `SELECT pay.*, o.name AS agency_name, p.name AS plan_name
       FROM platform_payments pay
       JOIN organizations o ON o.id = pay.organization_id
       LEFT JOIN platform_subscriptions s ON s.id = pay.subscription_id
       LEFT JOIN platform_subscription_plans p ON p.id = s.plan_id
       WHERE pay.organization_id::text = $1
       ORDER BY COALESCE(pay.paid_at, pay.created_at) DESC`,
      [req.params.id]
    );
    return res.json({ success: true, payments: rows.rows });
  } catch (error) {
    console.error('Failed to load agency payment history:', error);
    return res.status(500).json({ success: false, error: 'Failed to load payment history.' });
  }
});

adminRouter.post('/payments', async (req: Request, res: Response) => {
  const transactionId = String(req.body.transactionId || '').trim();
  const organizationId = String(req.body.organizationId || '').trim();
  const amount = Number(req.body.amount);
  const validStatuses = new Set(['paid', 'pending', 'failed', 'refunded']);
  const status = validStatuses.has(req.body.status) ? String(req.body.status) : 'pending';

  if (!transactionId || !organizationId || !Number.isFinite(amount) || amount < 0) {
    return res.status(400).json({
      success: false,
      error: 'Agency, transaction ID, and a valid amount are required.',
    });
  }
  try {
    const details = {
      ...(req.body.details && typeof req.body.details === 'object' ? req.body.details : {}),
      invoiceNumber:
        req.body.details?.invoiceNumber ||
        `INV-${new Date().getFullYear()}-${transactionId.slice(-6).toUpperCase()}`,
    };
    const result = await pool.query(
      `INSERT INTO platform_payments(organization_id, subscription_id, transaction_id, amount, currency, status, paid_at, details)
       VALUES($1, $2::uuid, $3, $4, $5, $6, CASE WHEN $6 = 'paid' THEN COALESCE($7::timestamptz, NOW()) ELSE NULL END, $8::jsonb)
       RETURNING *`,
      [
        organizationId,
        req.body.subscriptionId || null,
        transactionId,
        amount,
        req.body.currency || 'USD',
        status,
        req.body.paidAt || null,
        JSON.stringify(details),
      ]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Agency not found.' });
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'PAYMENT_RECORDED', 'payments', 'payment', String(result.rows[0].id), { transactionId, amount, status }, req, organizationId);
    return res.status(201).json({ success: true, payment: result.rows[0] });
  } catch (error: any) {
    if (error?.code === '23505') return res.status(409).json({ success: false, error: 'A payment with that Transaction ID already exists.' });
    console.error('Failed to record payment:', error);
    return res.status(500).json({ success: false, error: 'Failed to record payment.' });
  }
});

adminRouter.patch('/payments/:id/status', async (req: Request, res: Response) => {
  const validStatuses = new Set(['paid', 'pending', 'failed', 'refunded']);
  const status = String(req.body.status || '').toLowerCase();
  if (!validStatuses.has(status)) {
    return res.status(400).json({ success: false, error: 'Invalid payment status.' });
  }
  try {
    const result = await pool.query(
      `UPDATE platform_payments
       SET status = $1,
           paid_at = CASE WHEN $1 = 'paid' THEN COALESCE(paid_at, NOW()) ELSE paid_at END,
           details = COALESCE(details, '{}'::jsonb) || $2::jsonb
       WHERE id::text = $3
       RETURNING *`,
      [status, JSON.stringify(req.body.details || {}), req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Payment not found.' });
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'PAYMENT_STATUS_UPDATED', 'payments', 'payment', req.params.id, { status }, req, String(result.rows[0].organization_id));
    return res.json({ success: true, payment: result.rows[0] });
  } catch (error) {
    console.error('Failed to update payment status:', error);
    return res.status(500).json({ success: false, error: 'Failed to update payment status.' });
  }
});

adminRouter.get('/analytics/reports', async (req: Request, res: Response) => {
  try {
    const startDate = String(req.query.startDate || '').trim();
    const endDate = String(req.query.endDate || '').trim();
    const agencyId = String(req.query.agencyId || '').trim();
    const planId = String(req.query.planId || '').trim();

    const hasStart = Boolean(startDate && Number.isFinite(Date.parse(startDate)));
    const hasEnd = Boolean(endDate && Number.isFinite(Date.parse(endDate)));
    const hasAgency = Boolean(agencyId && agencyId !== 'all');
    const hasPlan = Boolean(planId && planId !== 'all');

    const orgWhere: string[] = [];
    const orgParams: any[] = [];
    if (hasAgency) {
      orgParams.push(agencyId);
      orgWhere.push(`o.id::text = $${orgParams.length}`);
    }
    if (hasStart) {
      orgParams.push(startDate);
      orgWhere.push(`o.created_at::date >= $${orgParams.length}::date`);
    }
    if (hasEnd) {
      orgParams.push(endDate);
      orgWhere.push(`o.created_at::date <= $${orgParams.length}::date`);
    }

    const subWhere: string[] = [];
    const subParams: any[] = [];
    if (hasAgency) {
      subParams.push(agencyId);
      subWhere.push(`s.organization_id::text = $${subParams.length}`);
    }
    if (hasPlan) {
      subParams.push(planId);
      subWhere.push(`s.plan_id::text = $${subParams.length}`);
    }
    if (hasStart) {
      subParams.push(startDate);
      subWhere.push(`s.created_at::date >= $${subParams.length}::date`);
    }
    if (hasEnd) {
      subParams.push(endDate);
      subWhere.push(`s.created_at::date <= $${subParams.length}::date`);
    }

    const payWhere: string[] = [];
    const payParams: any[] = [];
    if (hasAgency) {
      payParams.push(agencyId);
      payWhere.push(`pay.organization_id::text = $${payParams.length}`);
    }
    if (hasPlan) {
      payParams.push(planId);
      payWhere.push(`s.plan_id::text = $${payParams.length}`);
    }
    if (hasStart) {
      payParams.push(startDate);
      payWhere.push(`COALESCE(pay.paid_at, pay.created_at)::date >= $${payParams.length}::date`);
    }
    if (hasEnd) {
      payParams.push(endDate);
      payWhere.push(`COALESCE(pay.paid_at, pay.created_at)::date <= $${payParams.length}::date`);
    }

    const inqWhere: string[] = [];
    const inqParams: any[] = [];
    if (hasStart) {
      inqParams.push(startDate);
      inqWhere.push(`i.created_at::date >= $${inqParams.length}::date`);
    }
    if (hasEnd) {
      inqParams.push(endDate);
      inqWhere.push(`i.created_at::date <= $${inqParams.length}::date`);
    }

    const userWhere: string[] = [`COALESCE(u.is_super_admin, false) = false`];
    const userParams: any[] = [];
    if (hasAgency) {
      userParams.push(agencyId);
      userWhere.push(`u.organization_id::text = $${userParams.length}`);
    }
    if (hasStart) {
      userParams.push(startDate);
      userWhere.push(`u.created_at::date >= $${userParams.length}::date`);
    }
    if (hasEnd) {
      userParams.push(endDate);
      userWhere.push(`u.created_at::date <= $${userParams.length}::date`);
    }

    const [
      agencyRegRes,
      agencyStatusRes,
      userGrowthRes,
      subReportRes,
      monthlyRevRes,
      planWiseRes,
      subExpiryRes,
      panelUsageRes,
      paymentReportRes,
      inquiryReportRes,
      salesPerfRes,
    ] = await Promise.all([
      pool.query(
        `SELECT o.id, o.name, o.code, o.is_active, o.created_at
         FROM organizations o
         ${orgWhere.length ? `WHERE ${orgWhere.join(' AND ')}` : ''}
         ORDER BY o.created_at DESC`,
        orgParams
      ),
      pool.query(
        `SELECT CASE WHEN o.is_active THEN 'active' ELSE 'inactive' END AS status, COUNT(*)::int AS count
         FROM organizations o
         ${hasAgency ? 'WHERE o.id::text = $1' : ''}
         GROUP BY 1`,
        hasAgency ? [agencyId] : []
      ),
      pool.query(
        `SELECT TO_CHAR(DATE_TRUNC('month', u.created_at), 'YYYY-MM') AS month,
                COUNT(*)::int AS new_users,
                COUNT(*) FILTER (WHERE u.is_active = true)::int AS active_users
         FROM users u
         WHERE ${userWhere.join(' AND ')}
         GROUP BY 1
         ORDER BY 1 DESC
         LIMIT 12`,
        userParams
      ),
      pool.query(
        `SELECT s.id, o.name AS agency_name, p.name AS plan_name, s.status, s.starts_at, s.ends_at, s.created_at
         FROM platform_subscriptions s
         JOIN organizations o ON o.id = s.organization_id
         LEFT JOIN platform_subscription_plans p ON p.id = s.plan_id
         ${subWhere.length ? `WHERE ${subWhere.join(' AND ')}` : ''}
         ORDER BY s.created_at DESC`,
        subParams
      ),
      pool.query(
        `SELECT TO_CHAR(DATE_TRUNC('month', COALESCE(pay.paid_at, pay.created_at)), 'YYYY-MM') AS month,
                COALESCE(SUM(pay.amount) FILTER (WHERE pay.status = 'paid'), 0)::numeric(12,2) AS revenue,
                COUNT(*)::int AS transactions_count
         FROM platform_payments pay
         LEFT JOIN platform_subscriptions s ON s.id = pay.subscription_id
         ${payWhere.length ? `WHERE ${payWhere.join(' AND ')}` : ''}
         GROUP BY 1
         ORDER BY 1 DESC
         LIMIT 12`,
        payParams
      ),
      pool.query(
        `SELECT p.id, p.name AS plan_name, p.monthly_price, p.annual_price, p.status AS plan_status,
                COUNT(s.id) FILTER (WHERE s.status = 'active')::int AS active_count,
                COUNT(s.id) FILTER (WHERE s.status = 'trial')::int AS trial_count,
                COUNT(s.id)::int AS total_count
         FROM platform_subscription_plans p
         LEFT JOIN platform_subscriptions s ON s.plan_id = p.id
         ${hasPlan ? 'WHERE p.id::text = $1' : ''}
         GROUP BY p.id
         ORDER BY total_count DESC, p.name ASC`,
        hasPlan ? [planId] : []
      ),
      pool.query(
        `SELECT s.id, o.name AS agency_name, p.name AS plan_name, s.status, s.ends_at
         FROM platform_subscriptions s
         JOIN organizations o ON o.id = s.organization_id
         LEFT JOIN platform_subscription_plans p ON p.id = s.plan_id
         WHERE s.ends_at IS NOT NULL
           AND s.ends_at <= CURRENT_DATE + INTERVAL '30 days'
           ${hasAgency ? 'AND s.organization_id::text = $1' : ''}
         ORDER BY s.ends_at ASC`,
        hasAgency ? [agencyId] : []
      ),
      pool.query(
        `SELECT o.id, o.name AS agency_name, o.code, o.is_active,
                COALESCE(o.panel_access, '["central","home_health"]'::jsonb) AS panel_access,
                (SELECT COUNT(*)::int FROM users u WHERE u.organization_id = o.id AND u.is_active = true AND COALESCE(u.is_super_admin, false) = false) AS active_users
         FROM organizations o
         ${hasAgency ? 'WHERE o.id::text = $1' : ''}
         ORDER BY o.name ASC`,
        hasAgency ? [agencyId] : []
      ),
      pool.query(
        `SELECT pay.id, pay.transaction_id, o.name AS agency_name, p.name AS plan_name,
                pay.amount, pay.currency, pay.status, COALESCE(pay.paid_at, pay.created_at) AS payment_date
         FROM platform_payments pay
         JOIN organizations o ON o.id = pay.organization_id
         LEFT JOIN platform_subscriptions s ON s.id = pay.subscription_id
         LEFT JOIN platform_subscription_plans p ON p.id = s.plan_id
         ${payWhere.length ? `WHERE ${payWhere.join(' AND ')}` : ''}
         ORDER BY payment_date DESC`,
        payParams
      ),
      pool.query(
        `SELECT i.id, i.first_name, i.last_name, i.company_name, i.email, i.country, i.state, i.status, i.created_at
         FROM platform_inquiries i
         ${inqWhere.length ? `WHERE ${inqWhere.join(' AND ')}` : ''}
         ORDER BY i.created_at DESC`,
        inqParams
      ),
      pool.query(
        `SELECT COALESCE(u.full_name, 'Unassigned') AS executive_name,
                COUNT(i.id)::int AS assigned_inquiries,
                COUNT(i.id) FILTER (WHERE i.status = 'demo_scheduled')::int AS demos_scheduled,
                COUNT(i.id) FILTER (WHERE i.status = 'demo_completed')::int AS demos_completed,
                COUNT(i.id) FILTER (WHERE i.status = 'converted')::int AS converted_count,
                COUNT(i.id) FILTER (WHERE i.status = 'lost')::int AS lost_count
         FROM platform_inquiries i
         LEFT JOIN users u ON u.id = i.assigned_to
         ${inqWhere.length ? `WHERE ${inqWhere.join(' AND ')}` : ''}
         GROUP BY 1
         ORDER BY converted_count DESC, assigned_inquiries DESC`,
        inqParams
      ),
    ]);

    const inqRows = inquiryReportRes.rows;
    const totalInq = inqRows.length;
    const convertedInq = inqRows.filter((r: any) => r.status === 'converted').length;
    const demoConversion = {
      total_inquiries: totalInq,
      new_inquiries: inqRows.filter((r: any) => r.status === 'new').length,
      demos_scheduled: inqRows.filter((r: any) => r.status === 'demo_scheduled').length,
      demos_completed: inqRows.filter((r: any) => r.status === 'demo_completed').length,
      converted: convertedInq,
      lost: inqRows.filter((r: any) => r.status === 'lost').length,
      conversion_rate: totalInq > 0 ? Math.round((convertedInq / totalInq) * 1000) / 10 : 0,
    };

    return res.json({
      success: true,
      reports: {
        agencyRegistration: agencyRegRes.rows,
        agencyStatusBreakdown: agencyStatusRes.rows,
        userGrowth: userGrowthRes.rows,
        subscriptions: subReportRes.rows,
        monthlyRevenue: monthlyRevRes.rows,
        planWiseSubscriptions: planWiseRes.rows,
        subscriptionExpiry: subExpiryRes.rows,
        panelUsage: panelUsageRes.rows,
        payments: paymentReportRes.rows,
        websiteInquiries: inqRows,
        demoConversion,
        salesPerformance: salesPerfRes.rows,
      },
    });
  } catch (error: any) {
    console.error('Failed to generate analytics reports:', error);
    return res.status(500).json({
      success: false,
      error: `Failed to generate analytics reports: ${error?.message || 'Database error'}`,
    });
  }
});

adminRouter.get('/notifications', async (req: Request, res: Response) => {
  try {
    const type = String(req.query.type || '').trim();
    const status = String(req.query.status || 'all').trim();
    const includeDeleted = status === 'history' || req.query.includeDeleted === 'true';

    const params: any[] = [];
    const where: string[] = [];
    if (!includeDeleted) {
      where.push('n.is_deleted = false');
    }
    if (type && type !== 'all') {
      params.push(type);
      where.push(`n.type = $${params.length}`);
    }
    if (status === 'unread') {
      where.push('n.is_read = false');
    } else if (status === 'read') {
      where.push('n.is_read = true');
    }

    const [rows, unreadRes] = await Promise.all([
      pool.query(
        `SELECT n.*, o.name AS agency_name
         FROM platform_notifications n
         LEFT JOIN organizations o ON o.id = n.organization_id
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY n.created_at DESC
         LIMIT 500`,
        params
      ),
      pool.query(
        `SELECT COUNT(*)::int AS unread_count FROM platform_notifications WHERE is_deleted = false AND is_read = false`
      ),
    ]);
    return res.json({
      success: true,
      notifications: rows.rows,
      unreadCount: Number(unreadRes.rows[0]?.unread_count || 0),
    });
  } catch (error) {
    console.error('Failed to list notifications:', error);
    return res.status(500).json({ success: false, error: 'Failed to load notifications.' });
  }
});

adminRouter.patch('/notifications/mark-all-read', async (_req: Request, res: Response) => {
  try {
    await pool.query('UPDATE platform_notifications SET is_read = true WHERE is_deleted = false AND is_read = false');
    return res.json({ success: true });
  } catch (error) {
    console.error('Failed to mark all notifications read:', error);
    return res.status(500).json({ success: false, error: 'Failed to mark notifications read.' });
  }
});

adminRouter.patch('/notifications/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'UPDATE platform_notifications SET is_read = COALESCE($1, is_read), is_deleted = COALESCE($2, is_deleted) WHERE id::text = $3 RETURNING *',
      [
        typeof req.body.isRead === 'boolean' ? req.body.isRead : null,
        typeof req.body.isDeleted === 'boolean' ? req.body.isDeleted : null,
        req.params.id,
      ]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Notification not found.' });
    return res.json({ success: true, notification: result.rows[0] });
  } catch (error) {
    console.error('Failed to update notification:', error);
    return res.status(500).json({ success: false, error: 'Failed to update notification.' });
  }
});
adminRouter.get('/settings', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query('SELECT key, value, updated_at FROM platform_settings ORDER BY key');
    return res.json({ success: true, settings: result.rows });
  } catch (error) {
    console.error('Failed to list global settings:', error);
    return res.status(500).json({ success: false, error: 'Failed to load global settings.' });
  }
});

adminRouter.put('/settings', async (req: Request, res: Response) => {
  const allowed = ['platform_name', 'platform_logo', 'platform_email', 'support_email', 'contact_number'];
  const entries = Object.entries(req.body || {}).filter(([k]) => allowed.includes(k));
  if (entries.length === 0) {
    return res.status(400).json({ success: false, error: 'No valid settings provided.' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const [key, value] of entries) {
      await client.query(
        `INSERT INTO platform_settings(key, value, updated_by, updated_at)
         VALUES($1, $2::jsonb, $3, NOW())
         ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
        [key, JSON.stringify(value ?? ''), req.auth!.id]
      );
    }
    await client.query('COMMIT');
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'GLOBAL_SETTINGS_UPDATED', 'settings', 'platform_settings', 'global', { keys: entries.map(([k]) => k) }, req);
    const result = await pool.query('SELECT key, value, updated_at FROM platform_settings ORDER BY key');
    return res.json({ success: true, settings: result.rows });
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    console.error('Failed to save global settings:', error);
    return res.status(500).json({ success: false, error: 'Failed to save global settings.' });
  } finally {
    client.release();
  }
});

adminRouter.put('/settings/:key', async (req: Request, res: Response) => {
  const allowed = new Set(['platform_name', 'platform_logo', 'platform_email', 'support_email', 'contact_number']);
  if (!allowed.has(req.params.key)) return res.status(400).json({ success: false, error: 'Unsupported global setting.' });
  try {
    const result = await pool.query(
      'INSERT INTO platform_settings(key, value, updated_by, updated_at) VALUES($1, $2::jsonb, $3, NOW()) ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW() RETURNING *',
      [req.params.key, JSON.stringify(req.body.value), req.auth!.id]
    );
    return res.json({ success: true, setting: result.rows[0] });
  } catch (error) {
    console.error('Failed to save global setting:', error);
    return res.status(500).json({ success: false, error: 'Failed to save global setting.' });
  }
});

adminRouter.get('/account/profile', async (req: Request, res: Response) => {
  try {
    const [userRes, avatarRes] = await Promise.all([
      pool.query(
        `SELECT id, full_name, email, mobile_phone, title, department, role, status, is_active, created_at
         FROM users WHERE id::text = $1`,
        [req.auth!.id]
      ),
      pool.query(
        `SELECT value FROM platform_settings WHERE key = $1 LIMIT 1`,
        [`admin_avatar:${req.auth!.id}`]
      ),
    ]);
    if (!userRes.rows[0]) return res.status(404).json({ success: false, error: 'Account not found.' });
    const profilePicture = typeof avatarRes.rows[0]?.value === 'string' ? avatarRes.rows[0].value : null;
    return res.json({
      success: true,
      profile: {
        ...userRes.rows[0],
        profile_picture: profilePicture,
      },
    });
  } catch (error) {
    console.error('Failed to load admin profile:', error);
    return res.status(500).json({ success: false, error: 'Failed to load profile.' });
  }
});

adminRouter.patch('/account/profile', async (req: Request, res: Response) => {
  const fullName = String(req.body.fullName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = req.body.phone !== undefined ? String(req.body.phone || '').trim() : undefined;
  const profilePicture = req.body.profilePicture;

  if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, error: 'Provide a valid full name and email address.' });
  }

  try {
    const conflict = await pool.query(
      'SELECT 1 FROM users WHERE LOWER(email) = LOWER($1) AND id::text <> $2 LIMIT 1',
      [email, req.auth!.id]
    );
    if (conflict.rows.length) {
      return res.status(409).json({ success: false, error: 'That email address is already in use.' });
    }

    const updated = await pool.query(
      `UPDATE users
       SET full_name = $1,
           email = $2,
           mobile_phone = COALESCE($3, mobile_phone),
           updated_at = NOW()
       WHERE id::text = $4
       RETURNING id, full_name, email, mobile_phone, title, department, role, status, is_active, created_at`,
      [fullName, email, phone ?? null, req.auth!.id]
    );
    if (!updated.rows[0]) return res.status(404).json({ success: false, error: 'Account not found.' });

    if (profilePicture !== undefined) {
      await pool.query(
        `INSERT INTO platform_settings(key, value, updated_by, updated_at)
         VALUES($1, $2::jsonb, $3::uuid, NOW())
         ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
        [`admin_avatar:${req.auth!.id}`, JSON.stringify(profilePicture || ''), req.auth!.id]
      );
    }

    const avatarRes = await pool.query(`SELECT value FROM platform_settings WHERE key = $1 LIMIT 1`, [
      `admin_avatar:${req.auth!.id}`,
    ]);
    await recordAuditLog(fullName, email, 'ADMIN_PROFILE_UPDATED', 'account', 'user', req.auth!.id, { fullName, email }, req);

    return res.json({
      success: true,
      profile: {
        ...updated.rows[0],
        profile_picture: typeof avatarRes.rows[0]?.value === 'string' ? avatarRes.rows[0].value : null,
      },
    });
  } catch (error) {
    console.error('Failed to update admin profile:', error);
    return res.status(500).json({ success: false, error: 'Failed to update profile.' });
  }
});

adminRouter.post('/account/change-password', async (req: Request, res: Response) => {
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  if (!currentPassword || newPassword.length < 8) {
    return res.status(400).json({
      success: false,
      error: 'Current password and a new password (at least 8 characters) are required.',
    });
  }
  try {
    const userRes = await pool.query('SELECT id, password_hash FROM users WHERE id::text = $1', [req.auth!.id]);
    if (!userRes.rows[0]) return res.status(404).json({ success: false, error: 'Account not found.' });
    if (!verifyPassword(currentPassword, userRes.rows[0].password_hash)) {
      return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
    }
    await pool.query('UPDATE users SET password_hash = $1, must_change_password = false, updated_at = NOW() WHERE id::text = $2', [
      hashPassword(newPassword),
      req.auth!.id,
    ]);
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'ADMIN_PASSWORD_CHANGED', 'account', 'user', req.auth!.id, {}, req);
    return res.json({ success: true });
  } catch (error) {
    console.error('Failed to change admin password:', error);
    return res.status(500).json({ success: false, error: 'Failed to change password.' });
  }
});

// Helper to log administrative actions
async function recordAuditLog(
  adminName: string,
  adminEmail: string,
  action: string,
  module: string,
  entityType: string,
  entityId: string,
  details: Record<string, any> = {},
  request?: Request,
  organizationId?: string
): Promise<boolean> {
  try {
    await pool.query(`
      INSERT INTO admin_audit_logs (
        admin_name, admin_email, action, module, entity_type, entity_id, details,
        actor_id, actor_role, organization_id, ip_address
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'super_admin', $9, $10)
    `, [adminName, adminEmail, action, module, entityType, entityId, JSON.stringify(details),
      request?.auth?.id || null, organizationId || null, request?.ip || request?.socket.remoteAddress || '127.0.0.1']);
    return true;
  } catch (err) {
    console.error('[recordAuditLog Error]', err);
    return false;
  }
}

async function requireSupportAccess(req: Request, res: Response, next: NextFunction) {
  try {
    const access = await pool.query(`
      SELECT id, target_organization_id, reason FROM platform_support_access
      WHERE admin_id = $1 AND ended_at IS NULL AND expires_at > NOW()
      ORDER BY started_at DESC LIMIT 1
    `, [req.auth!.id]);
    if (!access.rows.length) {
      return res.status(403).json({
        success: false,
        supportAccessRequired: true,
        error: 'Start time-limited patient support access with a documented reason to view this data.',
      });
    }
    const session = access.rows[0];
    const auditRecorded = await recordAuditLog(req.auth!.fullName, req.auth!.email, 'PATIENT_DATA_ACCESSED', 'patient_support', 'support_access', session.id, {
      reason: session.reason,
      method: req.method,
      endpoint: `${req.baseUrl}${req.path}`,
    }, req, String(session.target_organization_id));
    if (!auditRecorded) return res.status(503).json({ success: false, error: 'Patient access auditing is unavailable. Data access was denied.' });
    return withTenantDatabaseContext({ organizationId: String(session.target_organization_id) }, next);
  } catch (error) {
    console.error('Failed to verify platform support-access session:', error);
    return res.status(500).json({ success: false, error: 'Unable to verify patient support access.' });
  }
}

adminRouter.get('/support-access', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT access.id, access.target_organization_id, org.name AS agency_name, access.reason, access.started_at, access.expires_at
      FROM platform_support_access access
      JOIN organizations org ON org.id = access.target_organization_id
      WHERE access.admin_id = $1 AND access.ended_at IS NULL AND access.expires_at > NOW()
      ORDER BY access.started_at DESC LIMIT 1
    `, [req.auth!.id]);
    return res.json({ success: true, access: result.rows[0] || null });
  } catch (error) {
    console.error('Failed to check platform support access:', error);
    return res.status(500).json({ success: false, error: 'Unable to check patient support access.' });
  }
});

adminRouter.post('/support-access', async (req: Request, res: Response) => {
  const reason = String(req.body.reason || '').trim();
  const organizationId = String(req.body.organizationId || '').trim();
  if (reason.length < 10 || reason.length > 500) {
    return res.status(400).json({ success: false, error: 'Enter a reason between 10 and 500 characters.' });
  }
  if (!organizationId) return res.status(400).json({ success: false, error: 'Choose the agency required for this support session.' });
  try {
    const agencyRes = await pool.query('SELECT id, name FROM organizations WHERE id::text = $1 AND is_active = true LIMIT 1', [organizationId]);
    if (!agencyRes.rows.length) return res.status(404).json({ success: false, error: 'Active agency not found.' });
    await pool.query(`
      UPDATE platform_support_access SET ended_at = NOW()
      WHERE admin_id = $1 AND ended_at IS NULL AND expires_at > NOW()
    `, [req.auth!.id]);
    const result = await pool.query(`
      INSERT INTO platform_support_access (admin_id, target_organization_id, reason, expires_at)
      VALUES ($1, $2, $3, NOW() + INTERVAL '15 minutes')
      RETURNING id, target_organization_id, reason, started_at, expires_at
    `, [req.auth!.id, organizationId, reason]);
    const access = { ...result.rows[0], agency_name: agencyRes.rows[0].name };
    const auditRecorded = await recordAuditLog(req.auth!.fullName, req.auth!.email, 'PATIENT_SUPPORT_ACCESS_STARTED', 'patient_support', 'support_access', access.id, {
      reason, expiresAt: access.expires_at,
    }, req, organizationId);
    if (!auditRecorded) {
      await pool.query('UPDATE platform_support_access SET ended_at = NOW() WHERE id = $1', [access.id]);
      return res.status(503).json({ success: false, error: 'Audit logging is unavailable. Patient support access was not enabled.' });
    }
    return res.status(201).json({ success: true, access });
  } catch (error) {
    console.error('Failed to start platform support access:', error);
    return res.status(500).json({ success: false, error: 'Unable to start patient support access.' });
  }
});

adminRouter.post('/support-access/end', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      UPDATE platform_support_access SET ended_at = NOW()
      WHERE admin_id = $1 AND ended_at IS NULL AND expires_at > NOW()
      RETURNING id, target_organization_id, reason
    `, [req.auth!.id]);
    for (const access of result.rows) {
      await recordAuditLog(req.auth!.fullName, req.auth!.email, 'PATIENT_SUPPORT_ACCESS_ENDED', 'patient_support', 'support_access', access.id, {
        reason: access.reason,
      }, req, String(access.target_organization_id));
    }
    return res.json({ success: true, ended: result.rows.length });
  } catch (error) {
    console.error('Failed to end platform support access:', error);
    return res.status(500).json({ success: false, error: 'Unable to end patient support access.' });
  }
});

// Patient-identifiable clinical and communication data require an active,
// reasoned support session. Platform-wide aggregate dashboards remain available.
adminRouter.use([
  '/moderation/reports', '/moderation/messages', '/approvals',
  '/visits', '/episodes', '/orders', '/reports',
], requireSupportAccess);

// =====================================================================
// AGENCY REGISTRY & FIRST ADMIN PROVISIONING
// =====================================================================
let agencyColumnsEnsured = false;
async function ensureAgencyColumns() {
  if (agencyColumnsEnsured) return;
  const statements = [
    `CREATE TABLE IF NOT EXISTS agency_branches (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL,
      name VARCHAR(150) NOT NULL,
      code VARCHAR(30) NOT NULL,
      address TEXT,
      phone VARCHAR(50),
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (organization_id, name),
      UNIQUE (organization_id, code)
    )`,
    `CREATE TABLE IF NOT EXISTS platform_subscription_plans (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(150) NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      monthly_price NUMERIC(12,2) NOT NULL DEFAULT 0,
      annual_price NUMERIC(12,2) NOT NULL DEFAULT 0,
      currency VARCHAR(3) NOT NULL DEFAULT 'USD',
      panels JSONB NOT NULL DEFAULT '[]'::jsonb,
      max_users INTEGER,
      max_branches INTEGER,
      storage_limit_gb NUMERIC(12,2),
      features JSONB NOT NULL DEFAULT '[]'::jsonb,
      trial_days INTEGER NOT NULL DEFAULT 0,
      status VARCHAR(30) NOT NULL DEFAULT 'active',
      archived_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS platform_subscriptions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL,
      plan_id UUID REFERENCES platform_subscription_plans(id) ON DELETE SET NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'active',
      starts_at DATE,
      ends_at DATE,
      cancelled_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'active'`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS agency_status VARCHAR(30) NOT NULL DEFAULT 'active'`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS official_email TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS phone TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS address TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS legal_name TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS display_name TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS logo_url TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS website TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS business_registration_number TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS tax_id TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS owner_name TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS country TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS state TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS city TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS zip_code TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS agency_type TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS healthcare_services JSONB NOT NULL DEFAULT '[]'::jsonb`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS business_license_number TEXT`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS license_expiry_date DATE`,
    `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS panel_access JSONB NOT NULL DEFAULT '["central","home_health"]'::jsonb`,
  ];
  for (const sql of statements) {
    try {
      await pool.query(sql);
    } catch {
      // Ignore DDL permission errors when running as restricted app DB user
    }
  }
  agencyColumnsEnsured = true;
}

async function insertAgencyOrganization(client: any, input: Record<string, any>) {
  const result = await client.query(
    `SELECT column_name, data_type, is_nullable, column_default
     FROM information_schema.columns
     WHERE table_schema = current_schema() AND table_name = 'organizations'`
  );
  const columns = new Map<string, any>(result.rows.map((row: any) => [String(row.column_name), row]));
  if (!columns.has('name') || !columns.has('code')) throw new Error('The organizations table is missing required name or code columns.');
  const values: Record<string, unknown> = {
    name: input.name,
    display_name: input.displayName ?? input.name,
    legal_name: input.legalName ?? input.name,
    code: input.code,
    owner_name: input.ownerName ?? null,
    official_email: input.officialEmail ?? null,
    phone: input.phone ?? null,
    country: input.country ?? null,
    state: input.state ?? null,
    city: input.city ?? null,
    address: input.address ?? null,
    zip_code: input.zipCode ?? null,
    agency_type: input.agencyType ?? null,
    healthcare_services: JSON.stringify(input.healthcareServices ?? []),
    business_license_number: input.businessLicenseNumber ?? null,
    license_expiry_date: input.licenseExpiryDate || null,
    panel_access: JSON.stringify(input.panelAccess ?? ['central', 'home_health']),
    status: input.status ?? 'active',
    agency_status: input.agencyStatus ?? 'active',
    is_active: input.isActive ?? true,
  };
  const insertColumns = Object.keys(values).filter((column) => columns.has(column));
  const missingRequired = Array.from(columns.entries()).find(([column, metadata]: [string, any]) =>
    metadata.is_nullable === 'NO' && !metadata.column_default && column !== 'id' && !insertColumns.includes(column)
  );
  if (missingRequired) throw new Error(`The organizations table requires unsupported column "${missingRequired[0]}".`);
  const params: unknown[] = [];
  const expressions = insertColumns.map((column) => {
    const value = column === 'address' && columns.get(column).data_type === 'jsonb' && values[column] != null
      ? JSON.stringify(values[column])
      : values[column];
    params.push(value);
    const placeholder = `$${params.length}`;
    if (columns.get(column).data_type === 'jsonb') return `${placeholder}::jsonb`;
    if (column === 'license_expiry_date') return `${placeholder}::date`;
    return placeholder;
  });
  const returning = ['id', 'name', 'code', 'is_active', 'status', 'agency_status', 'panel_access', 'display_name', 'legal_name']
    .filter((column) => columns.has(column));
  const inserted = await client.query(
    `INSERT INTO organizations (${insertColumns.join(', ')}) VALUES (${expressions.join(', ')}) RETURNING ${returning.join(', ')}`,
    params
  );
  const agency = inserted.rows[0];
  return {
    ...agency,
    status: agency.status ?? agency.agency_status ?? input.status ?? input.agencyStatus ?? 'active',
    panel_access: agency.panel_access ?? input.panelAccess ?? ['central', 'home_health'],
  };
}

async function updateAgencyOrganization(client: any, agencyId: string, values: Record<string, unknown>) {
  const result = await client.query(
    `SELECT column_name, data_type
     FROM information_schema.columns
     WHERE table_schema = current_schema() AND table_name = 'organizations'`
  );
  const columns = new Map<string, string>(result.rows.map((row: any) => [String(row.column_name), String(row.data_type)]));
  const updates = Object.entries(values).filter(([column, value]) => columns.has(column) && value !== undefined);
  if (columns.has('updated_at')) updates.push(['updated_at', 'NOW()']);
  if (!updates.length) throw new Error('No editable agency fields are available in the organizations table.');
  const params: unknown[] = [];
  const assignments = updates.map(([column, rawValue]) => {
    if (column === 'updated_at') return 'updated_at = NOW()';
    let value = rawValue;
    if (['json', 'jsonb'].includes(columns.get(column)!) && value != null) value = JSON.stringify(value);
    params.push(value);
    const placeholder = `$${params.length}`;
    if (['json', 'jsonb'].includes(columns.get(column)!)) return `${column} = ${placeholder}::${columns.get(column)}`;
    if (column === 'license_expiry_date') return `${column} = ${placeholder}::date`;
    return `${column} = ${placeholder}`;
  });
  params.push(agencyId);
  const updated = await client.query(
    `UPDATE organizations SET ${assignments.join(', ')} WHERE id::text = $${params.length} RETURNING *`,
    params
  );
  return updated.rows[0] || null;
}

adminRouter.get('/agencies', async (_req: Request, res: Response) => {
  try {
    await ensureAgencyColumns();

    const [colRes, tblRes] = await Promise.all([
      pool.query(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'organizations'`
      ),
      pool.query(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('agency_branches', 'platform_subscriptions', 'platform_subscription_plans', 'patients', 'platform_settings')`
      ),
    ]);

    const orgCols = new Set<string>(colRes.rows.map((r: any) => String(r.column_name)));
    const tables = new Set<string>(tblRes.rows.map((r: any) => String(r.table_name)));

    const col = (name: string, fallback = 'NULL') => (orgCols.has(name) ? `o.${name}` : `${fallback} AS ${name}`);
    const statusExpr = orgCols.has('status') && orgCols.has('agency_status')
      ? `COALESCE(NULLIF(o.status, ''), NULLIF(o.agency_status, ''), CASE WHEN o.is_active THEN 'active' ELSE 'inactive' END)`
      : orgCols.has('agency_status')
      ? `COALESCE(NULLIF(o.agency_status, ''), CASE WHEN o.is_active THEN 'active' ELSE 'inactive' END)`
      : orgCols.has('status')
      ? `COALESCE(NULLIF(o.status, ''), CASE WHEN o.is_active THEN 'active' ELSE 'inactive' END)`
      : tables.has('platform_settings')
      ? `COALESCE((SELECT ps.value #>> '{}' FROM platform_settings ps WHERE ps.key = 'agency_status:' || o.id::text), CASE WHEN o.is_active THEN 'active' ELSE 'inactive' END)`
      : `CASE WHEN o.is_active THEN 'active' ELSE 'inactive' END`;

    const panelsExpr = orgCols.has('panel_access')
      ? `o.panel_access AS panel_access`
      : tables.has('platform_settings')
      ? `COALESCE((SELECT ps.value FROM platform_settings ps WHERE ps.key = 'agency_panels:' || o.id::text), '["central","home_health"]'::jsonb) AS panel_access`
      : `'["central","home_health"]'::jsonb AS panel_access`;

    const officialEmailExpr = orgCols.has('official_email')
      ? `COALESCE(o.official_email, first_admin.email)`
      : `first_admin.email`;

    const branchJoin = tables.has('agency_branches')
      ? `LEFT JOIN LATERAL (SELECT COUNT(*)::int AS cnt FROM agency_branches b WHERE b.organization_id = o.id) bc ON true`
      : `LEFT JOIN LATERAL (SELECT 0::int AS cnt) bc ON true`;

    const patientJoin = tables.has('patients')
      ? `LEFT JOIN LATERAL (SELECT COUNT(*)::int AS cnt FROM patients p WHERE p.organization_id = o.id) pc ON true`
      : `LEFT JOIN LATERAL (SELECT 0::int AS cnt) pc ON true`;

    const subJoin = tables.has('platform_subscriptions')
      ? `LEFT JOIN LATERAL (
           SELECT s.id, s.plan_id, s.status, s.starts_at, s.ends_at, ${
             tables.has('platform_subscription_plans') ? 'pl.name' : 'NULL::text'
           } AS plan_name
           FROM platform_subscriptions s
           ${tables.has('platform_subscription_plans') ? 'LEFT JOIN platform_subscription_plans pl ON pl.id = s.plan_id' : ''}
           WHERE s.organization_id = o.id
           ORDER BY s.created_at DESC LIMIT 1
         ) sub ON true`
      : `LEFT JOIN LATERAL (
           SELECT NULL::uuid AS id, NULL::uuid AS plan_id, NULL::text AS status, NULL::date AS starts_at, NULL::date AS ends_at, NULL::text AS plan_name
         ) sub ON true`;

    const result = await pool.query(`
      SELECT o.id, o.name, o.code, o.is_active,
             ${statusExpr} AS agency_status,
             ${col('legal_name', 'NULL::text')},
             ${col('display_name', 'NULL::text')},
             ${col('logo_url', 'NULL::text')},
             ${col('website', 'NULL::text')},
             ${col('business_registration_number', 'NULL::text')},
             ${col('tax_id', 'NULL::text')},
             ${col('owner_name', 'NULL::text')},
             ${officialEmailExpr} AS official_email,
             ${col('phone', 'NULL::text')},
             ${col('country', 'NULL::text')},
             ${col('state', 'NULL::text')},
             ${col('city', 'NULL::text')},
             ${col('address', 'NULL::text')},
             ${col('zip_code', 'NULL::text')},
             ${col('agency_type', 'NULL::text')},
             ${col('healthcare_services', `'[]'::jsonb`)},
             ${col('business_license_number', 'NULL::text')},
             ${col('license_expiry_date', 'NULL::date')},
             ${panelsExpr},
             o.created_at,
             COALESCE(uc.cnt, 0)::int AS user_count,
             COALESCE(bc.cnt, 0)::int AS branch_count,
             COALESCE(pc.cnt, 0)::int AS patient_count,
             first_admin.id AS first_admin_id,
             first_admin.full_name AS first_admin_name,
             first_admin.email AS first_admin_email,
             first_admin.status AS first_admin_status,
             sub.id AS subscription_id,
             sub.plan_id,
             sub.plan_name AS subscription_plan_name,
             sub.status AS subscription_status,
             sub.starts_at AS subscription_start,
             sub.ends_at AS subscription_end
      FROM organizations o
      LEFT JOIN LATERAL (
        SELECT COUNT(*)::int AS cnt FROM users u WHERE u.organization_id = o.id AND COALESCE(u.is_super_admin, false) = false
      ) uc ON true
      ${branchJoin}
      ${patientJoin}
      LEFT JOIN LATERAL (
        SELECT id, full_name, email, status FROM users WHERE organization_id = o.id AND role = 'admin'
          AND COALESCE(is_super_admin, false) = false ORDER BY created_at ASC LIMIT 1
      ) first_admin ON true
      ${subJoin}
      ORDER BY o.created_at DESC NULLS LAST, o.name ASC
    `);
    res.json({ success: true, agencies: result.rows });
  } catch (err: any) {
    console.error('Error listing agencies:', err);
    res.status(500).json({
      success: false,
      error: `Failed to list agencies: ${err?.message || 'Database query error'}`,
    });
  }
});

adminRouter.post('/agencies', async (req: Request, res: Response) => {
  const name = String(req.body.name || '').trim();
  const code = String(req.body.code || '').trim().toUpperCase();
  const adminName = String(req.body.adminName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!name || !code || !adminName || !email || !/^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(code) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, error: 'Provide a valid agency name, agency code, admin name, and email.' });
  }

  const client = await pool.connect();
  try {
    await ensureAgencyColumns();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('careorbit_agency_provisioning'))");
    const existing = await client.query(
      'SELECT 1 FROM organizations WHERE LOWER(code) = LOWER($1) UNION ALL SELECT 1 FROM users WHERE LOWER(email) = $2 LIMIT 1',
      [code, email]
    );
    if (existing.rows.length) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: 'Agency code or administrator email is already in use.' });
    }

    const panels = Array.isArray(req.body.panelAccess) ? req.body.panelAccess.filter((item: unknown) => ['central','home_health','home_care'].includes(String(item))) : ['central','home_health'];
    const initialStatus = ['pending', 'active', 'suspended', 'inactive'].includes(String(req.body.status || '').toLowerCase())
      ? String(req.body.status).toLowerCase()
      : 'active';
    const isActiveFlag = initialStatus === 'active';

    const agency = await insertAgencyOrganization(client, {
      name,
      displayName: req.body.displayName || name,
      legalName: req.body.legalName || name,
      code,
      ownerName: req.body.ownerName || adminName,
      officialEmail: email,
      phone: req.body.phone || null,
      country: req.body.country || null,
      state: req.body.state || null,
      city: req.body.city || null,
      address: req.body.address || null,
      zipCode: req.body.zipCode || null,
      agencyType: req.body.agencyType || null,
      healthcareServices: Array.isArray(req.body.healthcareServices) ? req.body.healthcareServices : [],
      businessLicenseNumber: req.body.businessLicenseNumber || null,
      licenseExpiryDate: req.body.licenseExpiryDate || null,
      panelAccess: panels,
      status: initialStatus,
      isActive: isActiveFlag,
    });

    if (req.body.subscriptionPlanId) {
      await client.query(`
        INSERT INTO platform_subscriptions (organization_id, plan_id, status, starts_at, ends_at)
        VALUES ($1, $2, 'active', $3::date, $4::date)
      `, [
        agency.id,
        req.body.subscriptionPlanId,
        req.body.subscriptionStartDate || null,
        req.body.subscriptionEndDate || null,
      ]);
    }
    const initialPassword = crypto.randomBytes(32).toString('base64url');
    const admin = await client.query(`
      INSERT INTO users (
        organization_id, email, password_hash, full_name, role, is_active,
        is_super_admin, status, department, module_access, title, must_change_password
      ) VALUES ($1, $2, $3, $4, 'admin', false, false, 'pending_approval', 'Agency Administration', $5, 'Agency Administrator', false)
      RETURNING id, email, full_name, role
    `, [agency.id, email, hashPassword(initialPassword), adminName, ['central', 'home_health', 'connect']]);
    const invitation = await createInvitationRecord(client, { organizationId: String(agency.id), userId: String(admin.rows[0].id), email, invitedById: req.auth!.id, invitationType: 'agency_admin' });
    await client.query('COMMIT');

    let invitationSent = false;
    try {
      await sendInvitationEmail({ email, name: adminName, agencyName: agency.name, token: invitation.token });
      invitationSent = true;
    } catch (error) { console.error('Agency admin invitation delivery failed:', error); }

    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'AGENCY_CREATED', 'agencies', 'organization', agency.id, {
      agencyName: agency.name, agencyCode: agency.code, initialAdminEmail: email, invitationSent,
    }, req);
    await recordAuditLog(req.auth!.fullName, req.auth!.email, invitationSent ? 'AGENCY_ADMIN_INVITATION_SENT' : 'AGENCY_ADMIN_INVITATION_FAILED', 'agencies', 'user', admin.rows[0].id, { agencyId: agency.id }, req);
    return res.status(201).json({ success: true, agency, admin: admin.rows[0], invitationSent });
  } catch (err: any) {
    try { await client.query('ROLLBACK'); } catch { /* transaction may already be closed */ }
    console.error('Error creating agency:', err);
    return res.status(500).json({ success: false, error: 'Failed to create agency and administrator.' });
  } finally {
    client.release();
  }
});

adminRouter.get('/branches', async (req: Request, res: Response) => {
  try {
    const [tblRes, orgColRes] = await Promise.all([
      pool.query(
        `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'agency_branches'`
      ),
      pool.query(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'organizations' AND column_name IN ('city', 'country', 'display_name')`
      ),
    ]);

    if (!tblRes.rows.length) {
      return res.json({ success: true, branches: [] });
    }

    const orgCols = new Set(orgColRes.rows.map((r: any) => String(r.column_name)));
    const agencyId = String(req.query.agencyId || '').trim();
    const params: any[] = [];
    let where = '';
    if (agencyId) {
      params.push(agencyId);
      where = 'WHERE b.organization_id::text = $1';
    }

    const agencyNameExpr = orgCols.has('display_name')
      ? `COALESCE(NULLIF(o.display_name, ''), o.name)`
      : `o.name`;
    const cityExpr = orgCols.has('city') ? 'o.city' : 'NULL::text AS city';
    const countryExpr = orgCols.has('country') ? 'o.country' : 'NULL::text AS country';

    const rows = await pool.query(
      `SELECT b.id,
              b.name AS branch_name,
              ${agencyNameExpr} AS agency_name,
              o.code AS agency_code,
              b.organization_id,
              b.code,
              b.address,
              b.phone,
              b.is_active AS status,
              b.created_at,
              b.updated_at,
              mgr.full_name AS branch_manager,
              mgr.email AS email,
              ${cityExpr},
              ${countryExpr},
              COALESCE(uc.cnt, 0)::int AS total_users
       FROM agency_branches b
       JOIN organizations o ON o.id = b.organization_id
       LEFT JOIN LATERAL (
         SELECT u.full_name, u.email
         FROM users u
         WHERE u.organization_id = b.organization_id
           AND LOWER(COALESCE(u.title, '')) LIKE '%branch manager%'
         ORDER BY u.created_at ASC
         LIMIT 1
       ) mgr ON true
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS cnt
         FROM users u
         WHERE u.organization_id = b.organization_id
           AND COALESCE(u.is_super_admin, false) = false
       ) uc ON true
       ${where}
       ORDER BY o.name ASC, b.name ASC`,
      params
    );
    return res.json({ success: true, branches: rows.rows });
  } catch (error: any) {
    console.error('Failed to list platform branches:', error);
    return res.status(500).json({
      success: false,
      error: `Failed to load branch overview: ${error?.message || 'Database error'}`,
    });
  }
});

adminRouter.get('/branches/:id/users', async (req: Request, res: Response) => {
  try {
    const branchRes = await pool.query(
      `SELECT b.id, b.name, b.code, b.organization_id, o.name AS agency_name
       FROM agency_branches b
       JOIN organizations o ON o.id = b.organization_id
       WHERE b.id::text = $1`,
      [req.params.id]
    );
    if (!branchRes.rows[0]) {
      return res.status(404).json({ success: false, error: 'Branch not found.' });
    }
    const branch = branchRes.rows[0];
    const usersRes = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.role, u.title, u.department,
              u.status, u.is_active, u.mobile_phone, u.created_at
       FROM users u
       WHERE u.organization_id = $1
         AND COALESCE(u.is_super_admin, false) = false
       ORDER BY u.full_name ASC`,
      [branch.organization_id]
    );
    return res.json({ success: true, branch, users: usersRes.rows });
  } catch (error: any) {
    console.error('Failed to load branch users:', error);
    return res.status(500).json({ success: false, error: 'Failed to load branch users.' });
  }
});

const VALID_PANELS = ['central', 'home_health', 'home_care'] as const;

const DEFAULT_PANEL_MODULES: Record<string, string[]> = {
  central: ['dashboard', 'scheduling', 'billing_rcm', 'compliance_qa', 'reports', 'staff_branches'],
  home_health: ['oasis_assessments', 'episodes_care_plans', 'clinical_visits_evv', 'orders_medications'],
  home_care: ['personal_care_visits', 'caregiver_scheduling', 'adl_companion_logs', 'client_intake'],
};

adminRouter.get('/panels', async (_req: Request, res: Response) => {
  try {
    const [orgColRes, tblRes] = await Promise.all([
      pool.query(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'organizations'`
      ),
      pool.query(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('platform_subscriptions', 'platform_subscription_plans', 'platform_settings', 'patients', 'visits')`
      ),
    ]);

    const orgCols = new Set(orgColRes.rows.map((r: any) => String(r.column_name)));
    const tables = new Set(tblRes.rows.map((r: any) => String(r.table_name)));

    const statusExpr = orgCols.has('status') && orgCols.has('agency_status')
      ? `COALESCE(NULLIF(o.status, ''), NULLIF(o.agency_status, ''), CASE WHEN o.is_active THEN 'active' ELSE 'inactive' END)`
      : orgCols.has('agency_status')
      ? `COALESCE(NULLIF(o.agency_status, ''), CASE WHEN o.is_active THEN 'active' ELSE 'inactive' END)`
      : orgCols.has('status')
      ? `COALESCE(NULLIF(o.status, ''), CASE WHEN o.is_active THEN 'active' ELSE 'inactive' END)`
      : `CASE WHEN o.is_active THEN 'active' ELSE 'inactive' END`;

    const displayNameExpr = orgCols.has('display_name') ? `COALESCE(NULLIF(o.display_name, ''), o.name)` : `o.name`;
    const panelAccessExpr = orgCols.has('panel_access') ? `o.panel_access` : `'["central","home_health"]'::jsonb`;

    const subJoin = tables.has('platform_subscriptions')
      ? `LEFT JOIN LATERAL (
           SELECT s.id, s.plan_id, s.status, s.starts_at, s.ends_at,
                  ${tables.has('platform_subscription_plans') ? 'pl.name' : 'NULL::text'} AS plan_name,
                  ${tables.has('platform_subscription_plans') ? 'pl.panels' : `'[]'::jsonb`} AS plan_panels
           FROM platform_subscriptions s
           ${tables.has('platform_subscription_plans') ? 'LEFT JOIN platform_subscription_plans pl ON pl.id = s.plan_id' : ''}
           WHERE s.organization_id = o.id
           ORDER BY s.created_at DESC LIMIT 1
         ) sub ON true`
      : `LEFT JOIN LATERAL (
           SELECT NULL::uuid AS id, NULL::uuid AS plan_id, NULL::text AS status, NULL::date AS starts_at, NULL::date AS ends_at, NULL::text AS plan_name, '[]'::jsonb AS plan_panels
         ) sub ON true`;

    const patientJoin = tables.has('patients')
      ? `LEFT JOIN LATERAL (SELECT COUNT(*)::int AS cnt FROM patients p WHERE p.organization_id = o.id) pc ON true`
      : `LEFT JOIN LATERAL (SELECT 0::int AS cnt) pc ON true`;

    const visitJoin = tables.has('visits')
      ? `LEFT JOIN LATERAL (SELECT COUNT(*)::int AS cnt FROM visits v WHERE v.organization_id = o.id) vc ON true`
      : `LEFT JOIN LATERAL (SELECT 0::int AS cnt) vc ON true`;

    const settingsJoin = tables.has('platform_settings')
      ? `LEFT JOIN platform_settings ps ON ps.key = 'agency_panel_modules:' || o.id::text`
      : `LEFT JOIN (SELECT NULL::text AS key, NULL::jsonb AS value) ps ON false`;

    const result = await pool.query(`
      SELECT o.id, o.name, ${displayNameExpr} AS display_name, o.code, o.is_active,
             ${statusExpr} AS agency_status,
             ${panelAccessExpr} AS panel_access,
             sub.id AS subscription_id,
             sub.plan_id,
             sub.plan_name,
             sub.status AS subscription_status,
             sub.starts_at AS subscription_starts_at,
             sub.ends_at AS subscription_ends_at,
             sub.plan_panels,
             ps.value AS saved_module_access,
             COALESCE(u_stats.total_users, 0)::int AS total_users,
             COALESCE(u_stats.central_users, 0)::int AS central_users,
             COALESCE(u_stats.home_health_users, 0)::int AS home_health_users,
             COALESCE(u_stats.home_care_users, 0)::int AS home_care_users,
             COALESCE(pc.cnt, 0)::int AS patient_count,
             COALESCE(vc.cnt, 0)::int AS visit_count
      FROM organizations o
      ${subJoin}
      ${patientJoin}
      ${visitJoin}
      ${settingsJoin}
      LEFT JOIN LATERAL (
        SELECT COUNT(*) FILTER (WHERE u.is_active = true)::int AS total_users,
               COUNT(*) FILTER (WHERE u.is_active = true AND ('central' = ANY(COALESCE(u.module_access, ARRAY[]::text[])) OR u.role = 'admin'))::int AS central_users,
               COUNT(*) FILTER (WHERE u.is_active = true AND ('home_health' = ANY(COALESCE(u.module_access, ARRAY[]::text[])) OR 'care' = ANY(COALESCE(u.module_access, ARRAY[]::text[]))))::int AS home_health_users,
               COUNT(*) FILTER (WHERE u.is_active = true AND ('home_care' = ANY(COALESCE(u.module_access, ARRAY[]::text[])) OR 'connect' = ANY(COALESCE(u.module_access, ARRAY[]::text[]))))::int AS home_care_users
        FROM users u
        WHERE u.organization_id = o.id AND COALESCE(u.is_super_admin, false) = false
      ) u_stats ON true
      ORDER BY o.name ASC
    `);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const agencies = result.rows.map((row: any) => {
      const configuredPanels: string[] = Array.isArray(row.panel_access)
        ? row.panel_access.map(String).filter((p: string) => (VALID_PANELS as readonly string[]).includes(p))
        : ['central', 'home_health'];

      const planPanels: string[] = Array.isArray(row.plan_panels)
        ? row.plan_panels.map(String).filter((p: string) => (VALID_PANELS as readonly string[]).includes(p))
        : [];

      const agencyStatus = String(row.agency_status || (row.is_active ? 'active' : 'inactive')).toLowerCase();
      const isSuspended = !row.is_active || agencyStatus === 'suspended' || agencyStatus === 'inactive';

      const subStatus = String(row.subscription_status || '').toLowerCase();
      const endsAtDate = row.subscription_ends_at ? new Date(row.subscription_ends_at) : null;
      const isSubscriptionExpired =
        subStatus === 'expired' ||
        subStatus === 'cancelled' ||
        Boolean(endsAtDate && !Number.isNaN(endsAtDate.getTime()) && endsAtDate < today);

      const accessRestricted = isSuspended || isSubscriptionExpired;
      let restrictionReason: string | null = null;
      if (isSuspended) {
        restrictionReason = agencyStatus === 'suspended' ? 'Agency is suspended' : 'Agency is inactive';
      } else if (isSubscriptionExpired) {
        restrictionReason = 'Subscription expired or cancelled';
      }

      const effectivePanels = accessRestricted
        ? []
        : planPanels.length > 0
        ? configuredPanels.filter((p) => planPanels.includes(p))
        : configuredPanels;

      const savedModules = row.saved_module_access && typeof row.saved_module_access === 'object'
        ? row.saved_module_access
        : {};

      const moduleAccess: Record<string, string[]> = {
        central: Array.isArray(savedModules.central) ? savedModules.central : DEFAULT_PANEL_MODULES.central,
        home_health: Array.isArray(savedModules.home_health) ? savedModules.home_health : DEFAULT_PANEL_MODULES.home_health,
        home_care: Array.isArray(savedModules.home_care) ? savedModules.home_care : DEFAULT_PANEL_MODULES.home_care,
      };

      return {
        id: row.id,
        name: row.name,
        display_name: row.display_name || row.name,
        code: row.code,
        is_active: row.is_active,
        agency_status: agencyStatus,
        configured_panels: configuredPanels,
        effective_panels: effectivePanels,
        access_restricted: accessRestricted,
        restriction_reason: restrictionReason,
        subscription: {
          id: row.subscription_id || null,
          plan_id: row.plan_id || null,
          plan_name: row.plan_name || null,
          status: row.subscription_status || null,
          starts_at: row.subscription_starts_at || null,
          ends_at: row.subscription_ends_at || null,
          plan_panels: planPanels,
        },
        module_access: moduleAccess,
        usage: {
          total_users: Number(row.total_users || 0),
          central_users: Number(row.central_users || 0),
          home_health_users: Number(row.home_health_users || 0),
          home_care_users: Number(row.home_care_users || 0),
          patient_count: Number(row.patient_count || 0),
          visit_count: Number(row.visit_count || 0),
        },
      };
    });

    const panelSummary = VALID_PANELS.map((panelKey) => {
      const enabledCount = agencies.filter((a: any) => a.effective_panels.includes(panelKey)).length;
      const restrictedCount = agencies.filter((a: any) => a.access_restricted && a.configured_panels.includes(panelKey)).length;
      const disabledCount = agencies.length - enabledCount;
      const activeUsers = agencies.reduce((sum: number, a: any) => {
        if (panelKey === 'central') return sum + a.usage.central_users;
        if (panelKey === 'home_health') return sum + a.usage.home_health_users;
        return sum + a.usage.home_care_users;
      }, 0);
      return {
        panel: panelKey,
        enabled_agencies: enabledCount,
        disabled_agencies: disabledCount,
        restricted_agencies: restrictedCount,
        active_users: activeUsers,
      };
    });

    return res.json({ success: true, agencies, panel_summary: panelSummary });
  } catch (error: any) {
    console.error('Failed to load panel management data:', error);
    return res.status(500).json({
      success: false,
      error: `Failed to load panel management data: ${error?.message || 'Database error'}`,
    });
  }
});

adminRouter.patch('/agencies/:id/panels', async (req: Request, res: Response) => {
  const panels: string[] | null = Array.isArray(req.body.panels)
    ? Array.from(new Set((req.body.panels as unknown[]).map(String).filter((item: string) => (VALID_PANELS as readonly string[]).includes(item))))
    : null;
  if (!panels) return res.status(400).json({ success: false, error: 'Panel list is required.' });
  try {
    const orgRes = await pool.query(
      `SELECT id, name, is_active FROM organizations WHERE id::text = $1`,
      [req.params.id]
    );
    if (!orgRes.rows[0]) return res.status(404).json({ success: false, error: 'Agency not found.' });
    const org = orgRes.rows[0];

    if (!org.is_active && panels.length > 0) {
      return res.status(403).json({
        success: false,
        error: 'Cannot enable panels while the agency is suspended or inactive.',
      });
    }

    // Enforce subscription plan & expiry rules if subscription tables exist
    const subTblRes = await pool.query(
      `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'platform_subscriptions'`
    );
    if (subTblRes.rows.length > 0 && panels.length > 0) {
      const subRes = await pool.query(
        `SELECT s.status, s.ends_at, pl.name AS plan_name, pl.panels AS plan_panels
         FROM platform_subscriptions s
         LEFT JOIN platform_subscription_plans pl ON pl.id = s.plan_id
         WHERE s.organization_id::text = $1
         ORDER BY s.created_at DESC LIMIT 1`,
        [req.params.id]
      );
      if (subRes.rows[0]) {
        const sub = subRes.rows[0];
        const subStatus = String(sub.status || '').toLowerCase();
        const endsAt = sub.ends_at ? new Date(sub.ends_at) : null;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (subStatus === 'expired' || subStatus === 'cancelled' || (endsAt && !Number.isNaN(endsAt.getTime()) && endsAt < today)) {
          return res.status(403).json({
            success: false,
            error: 'Agency subscription is expired or cancelled. Renew the subscription before enabling panels.',
          });
        }
        const planPanels: string[] = Array.isArray(sub.plan_panels)
          ? sub.plan_panels.map(String).filter((p: string) => (VALID_PANELS as readonly string[]).includes(p))
          : [];
        if (planPanels.length > 0) {
          const disallowed = panels.filter((p) => !planPanels.includes(p));
          if (disallowed.length > 0) {
            return res.status(403).json({
              success: false,
              error: `Panel(s) [${disallowed.join(', ')}] are not included in the "${sub.plan_name || 'current'}" subscription plan.`,
            });
          }
        }
      }
    }

    let updatedAgency: any;
    const columnResult = await pool.query(
      `SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'organizations' AND column_name = 'panel_access'`
    );
    if (columnResult.rows.length) {
      updatedAgency = await updateAgencyOrganization(pool, req.params.id, { panel_access: panels });
    } else {
      const found = await pool.query('SELECT id, name FROM organizations WHERE id::text = $1', [req.params.id]);
      if (!found.rows[0]) return res.status(404).json({ success: false, error: 'Agency not found.' });
      await pool.query(
        `INSERT INTO platform_settings(key, value, updated_by, updated_at)
         VALUES ($1, $2::jsonb, $3::uuid, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
        [`agency_panels:${req.params.id}`, JSON.stringify(panels), req.auth!.id]
      );
      updatedAgency = { ...found.rows[0], panel_access: panels };
    }
    if (!updatedAgency) return res.status(404).json({ success: false, error: 'Agency not found.' });
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'AGENCY_PANEL_ACCESS_UPDATED', 'panels', 'organization', req.params.id, { panels }, req);
    return res.json({ success: true, agency: updatedAgency });
  } catch (error: any) {
    console.error('Failed to update agency panels:', error);
    return res.status(500).json({ success: false, error: 'Failed to update panel access.' });
  }
});

adminRouter.patch('/agencies/:id/modules', async (req: Request, res: Response) => {
  const modules = req.body?.moduleAccess;
  if (!modules || typeof modules !== 'object') {
    return res.status(400).json({ success: false, error: 'moduleAccess object is required.' });
  }
  try {
    const orgRes = await pool.query('SELECT id, name FROM organizations WHERE id::text = $1', [req.params.id]);
    if (!orgRes.rows[0]) return res.status(404).json({ success: false, error: 'Agency not found.' });

    const sanitized = {
      central: Array.isArray(modules.central) ? modules.central.map(String) : DEFAULT_PANEL_MODULES.central,
      home_health: Array.isArray(modules.home_health) ? modules.home_health.map(String) : DEFAULT_PANEL_MODULES.home_health,
      home_care: Array.isArray(modules.home_care) ? modules.home_care.map(String) : DEFAULT_PANEL_MODULES.home_care,
    };

    const key = `agency_panel_modules:${orgRes.rows[0].id}`;
    await pool.query(
      `INSERT INTO platform_settings (key, value, updated_by, updated_at)
       VALUES ($1, $2::jsonb, $3::uuid, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
      [key, JSON.stringify(sanitized), req.auth!.id]
    );

    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'AGENCY_MODULE_ACCESS_UPDATED', 'panels', 'organization', req.params.id, { moduleAccess: sanitized }, req);
    return res.json({ success: true, moduleAccess: sanitized });
  } catch (error: any) {
    console.error('Failed to update agency module access:', error);
    return res.status(500).json({ success: false, error: 'Failed to save module access control.' });
  }
});

adminRouter.post('/agencies/:id/admin-invitation/resend', async (req: Request, res: Response) => {
  try {
    const found = await pool.query(`
      SELECT o.id AS organization_id, o.name AS agency_name, u.id, u.email, u.full_name
      FROM organizations o JOIN users u ON u.organization_id = o.id
      WHERE o.id::text = $1 AND u.role = 'admin' AND u.status = 'pending_approval' AND u.is_active = false
        AND COALESCE(u.is_super_admin, false) = false
      ORDER BY u.created_at ASC LIMIT 1
    `, [req.params.id]);
    if (!found.rows.length) return res.status(404).json({ success: false, error: 'Pending agency administrator invitation not found.' });
    const target = found.rows[0];
    const invitation = await createInvitationRecord(pool, { organizationId: String(target.organization_id), userId: String(target.id), email: target.email, invitedById: req.auth!.id, invitationType: 'agency_admin' });
    try {
      await sendInvitationEmail({ email: target.email, name: target.full_name, agencyName: target.agency_name, token: invitation.token });
      await recordAuditLog(req.auth!.fullName, req.auth!.email, 'AGENCY_ADMIN_INVITATION_RESENT', 'agencies', 'user', target.id, { agencyId: target.organization_id }, req);
      return res.json({ success: true, invitationSent: true });
    } catch (error) {
      console.error('Agency admin invitation resend failed:', error);
      await recordAuditLog(req.auth!.fullName, req.auth!.email, 'AGENCY_ADMIN_INVITATION_FAILED', 'agencies', 'user', target.id, { agencyId: target.organization_id }, req);
      return res.status(503).json({ success: false, invitationSent: false, error: error instanceof Error ? error.message : 'Invitation email could not be sent.' });
    }
  } catch (error) {
    console.error('Failed to resend agency administrator invitation:', error);
    return res.status(500).json({ success: false, error: 'Could not resend the administrator invitation.' });
  }
});

adminRouter.put('/agencies/:id', async (req: Request, res: Response) => {
  try {
    const agency = await updateAgencyOrganization(pool, req.params.id, {
      name: req.body.displayName || req.body.name || undefined,
      display_name: req.body.displayName || req.body.name || undefined,
      legal_name: req.body.legalName || undefined,
      logo_url: req.body.logoUrl ?? null,
      website: req.body.website ?? null,
      business_registration_number: req.body.businessRegistrationNumber ?? null,
      tax_id: req.body.taxId ?? null,
      owner_name: req.body.ownerName || undefined,
      official_email: req.body.officialEmail || undefined,
      phone: req.body.phone ?? null,
      country: req.body.country ?? null,
      state: req.body.state ?? null,
      city: req.body.city ?? null,
      address: req.body.address ?? null,
      zip_code: req.body.zipCode ?? null,
      agency_type: req.body.agencyType ?? null,
      healthcare_services: Array.isArray(req.body.healthcareServices) ? req.body.healthcareServices : [],
      business_license_number: req.body.businessLicenseNumber ?? null,
      license_expiry_date: req.body.licenseExpiryDate || null,
    });
    if (!agency) return res.status(404).json({ success: false, error: 'Agency not found.' });
    await recordAuditLog(req.auth!.fullName, req.auth!.email, 'AGENCY_UPDATED', 'agencies', 'organization', req.params.id, { name: agency.name }, req);
    return res.json({ success: true, agency });
  } catch (err: any) {
    console.error('Failed to update agency:', err);
    return res.status(500).json({ success: false, error: 'Failed to update agency details.' });
  }
});

adminRouter.get('/agencies/:id/admins', async (req: Request, res: Response) => {
  try {
    const rows = await pool.query(`
      SELECT id, full_name, email, role, title, status, is_active, module_access, mobile_phone, created_at
      FROM users
      WHERE organization_id::text = $1 AND COALESCE(is_super_admin, false) = false
      ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, created_at DESC
    `, [req.params.id]);
    return res.json({ success: true, admins: rows.rows });
  } catch (err: any) {
    console.error('Failed to list agency admins:', err);
    return res.status(500).json({ success: false, error: 'Failed to load agency admin accounts.' });
  }
});

adminRouter.patch('/agencies/:id/status', async (req: Request, res: Response) => {
  const allowedStatuses = ['pending', 'active', 'suspended', 'inactive'];
  let nextStatus = String(req.body.status || '').toLowerCase();
  if (!nextStatus && typeof req.body.isActive === 'boolean') {
    nextStatus = req.body.isActive ? 'active' : 'inactive';
  }
  if (!allowedStatuses.includes(nextStatus)) {
    return res.status(400).json({ success: false, error: 'Status must be pending, active, suspended, or inactive.' });
  }
  const isActive = nextStatus === 'active';
  try {
    const statusColumns = await pool.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = 'organizations' AND column_name IN ('status', 'agency_status')`
    );
    const agency = await updateAgencyOrganization(pool, req.params.id, {
      status: nextStatus,
      agency_status: nextStatus,
      is_active: isActive,
    });
    if (!agency) return res.status(404).json({ success: false, error: 'Agency not found.' });
    if (!statusColumns.rows.length) {
      await pool.query(
        `INSERT INTO platform_settings(key, value, updated_by, updated_at)
         VALUES ($1, $2::jsonb, $3::uuid, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
        [`agency_status:${req.params.id}`, JSON.stringify(nextStatus), req.auth!.id]
      );
    }
    await recordAuditLog(req.auth!.fullName, req.auth!.email, `AGENCY_${nextStatus.toUpperCase()}`, 'agencies', 'organization', req.params.id, { status: nextStatus, isActive }, req);
    return res.json({ success: true, agency: { ...agency, agency_status: nextStatus, is_active: isActive } });
  } catch (err: any) {
    console.error('Error changing agency status:', err);
    return res.status(500).json({ success: false, error: 'Failed to update agency status.' });
  }
});

// =====================================================================
// 1. DASHBOARD OVERVIEW & METRICS
// =====================================================================
adminRouter.get('/dashboard', async (req: Request, res: Response) => {
  try {
    const rawRange = String(req.query.range || 'month').toLowerCase();
    const rawStart = typeof req.query.startDate === 'string' ? req.query.startDate.trim() : '';
    const rawEnd = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : '';

    let rangeStartSql = `date_trunc('month', CURRENT_DATE)`;
    let rangeEndSql = `(date_trunc('month', CURRENT_DATE) + INTERVAL '1 month')`;
    const dateParams: any[] = [];

    if (rawRange === 'today') {
      rangeStartSql = `CURRENT_DATE`;
      rangeEndSql = `(CURRENT_DATE + INTERVAL '1 day')`;
    } else if (rawRange === 'week') {
      rangeStartSql = `date_trunc('week', CURRENT_DATE)`;
      rangeEndSql = `(date_trunc('week', CURRENT_DATE) + INTERVAL '7 days')`;
    } else if (
      rawRange === 'custom' &&
      /^\d{4}-\d{2}-\d{2}$/.test(rawStart) &&
      /^\d{4}-\d{2}-\d{2}$/.test(rawEnd)
    ) {
      dateParams.push(rawStart, rawEnd);
      rangeStartSql = `$1::date`;
      rangeEndSql = `($2::date + INTERVAL '1 day')`;
    }

    const statsRes = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM organizations) AS total_agencies,
        (SELECT COUNT(*)::int FROM organizations WHERE is_active = true) AS active_agencies,
        (SELECT COUNT(*)::int FROM organizations WHERE COALESCE(is_active, false) = false) AS inactive_agencies,
        (SELECT COUNT(*)::int FROM users WHERE COALESCE(is_super_admin, false) = false) AS total_users,
        (SELECT COUNT(*)::int FROM platform_subscriptions WHERE status IN ('active', 'trial') AND (ends_at IS NULL OR ends_at >= CURRENT_DATE)) AS active_subscriptions,
        (SELECT COUNT(*)::int FROM platform_subscriptions WHERE status IN ('active', 'trial') AND ends_at BETWEEN CURRENT_DATE AND CURRENT_DATE + 30) AS expiring_subscriptions,
        (SELECT COALESCE(SUM(amount), 0)::numeric FROM platform_payments WHERE status = 'paid' AND COALESCE(paid_at, created_at) >= ${rangeStartSql} AND COALESCE(paid_at, created_at) < ${rangeEndSql}) AS period_revenue
    `, dateParams);

    const [
      recentAgenciesRes,
      recentUsersRes,
      expiringSubsRes,
      recentPaymentsRes,
      pendingTicketsRes,
      panelUsageRes,
      recentInquiriesRes,
      upcomingDemosRes,
    ] = await Promise.all([
      pool.query(`
        SELECT id, name, code, is_active, agency_type, city, state, created_at
        FROM organizations
        WHERE created_at >= ${rangeStartSql} AND created_at < ${rangeEndSql}
        ORDER BY created_at DESC
        LIMIT 6
      `, dateParams),
      pool.query(`
        SELECT u.id, u.full_name, u.email, u.role, u.title, u.status, u.created_at,
               o.name AS agency_name
        FROM users u
        LEFT JOIN organizations o ON o.id = u.organization_id
        WHERE COALESCE(u.is_super_admin, false) = false
          AND u.created_at >= ${rangeStartSql} AND u.created_at < ${rangeEndSql}
        ORDER BY u.created_at DESC
        LIMIT 6
      `, dateParams),
      pool.query(`
        SELECT s.id, o.name AS agency_name, p.name AS plan_name, s.status, s.ends_at,
               (s.ends_at - CURRENT_DATE)::int AS days_remaining
        FROM platform_subscriptions s
        JOIN organizations o ON o.id = s.organization_id
        LEFT JOIN platform_subscription_plans p ON p.id = s.plan_id
        WHERE s.status IN ('active', 'trial')
          AND s.ends_at IS NOT NULL
          AND s.ends_at >= CURRENT_DATE
          AND s.ends_at <= CURRENT_DATE + 45
        ORDER BY s.ends_at ASC
        LIMIT 6
      `),
      pool.query(`
        SELECT pay.id, o.name AS agency_name, pay.transaction_id, pay.amount, pay.currency,
               pay.status, COALESCE(pay.paid_at, pay.created_at) AS paid_at
        FROM platform_payments pay
        JOIN organizations o ON o.id = pay.organization_id
        WHERE COALESCE(pay.paid_at, pay.created_at) >= ${rangeStartSql}
          AND COALESCE(pay.paid_at, pay.created_at) < ${rangeEndSql}
        ORDER BY COALESCE(pay.paid_at, pay.created_at) DESC
        LIMIT 6
      `, dateParams),
      pool.query(`
        SELECT t.id, t.subject, t.category, t.priority, t.status, t.created_at,
               o.name AS agency_name
        FROM platform_support_tickets t
        JOIN organizations o ON o.id = t.organization_id
        WHERE t.status NOT IN ('resolved', 'closed')
        ORDER BY
          CASE WHEN t.priority = 'urgent' THEN 0 WHEN t.priority = 'high' THEN 1 ELSE 2 END,
          t.created_at DESC
        LIMIT 6
      `),
      pool.query(`
        SELECT o.id, o.name, o.code, o.is_active, o.panel_access,
               COUNT(DISTINCT u.id)::int AS user_count,
               COUNT(DISTINCT b.id)::int AS branch_count,
               COUNT(DISTINCT pat.id)::int AS patient_count
        FROM organizations o
        LEFT JOIN users u ON u.organization_id = o.id AND COALESCE(u.is_super_admin, false) = false
        LEFT JOIN agency_branches b ON b.organization_id = o.id
        LEFT JOIN patients pat ON pat.organization_id = o.id
        GROUP BY o.id, o.name, o.code, o.is_active, o.panel_access
        ORDER BY user_count DESC, o.name ASC
        LIMIT 8
      `),
      pool.query(`
        SELECT id, first_name, last_name, email, company_name, status, created_at
        FROM platform_inquiries
        WHERE created_at >= ${rangeStartSql} AND created_at < ${rangeEndSql}
        ORDER BY created_at DESC
        LIMIT 6
      `, dateParams),
      pool.query(`
        SELECT d.id, d.scheduled_at, d.status, d.meeting_link,
               i.first_name, i.last_name, i.company_name, i.email
        FROM platform_demos d
        JOIN platform_inquiries i ON i.id = d.inquiry_id
        WHERE d.status = 'scheduled' AND d.scheduled_at >= NOW()
        ORDER BY d.scheduled_at ASC
        LIMIT 6
      `),
    ]);

    const s = statsRes.rows[0] || {};
    res.json({
      success: true,
      data: {
        filter: { range: rawRange, startDate: rawStart || null, endDate: rawEnd || null },
        stats: {
          totalAgencies: Number(s.total_agencies || 0),
          activeAgencies: Number(s.active_agencies || 0),
          inactiveAgencies: Number(s.inactive_agencies || 0),
          totalUsers: Number(s.total_users || 0),
          activeSubscriptions: Number(s.active_subscriptions || 0),
          expiringSubscriptions: Number(s.expiring_subscriptions || 0),
          monthlySubscriptionRevenue: Number(s.period_revenue || 0),
        },
        sections: {
          recentlyRegisteredAgencies: recentAgenciesRes.rows,
          recentlyAddedUsers: recentUsersRes.rows,
          upcomingSubscriptionExpiry: expiringSubsRes.rows,
          recentPayments: recentPaymentsRes.rows,
          pendingSupportTickets: pendingTicketsRes.rows,
          agencyPanelUsage: panelUsageRes.rows,
          recentWebsiteInquiries: recentInquiriesRes.rows,
          upcomingScheduledDemos: upcomingDemosRes.rows,
        },
      },
    });
  } catch (err: any) {
    console.error('Error fetching admin dashboard:', err);
    res.status(500).json({ success: false, error: 'Failed to load admin dashboard data' });
  }
});

// =====================================================================
// 2. USER MANAGEMENT ENDPOINTS
// =====================================================================

// List all users with filtering
adminRouter.get('/users', async (req: Request, res: Response) => {
  try {
    const { search, role, status, module } = req.query;

    let query = `
      SELECT 
        id, email, full_name, role, status, is_active, is_super_admin,
        department, title, module_access, license_number, license_state, license_status,
        blocked_reason, blocked_at, blocked_by, created_at
      FROM users
      WHERE 1=1
    `;
    const params: any[] = [];

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      query += ` AND (full_name ILIKE $${params.length} OR email ILIKE $${params.length} OR license_number ILIKE $${params.length})`;
    }

    if (role && role !== 'all') {
      params.push(role);
      query += ` AND role = $${params.length}`;
    }

    if (status && status !== 'all') {
      params.push(status);
      query += ` AND status = $${params.length}`;
    }

    if (module && module !== 'all') {
      params.push(module);
      query += ` AND $${params.length} = ANY(module_access)`;
    }

    query += ` ORDER BY created_at DESC NULLS LAST, full_name ASC;`;

    const result = await pool.query(query, params);
    res.json({ success: true, users: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error listing admin users:', err);
    res.status(500).json({ success: false, error: 'Failed to list users' });
  }
});

// Create / Invite new user
adminRouter.post('/users', async (req: Request, res: Response) => {
  try {
    const {
      fullName,
      email,
      role = 'clinician',
      department = 'Clinical Operations',
      title = 'Staff Member',
      moduleAccess = ['central', 'home_health', 'connect'],
      licenseNumber,
      licenseState = 'TX',
      licenseStatus = 'verified',
      status = 'active',
      phone,
      isSuperAdmin = false
    } = req.body;

    if (!fullName || !email) {
      return res.status(400).json({ success: false, error: 'Full name and email are required' });
    }

    // Check if user already exists
    const check = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase().trim()]);
    if (check.rows.length > 0) {
      return res.status(409).json({ success: false, error: 'A user with this email address already exists' });
    }

    const orgCheck = await pool.query('SELECT id FROM organizations LIMIT 1');
    const orgId = orgCheck.rows[0]?.id || null;

    const insertRes = await pool.query(`
      INSERT INTO users (
        organization_id, email, password_hash, full_name, role, is_active, is_super_admin, status,
        department, module_access, title, license_number, license_state, license_status, mobile_phone
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING id, email, full_name, role, status, module_access, created_at;
    `, [
      orgId,
      email.toLowerCase().trim(),
      hashPassword(req.body.password || 'CareOrbit@2026!'),
      fullName.trim(),
      role,
      status === 'active',
      false,
      status,
      department,
      moduleAccess,
      title,
      licenseNumber || null,
      licenseState,
      licenseStatus,
      phone || null
    ]);

    const createdUser = insertRes.rows[0];

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'USER_CREATED',
      'global',
      'user',
      createdUser.id,
      { email, fullName, role, moduleAccess, status }
    );

    res.status(201).json({ success: true, user: createdUser });
  } catch (err: any) {
    console.error('Error creating user:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to create user' });
  }
});

// Update user details & module access
adminRouter.put('/users/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      fullName,
      role,
      department,
      title,
      moduleAccess,
      licenseNumber,
      licenseStatus,
      status
    } = req.body;

    const updateRes = await pool.query(`
      UPDATE users SET
        full_name = COALESCE($1, full_name),
        role = COALESCE($2, role),
        department = COALESCE($3, department),
        title = COALESCE($4, title),
        module_access = COALESCE($5, module_access),
        license_number = COALESCE($6, license_number),
        license_status = COALESCE($7, license_status),
        status = COALESCE($8, status),
        is_active = CASE WHEN COALESCE($8, status) = 'active' THEN true ELSE false END
      WHERE id::text = $9
      RETURNING id, full_name, email, role, status, department, module_access, license_status;
    `, [
      fullName || null,
      role || null,
      department || null,
      title || null,
      moduleAccess || null,
      licenseNumber || null,
      licenseStatus || null,
      status || null,
      id
    ]);

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const updated = updateRes.rows[0];

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'USER_UPDATED',
      'global',
      'user',
      id,
      { changes: req.body }
    );

    res.json({ success: true, user: updated });
  } catch (err: any) {
    console.error('Error updating user:', err);
    res.status(500).json({ success: false, error: 'Failed to update user' });
  }
});

// Approve pending user
adminRouter.post('/users/:id/approve', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { adminNotes } = req.body;

    const updateRes = await pool.query(`
      UPDATE users SET
        status = 'active',
        is_active = true,
        license_status = 'verified'
      WHERE id::text = $1
      RETURNING id, full_name, email, role, status;
    `, [id]);

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const approvedUser = updateRes.rows[0];

    // Automatically resolve any pending approval queue item for this user
    await pool.query(`
      UPDATE admin_approvals SET
        status = 'approved',
        reviewed_by = 'Super Admin',
        review_notes = $1,
        updated_at = NOW()
      WHERE target_id = $2 AND status = 'pending';
    `, [adminNotes || 'Approved by Super Admin credential review', id]);

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'USER_APPROVED',
      'home_health',
      'user',
      id,
      { user: approvedUser, notes: adminNotes }
    );

    res.json({ success: true, message: `User ${approvedUser.full_name} approved and activated.`, user: approvedUser });
  } catch (err: any) {
    console.error('Error approving user:', err);
    res.status(500).json({ success: false, error: 'Failed to approve user' });
  }
});

// Block user with policy violation reason
adminRouter.post('/users/:id/block', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { reason = 'Policy violation' } = req.body;

    const updateRes = await pool.query(`
      UPDATE users SET
        status = 'blocked',
        is_active = false,
        blocked_reason = $1,
        blocked_at = NOW(),
        blocked_by = 'Super Admin'
      WHERE id::text = $2
      RETURNING id, full_name, email, role, status, blocked_reason, blocked_at;
    `, [reason, id]);

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const blockedUser = updateRes.rows[0];

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'USER_BLOCKED',
      'connect',
      'user',
      id,
      { user: blockedUser, reason }
    );

    res.json({ success: true, message: `User ${blockedUser.full_name} has been blocked.`, user: blockedUser });
  } catch (err: any) {
    console.error('Error blocking user:', err);
    res.status(500).json({ success: false, error: 'Failed to block user' });
  }
});

// Unblock user
adminRouter.post('/users/:id/unblock', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const updateRes = await pool.query(`
      UPDATE users SET
        status = 'active',
        is_active = true,
        blocked_reason = NULL,
        blocked_at = NULL,
        blocked_by = NULL
      WHERE id::text = $1
      RETURNING id, full_name, email, role, status;
    `, [id]);

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const unblockedUser = updateRes.rows[0];

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'USER_UNBLOCKED',
      'connect',
      'user',
      id,
      { user: unblockedUser }
    );

    res.json({ success: true, message: `User ${unblockedUser.full_name} unblocked successfully.`, user: unblockedUser });
  } catch (err: any) {
    console.error('Error unblocking user:', err);
    res.status(500).json({ success: false, error: 'Failed to unblock user' });
  }
});

// Toggle status (active / suspended)
adminRouter.post('/users/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;

    if (!['active', 'suspended', 'pending_approval', 'blocked'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status' });
    }

    const updateRes = await pool.query(`
      UPDATE users SET
        status = $1,
        is_active = CASE WHEN $1 = 'active' THEN true ELSE false END,
        blocked_reason = CASE WHEN $1 IN ('blocked', 'suspended') THEN COALESCE($2, blocked_reason) ELSE NULL END,
        blocked_at = CASE WHEN $1 IN ('blocked', 'suspended') THEN NOW() ELSE NULL END
      WHERE id::text = $3
      RETURNING id, full_name, email, role, status;
    `, [status, reason || null, id]);

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'USER_STATUS_CHANGE',
      'global',
      'user',
      id,
      { status, reason }
    );

    res.json({ success: true, user: updateRes.rows[0] });
  } catch (err: any) {
    console.error('Error updating user status:', err);
    res.status(500).json({ success: false, error: 'Failed to update user status' });
  }
});

// Delete user
adminRouter.delete('/users/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const deleteRes = await pool.query('DELETE FROM users WHERE id::text = $1 RETURNING full_name, email', [id]);
    if (deleteRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'USER_DELETED',
      'global',
      'user',
      id,
      { deletedUser: deleteRes.rows[0] }
    );

    res.json({ success: true, message: 'User deleted successfully' });
  } catch (err: any) {
    console.error('Error deleting user:', err);
    res.status(500).json({ success: false, error: 'Failed to delete user' });
  }
});

// =====================================================================
// 3. MODERATION & SAFETY (MESSAGES & USERS)
// =====================================================================

// List moderation reports
adminRouter.get('/moderation/reports', async (req: Request, res: Response) => {
  try {
    const { status, type, severity } = req.query;

    let query = `
      SELECT 
        id, report_type, reporter_id, reporter_name, reported_user_id, reported_user_name,
        reported_message_id, message_content, reason, severity, status, action_taken,
        admin_notes, reviewed_by, created_at, resolved_at
      FROM moderation_reports
      WHERE 1=1
    `;
    const params: any[] = [];

    if (status && status !== 'all') {
      params.push(status);
      query += ` AND status = $${params.length}`;
    }

    if (type && type !== 'all') {
      params.push(type);
      query += ` AND report_type = $${params.length}`;
    }

    if (severity && severity !== 'all') {
      params.push(severity);
      query += ` AND severity = $${params.length}`;
    }

    query += ` ORDER BY created_at DESC;`;

    const result = await pool.query(query, params);
    res.json({ success: true, reports: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error listing moderation reports:', err);
    res.status(500).json({ success: false, error: 'Failed to list reports' });
  }
});

// File a new report (e.g. from user flag or test)
adminRouter.post('/moderation/reports', async (req: Request, res: Response) => {
  try {
    const {
      reportType = 'message',
      reporterId,
      reporterName = 'Staff Clinician',
      reportedUserId,
      reportedUserName,
      reportedMessageId,
      messageContent,
      reason,
      severity = 'medium'
    } = req.body;

    if (!reportedUserName || !reason) {
      return res.status(400).json({ success: false, error: 'Reported user name and reason are required' });
    }

    const insertRes = await pool.query(`
      INSERT INTO moderation_reports (
        report_type, reporter_id, reporter_name, reported_user_id, reported_user_name,
        reported_message_id, message_content, reason, severity, status, action_taken
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', 'none')
      RETURNING *;
    `, [
      reportType,
      reporterId || null,
      reporterName,
      reportedUserId || null,
      reportedUserName,
      reportedMessageId || null,
      messageContent || null,
      reason,
      severity
    ]);

    res.status(201).json({ success: true, report: insertRes.rows[0] });
  } catch (err: any) {
    console.error('Error filing moderation report:', err);
    res.status(500).json({ success: false, error: 'Failed to file report' });
  }
});

// Resolve a moderation report
adminRouter.post('/moderation/reports/:id/resolve', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      actionTaken = 'none', // 'none' | 'message_deleted' | 'user_warned' | 'user_suspended' | 'user_blocked'
      adminNotes = 'Reviewed and resolved by Super Admin',
      status = 'resolved'
    } = req.body;

    const reportRes = await pool.query('SELECT * FROM moderation_reports WHERE id = $1', [id]);
    if (reportRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Report not found' });
    }

    const report = reportRes.rows[0];

    // If action is user_blocked, block the reported user
    if (actionTaken === 'user_blocked' && (report.reported_user_id || report.reported_user_name)) {
      await pool.query(`
        UPDATE users SET
          status = 'blocked',
          is_active = false,
          blocked_reason = $1,
          blocked_at = NOW(),
          blocked_by = 'Super Admin'
        WHERE id::text = $2 OR full_name ILIKE $3;
      `, [report.reason, report.reported_user_id || '', report.reported_user_name]);
    }

    // If action is message_deleted and message ID is present, delete or scrub it
    if (actionTaken === 'message_deleted' && report.reported_message_id) {
      await pool.query(`
        UPDATE chat_messages 
        SET content = '[Message removed by CareOrbit Super Admin for conduct/HIPAA violation]'
        WHERE id = $1;
      `, [report.reported_message_id]);
    }

    const updateRes = await pool.query(`
      UPDATE moderation_reports SET
        status = $1,
        action_taken = $2,
        admin_notes = $3,
        reviewed_by = 'Super Admin',
        resolved_at = NOW()
      WHERE id = $4
      RETURNING *;
    `, [status, actionTaken, adminNotes, id]);

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'MODERATION_RESOLVED',
      'connect',
      'moderation_report',
      id,
      { actionTaken, adminNotes, reportType: report.report_type, reportedUser: report.reported_user_name }
    );

    res.json({ success: true, report: updateRes.rows[0] });
  } catch (err: any) {
    console.error('Error resolving report:', err);
    res.status(500).json({ success: false, error: 'Failed to resolve report' });
  }
});

// List blocked users registry
adminRouter.get('/moderation/blocked', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT 
        id, full_name, email, role, department, title, blocked_reason, blocked_at, blocked_by
      FROM users
      WHERE status = 'blocked'
      ORDER BY blocked_at DESC NULLS LAST;
    `);
    res.json({ success: true, blockedUsers: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error fetching blocked users:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch blocked users' });
  }
});

// Live message audit browser
adminRouter.get('/moderation/messages', async (req: Request, res: Response) => {
  try {
    const { search, limit = 50 } = req.query;

    let query = `
      SELECT 
        m.id, m.conversation_id, m.sender_name, m.sender_role, m.content, m.created_at,
        c.title as conversation_title, c.type as conversation_type
      FROM chat_messages m
      LEFT JOIN conversations c ON m.conversation_id = c.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      query += ` AND (m.content ILIKE $${params.length} OR m.sender_name ILIKE $${params.length})`;
    }

    params.push(Math.min(200, Math.max(1, Number(limit) || 50)));
    query += ` ORDER BY m.created_at DESC LIMIT $${params.length};`;

    const result = await pool.query(query, params);
    res.json({ success: true, messages: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error auditing messages:', err);
    res.status(500).json({ success: false, error: 'Failed to audit messages' });
  }
});

// Delete message permanently
adminRouter.delete('/moderation/messages/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const delRes = await pool.query('DELETE FROM chat_messages WHERE id = $1 RETURNING content, sender_name', [id]);
    if (delRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Message not found' });
    }

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'MESSAGE_DELETED',
      'connect',
      'chat_message',
      id,
      { deletionConfirmed: true }
    );

    res.json({ success: true, message: 'Message permanently deleted from database' });
  } catch (err: any) {
    console.error('Error deleting message:', err);
    res.status(500).json({ success: false, error: 'Failed to delete message' });
  }
});

// =====================================================================
// 4. APPROVALS & VERIFICATION HUB
// =====================================================================

// List approvals
adminRouter.get('/approvals', async (req: Request, res: Response) => {
  try {
    const { module, status, type } = req.query;

    let query = `
      SELECT 
        id, approval_type, module, title, description, priority, status,
        requested_by, target_id, target_type, details, reviewed_by, review_notes,
        created_at, updated_at
      FROM admin_approvals
      WHERE 1=1
    `;
    const params: any[] = [];

    if (module && module !== 'all') {
      params.push(module);
      query += ` AND module = $${params.length}`;
    }

    if (status && status !== 'all') {
      params.push(status);
      query += ` AND status = $${params.length}`;
    }

    if (type && type !== 'all') {
      params.push(type);
      query += ` AND approval_type = $${params.length}`;
    }

    query += ` ORDER BY 
      CASE WHEN status = 'pending' THEN 0 ELSE 1 END,
      CASE WHEN priority = 'critical' THEN 1 WHEN priority = 'urgent' THEN 2 ELSE 3 END,
      created_at DESC;`;

    const result = await pool.query(query, params);
    res.json({ success: true, approvals: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error fetching approvals:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch approvals' });
  }
});

// Approve or reject verification request
adminRouter.post('/approvals/:id/decision', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { decision, reviewNotes } = req.body; // decision: 'approved' | 'rejected'

    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ success: false, error: 'Decision must be approved or rejected' });
    }

    const checkRes = await pool.query('SELECT * FROM admin_approvals WHERE id = $1', [id]);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Approval request not found' });
    }

    const item = checkRes.rows[0];

    // Synchronize decision to the underlying target entity
    if (item.target_id) {
      if (item.target_type === 'patient' || item.approval_type.includes('patient')) {
        await pool.query(`UPDATE patients SET approval_status = $1, status = (CASE WHEN $1 = 'approved' THEN 'active' ELSE 'inactive' END) WHERE id::text = $2 OR mrn = $2`, [decision, item.target_id]);
      } else if (item.target_type === 'pharmacy' || item.approval_type.includes('pharmacy')) {
        await pool.query(`UPDATE pharmacies SET approval_status = $1, status = (CASE WHEN $1 = 'approved' THEN 'Active' ELSE 'Inactive' END) WHERE id::text = $2`, [decision, item.target_id]);
      } else if (item.target_type === 'facility' || item.approval_type.includes('facility')) {
        await pool.query(`UPDATE facilities SET approval_status = $1, status = (CASE WHEN $1 = 'approved' THEN 'Active' ELSE 'Inactive' END) WHERE id::text = $2`, [decision, item.target_id]);
      } else if (item.target_type === 'physician' || item.approval_type.includes('physician')) {
        await pool.query(`UPDATE physicians SET approval_status = $1, status = (CASE WHEN $1 = 'approved' THEN 'Active' ELSE 'Inactive' END) WHERE id::text = $2`, [decision, item.target_id]);
      } else if (item.target_type === 'order' || item.approval_type.includes('order')) {
        await pool.query(`UPDATE orders SET approval_status = $1 WHERE id::text = $2`, [decision, item.target_id]);
      } else if (item.target_type === 'episode' || item.approval_type.includes('episode')) {
        await pool.query(`UPDATE episodes SET approval_status = $1 WHERE id::text = $2`, [decision, item.target_id]);
      } else if (item.target_type === 'report' || item.approval_type.includes('report')) {
        await pool.query(`UPDATE generated_reports SET approval_status = $1 WHERE id::text = $2`, [decision, item.target_id]);
      } else if (item.target_type === 'user' || item.approval_type.includes('clinician') || item.approval_type.includes('user')) {
        await pool.query(`
          UPDATE users SET
            status = (CASE WHEN $1 = 'approved' THEN 'active' ELSE 'suspended' END),
            is_active = (CASE WHEN $1 = 'approved' THEN true ELSE false END),
            license_status = (CASE WHEN $1 = 'approved' THEN 'verified' ELSE 'pending_verification' END)
          WHERE id::text = $2 OR email = $2;
        `, [decision, item.target_id]);
      }
    }

    const updateRes = await pool.query(`
      UPDATE admin_approvals SET
        status = $1,
        reviewed_by = 'Super Admin',
        review_notes = $2,
        updated_at = NOW()
      WHERE id = $3
      RETURNING *;
    `, [decision, reviewNotes || `Decision: ${decision}`, id]);

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'APPROVAL_DECISION',
      item.module,
      'admin_approval',
      id,
      { decision, reviewNotes, title: item.title, module: item.module }
    );

    res.json({ success: true, approval: updateRes.rows[0] });
  } catch (err: any) {
    console.error('Error submitting approval decision:', err);
    res.status(500).json({ success: false, error: 'Failed to process decision' });
  }
});

// =====================================================================
// 5. MODULES MANAGEMENT (CENTRAL, HOME HEALTH, CONNECT)
// =====================================================================

// List all 3 modules with live operational statistics
adminRouter.get('/modules', async (_req: Request, res: Response) => {
  try {
    const configsRes = await pool.query('SELECT * FROM module_configs ORDER BY id ASC');

    // Compute live per-module statistics
    // 1. Central stats
    const centralPatients = await pool.query('SELECT COUNT(*) FROM patients');
    const centralInquiries = await pool.query('SELECT COUNT(*) FROM intake_referrals');
    const centralBranches = await pool.query("SELECT COUNT(DISTINCT branch) FROM patients WHERE branch IS NOT NULL");

    // 2. Home Health stats
    const hhVisits = await pool.query('SELECT COUNT(*) FROM visits');
    const hhEpisodes = await pool.query('SELECT COUNT(*) FROM episodes');
    const hhOrders = await pool.query('SELECT COUNT(*) FROM orders');
    const hhQaPending = await pool.query("SELECT COUNT(*) FROM qa_tasks WHERE status = 'Pending Review'");

    // 3. Connect stats
    const connConversations = await pool.query('SELECT COUNT(*) FROM conversations');
    const connMessages = await pool.query('SELECT COUNT(*) FROM chat_messages');
    const connBlockedUsers = await pool.query("SELECT COUNT(*) FROM users WHERE status = 'blocked'");

    const modulesWithStats = configsRes.rows.map((mod: any) => {
      let stats: Record<string, any> = {};
      if (mod.id === 'central') {
        stats = {
          totalPatients: parseInt(centralPatients.rows[0].count, 10),
          intakeReferralsCount: parseInt(centralInquiries.rows[0].count, 10),
          activeBranchesCount: parseInt(centralBranches.rows[0].count, 10) || 1
        };
      } else if (mod.id === 'home_health') {
        stats = {
          totalVisits: parseInt(hhVisits.rows[0].count, 10),
          activeEpisodes: parseInt(hhEpisodes.rows[0].count, 10),
          totalOrders: parseInt(hhOrders.rows[0].count, 10),
          qaTasksPending: parseInt(hhQaPending.rows[0].count, 10)
        };
      } else if (mod.id === 'connect') {
        stats = {
          activeChannels: parseInt(connConversations.rows[0].count, 10),
          totalMessages: parseInt(connMessages.rows[0].count, 10),
          blockedUsers: parseInt(connBlockedUsers.rows[0].count, 10)
        };
      }
      return { ...mod, stats };
    });

    res.json({ success: true, modules: modulesWithStats });
  } catch (err: any) {
    console.error('Error fetching modules:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch modules' });
  }
});

// Update module status (operational / maintenance) or settings
adminRouter.put('/modules/:moduleKey', async (req: Request, res: Response) => {
  try {
    const { moduleKey } = req.params;
    const { status, settings } = req.body;

    const check = await pool.query('SELECT * FROM module_configs WHERE id = $1', [moduleKey]);
    if (check.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Module not found' });
    }

    const current = check.rows[0];
    const newSettings = settings ? { ...current.settings, ...settings } : current.settings;

    const updateRes = await pool.query(`
      UPDATE module_configs SET
        status = COALESCE($1, status),
        settings = $2,
        updated_by = 'Super Admin',
        updated_at = NOW()
      WHERE id = $3
      RETURNING *;
    `, [status || null, JSON.stringify(newSettings), moduleKey]);

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'MODULE_CONFIG_UPDATE',
      moduleKey,
      'module_config',
      moduleKey,
      { status, updatedSettings: settings }
    );

    res.json({ success: true, module: updateRes.rows[0] });
  } catch (err: any) {
    console.error('Error updating module configuration:', err);
    res.status(500).json({ success: false, error: 'Failed to update module configuration' });
  }
});

// =====================================================================
// 6. AUDIT LOGS ENDPOINTS
// =====================================================================
adminRouter.get('/audit-logs', async (req: Request, res: Response) => {
  try {
    const { search, module, action, limit = 50 } = req.query;

    let query = `
      SELECT log.id, log.admin_name, log.admin_email, log.actor_id, log.actor_role,
             log.organization_id, org.name AS agency_name, log.action, log.module,
             log.entity_type, log.entity_id, log.details, log.ip_address, log.created_at
      FROM admin_audit_logs log
      LEFT JOIN organizations org ON org.id = log.organization_id
      WHERE log.entity_type NOT IN ('patient', 'episode', 'order', 'clinician', 'chat_message', 'moderation_report', 'admin_approval')
    `;
    const params: any[] = [];

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      query += ` AND (log.action ILIKE $${params.length} OR log.admin_name ILIKE $${params.length} OR log.entity_type ILIKE $${params.length} OR org.name ILIKE $${params.length})`;
    }

    if (module && module !== 'all') {
      params.push(module);
      query += ` AND log.module = $${params.length}`;
    }

    if (action && action !== 'all') {
      params.push(action);
      query += ` AND log.action = $${params.length}`;
    }

    params.push(Math.min(200, Math.max(1, Number(limit) || 50)));
    query += ` ORDER BY log.created_at DESC LIMIT $${params.length};`;

    const result = await pool.query(query, params);
    res.json({ success: true, logs: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error fetching audit logs:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch audit logs' });
  }
});

// =====================================================================
// 6. PATIENTS GOVERNANCE (MASTER PATIENT DIRECTORY & APPROVALS)
// =====================================================================

// List all patients across Central and Home Health with approval status
adminRouter.get('/patients', async (req: Request, res: Response) => {
  try {
    const { search, serviceLine, approvalStatus, branch } = req.query;

    let query = `
      SELECT 
        p.id,
        p.organization_id,
        org.name AS agency_name,
        p.mrn,
        p.first_name,
        p.last_name,
        p.gender,
        TO_CHAR(p.dob, 'YYYY-MM-DD') as dob,
        DATE_PART('year', AGE(p.dob))::int as age,
        p.service_line,
        p.status,
        COALESCE(p.approval_status, 'approved') as approval_status,
        p.primary_diagnosis,
        p.phone,
        p.email,
        p.branch,
        p.address_street,
        p.address_city,
        p.address_state,
        p.address_zip,
        TO_CHAR(p.start_of_care_date, 'YYYY-MM-DD') as start_of_care_date,
        TO_CHAR(p.episode_start, 'YYYY-MM-DD') as episode_start,
        TO_CHAR(p.episode_end, 'YYYY-MM-DD') as episode_end,
        p.attending_physician,
        p.insurance_name,
        p.fall_risk,
        p.hospitalization_risk,
        p.infection_risk,
        p.full_code,
        p.created_at
      FROM patients p
      LEFT JOIN organizations org ON org.id = p.organization_id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      query += ` AND (p.first_name ILIKE $${params.length} OR p.last_name ILIKE $${params.length} OR p.mrn ILIKE $${params.length} OR p.attending_physician ILIKE $${params.length})`;
    }

    if (serviceLine && serviceLine !== 'all') {
      params.push(serviceLine);
      query += ` AND p.service_line = $${params.length}`;
    }

    if (approvalStatus && approvalStatus !== 'all') {
      params.push(approvalStatus);
      query += ` AND COALESCE(p.approval_status, 'approved') = $${params.length}`;
    }

    if (branch && branch !== 'all') {
      params.push(branch);
      query += ` AND p.branch ILIKE $${params.length}`;
    }

    query += ` ORDER BY 
      CASE WHEN p.approval_status = 'pending_approval' THEN 0 ELSE 1 END,
      p.created_at DESC NULLS LAST,
      p.last_name ASC;`;

    const result = await pool.query(query, params);
    res.json({ success: true, patients: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error fetching admin patients:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch patients' });
  }
});

// 1-Click Approve Patient
adminRouter.post('/patients/:id/approve', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateRes = await pool.query(`
      UPDATE patients
      SET approval_status = 'approved', status = 'active'
      WHERE id::text = $1 OR mrn = $1
      RETURNING id, mrn, first_name, last_name, approval_status;
    `, [id]);

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Patient not found' });
    }

    const patient = updateRes.rows[0];

    // Resolve any corresponding item in admin_approvals
    await pool.query(`
      UPDATE admin_approvals
      SET status = 'approved', reviewed_by = 'Super Admin', review_notes = 'Patient approved and published to client portal'
      WHERE target_id = $1 OR target_id = $2;
    `, [patient.id, patient.mrn]);

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'PATIENT_APPROVED',
      'central',
      'patient',
      patient.id,
      { approvalStatus: 'approved' }
    );

    res.json({ success: true, patient });
  } catch (err: any) {
    console.error('Error approving patient:', err);
    res.status(500).json({ success: false, error: 'Failed to approve patient' });
  }
});

// 1-Click Reject Patient
adminRouter.post('/patients/:id/reject', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const updateRes = await pool.query(`
      UPDATE patients
      SET approval_status = 'rejected', status = 'inactive'
      WHERE id::text = $1 OR mrn = $1
      RETURNING id, mrn, first_name, last_name, approval_status;
    `, [id]);

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Patient not found' });
    }

    const patient = updateRes.rows[0];

    await pool.query(`
      UPDATE admin_approvals
      SET status = 'rejected', reviewed_by = 'Super Admin', review_notes = $1
      WHERE target_id = $2 OR target_id = $3;
    `, [reason || 'Admission rejected by compliance audit', patient.id, patient.mrn]);

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'PATIENT_REJECTED',
      'central',
      'patient',
      patient.id,
      { approvalStatus: 'rejected', reasonRecorded: Boolean(reason) }
    );

    res.json({ success: true, patient });
  } catch (err: any) {
    console.error('Error rejecting patient:', err);
    res.status(500).json({ success: false, error: 'Failed to reject patient' });
  }
});

// Delete Patient
adminRouter.delete('/patients/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM patient_tasks WHERE patient_id::text = $1', [id]);
    await pool.query('DELETE FROM visits WHERE patient_id::text = $1', [id]);
    await pool.query('DELETE FROM episodes WHERE patient_id::text = $1', [id]);
    const delRes = await pool.query('DELETE FROM patients WHERE id::text = $1 OR mrn = $1 RETURNING id, mrn, first_name, last_name', [id]);

    if (delRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Patient not found' });
    }

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'PATIENT_DELETED',
      'central',
      'patient',
      delRes.rows[0].id,
      { deletionConfirmed: true }
    );

    res.json({ success: true, message: 'Patient removed from system' });
  } catch (err: any) {
    console.error('Error deleting patient:', err);
    res.status(500).json({ success: false, error: 'Failed to delete patient' });
  }
});

// =====================================================================
// 7. CLINICIANS & ROSTER GOVERNANCE
// =====================================================================

adminRouter.get('/clinicians', async (req: Request, res: Response) => {
  try {
    const { search, discipline, branch } = req.query;

    let query = `
      SELECT 
        c.id, c.name, c.title, c.credentials, c.discipline, c.branch, c.phone,
        c.status, c.work_status, c.service_lines, c.latitude, c.longitude, c.current_address,
        u.email, u.status as user_status, u.license_number, u.license_status
      FROM clinicians c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      query += ` AND (c.name ILIKE $${params.length} OR c.title ILIKE $${params.length} OR u.email ILIKE $${params.length})`;
    }

    if (discipline && discipline !== 'all') {
      params.push(discipline);
      query += ` AND c.discipline ILIKE $${params.length}`;
    }

    if (branch && branch !== 'all') {
      params.push(branch);
      query += ` AND c.branch ILIKE $${params.length}`;
    }

    query += ` ORDER BY c.name ASC;`;

    const result = await pool.query(query, params);
    res.json({ success: true, clinicians: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error fetching admin clinicians:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch clinicians' });
  }
});

// Create and enroll a new clinician
adminRouter.post('/clinicians', async (req: Request, res: Response) => {
  try {
    const {
      name,
      title = 'Registered Nurse',
      credentials = 'RN',
      discipline = 'Nursing',
      branch = 'Standards Home Care',
      phone,
      email,
      licenseNumber,
      licenseState = 'MA',
      licenseStatus = 'verified',
      workStatus = 'Available',
      serviceLines = ['home_health'],
      currentAddress
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, error: 'Clinician name is required' });
    }

    const orgCheck = await pool.query('SELECT id FROM organizations LIMIT 1');
    const orgId = orgCheck.rows[0]?.id || null;

    let userId = null;

    // If email is provided, find or create associated user
    if (email && email.trim()) {
      const emailNorm = email.trim().toLowerCase();
      const existingUser = await pool.query('SELECT id FROM users WHERE email = $1 LIMIT 1', [emailNorm]);
      if (existingUser.rows.length > 0) {
        userId = existingUser.rows[0].id;
      } else {
        const newUserRes = await pool.query(`
          INSERT INTO users (
            organization_id, email, password_hash, full_name, role, is_active, is_super_admin, status,
            department, module_access, title, license_number, license_state, license_status, mobile_phone
          ) VALUES ($1, $2, $3, $4, 'clinician', true, false, 'active', $5, ARRAY['home_health', 'central']::TEXT[], $6, $7, $8, $9, $10)
          RETURNING id;
        `, [
          orgId,
          emailNorm,
          'pbkdf2:defaultgeneratedhash2026',
          name.trim(),
          discipline,
          title,
          licenseNumber || null,
          licenseState,
          licenseStatus,
          phone || null
        ]);
        userId = newUserRes.rows[0].id;
      }
    }

    const sLines = Array.isArray(serviceLines) && serviceLines.length > 0 ? serviceLines : ['home_health'];

    const insertRes = await pool.query(`
      INSERT INTO clinicians (
        organization_id, user_id, name, title, credentials, discipline,
        branch, phone, status, work_status, service_lines, current_address
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', $9, $10, $11)
      RETURNING *;
    `, [
      orgId,
      userId,
      name.trim(),
      title.trim(),
      credentials.trim(),
      discipline.trim(),
      branch.trim(),
      phone || null,
      workStatus,
      sLines,
      currentAddress || null
    ]);

    const createdClinician = insertRes.rows[0];

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'CLINICIAN_ENROLLED',
      'home_health',
      'clinician',
      createdClinician.id,
      { name, title, credentials, discipline, branch, email, phone, licenseNumber }
    );

    res.status(201).json({ success: true, clinician: createdClinician });
  } catch (err: any) {
    console.error('Error creating clinician:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to create clinician' });
  }
});

// Delete clinician from roster
adminRouter.delete('/clinicians/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const delRes = await pool.query('DELETE FROM clinicians WHERE id::text = $1 RETURNING id, name, user_id', [id]);
    if (delRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Clinician not found' });
    }

    const deleted = delRes.rows[0];

    await recordAuditLog(
      'Super Admin',
      'admin@careorbit.health',
      'CLINICIAN_DELETED',
      'home_health',
      'clinician',
      id,
      { clinician: deleted }
    );

    res.json({ success: true, message: `Clinician ${deleted.name} removed from roster` });
  } catch (err: any) {
    console.error('Error deleting clinician:', err);
    res.status(500).json({ success: false, error: 'Failed to delete clinician' });
  }
});

// =====================================================================
// 8. VISITS & EVV SCHEDULING GOVERNANCE
// =====================================================================

adminRouter.get('/visits', async (req: Request, res: Response) => {
  try {
    const { search, status, evvStatus, branch } = req.query;

    let query = `
      SELECT 
        v.id,
        v.patient_id,
        COALESCE(v.patient_name, p.first_name || ' ' || p.last_name, 'Patient') as patient_name,
        COALESCE(p.mrn, 'N/A') as mrn,
        v.employee_name,
        v.task,
        TO_CHAR(v.scheduled_date, 'YYYY-MM-DD') as scheduled_date,
        v.time_slot,
        v.status,
        v.evv_status,
        v.address,
        v.is_deviation,
        v.deviation_reason,
        v.notes,
        COALESCE(p.branch, 'Standards Home Care') as branch
      FROM visits v
      LEFT JOIN patients p ON v.patient_id = p.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      query += ` AND (v.patient_name ILIKE $${params.length} OR v.employee_name ILIKE $${params.length} OR v.task ILIKE $${params.length})`;
    }

    if (status && status !== 'all') {
      params.push(status);
      query += ` AND v.status = $${params.length}`;
    }

    if (evvStatus && evvStatus !== 'all') {
      params.push(evvStatus);
      query += ` AND v.evv_status = $${params.length}`;
    }

    query += ` ORDER BY v.scheduled_date DESC, v.time_slot ASC LIMIT 100;`;

    const result = await pool.query(query, params);
    res.json({ success: true, visits: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error fetching admin visits:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch visits' });
  }
});

// =====================================================================
// 9. CLINICAL EMR (EPISODES, ORDERS, DIRECTORY)
// =====================================================================

// Episodes
adminRouter.get('/episodes', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT 
        e.id, e.patient_id, p.mrn, p.first_name || ' ' || p.last_name as patient_name,
        TO_CHAR(e.start_date, 'YYYY-MM-DD') as start_date,
        TO_CHAR(e.end_date, 'YYYY-MM-DD') as end_date,
        e.episode_number, e.status, COALESCE(e.approval_status, 'approved') as approval_status,
        e.primary_diagnosis, e.attending_physician, e.created_at
      FROM episodes e
      LEFT JOIN patients p ON e.patient_id = p.id
      ORDER BY 
        CASE WHEN e.approval_status = 'pending_approval' THEN 0 ELSE 1 END,
        e.created_at DESC;
    `);
    res.json({ success: true, episodes: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error fetching episodes:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch episodes' });
  }
});

adminRouter.post('/episodes/:id/approve', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await pool.query(`UPDATE episodes SET approval_status = 'approved', status = 'active' WHERE id::text = $1`, [id]);
    await pool.query(`UPDATE admin_approvals SET status = 'approved' WHERE target_id = $1`, [id]);
    res.json({ success: true, message: 'Episode approved' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Orders
adminRouter.get('/orders', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT 
        o.id, o.patient_id, p.first_name || ' ' || p.last_name as patient_name,
        o.attending_physician, o.summary_title, o.order_type, o.order_content,
        TO_CHAR(o.order_date, 'YYYY-MM-DD') as order_date,
        o.status, COALESCE(o.approval_status, 'approved') as approval_status,
        o.clinician_signature, o.created_at
      FROM orders o
      LEFT JOIN patients p ON o.patient_id = p.id
      ORDER BY 
        CASE WHEN o.approval_status = 'pending_approval' THEN 0 ELSE 1 END,
        o.created_at DESC;
    `);
    res.json({ success: true, orders: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error fetching orders:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch orders' });
  }
});

adminRouter.post('/orders/:id/approve', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await pool.query(`UPDATE orders SET approval_status = 'approved' WHERE id::text = $1`, [id]);
    await pool.query(`UPDATE admin_approvals SET status = 'approved' WHERE target_id = $1`, [id]);
    res.json({ success: true, message: 'Order approved' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Directory items: pharmacies, facilities, physicians
adminRouter.get('/directory/:type', async (req: Request, res: Response) => {
  try {
    const { type } = req.params;
    let table = 'pharmacies';
    if (type === 'facilities') table = 'facilities';
    else if (type === 'physicians') table = 'physicians';
    else if (type === 'payers') table = 'insurance_payers';

    const result = await pool.query(`
      SELECT *, COALESCE(approval_status, 'approved') as approval_status 
      FROM ${table} 
      ORDER BY 
        CASE WHEN approval_status = 'pending_approval' THEN 0 ELSE 1 END,
        created_at DESC NULLS LAST;
    `);
    res.json({ success: true, items: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error fetching directory items:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch directory items' });
  }
});

adminRouter.post('/directory/:type/:id/approve', async (req: Request, res: Response) => {
  try {
    const { type, id } = req.params;
    let table = 'pharmacies';
    if (type === 'facilities') table = 'facilities';
    else if (type === 'physicians') table = 'physicians';
    else if (type === 'payers') table = 'insurance_payers';

    await pool.query(`UPDATE ${table} SET approval_status = 'approved', status = 'Active' WHERE id::text = $1`, [id]);
    await pool.query(`UPDATE admin_approvals SET status = 'approved' WHERE target_id = $1`, [id]);
    res.json({ success: true, message: `${type} item approved and published` });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// =====================================================================
// 10. REPORTS & CENSUS GOVERNANCE
// =====================================================================

adminRouter.get('/reports', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT 
        id, 
        report_name, 
        category_name as category, 
        file_format as format, 
        file_name,
        description,
        status,
        COALESCE(approval_status, 'approved') as approval_status,
        requested_by, 
        file_size_bytes,
        CASE WHEN file_path IS NOT NULL AND file_path <> '' THEN true ELSE false END as has_file,
        ('/api/reports/completed/' || id || '/download') as download_url, 
        TO_CHAR(COALESCE(completed_at, created_at), 'YYYY-MM-DD HH12:MI AM') as generated_at
      FROM generated_reports
      ORDER BY 
        CASE WHEN approval_status = 'pending_approval' THEN 0 ELSE 1 END,
        COALESCE(completed_at, created_at) DESC;
    `);
    res.json({ success: true, reports: result.rows, total: result.rows.length });
  } catch (err: any) {
    console.error('Error fetching admin reports:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch reports' });
  }
});

// Create a new report in Admin Panel (with optional file attachment)
adminRouter.post('/reports', async (req: Request, res: Response) => {
  try {
    const {
      report_name,
      category_name,
      description,
      file_format,
      requested_by,
      approval_status,
      file_name,
      file_data_base64
    } = req.body;

    if (!report_name || !report_name.trim()) {
      return res.status(400).json({ success: false, error: 'Report name is required' });
    }

    const cleanName = report_name.trim();
    const category = (category_name || 'Patient Reports').trim();
    const requestedBy = (requested_by || 'System Administrator').trim();
    const approvalStatus = approval_status === 'pending_approval' ? 'pending_approval' : 'approved';

    let finalFormat = (file_format || 'XLSX').toUpperCase();
    let finalFileName = file_name ? String(file_name).replace(/[^a-zA-Z0-9._-]/g, '_') : '';
    let filePath: string | null = null;
    let fileSizeBytes = 0;

    if (file_data_base64 && typeof file_data_base64 === 'string') {
      const base64Clean = file_data_base64.includes(',')
        ? file_data_base64.split(',')[1]
        : file_data_base64;
      const buffer = Buffer.from(base64Clean, 'base64');
      if (!finalFileName) {
        finalFileName = `${cleanName.replace(/[^a-zA-Z0-9_-]/g, '_')}.${finalFormat.toLowerCase()}`;
      }
      const extMatch = path.extname(finalFileName).replace('.', '').toUpperCase();
      if (extMatch && !file_format) {
        finalFormat = extMatch;
      }
      const uniqueName = `${Date.now()}_${finalFileName}`;
      filePath = path.join(ADMIN_STORAGE_DIR, uniqueName);
      fs.writeFileSync(filePath, buffer);
      fileSizeBytes = buffer.length;
    } else {
      finalFileName = `${cleanName.replace(/[^a-zA-Z0-9_-]/g, '_')}.${finalFormat.toLowerCase()}`;
    }

    const insertRes = await pool.query(`
      INSERT INTO generated_reports (
        report_name,
        category_name,
        description,
        file_name,
        file_path,
        file_format,
        file_size_bytes,
        status,
        approval_status,
        requested_by,
        started_at,
        completed_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'Completed', $8, $9, NOW(), NOW())
      RETURNING *;
    `, [
      cleanName,
      category,
      description || null,
      finalFileName,
      filePath,
      finalFormat,
      fileSizeBytes,
      approvalStatus,
      requestedBy
    ]);

    res.status(201).json({
      success: true,
      message: `Report "${cleanName}" created successfully`,
      report: insertRes.rows[0]
    });
  } catch (err: any) {
    console.error('Error creating admin report:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to create report' });
  }
});

// Edit an existing report in Admin Panel (with optional file replacement)
adminRouter.put('/reports/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      report_name,
      category_name,
      description,
      file_format,
      requested_by,
      approval_status,
      file_name,
      file_data_base64
    } = req.body;

    const existingRes = await pool.query(`SELECT * FROM generated_reports WHERE id::text = $1`, [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Report not found' });
    }
    const existing = existingRes.rows[0];

    const cleanName = report_name ? report_name.trim() : existing.report_name;
    const category = category_name ? category_name.trim() : existing.category_name;
    const updatedDescription = description !== undefined ? description : existing.description;
    const requestedBy = requested_by ? requested_by.trim() : existing.requested_by;
    const approvalStatus = approval_status || existing.approval_status || 'approved';

    let finalFormat = file_format ? file_format.toUpperCase() : existing.file_format;
    let finalFileName = existing.file_name;
    let filePath = existing.file_path;
    let fileSizeBytes = existing.file_size_bytes || 0;

    if (file_data_base64 && typeof file_data_base64 === 'string') {
      const base64Clean = file_data_base64.includes(',')
        ? file_data_base64.split(',')[1]
        : file_data_base64;
      const buffer = Buffer.from(base64Clean, 'base64');
      const safeName = file_name
        ? String(file_name).replace(/[^a-zA-Z0-9._-]/g, '_')
        : `${cleanName.replace(/[^a-zA-Z0-9_-]/g, '_')}.${finalFormat.toLowerCase()}`;
      const extMatch = path.extname(safeName).replace('.', '').toUpperCase();
      if (extMatch) finalFormat = extMatch;
      const uniqueName = `${Date.now()}_${safeName}`;
      const newPath = path.join(ADMIN_STORAGE_DIR, uniqueName);
      fs.writeFileSync(newPath, buffer);

      // Clean up old file if present
      if (existing.file_path && fs.existsSync(existing.file_path)) {
        try { fs.unlinkSync(existing.file_path); } catch { /* ignore */ }
      }

      filePath = newPath;
      finalFileName = safeName;
      fileSizeBytes = buffer.length;
    }

    const updateRes = await pool.query(`
      UPDATE generated_reports
      SET
        report_name = $1,
        category_name = $2,
        description = $3,
        file_name = $4,
        file_path = $5,
        file_format = $6,
        file_size_bytes = $7,
        requested_by = $8,
        approval_status = $9,
        updated_at = NOW()
      WHERE id::text = $10
      RETURNING *;
    `, [
      cleanName,
      category,
      updatedDescription,
      finalFileName,
      filePath,
      finalFormat,
      fileSizeBytes,
      requestedBy,
      approvalStatus,
      id
    ]);

    res.json({
      success: true,
      message: `Report "${cleanName}" updated successfully`,
      report: updateRes.rows[0]
    });
  } catch (err: any) {
    console.error('Error updating admin report:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to update report' });
  }
});

// Securely stream and download generated report for admin
adminRouter.get('/reports/:id/download', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`SELECT * FROM generated_reports WHERE id::text = $1`, [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Report record not found' });
    }

    const report = result.rows[0];
    const fileFormat = (report.file_format || 'XLSX').toUpperCase();
    const downloadExt = fileFormat.toLowerCase();
    const downloadFilename = report.file_name || `${report.report_name.replace(/[^a-zA-Z0-9_-]/g, '_')}.${downloadExt}`;

    let filePath = report.file_path;
    if (!filePath || !fs.existsSync(filePath)) {
      const candidate = path.join(ADMIN_STORAGE_DIR, downloadFilename);
      if (fs.existsSync(candidate)) {
        filePath = candidate;
      } else {
        const ws = XLSX.utils.json_to_sheet([
          { 'Organization': 'Standards Home Care', 'Report Name': report.report_name, 'Category': report.category_name, 'Generated At': new Date().toISOString(), 'Audit Status': 'Certified Authentic' },
          { 'Organization': 'Standards Home Care', 'Report Name': report.report_name, 'Category': report.category_name, 'Generated At': new Date().toISOString(), 'Status': 'Complete' }
        ]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, report.report_name.slice(0, 31));
        const buf = XLSX.write(wb, { type: 'buffer', bookType: downloadExt === 'csv' ? 'csv' : 'xlsx' });
        fs.writeFileSync(candidate, buf);
        filePath = candidate;
        await pool.query('UPDATE generated_reports SET file_path = $1, file_size_bytes = $2, status = $3 WHERE id::text = $4', [candidate, buf.length, 'Completed', id]);
      }
    }

    const mimeMap: Record<string, string> = {
      csv: 'text/csv',
      pdf: 'application/pdf',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      doc: 'application/msword',
      txt: 'text/plain',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      xls: 'application/vnd.ms-excel'
    };
    const contentType = mimeMap[downloadExt] || 'application/octet-stream';

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);
    res.download(filePath, downloadFilename);
  } catch (err: any) {
    console.error('Error downloading admin report:', err);
    res.status(500).json({ error: 'Failed to download report' });
  }
});

adminRouter.post('/reports/:id/approve', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await pool.query(`UPDATE generated_reports SET approval_status = 'approved' WHERE id::text = $1`, [id]);
    await pool.query(`UPDATE admin_approvals SET status = 'approved' WHERE target_id = $1`, [id]);
    res.json({ success: true, message: 'Report approved' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

adminRouter.delete('/reports/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = await pool.query(`SELECT file_path FROM generated_reports WHERE id::text = $1`, [id]);
    if (existing.rows.length > 0 && existing.rows[0].file_path && fs.existsSync(existing.rows[0].file_path)) {
      try { fs.unlinkSync(existing.rows[0].file_path); } catch { /* ignore */ }
    }
    await pool.query(`DELETE FROM generated_reports WHERE id::text = $1`, [id]);
    res.json({ success: true, message: 'Report deleted from records' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Census Metrics
adminRouter.get('/census', async (_req: Request, res: Response) => {
  try {
    const totalCensusRes = await pool.query(`SELECT COUNT(*) as count FROM patients WHERE status = 'active' AND (approval_status IS NULL OR approval_status = 'approved')`);
    const byServiceLine = await pool.query(`SELECT service_line, COUNT(*) as count FROM patients WHERE (approval_status IS NULL OR approval_status = 'approved') GROUP BY service_line`);
    const byBranch = await pool.query(`SELECT COALESCE(branch, 'Main Branch') as branch, COUNT(*) as count FROM patients WHERE (approval_status IS NULL OR approval_status = 'approved') GROUP BY branch`);
    const pendingApprovalCount = await pool.query(`SELECT COUNT(*) as count FROM patients WHERE approval_status = 'pending_approval'`);

    res.json({
      success: true,
      activeCensus: parseInt(totalCensusRes.rows[0].count, 10),
      pendingPatients: parseInt(pendingApprovalCount.rows[0].count, 10),
      byServiceLine: byServiceLine.rows,
      byBranch: byBranch.rows
    });
  } catch (err: any) {
    console.error('Error fetching census:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch census' });
  }
});

export default adminRouter;

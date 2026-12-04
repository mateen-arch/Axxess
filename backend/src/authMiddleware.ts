import { NextFunction, Request, Response } from 'express';
import { pool } from './db';
import { verifyToken } from './authUtils';
import { waitForTenantSchema, withTenantDatabaseContext } from './db';

export interface AuthenticatedPrincipal {
  id: string;
  email: string;
  fullName: string;
  role: string;
  organizationId: string | null;
  isSuperAdmin: boolean;
  mustChangePassword: boolean;
  moduleAccess: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedPrincipal;
    }
  }
}

async function resolveActivePrincipal(req: Request): Promise<AuthenticatedPrincipal | null> {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const payload = verifyToken(token);
  if (!payload?.id) return null;

  // The database remains authoritative for role, status, and agency membership.
  const result = await pool.query(
    `SELECT u.id, u.email, u.full_name, u.role, u.organization_id, u.is_super_admin, u.must_change_password, u.module_access,
            u.status, u.is_active, o.is_active AS organization_is_active
     FROM users u
     LEFT JOIN organizations o ON o.id = u.organization_id
     WHERE u.id::text = $1
     LIMIT 1`,
    [payload.id]
  );
  const user = result.rows[0];
  if (!user || user.status !== 'active' || user.is_active === false ||
      (user.organization_id && user.organization_is_active !== true)) return null;

  return {
    id: String(user.id),
    email: String(user.email),
    fullName: String(user.full_name),
    role: String(user.role),
    organizationId: user.organization_id ? String(user.organization_id) : null,
    isSuperAdmin: Boolean(user.is_super_admin) || user.role === 'super_admin',
    mustChangePassword: Boolean(user.must_change_password) || Boolean(payload.mustChangePassword),
    moduleAccess: Array.isArray(user.module_access) ? user.module_access : ['central', 'home_health', 'connect'],
  };
}

export async function requireAgencyUser(req: Request, res: Response, next: NextFunction) {
  try {
    await waitForTenantSchema();
    const principal = await resolveActivePrincipal(req);
    if (!principal) {
      return res.status(401).json({ success: false, error: 'Authentication required or session expired.' });
    }
    if (principal.isSuperAdmin || !principal.organizationId) {
      return res.status(403).json({ success: false, error: 'An active agency account is required.' });
    }
    if (principal.mustChangePassword) {
      return res.status(403).json({ success: false, error: 'Change your temporary password before using CareOrbit.', mustChangePassword: true });
    }
    req.auth = principal;
    return withTenantDatabaseContext({ organizationId: principal.organizationId! }, next);
  } catch (error) {
    console.error('Failed to resolve agency session:', error);
    return res.status(500).json({ success: false, error: 'Unable to verify account access.' });
  }
}

export function requireAgencyAdmin(req: Request, res: Response, next: NextFunction) {
  const role = req.auth?.role?.toLowerCase();
  if (!req.auth?.organizationId || req.auth.isSuperAdmin || !['admin', 'agency_admin', 'administrator'].includes(role || '')) {
    return res.status(403).json({ success: false, error: 'Agency administrator access is required.' });
  }
  return next();
}

export function requireModuleAccess(moduleName: 'central' | 'home_health' | 'connect') {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth?.moduleAccess?.includes(moduleName)) return res.status(403).json({ success: false, error: `This account does not have ${moduleName.replace('_', ' ')} workspace access.` });
    return next();
  };
}

export async function requirePlatformAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    await waitForTenantSchema();
    const principal = await resolveActivePrincipal(req);
    if (!principal) {
      return res.status(401).json({ success: false, error: 'Authentication required or session expired.' });
    }
    if (!principal.isSuperAdmin || principal.role !== 'super_admin') {
      return res.status(403).json({ success: false, error: 'Platform administrator access is required.' });
    }
    req.auth = principal;
    return withTenantDatabaseContext({ platformAdmin: true }, next);
  } catch (error) {
    console.error('Failed to resolve platform admin session:', error);
    return res.status(500).json({ success: false, error: 'Unable to verify administrator access.' });
  }
}

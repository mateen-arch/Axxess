import pg from 'pg';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const API = process.env.API_BASE || 'http://127.0.0.1:5001';
const DB_URL = process.env.DATABASE_URL || 'postgresql://qa_admin@127.0.0.1:54321/axxess_qa_full';

const pool = new pg.Pool({ connectionString: DB_URL });

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

async function login(email, password) {
  const res = await fetch(`${API}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(data)}`);
  return data.token;
}

async function probe(token, method, urlPath, body) {
  const opts = {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(`${API}${urlPath}`, opts);
  return res.status;
}

async function main() {
  const client = await pool.connect();
  const orgSlug = `qa-mod2-${Date.now()}`;
  const pw = 'QaMatrix!2345';
  const pwHash = hashPassword(pw);

  let orgId;
  let patientId;
  let hcClientId;
  const users = {};
  try {
    const orgRes = await client.query(
      `INSERT INTO organizations (name, code) VALUES ($1, $2) RETURNING id`,
      [`QA Module Matrix ${orgSlug}`, orgSlug]
    );
    orgId = orgRes.rows[0].id;

    const specs = [
      { key: 'centralOnly', role: 'agency_admin', mods: ['central'] },
      { key: 'hhOnly', role: 'agency_admin', mods: ['home_health'] },
      { key: 'hcOnly', role: 'agency_admin', mods: ['home_care'] },
      { key: 'connectOnly', role: 'agency_admin', mods: ['connect'] },
      { key: 'clinician', role: 'clinician', mods: ['home_health', 'home_care'] },
      { key: 'staff', role: 'staff', mods: ['central'] }
    ];

    for (const s of specs) {
      const email = `${s.key}.${orgSlug}@example.test`;
      await client.query(
        `INSERT INTO users (organization_id, email, password_hash, full_name, role, status, is_active, module_access, must_change_password)
         VALUES ($1, $2, $3, $4, $5, 'active', true, $6::text[], false)`,
        [orgId, email, pwHash, `${s.key} Tester`, s.role, s.mods]
      );
      users[s.key] = await login(email, pw);
    }

    // Create a real Home Health patient
    const patRes = await client.query(
      `INSERT INTO patients (organization_id, mrn, first_name, last_name, status)
       VALUES ($1, $2, 'QA', 'Patient', 'active') RETURNING id`,
      [orgId, `MRN-${Date.now()}`]
    );
    patientId = patRes.rows[0].id;

    // Create a real Home Care client (patients table with service_line = 'home_care')
    const hcRes = await client.query(
      `INSERT INTO patients (organization_id, mrn, first_name, last_name, service_line, status)
       VALUES ($1, $2, 'QA', 'HCClient', 'home_care', 'active') RETURNING id`,
      [orgId, `HC-${Date.now()}`]
    );
    hcClientId = hcRes.rows[0].id;
  } finally {
    client.release();
  }

  // Only REAL routes verified in backend/src/index.ts & backend/src/adminRoutes.ts
  const checks = [
    // Home Health endpoints
    { module: 'home_health', method: 'GET', path: '/api/patients', deniedFor: ['centralOnly', 'hcOnly', 'connectOnly'] },
    { module: 'home_health', method: 'GET', path: `/api/patients/${patientId}`, deniedFor: ['centralOnly', 'hcOnly', 'connectOnly'] },
    { module: 'home_health', method: 'PATCH', path: `/api/patients/${patientId}/status`, body: { status: 'discharged' }, deniedFor: ['centralOnly', 'hcOnly', 'connectOnly'] },
    { module: 'home_health', method: 'GET', path: '/api/episodes', deniedFor: ['centralOnly', 'hcOnly', 'connectOnly'] },
    { module: 'home_health', method: 'GET', path: '/api/schedule', deniedFor: ['centralOnly', 'hcOnly', 'connectOnly'] },
    { module: 'home_health', method: 'GET', path: '/api/orders', deniedFor: ['centralOnly', 'hcOnly', 'connectOnly'] },
    { module: 'home_health', method: 'GET', path: '/api/communication-notes', deniedFor: ['centralOnly', 'hcOnly', 'connectOnly'] },
    // Home Care endpoints (verified in index.ts)
    { module: 'home_care', method: 'GET', path: '/api/homecare/clients', deniedFor: ['centralOnly', 'hhOnly', 'connectOnly'] },
    { module: 'home_care', method: 'GET', path: `/api/homecare/clients/${hcClientId}`, deniedFor: ['centralOnly', 'hhOnly', 'connectOnly'] },
    { module: 'home_care', method: 'GET', path: '/api/homecare/alerts', deniedFor: ['centralOnly', 'hhOnly', 'connectOnly'] },
    { module: 'home_care', method: 'GET', path: '/api/homecare/dashboard', deniedFor: ['centralOnly', 'hhOnly', 'connectOnly'] },
    // Central endpoints
    { module: 'central', method: 'GET', path: '/api/physicians', deniedFor: ['hhOnly', 'hcOnly', 'connectOnly'] },
    // Connect endpoints
    { module: 'connect', method: 'GET', path: '/api/connect/messages', deniedFor: ['centralOnly', 'hhOnly', 'hcOnly'] },
    // Admin endpoints
    { module: 'super_admin', method: 'GET', path: '/api/admin/agencies', deniedFor: ['centralOnly', 'hhOnly', 'hcOnly', 'connectOnly', 'clinician', 'staff'] },
    { module: 'super_admin', method: 'GET', path: '/api/admin/users', deniedFor: ['centralOnly', 'hhOnly', 'hcOnly', 'connectOnly', 'clinician', 'staff'] }
  ];

  const exposed = [];
  const properlyDenied = [];
  const missingRoutes = [];

  for (const c of checks) {
    for (const userKey of c.deniedFor) {
      const status = await probe(users[userKey], c.method, c.path, c.body);
      if (status === 404) {
        missingRoutes.push({ module: c.module, method: c.method, path: c.path, userKey, status });
      } else if (status !== 403 && status !== 401) {
        exposed.push({ module: c.module, method: c.method, path: c.path, userKey, status });
      } else {
        properlyDenied.push({ module: c.module, method: c.method, path: c.path, userKey, status });
      }
    }
  }

  // Confirm DB state after unauthorized PATCH
  const patCheck = await pool.query('SELECT status FROM patients WHERE id = $1', [patientId]);
  const unauthorizedWritePersisted = patCheck.rows[0]?.status === 'discharged';

  const summary = {
    totalChecks: exposed.length + properlyDenied.length + missingRoutes.length,
    exposedCount: exposed.length,
    properlyDeniedCount: properlyDenied.length,
    missingRoutesCount: missingRoutes.length,
    unauthorizedWritePersisted,
    exposed
  };

  fs.writeFileSync(path.join('D:\\Axxess\\qa', 'module-role-matrix.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({
    totalChecks: summary.totalChecks,
    exposedCount: summary.exposedCount,
    properlyDeniedCount: summary.properlyDeniedCount,
    missingRoutesCount: summary.missingRoutesCount,
    unauthorizedWritePersisted: summary.unauthorizedWritePersisted
  }));

  await pool.end();
  if (exposed.length > 0 || missingRoutes.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

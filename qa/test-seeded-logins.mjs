import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const databaseUrl = process.env.DATABASE_URL || 'postgresql://qa_admin@127.0.0.1:54321/axxess_qa_full';
if (!/^postgresql:\/\/[^@]+@127\.0\.0\.1:54321\/axxess_qa_full$/.test(databaseUrl)) throw new Error('Refusing to test accounts outside the isolated QA database.');
const api = 'http://127.0.0.1:5001';
const source = fs.readFileSync(path.resolve('backend/src/seedSuperAdmin.ts'), 'utf8');
const fallback = source.match(/let defaultPw\s*=\s*'([^']+)'/)?.[1];
const byEmail = new Map([...source.matchAll(/if \(lowerEmail === '([^']+)'\) \{\s*defaultPw\s*=\s*'([^']+)'/g)].map((m) => [m[1].toLowerCase(), m[2]]));
if (!fallback || byEmail.size < 2) throw new Error('Seed credential patterns changed; refusing to guess credentials.');

const pool = new pg.Pool({ connectionString: databaseUrl });
try {
  const { rows } = await pool.query(`SELECT email, role, is_super_admin, is_active, status, password_hash, must_change_password
    FROM users WHERE email NOT LIKE 'qa-%@example.invalid' ORDER BY email`);
  let attempted = 0, authenticated = 0, expectedDenied = 0, unexpected = 0, superAdminAuthenticated = false;
  for (const user of rows) {
    const candidate = byEmail.get(String(user.email).toLowerCase()) || fallback;
    const platform = Boolean(user.is_super_admin) || user.role === 'super_admin';
    const route = platform ? '/api/admin/auth/login' : '/api/auth/login';
    const response = await fetch(`${api}${route}`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: candidate })
    });
    const payload = await response.json().catch(() => ({}));
    attempted++;
    if (response.ok && payload.token) { authenticated++; if (platform) superAdminAuthenticated = true; }
    else if (user.is_active === false || user.status !== 'active') expectedDenied++;
    else unexpected++;
  }
  console.log(JSON.stringify({ seededAccounts: rows.length, attempted, authenticatedWithSeedFallback: authenticated, superAdminAuthenticated, expectedInactiveDenials: expectedDenied, unexpectedResults: unexpected }));
  if (unexpected) process.exitCode = 1;
} finally { await pool.end(); }

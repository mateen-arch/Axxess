import fs from 'node:fs';
import path from 'node:path';

const base = process.env.QA_API_URL || 'http://127.0.0.1:5001';
if (new URL(base).hostname !== '127.0.0.1') throw new Error('Refusing a non-loopback API target.');
const sources = [
  { file: 'backend/src/index.ts', prefix: '', publicBoundary: /app\.use\('\/api', requireAgencyUser\)/ },
  { file: 'backend/src/adminRoutes.ts', prefix: '/api/admin', publicBoundary: null }
];
const routes = [];
for (const { file, prefix, publicBoundary } of sources) {
  const lines = fs.readFileSync(path.resolve(file), 'utf8').split(/\r?\n/);
  const boundary = publicBoundary ? lines.findIndex((line) => publicBoundary.test(line)) + 1 : Infinity;
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/\b(?:app|adminRouter)\.(get|post|put|patch|delete)\s*\(\s*(['"`])([^'"`]+)\2/);
    if (!match) continue;
    const method = match[1].toUpperCase();
    const route = `${prefix}${match[3]}`;
    const publicRoute = file.endsWith('adminRoutes.ts') ? route === '/api/admin/auth/login' : i + 1 < boundary;
    routes.push({ method, route, file, line: i + 1, publicRoute });
  }
}

const replaceParams = (route) => route.replace(/:([A-Za-z][A-Za-z0-9_]*)/g, (_whole, name) => name === 'filename' ? 'qa-nonexistent.txt' : '00000000-0000-4000-8000-000000000000');
const rows = [];
let failed = 0;
for (const item of routes) {
  const url = `${base}${replaceParams(item.route)}`;
  let body;
  if (item.method === 'POST' || item.method === 'PUT' || item.method === 'PATCH') body = {};
  if (item.route === '/api/public/payments/webhook') body = { type: 'paid', transactionId: 'qa-nonexistent-transaction' };
  const init = { method: item.method, headers: {} };
  if (body !== undefined) { init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(body); }
  let actual = 0, error = '';
  try {
    const response = await fetch(url, init);
    actual = response.status;
    await response.arrayBuffer();
  } catch (e) { error = String(e?.message || e); }
  const expected = item.publicRoute ? 'public route reached (non-5xx)' : '401 missing-token denial';
  const pass = item.publicRoute ? actual >= 200 && actual < 500 : actual === 401;
  if (!pass) failed++;
  rows.push({ status: pass ? 'PASS' : 'FAIL', method: item.method, route: item.route, source: `${item.file}:${item.line}`, expectation: expected, actual: error ? `request error: ${error}` : String(actual) });
}

const header = 'status,method,route,source,expectation,actual\n';
const csv = rows.map((r) => [r.status, r.method, r.route, r.source, r.expectation, r.actual].map((v) => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n');
fs.writeFileSync(path.resolve('qa/endpoint-probes.csv'), header + csv + '\n');
console.log(JSON.stringify({ routes: rows.length, pass: rows.length - failed, fail: failed, evidence: 'qa/endpoint-probes.csv' }));
if (failed) process.exitCode = 1;

import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const out = path.join(root, 'qa', 'COVERAGE.md');
const status = 'BLOCKED';
const evidence = 'Not executed: clean local PostgreSQL 15+ and installed browser/test dependencies are unavailable in this environment.';
const lines = [
  '# QA Coverage Inventory', '',
  `Generated from source at ${new Date().toISOString()}. Starting commit: 0fd6c9d9850db1df665f5abecfdf7571b8e422c3.`,
  '', '**Status rule:** source inspection is inventory only, never PASS. All rows carry an execution status and evidence. BLOCKED means runtime evidence is outstanding.',
  '', '## API route registrations', '',
  'One row per Express route registration. Admin router paths are mounted under `/api/admin`. Duplicate paths are retained because handlers may differ.',
  '', '| Status | Method | Path | Source | Evidence |', '|---|---|---|---|---|'
];
const routeFiles = ['backend/src/index.ts', 'backend/src/adminRoutes.ts'];
let routes = 0;
for (const file of routeFiles) {
  const source = fs.readFileSync(path.join(root, file), 'utf8').split(/\r?\n/);
  for (let i = 0; i < source.length; i++) {
    const re = /\b(?:app|adminRouter)\.(get|post|put|patch|delete)\s*\(\s*(['"`])([^'"`]+)\2/g;
    let m;
    while ((m = re.exec(source[i]))) {
      const method = m[1].toUpperCase();
      const prefix = file.endsWith('adminRoutes.ts') ? '/api/admin' : '';
      const endpoint = `${prefix}${m[3]}`;
      lines.push(`| ${status} | ${method} | \`${endpoint}\` | \`${file}:${i + 1}\` | ${evidence} |`);
      routes++;
    }
  }
}
lines.push('', `Route registrations found: **${routes}** (${routeFiles.map((f) => `${f}: ${fs.readFileSync(path.join(root, f), 'utf8').split(/\r?\n/).filter((l) => /\b(?:app|adminRouter)\.(get|post|put|patch|delete)\s*\(/.test(l)).length}`).join(', ')}).`, '');

function filesUnder(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((ent) => {
    const p = path.join(dir, ent.name);
    return ent.isDirectory() ? filesUnder(p) : [p];
  });
}
const uiFiles = [...filesUnder('frontend/src'), ...filesUnder('admin/src')].filter((f) => /\.(tsx|ts)$/.test(f));
lines.push('## UI source inventory', '', 'Each source file is tracked; browser execution of screens and controls remains outstanding. Interactive JSX controls are listed by source line and visible text where available. This is a source inventory, not a PASS.', '', '| Status | Surface / control | Source | Evidence |', '|---|---|---|---|');
for (const file of uiFiles) {
  const source = fs.readFileSync(path.join(root, file), 'utf8').split(/\r?\n/);
  lines.push(`| ${status} | Screen/component source: \`${path.basename(file)}\` | \`${file}\` | ${evidence} |`);
  for (let i = 0; i < source.length; i++) {
    const line = source[i];
    if (!/<(button|input|select|textarea|form|a)\b|role=["'](button|menuitem|tab|dialog|menu)["']/.test(line)) continue;
    const kind = line.match(/<(button|input|select|textarea|form|a)\b|role=["'](button|menuitem|tab|dialog|menu)["']/)?.[1] || 'role control';
    const label = line.replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|').slice(0, 105);
    lines.push(`| ${status} | ${kind}: \`${label}\` | \`${file}:${i + 1}\` | ${evidence} |`);
  }
}
lines.push('', `UI source files tracked: **${uiFiles.length}** (frontend and admin).`, '');

lines.push('## Database, migrations, seeds, policies and triggers', '', '| Status | Object / source | Evidence |', '|---|---|---|');
const dbFiles = [...filesUnder('database'), ...filesUnder('backend/src')].filter((f) => /\.(sql|ts)$/.test(f));
const objects = new Set();
for (const file of dbFiles) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const patterns = [
    [/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([\w.]+)/gi, 'TABLE'],
    [/CREATE\s+(?:FORCE\s+)?ROW\s+LEVEL\s+SECURITY\s+POLICY\s+([\w.]+)/gi, 'RLS POLICY'],
    [/CREATE\s+POLICY\s+([\w.]+)/gi, 'POLICY'],
    [/CREATE\s+(?:OR\s+REPLACE\s+)?TRIGGER\s+([\w.]+)/gi, 'TRIGGER'],
    [/CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?([\w.]+)/gi, 'INDEX'],
    [/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+([\w.]+)/gi, 'FUNCTION']
  ];
  for (const [re, type] of patterns) for (const m of source.matchAll(re)) {
    const key = `${type} ${m[1]}`;
    if (!objects.has(key)) {
      objects.add(key);
      lines.push(`| ${status} | ${key} (declared in \`${file}\`) | ${evidence} |`);
    }
  }
}
for (const file of dbFiles.filter((f) => /migrat|seed/i.test(f))) {
  lines.push(`| ${status} | Migration/seed execution: \`${file}\` | ${evidence} |`);
}
lines.push('', `Distinct DDL object patterns inventoried: **${objects.size}**; migration/seed sources: **${dbFiles.filter((f) => /migrat|seed/i.test(f)).length}**. SQL runtime comparison, RLS activation, restart/idempotency and legacy upgrade are BLOCKED.`, '');

lines.push('## Roles, integrations and operational checks', '', '| Status | Check | Evidence |', '|---|---|---|');
for (const check of [
  'Agency admin / staff / clinician / platform super-admin authorization matrix',
  'Auth lifecycle: login, logout, expiry/tampering, forced password change, reset, suspension, invitations, last-admin rule',
  '15-minute super-admin support session and audit trail',
  'Database tenant runtime role, forced RLS and concurrent tenant context',
  'Background schedulers and jobs discovered in source',
  'SMTP, Resend, Brevo, invitation delivery and email webhook (QA endpoints blank)',
  'Payment webhook secret behavior',
  'External integrations, maps, video, storage and third-party API calls',
  'Unit/API/Playwright tests and line/branch coverage',
  'All workflows, persistence, reload and related lists/counts/reports',
  'Responsive, browser matrix, accessibility, console/network and resilience',
  'Load/performance, query plans, N+1 and bundles',
  'Live read-only deployment checks (only after local pass)',
  'Mobile application source and runtime'
]) lines.push(`| ${status} | ${check} | ${evidence} |`);
lines.push('', '## Known executed evidence', '',
  '| Status | Check | Evidence |', '|---|---|---|',
  '| PASS | Starting revision and clean tracked/untracked state | `git rev-parse HEAD` = `0fd6c9d9850db1df665f5abecfdf7571b8e422c3`; `git status --short` was empty before QA artifacts.',
  '| BLOCKED | PostgreSQL runtime / migration / integration testing | `psql` and Docker commands are unavailable; Windows service manager access was denied. No backend was launched, preventing any accidental connection to the real-looking DB URL in `backend/.env`.',
  '| BLOCKED | Locked-package clean installs | `npm ci --no-audit --no-fund` was attempted in backend, frontend and admin but did not complete under restricted network; shared has no lockfile and `npm ci` rejected it. No lockfile exists for mobile.',
  '| NOT IMPLEMENTED | Automated tests | No existing test files/configuration were found in the initial repository scan; requested tests have not yet been authored/executed.',
  '| BLOCKED | Mobile runtime | `mobile/` contains only `README.md` and `package.json` in the scanned tracked-file inventory; Expo package has no lockfile and no source was executed.',
  '', 'Statuses above are deliberately conservative. No route or UI control is marked PASS without runtime evidence.');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, lines.join('\n') + '\n');
console.log(`Wrote ${path.relative(root, out)}: ${routes} routes, ${uiFiles.length} UI source files, ${objects.size} DDL object patterns.`);

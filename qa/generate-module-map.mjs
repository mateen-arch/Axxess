import fs from 'node:fs';
import path from 'node:path';

const routes = JSON.parse(fs.readFileSync('D:\\Axxess\\qa\\real-routes.json', 'utf8'));

function walk(dir) {
  let results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results = results.concat(walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) results.push(full);
  }
  return results;
}

const uiFiles = [
  ...walk('D:\\Axxess\\frontend\\src').map(f => ({ file: f.replace('D:\\Axxess\\', ''), text: fs.readFileSync(f, 'utf8') })),
  ...walk('D:\\Axxess\\admin\\src').map(f => ({ file: f.replace('D:\\Axxess\\', ''), text: fs.readFileSync(f, 'utf8') }))
];

function findScreens(routePath) {
  // Strip /api prefix and :param segments to match fetch/axios calls
  const clean = routePath.replace(/\/:[a-zA-Z0-9_]+/g, '');
  const segs = clean.split('/').filter(Boolean);
  const needle = segs.length >= 2 ? `/${segs[0]}/${segs[1]}` : routePath;
  const matches = [];
  for (const f of uiFiles) {
    if (f.text.includes(clean) || (needle.length > 5 && f.text.includes(needle))) {
      matches.push(path.basename(f.file));
    }
  }
  return [...new Set(matches)].slice(0, 4);
}

// Detect duplicates
const seen = new Map();
const duplicates = [];
routes.forEach((r, idx) => {
  const key = `${r.method} ${r.path}`;
  if (seen.has(key)) {
    const first = seen.get(key);
    duplicates.push({ key, first: `${first.file}:${first.line}`, shadowed: `${r.file}:${r.line}` });
  } else {
    seen.set(key, r);
  }
});

function classify(r, screens) {
  const p = r.path;
  if (p.startsWith('/api/admin')) {
    return { module: 'super_admin', roles: 'super_admin (existing)', screen: screens.length ? screens.join(', ') : 'Admin Portal (`admin/src`)' };
  }
  if (p.startsWith('/api/public') || p === '/api/health' || ['/api/auth/login', '/api/auth/register', '/api/auth/forgot-password', '/api/auth/reset-password'].includes(p)) {
    return { module: 'public', roles: 'unauthenticated', screen: screens.length ? screens.join(', ') : 'Login / Public' };
  }
  if (p.startsWith('/api/auth/') || p.startsWith('/api/profile')) {
    return { module: 'any authenticated', roles: 'any signed-in agency user', screen: screens.length ? screens.join(', ') : 'Profile / Account' };
  }
  if (p.startsWith('/api/connect')) {
    return { module: 'connect', roles: 'existing role permissions', screen: screens.length ? screens.join(', ') : 'CareOrbit Connect' };
  }
  if (p.startsWith('/api/homecare')) {
    return { module: 'home_care', roles: 'existing role permissions', screen: screens.length ? screens.join(', ') : 'Home Care Portal' };
  }
  if (p.startsWith('/api/patients') || p.startsWith('/api/schedule') || p.startsWith('/api/visits')) {
    return { module: 'home_health OR home_care (filtered by user modules)', roles: 'existing role permissions', screen: screens.length ? screens.join(', ') : 'Shared Patient / Schedule' };
  }
  if (p.startsWith('/api/physicians') || p.startsWith('/api/facilities') || p.startsWith('/api/pharmacies') || p.startsWith('/api/directory')) {
    return {
      module: r.method === 'GET' ? 'central OR home_health OR home_care (read)' : 'central (write)',
      roles: 'existing role permissions',
      screen: screens.length ? screens.join(', ') : 'Directory / Clinical Forms'
    };
  }
  if (p.startsWith('/api/central') || p.startsWith('/api/agency') || p.startsWith('/api/reports') || p.startsWith('/api/blank-forms')) {
    return { module: 'central (or module-specific reports)', roles: 'existing role permissions', screen: screens.length ? screens.join(', ') : 'Central / Agency / Reports' };
  }
  return { module: 'home_health', roles: 'existing role permissions', screen: screens.length ? screens.join(', ') : 'Home Health' };
}

const lines = [
  '# CareOrbit / Axxess Module & Role Access Map (Revised)',
  '',
  `Total route registrations: **${routes.length}** (185 in \`backend/src/index.ts\`, 99 in \`backend/src/adminRoutes.ts\`).`,
  '',
  '## Duplicate Route Registrations',
  '',
  duplicates.length === 0 ? 'None found.' : '| Method & Path | Active Handler (First Registered) | Shadowed Handler |',
  ...(duplicates.length ? ['|---|---|---|', ...duplicates.map(d => `| \`${d.key}\` | \`${d.first}\` | \`${d.shadowed}\` |`)] : []),
  '',
  '## `home_care` Backfill Proposal (Local QA Inspection)',
  '',
  '- Backfill `home_care` **only** for active users who need it in organizations with Home Care enabled.',
  '- Do not touch live data; present the affected user list for approval first.',
  '',
  '## All 284 Route Registrations',
  '',
  '| # | Method | Path | Source | Module(s) Allowed | Roles Allowed | Calling Screen(s) |',
  '|---:|---|---|---|---|---|---|'
];

routes.forEach((r, i) => {
  const screens = findScreens(r.path);
  const c = classify(r, screens);
  lines.push(`| ${i + 1} | ${r.method} | \`${r.path}\` | \`${r.file}:${r.line}\` | ${c.module} | ${c.roles} | ${c.screen} |`);
});

fs.writeFileSync('D:\\Axxess\\qa\\MODULE_MAP.md', lines.join('\n'));
console.log('Wrote qa/MODULE_MAP.md:', routes.length, 'routes,', duplicates.length, 'duplicates');

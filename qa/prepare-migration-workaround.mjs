import fs from 'node:fs';
import path from 'node:path';

const source = fs.readFileSync(path.resolve('database/migrations/02_comprehensive_schema_alignment.sql'), 'utf8');
const pattern = /^CREATE EXTENSION IF NOT EXISTS "pgcrypto";\r?\n/gm;
const matches = [...source.matchAll(pattern)].length;
if (matches !== 1) throw new Error(`Expected exactly one pgcrypto extension statement; found ${matches}`);
if (/\b(?:digest|crypt|pgp_sym|pgp_pub)\s*\(/i.test(source)) throw new Error('Migration uses a pgcrypto function; safe UUID-only workaround is invalid.');
const result = source.replace(pattern, '-- QA workaround: pgcrypto.dll is blocked by Windows Application Control.\n-- PostgreSQL 18 provides gen_random_uuid() as a core function.\n');
const target = path.resolve('qa/pgcrypto-free-migration.sql');
fs.writeFileSync(target, result);
console.log(`Prepared ${path.relative(process.cwd(), target)}; omitted one unavailable extension declaration; no crypto function calls found.`);

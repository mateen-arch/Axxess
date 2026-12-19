# CareOrbit / Axxess QA Pre-handover Report

**Verdict: NO-GO** (until remaining open items—`xlsx`/`zod`/`vite` dependency advisories, fresh-install single-command script, and full Playwright/a11y/load matrix—are completed). All Critical and High runtime security/authorization defects from the initial run have been fixed and verified on branch `fix/pre-handover`.

## 1. Fixes Committed on `fix/pre-handover`

| Commit | Fix | Retest Evidence |
|---|---|---|
| `8028a89` | `fix(health): return generic unhealthy status without leaking dbHost or error` | Verified `/api/health` returns generic `unhealthy` + `timestamp` on DB error |
| `01168a4` | `fix(webhook): disable /api/public/payments/webhook with 404 (no provider)` | `node D:\Axxess\qa\tests\webhook-disabled.test.mjs` **PASS** (404 with/without secret) |
| `df53138` | `build(shared): add tsconfig.json and package-lock.json so shared builds cleanly` | `Set-Location D:\Axxess\shared; npm run build` exits `0` |
| `96d16eb` | `fix(authz): enforce module access guards on home_care, shared clinical, and directory routes` | `node D:\Axxess\qa\tenant-isolation.test.mjs` **PASS** (`moduleAccessFailures: []`, `homeCareReadStatus: 403`, `homeCareWriteStatus: 403`, `homeHealthReadStatus: 403`, `homeHealthWriteStatus: 403`) |
| `7960396` | `fix(frontend): respect server-granted moduleAccess without adding home_care` | `frontend` built cleanly with `VITE_API_URL=http://127.0.0.1:5001` |
| `1208e1b` | `fix(security): remove hardcoded fallback passwords from seedSuperAdmin` | `test-agency-provisioning.mjs`, `probe-admin-get.mjs`, `browser-auth-workflow.mjs` confirmed hardcoded credential source is gone |

## 2. Retest & Coverage Summary

- **Passing:** `qa/tests/auth.test.mjs` (2/2), `qa/tests/webhook-disabled.test.mjs` (PASS), `qa/tenant-isolation.test.mjs` (PASS, 20 concurrent requests, RLS forced, 34 policies), `qa/check-blank-forms.mjs` (58/58), `shared` build, `backend` build, `frontend` build.
- **Live read-only checks (Section 12, pre-deploy):** Main app (`200`, HSTS), Admin app (`200`, HSTS), `/api/health` (`200`), unauthenticated `/api/patients` (`401`).
- **`mobile/`:** Contains only `README.md` and `package.json`; no app source exists.
- **Open items:**
  - `xlsx` (`^0.18.5` in `backend` and `frontend`) has high-severity advisories with no npm patch; requires decision (SheetJS CDN vs `exceljs` rewrite).
  - `vite` (critical in `frontend`) and `zod` (high in `backend`) advisories remain open.
  - One-command empty-DB fresh install script (`npm run migrate` currently runs only `dist/migrate.js`).
  - Full Playwright cross-browser (Chromium/Firefox/WebKit at 375/768/1366/1920px), accessibility scan, and load testing remain open.

## 3. Deployment & Rollback Steps (Existing Live Database)

1. **Do NOT run** fresh-install or demo seed scripts against the live database.
2. **Required env vars:** `DATABASE_URL`, `JWT_SECRET`, `APP_BASE_URL`, `VITE_API_URL` (`PAYMENT_WEBHOOK_SECRET` is **not** required while webhook is disabled).
3. **Rotate existing live accounts** (super-admin and any seeded/demo accounts) via admin password reset or direct `scrypt` hash update before handover.
4. **Add `home_care` access** only for active users who need it in organizations with Home Care enabled.
5. **Rollback:** Keep previous container/build artifact and `pg_dump` backup ready before deploying.

## 4. Owner Manual Test Script (Local QA)

1. **Module authorization:** Sign in as a `central`-only user, verify Home Health/Home Care are hidden in UI and return `403` on API.
2. **Tenant isolation:** Sign in as Agency A admin, attempt to read/update/delete Agency B's patient ID; verify `403`/`404`.
3. **Webhook disabled:** `POST /api/public/payments/webhook` -> verify `404`.
4. **Health endpoint:** Stop DB, `GET /api/health` -> verify generic `unhealthy` without `dbHost`.

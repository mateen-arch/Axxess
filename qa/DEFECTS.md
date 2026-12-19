# Confirmed Defects

> **Note:** Testing-only QA run. No application code was modified.

## Critical

### 1. Missing module authorization (`requireModuleAccess`) on Home Health and Home Care endpoints
- **Severity:** Critical
- **Steps to reproduce:**
  1. Provision an agency user with `moduleAccess: ["central"]` (excluding `home_health` and `home_care`).
  2. Call Home Care endpoints (e.g., `GET /api/homecare/alerts`, `PATCH /api/homecare/alerts/:id/status`) and Home Health endpoints (e.g., `GET /api/patients`, `PATCH /api/patients/:id/status`) with that user's JWT.
  3. Observe response codes and database state.
- **Expected:** `403 Forbidden` on both reads and writes for modules not granted to the user; no database mutation.
- **Actual:** `200 OK` on both reads and writes; Home Care alert status was mutated to `"resolved"` and Home Health patient status was mutated to `"discharged"`.
- **Evidence:** `node D:\Axxess\qa\tenant-isolation.test.mjs` output: `homeCareReadStatus: 200`, `homeCareWriteStatus: 200`, `unauthorizedHomeCareWritePersisted: true`, `homeHealthReadStatus: 200`, `homeHealthWriteStatus: 200`.
- **Likely cause:** `requireModuleAccess` in `backend/src/index.ts` is only applied to `central` and `connect` routes, not `home_health` or `home_care` routes.
- **Suggested fix:** Enforce `requireModuleAccess('home_health')` and `requireModuleAccess('home_care')` on all corresponding route groups.

## High

### 2. Payment webhook endpoint accepts unauthenticated requests when `PAYMENT_WEBHOOK_SECRET` is unset and crashes with 500 on `paid` event
- **Severity:** High
- **Steps to reproduce:**
  1. Start backend with `PAYMENT_WEBHOOK_SECRET=""`.
  2. Send `POST /api/public/payments/webhook` with a `paid` event payload and no signature header.
- **Expected:** Reject with `401`/`403` (fail closed) when webhook secret is not configured; never return 500.
- **Actual:** Request is not rejected for missing auth (`signatureRequired: false`) and returns `500` (`inconsistent types deduced for parameter $1`).
- **Evidence:** `node D:\Axxess\qa\test-webhook.mjs` -> `{"missingSecretRequestStatus":500,"signatureRequired":false,"dbStatusAfterRequest":"pending","transactionCreatedOnlyInQa":true}`. (With secret set, `test-webhook-auth.mjs` returned `[401, 401]`.)
- **Likely cause:** `backend/src/index.ts` skips signature verification when `PAYMENT_WEBHOOK_SECRET` is falsy, and the SQL query in the `paid` handler has an untyped parameter `$1`.
- **Suggested fix:** Fail closed (reject or refuse startup) if `PAYMENT_WEBHOOK_SECRET` is unset; cast `$1` explicitly in the SQL query.

### 3. Seed initializer assigns known fallback passwords to seeded accounts
- **Severity:** High
- **Steps to reproduce:**
  1. Run database setup and start backend (which runs `seedSuperAdmin.ts`).
  2. Attempt login for all 15 seeded accounts using the fallback password from `backend/src/seedSuperAdmin.ts`.
- **Expected:** Unique random temporary credentials per user with forced first-login rotation.
- **Actual:** 11 active seeded accounts (including super-admin) authenticated with the static fallback password; 4 inactive accounts were denied as expected.
- **Evidence:** `node D:\Axxess\qa\test-seeded-logins.mjs` -> `{"seededAccounts":15,"attempted":15,"authenticatedWithSeedFallback":11,"superAdminAuthenticated":true,"expectedInactiveDenials":4,"unexpectedResults":0}`.
- **Likely cause:** `backend/src/seedSuperAdmin.ts` assigns a static fallback password to users lacking the expected hash format.
- **Suggested fix:** Remove static fallback passwords; generate per-user random temporary secrets and require password rotation on first login.

### 4. Frontend unconditionally grants `home_care` module in UI
- **Severity:** High
- **Steps to reproduce:**
  1. Sign in to the frontend (`http://localhost:4173`) as an agency user whose server-side `moduleAccess` excludes `home_care`.
  2. Inspect available apps in the UI.
- **Expected:** Only modules granted by the server are shown.
- **Actual:** `home_care` is displayed in the UI (`agencyServerGrantsHomeCare: false`, `agencyDisplaysHomeCare: true`).
- **Evidence:** `node D:\Axxess\qa\browser-auth-workflow.mjs` -> `qa/browser-auth-workflow.json`.
- **Likely cause:** `frontend/src/App.tsx` unconditionally adds `home_care` to `moduleAccess`.
- **Suggested fix:** Remove the unconditional `home_care` addition in `frontend/src/App.tsx`.

## Medium

### 5. `/api/health` leaks database host and error details on failure
- **Severity:** Medium
- **Steps to reproduce:**
  1. Request `GET /api/health` when the target database is unreachable or does not exist.
- **Expected:** Generic `unhealthy` status without internal hostnames or database names.
- **Actual:** Returns `{"status":"unhealthy","error":"database \"axxess_qa_full\" does not exist","hasDbUrl":true,"dbHost":"127.0.0.1:54321/axxess_qa_full"}`.
- **Evidence:** `Invoke-RestMethod http://127.0.0.1:5001/api/health` before `axxess_qa_full` was created.
- **Likely cause:** `backend/src/index.ts` includes `err.message` and parsed `DATABASE_URL` host in the `/api/health` JSON response.
- **Suggested fix:** Return a generic error code/status and log diagnostics server-side only.

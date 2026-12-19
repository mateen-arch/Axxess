# CareOrbit / Axxess Module & Role Access Map (Revised)

Total route registrations: **284** (185 in `backend/src/index.ts`, 99 in `backend/src/adminRoutes.ts`).

## Duplicate Route Registrations

| Method & Path | Active Handler (First Registered) | Shadowed Handler |
|---|---|---|
| `GET /api/orders` | `backend\src\index.ts:2253` | `backend\src\index.ts:3261` |
| `POST /api/orders` | `backend\src\index.ts:2313` | `backend\src\index.ts:3336` |
| `GET /api/face-to-face-encounters` | `backend\src\index.ts:2485` | `backend\src\index.ts:3486` |
| `POST /api/face-to-face-encounters` | `backend\src\index.ts:2520` | `backend\src\index.ts:3518` |
| `GET /api/facilities` | `backend\src\index.ts:2574` | `backend\src\index.ts:3579` |
| `POST /api/facilities` | `backend\src\index.ts:2594` | `backend\src\index.ts:3599` |
| `GET /api/physicians` | `backend\src\index.ts:2701` | `backend\src\index.ts:3659` |
| `POST /api/physicians` | `backend\src\index.ts:2725` | `backend\src\index.ts:3682` |
| `GET /api/insurance-payers` | `backend\src\index.ts:2820` | `backend\src\index.ts:3751` |
| `POST /api/insurance-payers` | `backend\src\index.ts:2841` | `backend\src\index.ts:3772` |
| `GET /api/pharmacies` | `backend\src\index.ts:2915` | `backend\src\index.ts:3823` |
| `POST /api/pharmacies` | `backend\src\index.ts:2933` | `backend\src\index.ts:3841` |
| `GET /api/infection-logs` | `backend\src\index.ts:3018` | `backend\src\index.ts:3900` |
| `POST /api/infection-logs` | `backend\src\index.ts:3043` | `backend\src\index.ts:3924` |
| `GET /api/incident-logs` | `backend\src\index.ts:3115` | `backend\src\index.ts:3992` |
| `POST /api/incident-logs` | `backend\src\index.ts:3141` | `backend\src\index.ts:4019` |

## `home_care` Backfill Proposal (Local QA Inspection)

- Backfill `home_care` **only** for active users who need it in organizations with Home Care enabled.
- Do not touch live data; present the affected user list for approval first.

## All 284 Route Registrations

| # | Method | Path | Source | Module(s) Allowed | Roles Allowed | Calling Screen(s) |
|---:|---|---|---|---|---|---|
| 1 | GET | `/` | `backend\src\index.ts:31` | home_health | existing role permissions | App.tsx, AxxessLogo.tsx, CareOrbitLogo.tsx, AxxessCentralApp.tsx |
| 2 | POST | `/api/public/demo-inquiries` | `backend\src\index.ts:41` | public | unauthenticated | DemoRequestPage.tsx, PaymentsInvoicesPage.tsx |
| 3 | POST | `/api/public/payments/webhook` | `backend\src\index.ts:82` | public | unauthenticated | DemoRequestPage.tsx, PaymentsInvoicesPage.tsx |
| 4 | POST | `/api/auth/login` | `backend\src\index.ts:151` | public | unauthenticated | api.ts |
| 5 | POST | `/api/auth/register` | `backend\src\index.ts:240` | public | unauthenticated | api.ts |
| 6 | POST | `/api/auth/accept-invitation` | `backend\src\index.ts:247` | any authenticated | any signed-in agency user | api.ts |
| 7 | POST | `/api/auth/change-initial-password` | `backend\src\index.ts:325` | any authenticated | any signed-in agency user | api.ts |
| 8 | GET | `/api/auth/me` | `backend\src\index.ts:377` | any authenticated | any signed-in agency user | api.ts |
| 9 | GET | `/api/health` | `backend\src\index.ts:419` | public | unauthenticated | api.ts |
| 10 | GET | `/api/agency/audit-logs` | `backend\src\index.ts:462` | central (or module-specific reports) | existing role permissions | api.ts |
| 11 | GET | `/api/agency/users` | `backend\src\index.ts:482` | central (or module-specific reports) | existing role permissions | api.ts |
| 12 | POST | `/api/agency/clinicians` | `backend\src\index.ts:499` | central (or module-specific reports) | existing role permissions | api.ts |
| 13 | GET | `/api/agency/branches` | `backend\src\index.ts:522` | central (or module-specific reports) | existing role permissions | api.ts |
| 14 | GET | `/api/agency/form-configs/:entity` | `backend\src\index.ts:535` | central (or module-specific reports) | existing role permissions | api.ts |
| 15 | PUT | `/api/agency/form-configs/:entity` | `backend\src\index.ts:543` | central (or module-specific reports) | existing role permissions | api.ts |
| 16 | POST | `/api/agency/branches` | `backend\src\index.ts:563` | central (or module-specific reports) | existing role permissions | api.ts |
| 17 | PATCH | `/api/agency/branches/:id/status` | `backend\src\index.ts:577` | central (or module-specific reports) | existing role permissions | api.ts |
| 18 | GET | `/api/central/support-tickets` | `backend\src\index.ts:588` | central (or module-specific reports) | existing role permissions | api.ts |
| 19 | POST | `/api/central/support-tickets` | `backend\src\index.ts:599` | central (or module-specific reports) | existing role permissions | api.ts |
| 20 | GET | `/api/central/support-tickets/:id` | `backend\src\index.ts:616` | central (or module-specific reports) | existing role permissions | api.ts |
| 21 | POST | `/api/central/support-tickets/:id/replies` | `backend\src\index.ts:627` | central (or module-specific reports) | existing role permissions | api.ts |
| 22 | GET | `/api/agency/catalog/:type` | `backend\src\index.ts:644` | central (or module-specific reports) | existing role permissions | api.ts |
| 23 | POST | `/api/agency/catalog/:type` | `backend\src\index.ts:674` | central (or module-specific reports) | existing role permissions | api.ts |
| 24 | PUT | `/api/agency/catalog/:type/:id` | `backend\src\index.ts:698` | central (or module-specific reports) | existing role permissions | api.ts |
| 25 | DELETE | `/api/agency/catalog/:type/:id` | `backend\src\index.ts:717` | central (or module-specific reports) | existing role permissions | api.ts |
| 26 | GET | `/api/medications/search` | `backend\src\index.ts:731` | home_health | existing role permissions | api.ts |
| 27 | GET | `/api/patients/:id/medication-profile` | `backend\src\index.ts:827` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 28 | POST | `/api/patients/:id/medications` | `backend\src\index.ts:946` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 29 | PATCH | `/api/patients/:id/medications/:medId` | `backend\src\index.ts:1009` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 30 | DELETE | `/api/patients/:id/medications/:medId` | `backend\src\index.ts:1047` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 31 | POST | `/api/agency/users` | `backend\src\index.ts:1065` | central (or module-specific reports) | existing role permissions | api.ts |
| 32 | POST | `/api/agency/users/:id/invitation/resend` | `backend\src\index.ts:1115` | central (or module-specific reports) | existing role permissions | api.ts |
| 33 | POST | `/api/agency/users/:id/reset-password` | `backend\src\index.ts:1136` | central (or module-specific reports) | existing role permissions | api.ts |
| 34 | PATCH | `/api/agency/users/:id/status` | `backend\src\index.ts:1157` | central (or module-specific reports) | existing role permissions | api.ts |
| 35 | GET | `/api/organization` | `backend\src\index.ts:1198` | home_health | existing role permissions | api.ts |
| 36 | GET | `/api/user/profile` | `backend\src\index.ts:1222` | home_health | existing role permissions | api.ts |
| 37 | PUT | `/api/user/profile` | `backend\src\index.ts:1260` | home_health | existing role permissions | api.ts |
| 38 | POST | `/api/user/reset-signature` | `backend\src\index.ts:1357` | home_health | existing role permissions | api.ts |
| 39 | GET | `/api/dashboard/metrics` | `backend\src\index.ts:1379` | home_health | existing role permissions | api.ts |
| 40 | GET | `/api/homecare/alerts/statuses` | `backend\src\index.ts:1587` | home_care | existing role permissions | api.ts |
| 41 | PUT | `/api/homecare/alerts/:id/status` | `backend\src\index.ts:1600` | home_care | existing role permissions | api.ts |
| 42 | GET | `/api/messages` | `backend\src\index.ts:1618` | home_health | existing role permissions | api.ts |
| 43 | POST | `/api/messages` | `backend\src\index.ts:1667` | home_health | existing role permissions | api.ts |
| 44 | DELETE | `/api/messages/:id` | `backend\src\index.ts:1813` | home_health | existing role permissions | api.ts |
| 45 | POST | `/api/messages/batch-delete` | `backend\src\index.ts:1836` | home_health | existing role permissions | api.ts |
| 46 | PATCH | `/api/messages/:id/read` | `backend\src\index.ts:1852` | home_health | existing role permissions | api.ts |
| 47 | GET | `/api/episodes` | `backend\src\index.ts:1870` | home_health | existing role permissions | api.ts |
| 48 | GET | `/api/oasis-assessments` | `backend\src\index.ts:1909` | home_health | existing role permissions | api.ts |
| 49 | POST | `/api/episodes` | `backend\src\index.ts:1934` | home_health | existing role permissions | api.ts |
| 50 | GET | `/api/communication-notes` | `backend\src\index.ts:2058` | home_health | existing role permissions | api.ts |
| 51 | POST | `/api/communication-notes` | `backend\src\index.ts:2100` | home_health | existing role permissions | api.ts |
| 52 | PUT | `/api/communication-notes/:id` | `backend\src\index.ts:2229` | home_health | existing role permissions | api.ts |
| 53 | GET | `/api/orders` | `backend\src\index.ts:2253` | home_health | existing role permissions | api.ts |
| 54 | POST | `/api/orders` | `backend\src\index.ts:2313` | home_health | existing role permissions | api.ts |
| 55 | PUT | `/api/orders/:id` | `backend\src\index.ts:2454` | home_health | existing role permissions | api.ts |
| 56 | GET | `/api/face-to-face-encounters` | `backend\src\index.ts:2485` | home_health | existing role permissions | api.ts |
| 57 | POST | `/api/face-to-face-encounters` | `backend\src\index.ts:2520` | home_health | existing role permissions | api.ts |
| 58 | GET | `/api/facilities` | `backend\src\index.ts:2574` | central OR home_health OR home_care (read) | existing role permissions | api.ts |
| 59 | POST | `/api/facilities` | `backend\src\index.ts:2594` | central (write) | existing role permissions | api.ts |
| 60 | PUT | `/api/facilities/:id` | `backend\src\index.ts:2670` | central (write) | existing role permissions | api.ts |
| 61 | GET | `/api/physicians/npi/:npi` | `backend\src\index.ts:2681` | central OR home_health OR home_care (read) | existing role permissions | api.ts |
| 62 | GET | `/api/physicians` | `backend\src\index.ts:2701` | central OR home_health OR home_care (read) | existing role permissions | api.ts |
| 63 | POST | `/api/physicians` | `backend\src\index.ts:2725` | central (write) | existing role permissions | api.ts |
| 64 | PUT | `/api/physicians/:id` | `backend\src\index.ts:2809` | central (write) | existing role permissions | api.ts |
| 65 | GET | `/api/insurance-payers` | `backend\src\index.ts:2820` | home_health | existing role permissions | api.ts |
| 66 | POST | `/api/insurance-payers` | `backend\src\index.ts:2841` | home_health | existing role permissions | api.ts |
| 67 | PUT | `/api/insurance-payers/:id` | `backend\src\index.ts:2903` | home_health | existing role permissions | api.ts |
| 68 | GET | `/api/pharmacies` | `backend\src\index.ts:2915` | central OR home_health OR home_care (read) | existing role permissions | api.ts |
| 69 | POST | `/api/pharmacies` | `backend\src\index.ts:2933` | central (write) | existing role permissions | api.ts |
| 70 | PUT | `/api/pharmacies/:id` | `backend\src\index.ts:3007` | central (write) | existing role permissions | api.ts |
| 71 | GET | `/api/infection-logs` | `backend\src\index.ts:3018` | home_health | existing role permissions | api.ts |
| 72 | POST | `/api/infection-logs` | `backend\src\index.ts:3043` | home_health | existing role permissions | api.ts |
| 73 | PUT | `/api/infection-logs/:id` | `backend\src\index.ts:3102` | home_health | existing role permissions | api.ts |
| 74 | GET | `/api/incident-logs` | `backend\src\index.ts:3115` | home_health | existing role permissions | api.ts |
| 75 | POST | `/api/incident-logs` | `backend\src\index.ts:3141` | home_health | existing role permissions | api.ts |
| 76 | PUT | `/api/incident-logs/:id` | `backend\src\index.ts:3232` | home_health | existing role permissions | api.ts |
| 77 | GET | `/api/orders` | `backend\src\index.ts:3261` | home_health | existing role permissions | api.ts |
| 78 | PATCH | `/api/orders/print-status` | `backend\src\index.ts:3317` | home_health | existing role permissions | api.ts |
| 79 | PATCH | `/api/orders/physician-signature-received` | `backend\src\index.ts:3326` | home_health | existing role permissions | api.ts |
| 80 | POST | `/api/orders` | `backend\src\index.ts:3336` | home_health | existing role permissions | api.ts |
| 81 | GET | `/api/face-to-face-encounters` | `backend\src\index.ts:3486` | home_health | existing role permissions | api.ts |
| 82 | POST | `/api/face-to-face-encounters` | `backend\src\index.ts:3518` | home_health | existing role permissions | api.ts |
| 83 | GET | `/api/facilities` | `backend\src\index.ts:3579` | central OR home_health OR home_care (read) | existing role permissions | api.ts |
| 84 | POST | `/api/facilities` | `backend\src\index.ts:3599` | central (write) | existing role permissions | api.ts |
| 85 | GET | `/api/physicians` | `backend\src\index.ts:3659` | central OR home_health OR home_care (read) | existing role permissions | api.ts |
| 86 | POST | `/api/physicians` | `backend\src\index.ts:3682` | central (write) | existing role permissions | api.ts |
| 87 | GET | `/api/insurance-payers` | `backend\src\index.ts:3751` | home_health | existing role permissions | api.ts |
| 88 | POST | `/api/insurance-payers` | `backend\src\index.ts:3772` | home_health | existing role permissions | api.ts |
| 89 | GET | `/api/pharmacies` | `backend\src\index.ts:3823` | central OR home_health OR home_care (read) | existing role permissions | api.ts |
| 90 | POST | `/api/pharmacies` | `backend\src\index.ts:3841` | central (write) | existing role permissions | api.ts |
| 91 | GET | `/api/infection-logs` | `backend\src\index.ts:3900` | home_health | existing role permissions | api.ts |
| 92 | POST | `/api/infection-logs` | `backend\src\index.ts:3924` | home_health | existing role permissions | api.ts |
| 93 | GET | `/api/incident-logs` | `backend\src\index.ts:3992` | home_health | existing role permissions | api.ts |
| 94 | POST | `/api/incident-logs` | `backend\src\index.ts:4019` | home_health | existing role permissions | api.ts |
| 95 | GET | `/api/patients` | `backend\src\index.ts:4112` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 96 | GET | `/api/patients/:id/tasks` | `backend\src\index.ts:4180` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 97 | POST | `/api/patients` | `backend\src\index.ts:4209` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 98 | POST | `/api/patients/:patientId/tasks` | `backend\src\index.ts:4408` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 99 | PUT | `/api/patients/:patientId/tasks/:taskId` | `backend\src\index.ts:4454` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 100 | DELETE | `/api/patients/:patientId/tasks/:taskId` | `backend\src\index.ts:4483` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 101 | GET | `/api/announcements` | `backend\src\index.ts:4502` | home_health | existing role permissions | api.ts |
| 102 | GET | `/api/intake/stats` | `backend\src\index.ts:4526` | home_health | existing role permissions | api.ts |
| 103 | GET | `/api/intake/inquiries` | `backend\src\index.ts:4575` | home_health | existing role permissions | api.ts |
| 104 | GET | `/api/intake/referrals` | `backend\src\index.ts:4614` | home_health | existing role permissions | api.ts |
| 105 | POST | `/api/intake/inquiries` | `backend\src\index.ts:4656` | home_health | existing role permissions | api.ts |
| 106 | PUT | `/api/intake/inquiries/:id` | `backend\src\index.ts:4734` | home_health | existing role permissions | api.ts |
| 107 | POST | `/api/intake/inquiries/:id/convert` | `backend\src\index.ts:4825` | home_health | existing role permissions | api.ts |
| 108 | DELETE | `/api/intake/inquiries/:id` | `backend\src\index.ts:4937` | home_health | existing role permissions | api.ts |
| 109 | POST | `/api/intake/referrals` | `backend\src\index.ts:4949` | home_health | existing role permissions | api.ts |
| 110 | PUT | `/api/intake/referrals/:id` | `backend\src\index.ts:5015` | home_health | existing role permissions | api.ts |
| 111 | DELETE | `/api/intake/referrals/:id` | `backend\src\index.ts:5114` | home_health | existing role permissions | api.ts |
| 112 | GET | `/api/schedule/stats` | `backend\src\index.ts:5130` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 113 | POST | `/api/recipients` | `backend\src\index.ts:5199` | home_health | existing role permissions | api.ts |
| 114 | GET | `/api/schedule/clinicians` | `backend\src\index.ts:5217` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 115 | GET | `/api/schedule/visits` | `backend\src\index.ts:5254` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 116 | GET | `/api/schedule/unassigned` | `backend\src\index.ts:5291` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 117 | GET | `/api/schedule/huv-sfv` | `backend\src\index.ts:5332` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 118 | POST | `/api/schedule/visits` | `backend\src\index.ts:5363` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 119 | PUT | `/api/schedule/visits/:id` | `backend\src\index.ts:5480` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 120 | DELETE | `/api/schedule/visits/:id` | `backend\src\index.ts:5573` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 121 | POST | `/api/schedule/unassigned/:id/assign` | `backend\src\index.ts:5586` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 122 | POST | `/api/schedule/unassigned/bulk-assign` | `backend\src\index.ts:5618` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 123 | DELETE | `/api/schedule/unassigned/:id` | `backend\src\index.ts:5647` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 124 | GET | `/api/schedule/unassigned-patient-detail/:patientId` | `backend\src\index.ts:5659` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 125 | POST | `/api/schedule/quick-schedule-batch` | `backend\src\index.ts:5745` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 126 | POST | `/api/schedule/complete-assignment/:patientId` | `backend\src\index.ts:5815` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 127 | GET | `/api/schedule/episode-frequencies/:patientId` | `backend\src\index.ts:5838` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 128 | GET | `/api/schedule/center/data/:patientId` | `backend\src\index.ts:5874` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 129 | POST | `/api/schedule/center/reassign-visit` | `backend\src\index.ts:6041` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 130 | POST | `/api/schedule/center/post-axxess-care` | `backend\src\index.ts:6074` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 131 | GET | `/api/schedule/center/authorizations/:patientId` | `backend\src\index.ts:6101` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 132 | GET | `/api/schedule/reassign/eligible-tasks` | `backend\src\index.ts:6114` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 133 | POST | `/api/schedule/reassign/execute` | `backend\src\index.ts:6169` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 134 | POST | `/api/reports/unscheduled-visits` | `backend\src\index.ts:6239` | central (or module-specific reports) | existing role permissions | api.ts |
| 135 | GET | `/api/reports/schedule-report/metadata` | `backend\src\index.ts:6353` | central (or module-specific reports) | existing role permissions | api.ts |
| 136 | POST | `/api/reports/schedule-report/generate` | `backend\src\index.ts:6522` | central (or module-specific reports) | existing role permissions | api.ts |
| 137 | POST | `/api/reports/schedule-report/export` | `backend\src\index.ts:6539` | central (or module-specific reports) | existing role permissions | api.ts |
| 138 | POST | `/api/reports/schedule-report/reassign` | `backend\src\index.ts:6608` | central (or module-specific reports) | existing role permissions | api.ts |
| 139 | GET | `/api/reports/schedule-deviation/metadata` | `backend\src\index.ts:6715` | central (or module-specific reports) | existing role permissions | api.ts |
| 140 | POST | `/api/reports/schedule-deviation/export` | `backend\src\index.ts:6775` | central (or module-specific reports) | existing role permissions | api.ts |
| 141 | GET | `/api/reports/center/categories` | `backend\src\index.ts:6843` | central (or module-specific reports) | existing role permissions | api.ts |
| 142 | GET | `/api/reports/center/reports` | `backend\src\index.ts:6872` | central (or module-specific reports) | existing role permissions | api.ts |
| 143 | POST | `/api/reports/center/reports` | `backend\src\index.ts:6936` | central (or module-specific reports) | existing role permissions | api.ts |
| 144 | GET | `/api/reports/completed` | `backend\src\index.ts:6983` | central (or module-specific reports) | existing role permissions | api.ts |
| 145 | GET | `/api/reports/completed/:id` | `backend\src\index.ts:7068` | central (or module-specific reports) | existing role permissions | api.ts |
| 146 | GET | `/api/reports/completed/:id/download` | `backend\src\index.ts:7106` | central (or module-specific reports) | existing role permissions | api.ts |
| 147 | POST | `/api/reports/completed/:id/retry` | `backend\src\index.ts:7160` | central (or module-specific reports) | existing role permissions | api.ts |
| 148 | DELETE | `/api/reports/completed/:id` | `backend\src\index.ts:7175` | central (or module-specific reports) | existing role permissions | api.ts |
| 149 | POST | `/api/reports/completed/request` | `backend\src\index.ts:7201` | central (or module-specific reports) | existing role permissions | api.ts |
| 150 | GET | `/api/schedule/my-schedule-tasks` | `backend\src\index.ts:7299` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 151 | GET | `/api/schedule/non-visit-activities` | `backend\src\index.ts:7363` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 152 | POST | `/api/schedule/non-visit-activities` | `backend\src\index.ts:7389` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 153 | DELETE | `/api/schedule/non-visit-activities/:id` | `backend\src\index.ts:7429` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 154 | GET | `/api/qa/tasks` | `backend\src\index.ts:7445` | home_health | existing role permissions | api.ts |
| 155 | PATCH | `/api/qa/tasks/:id/status` | `backend\src\index.ts:7479` | home_health | existing role permissions | api.ts |
| 156 | PATCH | `/api/qa/tasks/:id/tags-notes` | `backend\src\index.ts:7511` | home_health | existing role permissions | api.ts |
| 157 | POST | `/api/qa/tasks/batch-approve` | `backend\src\index.ts:7554` | home_health | existing role permissions | api.ts |
| 158 | POST | `/api/qa/tasks/batch-return` | `backend\src\index.ts:7570` | home_health | existing role permissions | api.ts |
| 159 | POST | `/api/qa/tasks/batch-delete` | `backend\src\index.ts:7593` | home_health | existing role permissions | api.ts |
| 160 | GET | `/api/reports/stats` | `backend\src\index.ts:7613` | central (or module-specific reports) | existing role permissions | api.ts |
| 161 | POST | `/api/reports/generate` | `backend\src\index.ts:7673` | central (or module-specific reports) | existing role permissions | api.ts |
| 162 | GET | `/api/connect/conversations` | `backend\src\index.ts:7908` | connect | existing role permissions | AxxessConnectView.tsx, CareOrbitConnectView.tsx, api.ts |
| 163 | POST | `/api/connect/conversations` | `backend\src\index.ts:7989` | connect | existing role permissions | AxxessConnectView.tsx, CareOrbitConnectView.tsx, api.ts |
| 164 | GET | `/api/connect/conversations/:id/messages` | `backend\src\index.ts:8088` | connect | existing role permissions | AxxessConnectView.tsx, CareOrbitConnectView.tsx, api.ts |
| 165 | POST | `/api/connect/conversations/:id/messages` | `backend\src\index.ts:8153` | connect | existing role permissions | AxxessConnectView.tsx, CareOrbitConnectView.tsx, api.ts |
| 166 | PATCH | `/api/connect/conversations/:id/read` | `backend\src\index.ts:8245` | connect | existing role permissions | AxxessConnectView.tsx, CareOrbitConnectView.tsx, api.ts |
| 167 | GET | `/api/connect/contacts` | `backend\src\index.ts:8262` | connect | existing role permissions | AxxessConnectView.tsx, CareOrbitConnectView.tsx, api.ts |
| 168 | GET | `/api/connect/call-logs` | `backend\src\index.ts:8285` | connect | existing role permissions | AxxessConnectView.tsx, CareOrbitConnectView.tsx, api.ts |
| 169 | POST | `/api/connect/call-logs` | `backend\src\index.ts:8308` | connect | existing role permissions | AxxessConnectView.tsx, CareOrbitConnectView.tsx, api.ts |
| 170 | GET | `/api/connect/attachments/:filename` | `backend\src\index.ts:8328` | connect | existing role permissions | AxxessConnectView.tsx, CareOrbitConnectView.tsx, api.ts |
| 171 | GET | `/api/planner/itinerary` | `backend\src\index.ts:8377` | home_health | existing role permissions | api.ts |
| 172 | GET | `/api/planner/unread-messages` | `backend\src\index.ts:8410` | home_health | existing role permissions | api.ts |
| 173 | PATCH | `/api/planner/messages/:id/read` | `backend\src\index.ts:8437` | home_health | existing role permissions | api.ts |
| 174 | GET | `/api/planner/past-due` | `backend\src\index.ts:8458` | home_health | existing role permissions | api.ts |
| 175 | GET | `/api/planner/alerts` | `backend\src\index.ts:8485` | home_health | existing role permissions | api.ts |
| 176 | GET | `/api/hospitalizations` | `backend\src\index.ts:9111` | home_health | existing role permissions | api.ts |
| 177 | POST | `/api/hospitalizations` | `backend\src\index.ts:9139` | home_health | existing role permissions | api.ts |
| 178 | PUT | `/api/hospitalizations/:id` | `backend\src\index.ts:9191` | home_health | existing role permissions | api.ts |
| 179 | DELETE | `/api/hospitalizations/:id` | `backend\src\index.ts:9224` | home_health | existing role permissions | api.ts |
| 180 | GET | `/api/inpatient-holds` | `backend\src\index.ts:9237` | home_health | existing role permissions | api.ts |
| 181 | POST | `/api/inpatient-holds` | `backend\src\index.ts:9267` | home_health | existing role permissions | api.ts |
| 182 | DELETE | `/api/inpatient-holds/:id` | `backend\src\index.ts:9307` | home_health | existing role permissions | api.ts |
| 183 | PATCH | `/api/patients/:id/photo` | `backend\src\index.ts:9319` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 184 | PUT | `/api/patients/:id` | `backend\src\index.ts:9338` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 185 | PATCH | `/api/patients/:id/status` | `backend\src\index.ts:9354` | home_health OR home_care (filtered by user modules) | existing role permissions | api.ts |
| 186 | POST | `/api/admin/auth/login` | `backend\src\adminRoutes.ts:26` | super_admin | super_admin (existing) | adminApi.ts |
| 187 | GET | `/api/admin/auth/me` | `backend\src\adminRoutes.ts:99` | super_admin | super_admin (existing) | adminApi.ts |
| 188 | GET | `/api/admin/support-tickets` | `backend\src\adminRoutes.ts:147` | super_admin | super_admin (existing) | adminApi.ts |
| 189 | GET | `/api/admin/support-tickets/assignees` | `backend\src\adminRoutes.ts:163` | super_admin | super_admin (existing) | adminApi.ts |
| 190 | GET | `/api/admin/support-tickets/:id` | `backend\src\adminRoutes.ts:170` | super_admin | super_admin (existing) | adminApi.ts |
| 191 | PATCH | `/api/admin/support-tickets/:id` | `backend\src\adminRoutes.ts:181` | super_admin | super_admin (existing) | adminApi.ts |
| 192 | GET | `/api/admin/roles` | `backend\src\adminRoutes.ts:316` | super_admin | super_admin (existing) | adminApi.ts |
| 193 | POST | `/api/admin/roles` | `backend\src\adminRoutes.ts:345` | super_admin | super_admin (existing) | adminApi.ts |
| 194 | PUT | `/api/admin/roles/:id` | `backend\src\adminRoutes.ts:378` | super_admin | super_admin (existing) | adminApi.ts |
| 195 | PATCH | `/api/admin/roles/:id/status` | `backend\src\adminRoutes.ts:415` | super_admin | super_admin (existing) | adminApi.ts |
| 196 | GET | `/api/admin/platform-users` | `backend\src\adminRoutes.ts:442` | super_admin | super_admin (existing) | adminApi.ts |
| 197 | POST | `/api/admin/platform-users` | `backend\src\adminRoutes.ts:447` | super_admin | super_admin (existing) | adminApi.ts |
| 198 | PATCH | `/api/admin/platform-users/:id/role` | `backend\src\adminRoutes.ts:458` | super_admin | super_admin (existing) | adminApi.ts |
| 199 | POST | `/api/admin/platform-users/:id/invitation/resend` | `backend\src\adminRoutes.ts:472` | super_admin | super_admin (existing) | adminApi.ts |
| 200 | GET | `/api/admin/inquiries` | `backend\src\adminRoutes.ts:499` | super_admin | super_admin (existing) | adminApi.ts |
| 201 | PATCH | `/api/admin/inquiries/:id` | `backend\src\adminRoutes.ts:558` | super_admin | super_admin (existing) | adminApi.ts |
| 202 | POST | `/api/admin/inquiries/:id/followups` | `backend\src\adminRoutes.ts:607` | super_admin | super_admin (existing) | adminApi.ts |
| 203 | GET | `/api/admin/inquiries/:id/history` | `backend\src\adminRoutes.ts:623` | super_admin | super_admin (existing) | adminApi.ts |
| 204 | POST | `/api/admin/inquiries/:id/demos` | `backend\src\adminRoutes.ts:642` | super_admin | super_admin (existing) | adminApi.ts |
| 205 | PATCH | `/api/admin/demos/:demoId` | `backend\src\adminRoutes.ts:695` | super_admin | super_admin (existing) | adminApi.ts |
| 206 | POST | `/api/admin/inquiries/:id/convert` | `backend\src\adminRoutes.ts:742` | super_admin | super_admin (existing) | adminApi.ts |
| 207 | GET | `/api/admin/plans` | `backend\src\adminRoutes.ts:889` | super_admin | super_admin (existing) | adminApi.ts |
| 208 | POST | `/api/admin/plans` | `backend\src\adminRoutes.ts:909` | super_admin | super_admin (existing) | adminApi.ts |
| 209 | PUT | `/api/admin/plans/:id` | `backend\src\adminRoutes.ts:940` | super_admin | super_admin (existing) | adminApi.ts |
| 210 | PATCH | `/api/admin/plans/:id/status` | `backend\src\adminRoutes.ts:972` | super_admin | super_admin (existing) | adminApi.ts |
| 211 | POST | `/api/admin/plans/:id/archive` | `backend\src\adminRoutes.ts:996` | super_admin | super_admin (existing) | adminApi.ts |
| 212 | GET | `/api/admin/subscriptions` | `backend\src\adminRoutes.ts:1010` | super_admin | super_admin (existing) | adminApi.ts |
| 213 | GET | `/api/admin/agencies/:id/subscriptions/history` | `backend\src\adminRoutes.ts:1039` | super_admin | super_admin (existing) | adminApi.ts |
| 214 | POST | `/api/admin/agencies/:id/subscriptions` | `backend\src\adminRoutes.ts:1056` | super_admin | super_admin (existing) | adminApi.ts |
| 215 | PATCH | `/api/admin/subscriptions/:id` | `backend\src\adminRoutes.ts:1075` | super_admin | super_admin (existing) | adminApi.ts |
| 216 | GET | `/api/admin/payments` | `backend\src\adminRoutes.ts:1105` | super_admin | super_admin (existing) | adminApi.ts |
| 217 | GET | `/api/admin/agencies/:id/payments` | `backend\src\adminRoutes.ts:1158` | super_admin | super_admin (existing) | adminApi.ts |
| 218 | POST | `/api/admin/payments` | `backend\src\adminRoutes.ts:1177` | super_admin | super_admin (existing) | adminApi.ts |
| 219 | PATCH | `/api/admin/payments/:id/status` | `backend\src\adminRoutes.ts:1222` | super_admin | super_admin (existing) | adminApi.ts |
| 220 | GET | `/api/admin/analytics/reports` | `backend\src\adminRoutes.ts:1247` | super_admin | super_admin (existing) | adminApi.ts |
| 221 | GET | `/api/admin/notifications` | `backend\src\adminRoutes.ts:1502` | super_admin | super_admin (existing) | adminApi.ts |
| 222 | PATCH | `/api/admin/notifications/mark-all-read` | `backend\src\adminRoutes.ts:1548` | super_admin | super_admin (existing) | adminApi.ts |
| 223 | PATCH | `/api/admin/notifications/:id` | `backend\src\adminRoutes.ts:1558` | super_admin | super_admin (existing) | adminApi.ts |
| 224 | GET | `/api/admin/settings` | `backend\src\adminRoutes.ts:1575` | super_admin | super_admin (existing) | adminApi.ts |
| 225 | PUT | `/api/admin/settings` | `backend\src\adminRoutes.ts:1585` | super_admin | super_admin (existing) | adminApi.ts |
| 226 | PUT | `/api/admin/settings/:key` | `backend\src\adminRoutes.ts:1615` | super_admin | super_admin (existing) | adminApi.ts |
| 227 | GET | `/api/admin/account/profile` | `backend\src\adminRoutes.ts:1630` | super_admin | super_admin (existing) | adminApi.ts |
| 228 | PATCH | `/api/admin/account/profile` | `backend\src\adminRoutes.ts:1658` | super_admin | super_admin (existing) | adminApi.ts |
| 229 | POST | `/api/admin/account/change-password` | `backend\src\adminRoutes.ts:1716` | super_admin | super_admin (existing) | adminApi.ts |
| 230 | GET | `/api/admin/support-access` | `backend\src\adminRoutes.ts:1798` | super_admin | super_admin (existing) | adminApi.ts |
| 231 | POST | `/api/admin/support-access` | `backend\src\adminRoutes.ts:1814` | super_admin | super_admin (existing) | adminApi.ts |
| 232 | POST | `/api/admin/support-access/end` | `backend\src\adminRoutes.ts:1848` | super_admin | super_admin (existing) | adminApi.ts |
| 233 | GET | `/api/admin/agencies` | `backend\src\adminRoutes.ts:2044` | super_admin | super_admin (existing) | adminApi.ts |
| 234 | POST | `/api/admin/agencies` | `backend\src\adminRoutes.ts:2162` | super_admin | super_admin (existing) | adminApi.ts |
| 235 | GET | `/api/admin/branches` | `backend\src\adminRoutes.ts:2255` | super_admin | super_admin (existing) | adminApi.ts |
| 236 | GET | `/api/admin/branches/:id/users` | `backend\src\adminRoutes.ts:2332` | super_admin | super_admin (existing) | adminApi.ts |
| 237 | GET | `/api/admin/panels` | `backend\src\adminRoutes.ts:2369` | super_admin | super_admin (existing) | adminApi.ts |
| 238 | PATCH | `/api/admin/agencies/:id/panels` | `backend\src\adminRoutes.ts:2560` | super_admin | super_admin (existing) | adminApi.ts |
| 239 | PATCH | `/api/admin/agencies/:id/modules` | `backend\src\adminRoutes.ts:2646` | super_admin | super_admin (existing) | adminApi.ts |
| 240 | POST | `/api/admin/agencies/:id/admin-invitation/resend` | `backend\src\adminRoutes.ts:2677` | super_admin | super_admin (existing) | adminApi.ts |
| 241 | PUT | `/api/admin/agencies/:id` | `backend\src\adminRoutes.ts:2704` | super_admin | super_admin (existing) | adminApi.ts |
| 242 | GET | `/api/admin/agencies/:id/admins` | `backend\src\adminRoutes.ts:2736` | super_admin | super_admin (existing) | adminApi.ts |
| 243 | PATCH | `/api/admin/agencies/:id/status` | `backend\src\adminRoutes.ts:2751` | super_admin | super_admin (existing) | adminApi.ts |
| 244 | GET | `/api/admin/dashboard` | `backend\src\adminRoutes.ts:2791` | super_admin | super_admin (existing) | adminApi.ts |
| 245 | GET | `/api/admin/users` | `backend\src\adminRoutes.ts:2957` | super_admin | super_admin (existing) | adminApi.ts |
| 246 | POST | `/api/admin/users` | `backend\src\adminRoutes.ts:3002` | super_admin | super_admin (existing) | adminApi.ts |
| 247 | PUT | `/api/admin/users/:id` | `backend\src\adminRoutes.ts:3076` | super_admin | super_admin (existing) | adminApi.ts |
| 248 | POST | `/api/admin/users/:id/approve` | `backend\src\adminRoutes.ts:3139` | super_admin | super_admin (existing) | adminApi.ts |
| 249 | POST | `/api/admin/users/:id/block` | `backend\src\adminRoutes.ts:3187` | super_admin | super_admin (existing) | adminApi.ts |
| 250 | POST | `/api/admin/users/:id/unblock` | `backend\src\adminRoutes.ts:3227` | super_admin | super_admin (existing) | adminApi.ts |
| 251 | POST | `/api/admin/users/:id/status` | `backend\src\adminRoutes.ts:3266` | super_admin | super_admin (existing) | adminApi.ts |
| 252 | DELETE | `/api/admin/users/:id` | `backend\src\adminRoutes.ts:3307` | super_admin | super_admin (existing) | adminApi.ts |
| 253 | GET | `/api/admin/moderation/reports` | `backend\src\adminRoutes.ts:3338` | super_admin | super_admin (existing) | adminApi.ts |
| 254 | POST | `/api/admin/moderation/reports` | `backend\src\adminRoutes.ts:3378` | super_admin | super_admin (existing) | adminApi.ts |
| 255 | POST | `/api/admin/moderation/reports/:id/resolve` | `backend\src\adminRoutes.ts:3422` | super_admin | super_admin (existing) | adminApi.ts |
| 256 | GET | `/api/admin/moderation/blocked` | `backend\src\adminRoutes.ts:3489` | super_admin | super_admin (existing) | adminApi.ts |
| 257 | GET | `/api/admin/moderation/messages` | `backend\src\adminRoutes.ts:3506` | super_admin | super_admin (existing) | adminApi.ts |
| 258 | DELETE | `/api/admin/moderation/messages/:id` | `backend\src\adminRoutes.ts:3537` | super_admin | super_admin (existing) | adminApi.ts |
| 259 | GET | `/api/admin/approvals` | `backend\src\adminRoutes.ts:3568` | super_admin | super_admin (existing) | adminApi.ts |
| 260 | POST | `/api/admin/approvals/:id/decision` | `backend\src\adminRoutes.ts:3611` | super_admin | super_admin (existing) | adminApi.ts |
| 261 | GET | `/api/admin/modules` | `backend\src\adminRoutes.ts:3686` | super_admin | super_admin (existing) | adminApi.ts |
| 262 | PUT | `/api/admin/modules/:moduleKey` | `backend\src\adminRoutes.ts:3740` | super_admin | super_admin (existing) | adminApi.ts |
| 263 | GET | `/api/admin/audit-logs` | `backend\src\adminRoutes.ts:3783` | super_admin | super_admin (existing) | adminApi.ts |
| 264 | GET | `/api/admin/patients` | `backend\src\adminRoutes.ts:3828` | super_admin | super_admin (existing) | adminApi.ts |
| 265 | POST | `/api/admin/patients/:id/approve` | `backend\src\adminRoutes.ts:3904` | super_admin | super_admin (existing) | adminApi.ts |
| 266 | POST | `/api/admin/patients/:id/reject` | `backend\src\adminRoutes.ts:3945` | super_admin | super_admin (existing) | adminApi.ts |
| 267 | DELETE | `/api/admin/patients/:id` | `backend\src\adminRoutes.ts:3987` | super_admin | super_admin (existing) | adminApi.ts |
| 268 | GET | `/api/admin/clinicians` | `backend\src\adminRoutes.ts:4020` | super_admin | super_admin (existing) | adminApi.ts |
| 269 | POST | `/api/admin/clinicians` | `backend\src\adminRoutes.ts:4061` | super_admin | super_admin (existing) | adminApi.ts |
| 270 | DELETE | `/api/admin/clinicians/:id` | `backend\src\adminRoutes.ts:4159` | super_admin | super_admin (existing) | adminApi.ts |
| 271 | GET | `/api/admin/visits` | `backend\src\adminRoutes.ts:4190` | super_admin | super_admin (existing) | adminApi.ts |
| 272 | GET | `/api/admin/episodes` | `backend\src\adminRoutes.ts:4247` | super_admin | super_admin (existing) | adminApi.ts |
| 273 | POST | `/api/admin/episodes/:id/approve` | `backend\src\adminRoutes.ts:4269` | super_admin | super_admin (existing) | adminApi.ts |
| 274 | GET | `/api/admin/orders` | `backend\src\adminRoutes.ts:4281` | super_admin | super_admin (existing) | adminApi.ts |
| 275 | POST | `/api/admin/orders/:id/approve` | `backend\src\adminRoutes.ts:4303` | super_admin | super_admin (existing) | adminApi.ts |
| 276 | GET | `/api/admin/directory/:type` | `backend\src\adminRoutes.ts:4315` | super_admin | super_admin (existing) | adminApi.ts |
| 277 | POST | `/api/admin/directory/:type/:id/approve` | `backend\src\adminRoutes.ts:4337` | super_admin | super_admin (existing) | adminApi.ts |
| 278 | GET | `/api/admin/reports` | `backend\src\adminRoutes.ts:4357` | super_admin | super_admin (existing) | adminApi.ts |
| 279 | POST | `/api/admin/reports` | `backend\src\adminRoutes.ts:4387` | super_admin | super_admin (existing) | adminApi.ts |
| 280 | PUT | `/api/admin/reports/:id` | `backend\src\adminRoutes.ts:4474` | super_admin | super_admin (existing) | adminApi.ts |
| 281 | GET | `/api/admin/reports/:id/download` | `backend\src\adminRoutes.ts:4569` | super_admin | super_admin (existing) | adminApi.ts |
| 282 | POST | `/api/admin/reports/:id/approve` | `backend\src\adminRoutes.ts:4621` | super_admin | super_admin (existing) | adminApi.ts |
| 283 | DELETE | `/api/admin/reports/:id` | `backend\src\adminRoutes.ts:4632` | super_admin | super_admin (existing) | adminApi.ts |
| 284 | GET | `/api/admin/census` | `backend\src\adminRoutes.ts:4647` | super_admin | super_admin (existing) | adminApi.ts |
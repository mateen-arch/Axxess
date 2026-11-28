# CareOrbit Agency Data Boundary

**Status:** Step 1 implementation contract
**Scope:** Defines ownership and access boundaries for CareOrbit agencies before authentication, database, and API changes.

## Core rule

An agency is a tenant. An agency administrator and every other agency user may access only records owned by their authenticated agency. A newly provisioned agency starts with no operational records. Platform-wide templates and configuration may be available, but another agency's users, patients, clinicians, schedules, messages, reports, or other operational records are never copied into it or exposed to it.

The backend resolves the acting user's role and agency from the authenticated identity. A browser-supplied agency ID, record ID, filter, or URL is never sufficient authorization. Each object lookup and mutation must verify ownership, including related and child records.

## Actor scopes

| Actor | Permitted scope |
| --- | --- |
| Platform super-admin | Manage agency registrations, lifecycle, platform administrators, platform configuration, and cross-agency operational metadata. Platform-wide patient counts should be aggregated. Individual patient or clinical-record access requires a separately authorized, reasoned, audited support action. |
| Agency administrator | Full agency administration for exactly their agency: users, clinicians, branches, settings, and permitted operational data. No access to another agency's data or platform control-plane administration. |
| Agency staff / clinician | Records and actions permitted by their agency role and job function, always limited to their agency. |
| Unauthenticated visitor | Public registration, login, and explicitly public platform content only. No agency or clinical records. |

For the first implementation, each agency user belongs to one agency. Platform super-admin identities have no agency membership. Supporting one user in multiple agencies would require an explicit membership model and is outside this boundary's first version.

## Data ownership inventory

### Agency-owned operational records

These records are private to one agency, even when a table currently lacks an `organization_id` column. They contain agency business data, workforce data, patient data, or references to those records.

| Data | Tables / records identified in the repository | Boundary rule |
| --- | --- | --- |
| Agency workforce and access | `users`, `clinicians` | Users and clinicians belong to one agency. A clinician's user and clinician rows must belong to the same agency. |
| Patient and care records | `patients`, `visits`, `intake_referrals`, `patient_tasks`, `episodes`, `communication_notes`, `orders`, `face_to_face_encounters`, `infection_logs`, `incident_logs`, `qa_tasks`, `hospitalizations`, `inpatient_holds` | Each record belongs to the patient's agency. Related patient, clinician, visit, and episode IDs must resolve within that same agency. |
| Agency directory and partners | `facilities`, `physicians`, `insurance_payers`, `pharmacies` | Each agency owns its directory entries and settings. A matching external physician, payer, or facility in another agency is not automatically shared. |
| Communications | `messages`, `conversations`, `conversation_participants`, `chat_messages`, `call_logs` | Every conversation and communication is restricted to the agency of its participants and any associated patient. Attachments follow the same scope. |
| Scheduling and staff activity | `non_visit_activities`, visits, schedules, EVV records, planner tasks | Records belong to the agency of the associated user, clinician, or patient. Cross-agency assignments are denied unless a future explicit sharing feature is designed. |
| Reports and generated files | `generated_reports`, report request metadata, exports, attached files | A report request, its filters, result, and download are owned by the requesting user's agency. File storage paths or IDs do not grant access. |
| Agency approvals and safety cases | `admin_approvals`, `moderation_reports` when tied to agency users, messages, or records | The target agency owns the case. Platform reviewers may see case metadata for platform operations; access to clinical content remains separately restricted and audited. |
| Audit events | Agency user and record activity | Events retain the agency identity and are visible to that agency's authorized reviewers. Platform audit events are separately available to authorized platform admins. |

### Platform-owned records and configuration

| Data | Tables / records identified in the repository | Boundary rule |
| --- | --- | --- |
| Agency registry and lifecycle | `organizations` and future registration, provisioning, subscription, and lifecycle records | Platform-managed metadata. An agency admin may see their own agency profile, not the full registry. |
| Platform identities and controls | Platform super-admin identities, global `module_configs`, platform audit events | Accessible only to platform roles. Keep platform identity separate from agency workforce identity. |
| Shared catalog and templates | `report_categories`, `reports`, and non-clinical platform `announcements` | Read-only shared definitions. These contain no agency operational or patient data. If announcements become targeted or agency-authored, add ownership/targeting rules before exposing that feature. |
| Aggregate service metrics | Agency counts, high-level usage and availability statistics | Platform-wide aggregation is allowed when it does not expose patient-level details or agency data beyond the viewer's permission. |

## Required behavior for agency users

1. A new agency's operational lists, dashboards, searches, and reports are empty until that agency creates or imports its own records.
2. Creating a record derives its agency from the authenticated user. The client cannot select a different agency by changing a request body or query parameter.
3. Reading, updating, deleting, approving, exporting, or downloading a record requires that the record and all relevant parent/child relations belong to the user's agency.
4. Aggregations, counts, autocomplete, search, notifications, background jobs, and caches apply the same agency scope as detail pages.
5. Agency-scoped identifiers such as MRNs are interpreted within the agency. A duplicate identifier in another agency must not reveal that it exists.
6. Unowned rows in a tenant-owned table are not treated as globally visible. They must be safely backfilled to an agency or quarantined for review before access is enabled.

## Controlled platform support access

Platform-wide access to agency metadata and aggregate counts does not grant blanket access to patient records. If a support workflow needs patient-level access, it must identify the support actor, target agency and record, capture a reason, apply the minimum necessary scope and duration, and create an immutable reviewable audit event. Clinical decisions remain with the agency's authorized care team.

## Repository findings to carry into Step 2

The repository already has `organization_id` on many core tables, but the boundary is inconsistent and is not yet enforced uniformly. The following are concrete examples found during Step 1 review:

- The main login token does not carry an agency ID, and registration assigns a new user to the first organization returned by the database (`backend/src/index.ts`).
- `/api/organization` selects the first organization instead of the signed-in user's agency (`backend/src/index.ts`).
- The profile routes use a hard-coded employee identity; dashboard metrics aggregate patients without an agency filter (`backend/src/index.ts`).
- `adminRouter` patient listing and census endpoints query across agencies (`backend/src/adminRoutes.ts`).
- `conversations`, `conversation_participants`, `chat_messages`, and `call_logs` have no agency column in the current migration. `non_visit_activities` relies on its user relationship and has no direct agency column. These require explicit ownership enforcement or schema changes.
- Several tenant-owned workflow tables allow nullable `organization_id`, including `patient_tasks` and `qa_tasks`; those rows need an ownership/backfill policy.
- The super-admin seed associates the platform account with the first organization, despite making `users.organization_id` nullable (`backend/src/seedSuperAdmin.ts`).

These are findings, not fixes. Step 2 should establish secure identity and authorization from this contract; Step 3 should enforce the ownership checks across the data layer and routes.

## Step 1 acceptance criteria

- Every current and planned data type is classified as agency-owned or platform-owned.
- Roles and permitted scopes are defined independently of the UI.
- New-agency behavior is explicitly empty by default.
- Cross-agency access to individual clinical records is not implied by the platform super-admin role.
- Missing or nullable ownership fields and existing unscoped paths are recorded for remediation.

## Step 3 implementation

The API now establishes a database tenant context from the authenticated principal. Each request query runs in a transaction using the `careorbit_tenant_runtime` role; the transaction-local organization ID cannot persist into a later pooled request. Startup creates the restricted role, grants the required application-table permissions, adds ownership columns where needed, and installs forced row-level policies. Platform admin requests use a separately validated platform context.

The migration backfills ownership from a related patient, user, conversation, or a uniquely matching MRN where that relationship is unambiguous. Rows without a safe owner remain null and are hidden by row policies. Relation triggers reject new or changed records that point to a patient, clinician, conversation, or user from another agency. Attachment and generated-report access are tied to agency-owned message/report records.

The tenant context middleware covers all `/api` agency routes; health and authentication endpoints stay outside it, and `/api/admin` uses the validated platform context. Agency writes derive the organization ID from the authenticated user, and patient-based workflows reject patients outside the agency. Database schema initialization must succeed before protected API requests proceed.

**Deployment note:** these migrations run when the updated backend starts. A backend redeploy is required before the database enforces the new policies. Legacy rows that remain unowned need a reviewed ownership assignment before they become visible again.

## Step 3 acceptance criteria

- Agency queries use a non-owner, non-superuser runtime role so row-level security is not bypassed by the Railway connection account.
- Tenant-owned tables have forced policies that scope reads and writes to the request organization.
- Missing ownership is safely backfilled from unambiguous parent relationships or remains quarantined.
- Cross-agency patient, clinician, conversation, and user references are rejected at the database boundary.
- Agency report downloads and chat attachments require an agency-owned metadata row.
- The backend and admin production builds pass. Runtime database integration checks remain a deployment verification task.

## Step 4 platform oversight

The super-admin command center now presents an aggregate-only agency operations snapshot: agency status, user counts, active and pending users, total and active patient counts, active clinicians, and upcoming unassigned visits. The summary is computed by the platform API under its validated platform context. It contains no patient names, MRNs, contact details, or clinical records, and links to the agency registry for lifecycle management.

## Step 5 agency staff administration

Agency administrators can list, create, activate, and suspend workforce accounts for their own agency through `/api/agency/users`. The API derives the organization ID exclusively from the authenticated principal, excludes platform super-admin identities, and limits newly assigned roles to `admin`, `staff`, and `clinician`. Newly created accounts receive a random initial password which is returned once to the administrator for secure handoff. Administrators cannot suspend their own account or remove the agency's final active administrator. The Users directory now loads this real agency-scoped data instead of demo identities.

The agency users routes are behind both active agency authentication and an agency-admin role check; database tenant context/RLS provides an additional boundary. Platform super-admin identities and the platform-wide user directory remain separate. Newly provisioned agency users must change their temporary password before accessing protected application APIs. Invitation delivery, self-service password reset, granular role permissions, and staff audit history remain future hardening work.

## Step 6 secure initial credentials

Agency provisioning and agency-admin staff creation mark new accounts as requiring a password change. Agency administrators can also reset a same-agency user's password, which invalidates their normal API access, issues a one-time temporary password, and requires a change at next sign-in. The agency sign-in flow detects that state and presents a password update form; the temporary-password token is restricted from protected agency APIs until the change succeeds. The new password must be at least 12 characters. The user receives a regular session only after the database clears the temporary-password flag. Existing accounts are unaffected by the migration default.

## Step 7 administrative audit trail

The existing platform audit ledger now records actor identity/role and can associate entries with an agency. Platform agency creation and lifecycle changes retain the platform actor and request IP. Agency administrator staff creation, activation/suspension, and initial password changes are recorded with the agency ID, actor, action, target user ID, and request IP; secrets and patient details are excluded from these new events. Platform administrators can filter/search the unified ledger, while agency administrators can view only their own agency's account-action history. Database row-level security scopes agency log reads/writes, and an append-only trigger rejects audit record updates and deletes.

## Step 8 patient support access

Platform-wide patient-level routes are denied unless the signed-in platform administrator starts a support session for one active agency and supplies a reason. The session ends after 15 minutes and can be ended early. Each protected request checks the live session in the database, records the access event and agency in the platform audit ledger, and runs under that agency's tenant database context. The platform UI locks patient-facing tabs until the session is active and shows the selected agency. Cross-agency aggregate oversight remains available outside the support session.

Approval queue and moderation report rows now have tenant ownership and row-level policies as well. New rows inherit the authenticated agency from the database session; legacy approvals and moderation reports are backfilled only when their linked record or user establishes an owner. Unowned rows remain hidden in agency-scoped support sessions.

## Step 9 super-admin scope cleanup

The super-admin UI is limited to platform overview, agency registry/lifecycle, module availability, audit trail, and system health. Agency-wide staff directories and clinical patient, clinician, scheduling, report, moderation, and approval workflows are removed from the platform navigation and rendering. The overview API now returns aggregate agency counts, module status, and non-clinical audit metadata instead of patient-linked moderation and approval queue items. Existing self-registration stays disabled; the Central sign-in screen directs users to their agency administrator, and the unused registration client method was removed. Agency and staff credentials are still generated and shown once for manual secure sharing; no email invitation service is configured.

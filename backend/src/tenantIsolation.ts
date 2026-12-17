import { pool, setTenantRuntimeRoleReady } from './db';

const TENANT_TABLES = [
  'patients', 'visits', 'clinicians', 'episodes', 'patient_tasks', 'qa_tasks',
  'intake_referrals', 'orders', 'communication_notes', 'face_to_face_encounters',
  'facilities', 'physicians', 'insurance_payers', 'pharmacies', 'infection_logs',
  'incident_logs', 'messages', 'generated_reports', 'conversations',
  'conversation_participants', 'chat_messages', 'call_logs', 'non_visit_activities',
  'hospitalization_records', 'inpatient_hold_records',
  'agency_catalog_records',
  'agency_branches',
  'agency_form_configurations',
  'admin_audit_logs',
  'admin_approvals', 'moderation_reports',
  'user_invitations',
];

/** Add direct ownership to legacy tables, backfill only when the relationship is unambiguous,
 * then enforce the tenant predicate in PostgreSQL for all application queries. */
export async function initializeTenantIsolation() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('careorbit_tenant_isolation_init'))");
    await client.query("SELECT set_config('careorbit.platform_admin', 'true', true)");
    for (const table of TENANT_TABLES) {
      if (!(await client.query('SELECT to_regclass($1) AS relation', [`public.${table}`])).rows[0]?.relation) continue;
      await client.query(`ALTER TABLE public.${table} ADD COLUMN IF NOT EXISTS organization_id UUID`);

      const columns = await client.query(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
        [table]
      );
      const has = new Set(columns.rows.map((row: { column_name: string }) => row.column_name));

      if (has.has('patient_id') && table !== 'patients') {
        await client.query(`UPDATE public.${table} t SET organization_id = p.organization_id FROM patients p WHERE t.organization_id IS NULL AND t.patient_id::text = p.id::text AND p.organization_id IS NOT NULL`);
      }
      if (table === 'generated_reports' && has.has('user_id')) {
        await client.query(`UPDATE public.generated_reports r SET organization_id = u.organization_id FROM users u WHERE r.organization_id IS NULL AND r.user_id = u.id AND u.organization_id IS NOT NULL`);
      }
      if (table === 'moderation_reports' && has.has('reported_user_id')) {
        await client.query(`UPDATE public.moderation_reports r SET organization_id = u.organization_id FROM users u WHERE r.organization_id IS NULL AND r.reported_user_id = u.id::text AND u.organization_id IS NOT NULL`);
      }
      if (table === 'admin_approvals' && has.has('target_id') && has.has('target_type')) {
        await client.query(`
          UPDATE public.admin_approvals a SET organization_id = COALESCE(
            CASE WHEN LOWER(a.target_type) LIKE '%patient%' OR LOWER(a.approval_type) LIKE '%patient%' THEN (SELECT p.organization_id FROM patients p WHERE p.id::text = a.target_id LIMIT 1) END,
            CASE WHEN LOWER(a.target_type) LIKE '%episode%' OR LOWER(a.approval_type) LIKE '%episode%' THEN (SELECT e.organization_id FROM episodes e WHERE e.id::text = a.target_id LIMIT 1) END,
            CASE WHEN LOWER(a.target_type) LIKE '%order%' OR LOWER(a.approval_type) LIKE '%order%' THEN (SELECT o.organization_id FROM orders o WHERE o.id::text = a.target_id LIMIT 1) END,
            CASE WHEN LOWER(a.target_type) LIKE '%physician%' THEN (SELECT p.organization_id FROM physicians p WHERE p.id::text = a.target_id LIMIT 1) END,
            CASE WHEN LOWER(a.target_type) LIKE '%pharmacy%' THEN (SELECT p.organization_id FROM pharmacies p WHERE p.id::text = a.target_id LIMIT 1) END,
            CASE WHEN LOWER(a.target_type) LIKE '%facility%' THEN (SELECT f.organization_id FROM facilities f WHERE f.id::text = a.target_id LIMIT 1) END,
            CASE WHEN LOWER(a.target_type) LIKE '%user%' OR LOWER(a.approval_type) LIKE '%clinician%' THEN (SELECT u.organization_id FROM users u WHERE u.id::text = a.target_id LIMIT 1) END
          ) WHERE a.organization_id IS NULL
        `);
      }
      if (table === 'non_visit_activities' && has.has('user_id')) {
        await client.query(`UPDATE public.non_visit_activities a SET organization_id = u.organization_id FROM users u WHERE a.organization_id IS NULL AND a.user_id::text = u.id::text AND u.organization_id IS NOT NULL`);
      }
      if ((table === 'conversation_participants' || table === 'chat_messages') && has.has('conversation_id')) {
        await client.query(`UPDATE public.${table} child SET organization_id = parent.organization_id FROM conversations parent WHERE child.organization_id IS NULL AND child.conversation_id = parent.id AND parent.organization_id IS NOT NULL`);
      }
      if ((table === 'hospitalization_records' || table === 'inpatient_hold_records') && has.has('mrn')) {
        await client.query(`
          WITH unique_mrn_owner AS (
            SELECT mrn, MIN(organization_id::text)::uuid AS organization_id
            FROM patients WHERE mrn IS NOT NULL AND organization_id IS NOT NULL
            GROUP BY mrn HAVING COUNT(DISTINCT organization_id) = 1
          )
          UPDATE public.${table} h SET organization_id = owner.organization_id
          FROM unique_mrn_owner owner
          WHERE h.organization_id IS NULL AND h.mrn = owner.mrn
        `);
      }
    }

    // Connect conversations must be scoped to their actual members, not only
    // to everyone in the same agency. Backfill legacy member identities from
    // the clinician roster and from authenticated message senders.
    if ((await client.query("SELECT to_regclass('public.conversation_participants') AS relation")).rows[0]?.relation) {
      await client.query(`
        ALTER TABLE public.conversation_participants
          ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
        ALTER TABLE public.conversation_participants
          ADD COLUMN IF NOT EXISTS last_read_at TIMESTAMPTZ;

        INSERT INTO public.clinicians (
          organization_id, user_id, name, title, credentials, discipline,
          phone, status, service_lines
        )
        SELECT u.organization_id, u.id, u.full_name,
               COALESCE(NULLIF(BTRIM(u.title), ''), 'Clinical Staff'), '',
               COALESCE(NULLIF(BTRIM(u.department), ''), 'Clinical'),
               COALESCE(NULLIF(u.mobile_phone, ''), NULLIF(u.phone, '')),
               'active', ARRAY['home_health']::TEXT[]
        FROM public.users u
        WHERE LOWER(u.role) IN ('clinician', 'staff')
          AND u.organization_id IS NOT NULL
          AND u.status = 'active' AND u.is_active = true
          AND NOT EXISTS (
            SELECT 1 FROM public.clinicians existing
            WHERE existing.user_id = u.id AND existing.organization_id = u.organization_id
          );

        UPDATE public.conversation_participants participant
        SET user_id = clinician.user_id
        FROM public.conversations conversation
        JOIN public.clinicians clinician
          ON clinician.organization_id = conversation.organization_id
        WHERE participant.conversation_id = conversation.id
          AND participant.user_id IS NULL
          AND clinician.user_id IS NOT NULL
          AND REGEXP_REPLACE(LOWER(BTRIM(clinician.name)), '[^a-z0-9]', '', 'g') =
              REGEXP_REPLACE(LOWER(BTRIM(participant.name)), '[^a-z0-9]', '', 'g');

        INSERT INTO public.conversation_participants
          (organization_id, conversation_id, user_id, name, role, status)
        SELECT conversation.organization_id, conversation.id, sender.id,
               sender.full_name, COALESCE(sender.title, 'Staff Member'), 'online'
        FROM public.chat_messages message
        JOIN public.conversations conversation ON conversation.id = message.conversation_id
        JOIN public.users sender
          ON sender.id::text = message.sender_id
         AND sender.organization_id = conversation.organization_id
        WHERE NOT EXISTS (
          SELECT 1 FROM public.conversation_participants existing
          WHERE existing.conversation_id = conversation.id AND existing.user_id = sender.id
        );
      `);
    }
    if ((await client.query("SELECT to_regclass('public.call_logs') AS relation")).rows[0]?.relation) {
      await client.query(`
        ALTER TABLE public.call_logs
          ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
      `);
    }

    for (const table of TENANT_TABLES) {
      if (!(await client.query('SELECT to_regclass($1) AS relation', [`public.${table}`])).rows[0]?.relation) continue;
      const policyName = `${table}_tenant_scope`;
      await client.query(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
      await client.query(`ALTER TABLE public.${table} FORCE ROW LEVEL SECURITY`);
      await client.query(`DROP POLICY IF EXISTS ${policyName} ON public.${table}`);
      await client.query(`
        CREATE POLICY ${policyName} ON public.${table}
        USING (
          current_setting('careorbit.platform_admin', true) = 'true'
          OR organization_id::text = NULLIF(current_setting('careorbit.organization_id', true), '')
        )
        WITH CHECK (
          current_setting('careorbit.platform_admin', true) = 'true'
          OR organization_id::text = NULLIF(current_setting('careorbit.organization_id', true), '')
        )
      `);
    }

    // Keep user and organization tables available to the narrowly scoped public
    // login/session lookups (which have no tenant context). All authenticated
    // application requests run with a tenant context; platform requests opt in.
    for (const [table, ownerColumn] of [['users', 'organization_id'], ['organizations', 'id']]) {
      if (!(await client.query('SELECT to_regclass($1) AS relation', [`public.${table}`])).rows[0]?.relation) continue;
      const policyName = `${table}_tenant_scope`;
      await client.query(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
      await client.query(`ALTER TABLE public.${table} FORCE ROW LEVEL SECURITY`);
      await client.query(`DROP POLICY IF EXISTS ${policyName} ON public.${table}`);
      await client.query(`
        CREATE POLICY ${policyName} ON public.${table}
        USING (
          current_setting('careorbit.platform_admin', true) = 'true'
          OR ${ownerColumn}::text = NULLIF(current_setting('careorbit.organization_id', true), '')
          OR current_setting('careorbit.organization_id', true) IS NULL
        )
        WITH CHECK (
          current_setting('careorbit.platform_admin', true) = 'true'
          OR ${ownerColumn}::text = NULLIF(current_setting('careorbit.organization_id', true), '')
          OR current_setting('careorbit.organization_id', true) IS NULL
        )
      `);
    }

    await client.query(`
      CREATE OR REPLACE FUNCTION public.careorbit_assign_tenant_owner()
      RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE current_org text := NULLIF(current_setting('careorbit.organization_id', true), '');
      BEGIN
        IF NEW.organization_id IS NULL AND current_org IS NOT NULL THEN
          NEW.organization_id := current_org::uuid;
        END IF;
        RETURN NEW;
      END $$
    `);
    for (const table of ['admin_approvals', 'moderation_reports']) {
      if (!(await client.query('SELECT to_regclass($1) AS relation', [`public.${table}`])).rows[0]?.relation) continue;
      await client.query(`DROP TRIGGER IF EXISTS careorbit_assign_tenant_owner ON public.${table}`);
      await client.query(`CREATE TRIGGER careorbit_assign_tenant_owner BEFORE INSERT OR UPDATE ON public.${table} FOR EACH ROW EXECUTE FUNCTION public.careorbit_assign_tenant_owner()`);
    }

    await client.query(`
      CREATE OR REPLACE FUNCTION public.careorbit_validate_tenant_relations()
      RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE
        row_data jsonb := to_jsonb(NEW);
        row_org text := row_data->>'organization_id';
        relation_id text;
        relation_org text;
      BEGIN
        relation_id := row_data->>'patient_id';
        IF relation_id IS NOT NULL AND row_data ? 'patient_id' THEN
          SELECT p.organization_id::text INTO relation_org FROM patients p WHERE p.id::text = relation_id LIMIT 1;
          IF relation_org IS DISTINCT FROM row_org THEN
            RAISE EXCEPTION 'Tenant relation violation: patient is outside the record agency' USING ERRCODE = '23514';
          END IF;
        END IF;

        relation_id := row_data->>'clinician_id';
        IF relation_id IS NOT NULL AND row_data ? 'clinician_id' THEN
          SELECT c.organization_id::text INTO relation_org FROM clinicians c WHERE c.id::text = relation_id LIMIT 1;
          IF relation_org IS DISTINCT FROM row_org THEN
            RAISE EXCEPTION 'Tenant relation violation: clinician is outside the record agency' USING ERRCODE = '23514';
          END IF;
        END IF;

        relation_id := row_data->>'conversation_id';
        IF relation_id IS NOT NULL AND row_data ? 'conversation_id' THEN
          SELECT c.organization_id::text INTO relation_org FROM conversations c WHERE c.id::text = relation_id LIMIT 1;
          IF relation_org IS DISTINCT FROM row_org THEN
            RAISE EXCEPTION 'Tenant relation violation: conversation is outside the record agency' USING ERRCODE = '23514';
          END IF;
        END IF;

        relation_id := row_data->>'user_id';
        IF relation_id IS NOT NULL AND row_data ? 'user_id' THEN
          SELECT u.organization_id::text INTO relation_org FROM users u WHERE u.id::text = relation_id LIMIT 1;
          IF relation_org IS DISTINCT FROM row_org THEN
            RAISE EXCEPTION 'Tenant relation violation: user is outside the record agency' USING ERRCODE = '23514';
          END IF;
        END IF;
        RETURN NEW;
      END $$
    `);
    for (const table of TENANT_TABLES) {
      if (!(await client.query('SELECT to_regclass($1) AS relation', [`public.${table}`])).rows[0]?.relation) continue;
      const columns = await client.query(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
        [table]
      );
      const names = new Set(columns.rows.map((row: { column_name: string }) => row.column_name));
      if (!['patient_id', 'clinician_id', 'conversation_id', 'user_id'].some(column => names.has(column))) continue;
      await client.query(`DROP TRIGGER IF EXISTS careorbit_tenant_relations ON public.${table}`);
      await client.query(`CREATE TRIGGER careorbit_tenant_relations BEFORE INSERT OR UPDATE ON public.${table} FOR EACH ROW EXECUTE FUNCTION public.careorbit_validate_tenant_relations()`);
    }

    await client.query(`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'careorbit_tenant_runtime') THEN
        CREATE ROLE careorbit_tenant_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
      END IF;
    END $$`);
    await client.query('ALTER ROLE careorbit_tenant_runtime NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT');
    await client.query('GRANT careorbit_tenant_runtime TO CURRENT_USER');
    await client.query('GRANT USAGE ON SCHEMA public TO careorbit_tenant_runtime');
    await client.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO careorbit_tenant_runtime');
    await client.query('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO careorbit_tenant_runtime');
    await client.query('COMMIT');
    setTenantRuntimeRoleReady(true);
    console.log('[Tenant Isolation] Ownership columns and row policies are ready.');
  } catch (error: any) {
    try { await client.query('ROLLBACK'); } catch { /* already aborted */ }
    console.error('[Tenant Isolation] Initialization failed:', error?.message || error);
    throw error;
  } finally {
    client.release();
  }
}

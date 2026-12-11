import { Pool } from 'pg';

const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://postgres:LhsWeUKMluGdKjfyweBGBHbPAztyRsqY@roundhouse.proxy.rlwy.net:33691/railway';

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function seedHomeHealthPages() {
  const client = await pool.connect();
  try {
    const targetOrgId = process.env.SEED_ORG_ID;
    if (!targetOrgId) throw new Error('SEED_ORG_ID is required; refusing to seed every agency.');
    const orgRes = await client.query(`SELECT id, name FROM organizations WHERE id = $1`, [targetOrgId]);
    if (!orgRes.rows.length) throw new Error('The requested SEED_ORG_ID does not match an agency.');
    for (const org of orgRes.rows) {
      const orgId = org.id;
      const patRes = await client.query(
        `SELECT id, first_name, last_name, mrn FROM patients WHERE organization_id = $1 AND status = 'active' AND service_line = 'home_health' ORDER BY created_at DESC LIMIT 2`,
        [orgId]
      );
      const pat1 = patRes.rows[0];
      const pat2 = patRes.rows[1] || pat1;
      if (!pat1) continue;
      console.log(`Seeding Home Health pages for ${org.name} (${orgId})...`);

    const tableExists = async (name: string) => {
      const r = await client.query(
        `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1 LIMIT 1`,
        [name]
      );
      return r.rows.length > 0;
    };

    const pastEnd = new Date(Date.now() - 12 * 86400000).toISOString().slice(0, 10);
    const pastStart = new Date(Date.now() - 72 * 86400000).toISOString().slice(0, 10);
    const upcomingEnd = new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10);
    const upcomingStart = new Date(Date.now() - 52 * 86400000).toISOString().slice(0, 10);

    // Ensure the OASIS queue table exists before seeding assessments.
    await client.query(`
      CREATE TABLE IF NOT EXISTS oasis_assessments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
        assessment_type VARCHAR(100) NOT NULL,
        assessment_date DATE NOT NULL DEFAULT CURRENT_DATE,
        status VARCHAR(50) NOT NULL DEFAULT 'pending',
        is_exported BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 1. Not Exported OASIS
    if (await tableExists('oasis_assessments')) {
      await client.query(
        `INSERT INTO oasis_assessments (id, organization_id, patient_id, assessment_type, assessment_date, status, is_exported, created_at)
         SELECT gen_random_uuid(), $1::uuid, $2::uuid, 'SOC', CURRENT_DATE - 7, 'completed', false, NOW()
         WHERE NOT EXISTS (SELECT 1 FROM oasis_assessments WHERE organization_id = $1::uuid AND patient_id = $2::uuid AND assessment_type = 'SOC' AND is_exported = false)
         UNION ALL
         SELECT gen_random_uuid(), $1::uuid, $3::uuid, 'Recertification', CURRENT_DATE - 2, 'completed', false, NOW()
         WHERE NOT EXISTS (SELECT 1 FROM oasis_assessments WHERE organization_id = $1::uuid AND patient_id = $3::uuid AND assessment_type = 'Recertification' AND is_exported = false)`,
        [orgId, pat1.id, pat2.id]
      );
      console.log('Seeded oasis_assessments.');
    }

    // 2. Episodes (Past Due within 2026-09-09..2026-11-08 & Upcoming Recerts)
    if (await tableExists('episodes')) {
      try {
        await client.query(
          `INSERT INTO episodes (id, organization_id, patient_id, start_of_care_date, episode_start_date, episode_end_date, status, created_at)
           SELECT gen_random_uuid(), $1::uuid, $2::uuid, $4::date, $4::date, $5::date, 'active', NOW()
           WHERE NOT EXISTS (SELECT 1 FROM episodes WHERE organization_id = $1::uuid AND patient_id = $2::uuid AND episode_end_date = $5::date)
           UNION ALL
           SELECT gen_random_uuid(), $1::uuid, $3::uuid, $6::date, $6::date, $7::date, 'active', NOW()
           WHERE NOT EXISTS (SELECT 1 FROM episodes WHERE organization_id = $1::uuid AND patient_id = $3::uuid AND episode_end_date = $7::date)`,
          [orgId, pat1.id, pat2.id, pastStart, pastEnd, upcomingStart, upcomingEnd]
        );
        console.log('Seeded episodes (past due + upcoming recerts).');
      } catch (e: any) {
        console.log('Skipped episodes insert:', e.message);
      }
    }

    // 3. Orders Pending RN Co-Signature
    if (await tableExists('orders')) {
      const cnt = await client.query(
        `SELECT COUNT(*)::int AS c FROM orders WHERE organization_id = $1 AND status ILIKE '%co-sign%'`,
        [orgId]
      );
      if (cnt.rows[0].c === 0) {
        await client.query(
          `INSERT INTO orders (id, organization_id, patient_id, patient_name, order_type, summary_title, order_content, clinician_signature, status, created_at)
           VALUES
           (gen_random_uuid(), $1, $2, $3, 'Physician Order', 'Skilled Nursing Wound Care', 'Perform sterile dressing change 3x/week.', 'Alexandria Nelson, RN', 'Pending Co-Signature', NOW())`,
          [orgId, pat1.id, `${pat1.last_name}, ${pat1.first_name}`]
        );
        console.log('Seeded orders pending co-signature.');
      }
    }
    }

    console.log('Home Health pages seed completed!');
  } catch (err) {
    console.error('Seed error:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

seedHomeHealthPages();

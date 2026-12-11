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
    const orgRes = await client.query(`SELECT id, name FROM organizations`);
    for (const org of orgRes.rows) {
      const orgId = org.id;
      const patRes = await client.query(
        `SELECT id, first_name, last_name, mrn FROM patients WHERE organization_id = $1 LIMIT 2`,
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

    const today = new Date().toISOString().slice(0, 10);
    const pastEnd = new Date(Date.now() - 12 * 86400000).toISOString().slice(0, 10);
    const pastStart = new Date(Date.now() - 72 * 86400000).toISOString().slice(0, 10);
    const upcomingEnd = new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10);
    const upcomingStart = new Date(Date.now() - 52 * 86400000).toISOString().slice(0, 10);

    // 1. Not Exported OASIS (within 2026-09-09 to 2026-11-08)
    if (await tableExists('oasis_assessments')) {
      await client.query(
        `INSERT INTO oasis_assessments (id, organization_id, patient_id, assessment_type, assessment_date, status, is_exported, created_at)
         VALUES
         (gen_random_uuid(), $1, $2, 'SOC', '2026-10-15', 'completed', false, NOW()),
         (gen_random_uuid(), $1, $3, 'Recertification', '2026-10-22', 'completed', false, NOW())
         ON CONFLICT DO NOTHING`,
        [orgId, pat1.id, pat2.id]
      );
      console.log('Seeded oasis_assessments.');
    }

    // 2. Episodes (Past Due within 2026-09-09..2026-11-08 & Upcoming Recerts)
    if (await tableExists('episodes')) {
      try {
        await client.query(
          `INSERT INTO episodes (id, organization_id, patient_id, episode_start, episode_end, status, created_at)
           VALUES
           (gen_random_uuid(), $1, $2, '2026-08-21', '2026-10-20', 'active', NOW()),
           (gen_random_uuid(), $1, $3, $4, $5, 'active', NOW())
           ON CONFLICT DO NOTHING`,
          [orgId, pat1.id, pat2.id, upcomingStart, upcomingEnd]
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

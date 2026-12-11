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
    const orgRes = await client.query(`SELECT id, name FROM organizations LIMIT 1`);
    const orgId = orgRes.rows[0]?.id;
    if (!orgId) {
      console.log('No organization found.');
      return;
    }

    const patRes = await client.query(
      `SELECT id, first_name, last_name, mrn FROM patients WHERE organization_id = $1 LIMIT 2`,
      [orgId]
    );
    const pat1 = patRes.rows[0];
    const pat2 = patRes.rows[1] || pat1;
    if (!pat1) {
      console.log('No patients found.');
      return;
    }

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

    // 1. Not Exported OASIS
    if (await tableExists('oasis_assessments')) {
      const cnt = await client.query(`SELECT COUNT(*)::int AS c FROM oasis_assessments WHERE organization_id = $1`, [orgId]);
      if (cnt.rows[0].c === 0) {
        await client.query(
          `INSERT INTO oasis_assessments (id, organization_id, patient_id, assessment_type, assessment_date, status, is_exported, created_at)
           VALUES
           (gen_random_uuid(), $1, $2, 'SOC', $3, 'completed', false, NOW()),
           (gen_random_uuid(), $1, $4, 'Recertification', $3, 'completed', false, NOW())`,
          [orgId, pat1.id, today, pat2.id]
        );
        console.log('Seeded oasis_assessments.');
      }
    }

    // 2. Episodes (Past Due & Upcoming Recerts)
    if (await tableExists('episodes')) {
      const cnt = await client.query(`SELECT COUNT(*)::int AS c FROM episodes WHERE organization_id = $1`, [orgId]);
      if (cnt.rows[0].c === 0) {
        await client.query(
          `INSERT INTO episodes (id, organization_id, patient_id, start_date, end_date, status, created_at)
           VALUES
           (gen_random_uuid(), $1, $2, $3, $4, 'active', NOW()),
           (gen_random_uuid(), $1, $5, $6, $7, 'active', NOW())`,
          [orgId, pat1.id, pastStart, pastEnd, pat2.id, upcomingStart, upcomingEnd]
        );
        console.log('Seeded episodes (past due + upcoming recerts).');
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

    console.log('Home Health pages seed completed!');
  } catch (err) {
    console.error('Seed error:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

seedHomeHealthPages();

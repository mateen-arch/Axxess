import { Pool } from 'pg';

const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://postgres:LhsWeUKMluGdKjfyweBGBHbPAztyRsqY@roundhouse.proxy.rlwy.net:33691/railway';

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function seedHomeCare() {
  const client = await pool.connect();
  try {
    console.log('Connecting to PostgreSQL for CareOrbit Home Care seeding...');

    // Find Azghan's Agency (or first agency)
    const orgRes = await client.query(
      `SELECT id, name FROM organizations WHERE LOWER(name) LIKE '%azghan%' OR LOWER(name) LIKE '%standard%' LIMIT 1`
    );
    const orgId = orgRes.rows[0]?.id;
    if (!orgId) {
      console.log('No organization found. Skipping seed.');
      return;
    }
    console.log(`Seeding Home Care data for organization: ${orgRes.rows[0].name} (${orgId})`);

    // 1. Seed Pending, NonAdmit, and Deleted clients (if not already present)
    const extraClients = [
      {
        mrn: 'HC-2001',
        first_name: 'Evelyn',
        last_name: 'Harper',
        dob: '1945-06-14',
        gender: 'Female',
        phone: '(214) 555-0181',
        status: 'Active',
        branch: 'Standard Home Care',
      },
      {
        mrn: 'HC-2002',
        first_name: 'Robert',
        last_name: 'Castillo',
        dob: '1939-11-02',
        gender: 'Male',
        phone: '(214) 555-0182',
        status: 'Active',
        branch: 'Standard Home Care',
      },
      {
        mrn: 'HC-2003',
        first_name: 'Clara',
        last_name: 'Whitaker',
        dob: '1950-03-22',
        gender: 'Female',
        phone: '(214) 555-0183',
        status: 'Active',
        branch: 'Standard Home Care',
      },
    ];

    for (const c of extraClients) {
      const exists = await client.query(
        `SELECT id FROM patients WHERE mrn = $1 AND organization_id = $2 LIMIT 1`,
        [c.mrn, orgId]
      );
      if (exists.rows.length === 0) {
        await client.query(
          `INSERT INTO patients (id, organization_id, mrn, first_name, last_name, dob, gender, phone, branch, created_at)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
          [orgId, c.mrn, c.first_name, c.last_name, c.dob, c.gender, c.phone, c.branch]
        );
      }
    }

    // 2. Seed Visits (Missed, Unassigned, Pending Co-Signature, Scheduled)
    const patRes = await client.query(
      `SELECT id, first_name, last_name FROM patients WHERE organization_id = $1 AND status = 'active' LIMIT 2`,
      [orgId]
    );
    const activePat = patRes.rows[0];
    const today = new Date().toISOString().slice(0, 10);

    if (activePat) {
      const patName = `${activePat.last_name}, ${activePat.first_name}`;
      const sampleVisits = [
        { type: 'Personal Care Aide', status: 'missed', clinician: 'Sarah Jenkins, RN' },
        { type: 'Companion Visit', status: 'scheduled', clinician: 'Unassigned' },
        { type: 'Skilled Nurse Visit', status: 'scheduled', clinician: 'Marcus Vance, LPN' },
        { type: 'Home Health Aide', status: 'scheduled', clinician: 'Sarah Jenkins, RN' },
      ];

      for (const v of sampleVisits) {
        await client.query(
          `INSERT INTO visits (id, organization_id, patient_id, patient_name, visit_type, scheduled_date, scheduled_start, scheduled_end, status, service_line, created_at)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, NOW(), NOW() + interval '1 hour', $6, 'home_care', NOW())
           ON CONFLICT DO NOTHING`,
          [orgId, activePat.id, patName, v.type, today, v.status]
        );
      }
    }

    console.log('CareOrbit Home Care seed completed successfully!');
  } catch (err) {
    console.error('Seed error:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

seedHomeCare();

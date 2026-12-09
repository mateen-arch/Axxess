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

    console.log('Checking and seeding additional Home Care tables...');

    const tableExists = async (name: string) => {
      const r = await client.query(
        `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1 LIMIT 1`,
        [name]
      );
      return r.rows.length > 0;
    };

    // 3. Seed Referrals
    if (await tableExists('referrals')) {
      const refCount = await client.query(`SELECT COUNT(*)::int AS cnt FROM referrals WHERE organization_id = $1`, [orgId]);
      if (refCount.rows[0].cnt === 0) {
        await client.query(
          `INSERT INTO referrals (id, organization_id, first_name, last_name, dob, gender, phone, referral_date, referral_type, admission_source, status, branch, created_at)
           VALUES
           (gen_random_uuid(), $1, 'Arthur', 'Pendleton', '1942-05-18', 'Male', '(214) 555-0191', $2, 'Non-Medical', 'Hospital Discharge', 'Pending', 'Standard Home Care', NOW()),
           (gen_random_uuid(), $1, 'Beatrice', 'Moreno', '1948-09-09', 'Female', '(214) 555-0192', $2, 'Medical', 'Physician Office', 'Pending', 'Standard Home Care', NOW())`,
          [orgId, today]
        );
      }
    }

    // 4. Seed Inquiries
    if (await tableExists('inquiries')) {
      const inqCount = await client.query(`SELECT COUNT(*)::int AS cnt FROM inquiries WHERE organization_id = $1`, [orgId]);
      if (inqCount.rows[0].cnt === 0) {
        await client.query(
          `INSERT INTO inquiries (id, organization_id, contact_first_name, contact_last_name, contact_phone, client_first_name, client_last_name, client_phone, branch, inquiry_date, comments, created_at)
           VALUES
           (gen_random_uuid(), $1, 'Daniel', 'Brooks', '(214) 555-0201', 'Margaret', 'Brooks', '(214) 555-0202', 'Standard Home Care', $2, 'Requested 20 hrs/week personal care aide.', NOW()),
           (gen_random_uuid(), $1, 'Elena', 'Reyes', '(214) 555-0203', 'Carlos', 'Reyes', '(214) 555-0204', 'Standard Home Care', $2, 'Inquiring about companion care services.', NOW())`,
          [orgId, today]
        );
      }
    }

    // 5. Seed Physicians
    if (await tableExists('physicians')) {
      const phyCount = await client.query(`SELECT COUNT(*)::int AS cnt FROM physicians WHERE organization_id = $1`, [orgId]);
      if (phyCount.rows[0].cnt === 0) {
        await client.query(
          `INSERT INTO physicians (id, organization_id, npi, first_name, last_name, credentials, specialty, phone, email, address_line1, city, state, zip, pecos_verified, status, created_at)
           VALUES
           (gen_random_uuid(), $1, '1234567890', 'Gregory', 'House', 'MD', 'Internal Medicine', '(214) 555-0301', 'ghouse@careorbit.health', '450 Medical Pkwy', 'Dallas', 'TX', '75201', true, 'Active', NOW()),
           (gen_random_uuid(), $1, '0987654321', 'Lisa', 'Cuddy', 'MD', 'Geriatrics', '(214) 555-0302', 'lcuddy@careorbit.health', '880 Wellness Blvd', 'Dallas', 'TX', '75202', true, 'Active', NOW())`,
          [orgId]
        );
      }
    }

    // 6. Seed Templates
    if (await tableExists('templates')) {
      const tplCount = await client.query(`SELECT COUNT(*)::int AS cnt FROM templates WHERE organization_id = $1`, [orgId]);
      if (tplCount.rows[0].cnt === 0) {
        await client.query(
          `INSERT INTO templates (id, organization_id, name, text, created_at, updated_at)
           VALUES
           (gen_random_uuid(), $1, 'Standard Visit Note', 'Client tolerated personal care well. Vital signs stable. No acute distress noted.', NOW(), NOW()),
           (gen_random_uuid(), $1, 'Emergency Preparedness', 'Client requires assistance during evacuation. Oxygen tank backup verified.', NOW(), NOW())`,
          [orgId]
        );
      }
    }

    // 7. Seed Treatments
    if (await tableExists('treatments')) {
      const trtCount = await client.query(`SELECT COUNT(*)::int AS cnt FROM treatments WHERE organization_id = $1`, [orgId]);
      if (trtCount.rows[0].cnt === 0) {
        await client.query(
          `INSERT INTO treatments (id, organization_id, title, instruction, created_at, updated_at)
           VALUES
           (gen_random_uuid(), $1, 'Assist with Ambulation', 'Use gait belt for all transfers and ambulation. Monitor for dizziness.', NOW(), NOW()),
           (gen_random_uuid(), $1, 'Skin Integrity Check', 'Inspect bony prominences daily and apply barrier cream as ordered.', NOW(), NOW())`,
          [orgId]
        );
      }
    }

    // 8. Seed Pending, Non-Admitted, and Deleted Clients
    const statusClients = [
      { mrn: 'HC-2004', first_name: 'Martha', last_name: 'Gomez', dob: '1944-08-12', gender: 'Female', phone: '(214) 555-0184', status: 'active', branch: 'Standard Home Care' },
      { mrn: 'HC-2005', first_name: 'Walter', last_name: 'Bishop', dob: '1938-01-25', gender: 'Male', phone: '(214) 555-0185', status: 'active', branch: 'Standard Home Care' },
      { mrn: 'HC-2006', first_name: 'Doris', last_name: 'Vance', dob: '1947-10-04', gender: 'Female', phone: '(214) 555-0186', status: 'active', branch: 'Standard Home Care' },
    ];
    for (const c of statusClients) {
      const exists = await client.query(`SELECT id FROM patients WHERE mrn = $1 AND organization_id = $2 LIMIT 1`, [c.mrn, orgId]);
      if (exists.rows.length === 0) {
        await client.query(
          `INSERT INTO patients (id, organization_id, mrn, first_name, last_name, dob, gender, phone, status, branch, created_at)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
          [orgId, c.mrn, c.first_name, c.last_name, c.dob, c.gender, c.phone, c.status, c.branch]
        );
      }
    }

    // 9. Seed Orders
    if (activePat && (await tableExists('orders'))) {
      const ordCount = await client.query(`SELECT COUNT(*)::int AS cnt FROM orders WHERE organization_id = $1`, [orgId]);
      if (ordCount.rows[0].cnt === 0) {
        const patName = `${activePat.last_name}, ${activePat.first_name}`;
        await client.query(
          `INSERT INTO orders (id, organization_id, patient_id, patient_name, order_type, summary_title, order_content, status, date, created_at)
           VALUES
           (gen_random_uuid(), $1, $2, $3, 'Physician Order', 'Personal Care Aide 3x/wk', 'Provide personal care and ADL assistance 3 times weekly for 60 days.', 'Pending Co-Signature', $4, NOW()),
           (gen_random_uuid(), $1, $2, $3, 'Physician Order', 'Home Health Aide Evaluation', 'Evaluate home safety and mobility needs.', 'To Be Sent', $4, NOW()),
           (gen_random_uuid(), $1, $2, $3, 'Physician Order', 'Skilled Nursing Assessment', 'Vital signs monitoring and medication reconciliation.', 'Pending Physician Signature', $4, NOW())`,
          [orgId, activePat.id, patName, today]
        );
      }
    }

    // 10. Seed Communication Notes
    if (activePat && (await tableExists('communication_notes'))) {
      const noteCount = await client.query(`SELECT COUNT(*)::int AS cnt FROM communication_notes WHERE organization_id = $1`, [orgId]);
      if (noteCount.rows[0].cnt === 0) {
        const patName = `${activePat.last_name}, ${activePat.first_name}`;
        await client.query(
          `INSERT INTO communication_notes (id, organization_id, patient_id, patient_name, subject, content, status, date, created_at)
           VALUES
           (gen_random_uuid(), $1, $2, $3, 'Caregiver Schedule Update', 'Confirmed Tuesday/Thursday morning visit times with family.', 'Completed', $4, NOW())`,
          [orgId, activePat.id, patName, today]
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

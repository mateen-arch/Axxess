import { pool } from './db';

async function seedHomeCare() {
  const client = await pool.connect();
  try {
    console.log('Connecting to PostgreSQL for CareOrbit Home Care seeding...');

    // Keep the seed self-contained for databases that have not yet received the
    // corresponding application migration. These additions are idempotent.
    await client.query("ALTER TYPE patient_status_enum ADD VALUE IF NOT EXISTS 'non_admit'");
    await client.query("ALTER TYPE patient_status_enum ADD VALUE IF NOT EXISTS 'deleted'");
    await client.query("ALTER TYPE visit_status_enum ADD VALUE IF NOT EXISTS 'pending co-signature'");
    await client.query(`
      ALTER TABLE IF EXISTS intake_referrals ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
      ALTER TABLE IF EXISTS intake_referrals ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE IF EXISTS face_to_face_encounters ADD COLUMN IF NOT EXISTS encounter_details JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE IF EXISTS infection_logs ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE IF EXISTS incident_logs ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE IF EXISTS communication_notes ADD COLUMN IF NOT EXISTS subject VARCHAR(255) NOT NULL DEFAULT '';
      ALTER TABLE IF EXISTS communication_notes ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE IF EXISTS physicians ADD COLUMN IF NOT EXISTS profile_details JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE IF EXISTS patients ADD COLUMN IF NOT EXISTS non_admit_reason TEXT;
      ALTER TABLE IF EXISTS patients ADD COLUMN IF NOT EXISTS non_admit_date DATE;
      ALTER TABLE IF EXISTS hospitalization_records ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
      ALTER TABLE IF EXISTS inpatient_hold_records ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
    `);

    // Find Azghan's Agency (or first agency)
    const orgRes = await client.query(
      `SELECT id, name FROM organizations ORDER BY CASE WHEN LOWER(name) LIKE '%azghan%' THEN 0 WHEN LOWER(name) LIKE '%standard%' THEN 1 ELSE 2 END, created_at ASC LIMIT 1`
    );
    const orgId = orgRes.rows[0]?.id;
    if (!orgId) {
      console.log('No organization found. Skipping seed.');
      return;
    }
    console.log(`Seeding Home Care data for organization: ${orgRes.rows[0].name} (${orgId})`);

    const tableExists = async (name: string) => {
      const r = await client.query(
        `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1 LIMIT 1`,
        [name]
      );
      return r.rows.length > 0;
    };

    if (await tableExists('intake_referrals')) {
      const seededIntake = [
        { name: 'Margaret Brooks', first: 'Margaret', last: 'Brooks', phone: '(214) 555-0202', stage: 'inquiry', source: 'Direct Intake', notes: 'Requested 20 hours per week of personal care assistance.' },
        { name: 'Arthur Pendleton', first: 'Arthur', last: 'Pendleton', phone: '(214) 555-0191', stage: 'referral', source: 'Hospital Discharge', notes: 'Referred for non-medical home care services.' },
      ];
      for (const item of seededIntake) {
        await client.query(
          `INSERT INTO intake_referrals (id, organization_id, patient_name, client_first_name, client_last_name, phone, branch, service_line, referral_source, stage, status, notes, clinical_summary, received_at, details)
           SELECT gen_random_uuid(), $1, $2::varchar, $3, $4, $5, 'Standard Home Care', 'home_care', $6, $7::intake_stage_enum, 'pending', $8, $8, CURRENT_TIMESTAMP, $9::jsonb
           WHERE NOT EXISTS (SELECT 1 FROM intake_referrals WHERE organization_id = $1 AND stage::text = $7::text AND patient_name = $2::varchar)`,
          [orgId, item.name, item.first, item.last, item.phone, item.source, item.stage, item.notes, JSON.stringify({ seeded: true, clientType: item.stage === 'referral' ? 'non-medical' : undefined })]
        );
      }
    }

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

    await client.query(
      `UPDATE patients SET service_line = 'home_care', admission_details = COALESCE(admission_details, '{}'::jsonb) || jsonb_build_object('clientType', CASE WHEN mrn IN ('HC-2001', 'HC-2004') THEN 'medical' ELSE 'non-medical' END)
       WHERE organization_id = $1 AND mrn LIKE 'HC-2%'`,
      [orgId]
    );

    // 2. Seed Visits (Missed, Unassigned, Pending Co-Signature, Scheduled)
    const patRes = await client.query(
      `SELECT id, first_name, last_name, mrn FROM patients WHERE organization_id = $1 AND status = 'active' AND service_line = 'home_care' LIMIT 2`,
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
           SELECT gen_random_uuid(), $1, $2, $3, $4::varchar, $5::date, $5::date + TIME '09:00', $5::date + TIME '10:00', $6, 'home_care', NOW()
           WHERE NOT EXISTS (SELECT 1 FROM visits WHERE organization_id = $1 AND patient_id = $2 AND visit_type = $4::varchar AND scheduled_date = $5::date AND service_line = 'home_care')`,
          [orgId, activePat.id, patName, v.type, today, v.status]
        );
      }
    }

    console.log('Checking and seeding additional Home Care tables...');

    // Catalog-backed Home Care pages use agency_catalog_records so every agency
    // sees its own persisted templates, treatments, and configurable lists.
    if (await tableExists('agency_catalog_records')) {
      const catalogSeeds = [
        { type: 'template', name: 'Home Care Visit Note', data: { text: 'Client status reviewed. Safety plan reinforced. Caregiver updated.' } },
        { type: 'template', name: 'Family Communication', data: { text: 'Contacted family and documented the care coordination update.' } },
        { type: 'treatment', name: 'Assist with Ambulation', data: { instruction: 'Use gait belt for transfers. Monitor balance and report dizziness.' } },
        { type: 'treatment', name: 'Personal Care Assistance', data: { instruction: 'Assist with bathing and grooming while maintaining privacy and safety.' } },
        { type: 'service_plan_list', name: 'Personal Care Tasks', data: { listType: 'Multi-Select', items: ['Bathing', 'Dressing', 'Meal preparation'] } },
      ];
      for (const item of catalogSeeds) {
        await client.query(
          `INSERT INTO agency_catalog_records (organization_id, record_type, name, status, data)
           SELECT $1, $2::varchar, $3::varchar, 'Active', $4::jsonb
           WHERE NOT EXISTS (SELECT 1 FROM agency_catalog_records WHERE organization_id = $1 AND record_type = $2::varchar AND name = $3::varchar AND patient_id IS NULL)`,
          [orgId, item.type, item.name, JSON.stringify(item.data)]
        );
      }
    }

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
    await client.query(
      `UPDATE patients SET service_line = 'home_care', admission_details = COALESCE(admission_details, '{}'::jsonb) || jsonb_build_object('clientType', CASE WHEN mrn = 'HC-2004' THEN 'medical' ELSE 'non-medical' END)
       WHERE organization_id = $1 AND mrn IN ('HC-2004', 'HC-2005', 'HC-2006')`,
      [orgId]
    );
    await client.query(`UPDATE patients SET status = 'non_admit', non_admit_reason = 'Client elected to defer services', non_admit_date = CURRENT_DATE WHERE organization_id = $1 AND mrn = 'HC-2005'`, [orgId]);
    await client.query(`UPDATE patients SET status = 'deleted' WHERE organization_id = $1 AND mrn = 'HC-2006'`, [orgId]);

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

    // Make the clinical log and care-period pages useful in a fresh agency.
    if (activePat) {
      const patName = `${activePat.last_name}, ${activePat.first_name}`;
      if (await tableExists('episodes')) {
        await client.query(
          `INSERT INTO episodes (organization_id, patient_id, start_of_care_date, episode_start_date, episode_end_date, case_manager, primary_physician, primary_insurance, status)
           SELECT $1, $2, CURRENT_DATE - 20, CURRENT_DATE - 20, CURRENT_DATE + 40, 'Sarah Jenkins, RN', 'Dr. Gregory House, MD', 'Medicare', 'active'
           WHERE NOT EXISTS (SELECT 1 FROM episodes WHERE organization_id = $1 AND patient_id = $2 AND status = 'active')`,
          [orgId, activePat.id]
        );
      }
      if (await tableExists('incident_logs')) {
        await client.query(
          `INSERT INTO incident_logs (organization_id, patient_id, patient_name, incident_date, incident_time, incident_type, location, injury_sustained, narrative, action_taken, reporter_name, reporter_role, status)
           SELECT $1, p.id, $2, CURRENT_DATE - 3, '10:30 AM', 'Fall / Near Fall', 'Client residence', FALSE, 'Client reported losing balance while transferring. No injury observed.', 'Assisted client to seated position and notified supervisor.', 'Sarah Jenkins, RN', 'Registered Nurse', 'Under Review'
           FROM patients p WHERE p.id = $3 AND NOT EXISTS (SELECT 1 FROM incident_logs WHERE organization_id = $1 AND patient_id = $3)`,
          [orgId, patName, activePat.id]
        );
      }
      if (await tableExists('infection_logs')) {
        await client.query(
          `INSERT INTO infection_logs (organization_id, patient_id, patient_name, mrn, date_of_infection, infection_site, infection_type, treatment, precautions, physician_notified, physician_name, resolved, surveillance_notes, created_by)
           SELECT $1, p.id, $2, p.mrn, CURRENT_DATE - 5, 'Urinary tract', 'Suspected UTI', 'Monitor symptoms and follow physician orders.', 'Standard Precautions', TRUE, 'Dr. Gregory House, MD', FALSE, 'Seeded surveillance entry for demonstration.', 'Sarah Jenkins, RN'
           FROM patients p WHERE p.id = $3 AND NOT EXISTS (SELECT 1 FROM infection_logs WHERE organization_id = $1 AND patient_id = $3)`,
          [orgId, patName, activePat.id]
        );
      }
      if (await tableExists('face_to_face_encounters')) {
        await client.query(
          `INSERT INTO face_to_face_encounters (organization_id, patient_id, patient_name, mrn, episode_associated, physician, request_date, certifying_type, status)
           SELECT $1, p.id, $2, p.mrn, 'Current Care Period', 'Dr. Gregory House, MD', CURRENT_DATE - 2, 'POC Certifying Physician', 'Pending'
           FROM patients p WHERE p.id = $3 AND NOT EXISTS (SELECT 1 FROM face_to_face_encounters WHERE organization_id = $1 AND patient_id = $3)`,
          [orgId, patName, activePat.id]
        );
      }

      if (await tableExists('qa_tasks')) {
        const tasks = [
          { task: 'OASIS E Recertification Assessment', category: 'OASIS Assessment', status: 'Ready for Export' },
          { task: 'OASIS E Start of Care Assessment', category: 'OASIS Assessment', status: 'Exported' },
          { task: 'Home Care Documentation Review', category: 'Clinical Documentation', status: 'Pending Review' },
        ];
        for (const task of tasks) {
          await client.query(
            `INSERT INTO qa_tasks (organization_id, patient_id, patient_name, mrn, event_date, task, task_category, status, assigned_to, branch, payer, patient_status, tags, notes, has_oasis_analysis, has_case_mix, has_margin_calc, is_care_visit)
             SELECT $1, p.id, $2, p.mrn, CURRENT_DATE - 1, $3::varchar, $4::varchar, $5, 'Sarah Jenkins, RN', p.branch, 'Medicare', 'Active', ARRAY['Home Care', 'QA'], 'Seeded Home Care review record.', TRUE, TRUE, FALSE, TRUE
             FROM patients p WHERE p.id = $6 AND NOT EXISTS (SELECT 1 FROM qa_tasks WHERE organization_id = $1 AND patient_id = $6 AND task = $3::varchar)`,
            [orgId, patName, task.task, task.category, task.status, activePat.id]
          );
        }
      }

      if (await tableExists('visits')) {
        await client.query(
          `INSERT INTO visits (organization_id, patient_id, patient_name, visit_type, task, scheduled_date, scheduled_start, scheduled_end, status, service_line, evv_status, employee_name, branch, clinical_notes, created_at)
           SELECT $1, p.id, $2, 'Personal Care Visit', 'Personal Care Aide - Routine Visit', CURRENT_DATE, CURRENT_DATE + TIME '09:00', CURRENT_DATE + TIME '10:00', 'pending co-signature', 'home_care', 'pending', 'Sarah Jenkins, RN', p.branch, 'Visit note awaiting RN co-signature.', NOW()
           FROM patients p WHERE p.id = $3 AND NOT EXISTS (SELECT 1 FROM visits WHERE organization_id = $1 AND patient_id = $3 AND status::text ILIKE '%co-sign%' AND service_line = 'home_care')`,
          [orgId, patName, activePat.id]
        );
      }

      if (await tableExists('hospitalization_records')) {
        await client.query(
          `INSERT INTO hospitalization_records (id, organization_id, mrn, patient_name, source, hospitalization_date, last_home_visit_date, created_by, tags, facility, reasons, narrative, transfer_date)
           SELECT 'hc-hosp-' || p.id::text, $1, p.mrn, $2, 'Hospital Transfer', CURRENT_DATE - 8, CURRENT_DATE - 9, 'Sarah Jenkins, RN', 'Follow-up', 'North Dallas Medical Center', ARRAY['Observation'], 'Discharge follow-up documented and home care coordination initiated.', CURRENT_DATE - 8
           FROM patients p WHERE p.id = $3 AND NOT EXISTS (SELECT 1 FROM hospitalization_records WHERE organization_id = $1 AND mrn = p.mrn)`,
          [orgId, patName, activePat.id]
        );
      }

      if (await tableExists('generated_reports')) {
        const userRes = await client.query('SELECT id, full_name FROM users WHERE organization_id = $1 ORDER BY created_at ASC LIMIT 1', [orgId]);
        if (userRes.rows[0]) {
          await client.query(
            `INSERT INTO generated_reports (organization_id, report_name, category_name, file_name, file_format, file_size_bytes, status, requested_by, user_id, requested_at, started_at, completed_at, description, approval_status)
             SELECT $1, 'Home Care Client Census', 'Patient Reports', 'home-care-client-census.xlsx', 'XLSX', 2048, 'Completed', $2, $3, NOW(), NOW(), NOW(), 'Seeded report record for the Home Care completed reports page.', 'approved'
             WHERE NOT EXISTS (SELECT 1 FROM generated_reports WHERE organization_id = $1 AND report_name = 'Home Care Client Census')`,
            [orgId, userRes.rows[0].full_name, userRes.rows[0].id]
          );
        }
      }

      if (await tableExists('messages')) {
        const userRes = await client.query('SELECT id FROM users WHERE organization_id = $1 ORDER BY created_at ASC LIMIT 1', [orgId]);
        if (userRes.rows[0]) {
          await client.query(
            `INSERT INTO messages (organization_id, sender_id, patient_id, service_line, subject, body, priority, recipients, folder, is_read, attachments)
             SELECT $1, $2, $3, 'home_care', 'Home Care Visit Coordination', 'Please confirm the upcoming personal care visit schedule with the client and caregiver.', 'routine', ARRAY['Home Care Team'], 'inbox', FALSE, '[]'::jsonb
             WHERE NOT EXISTS (SELECT 1 FROM messages WHERE organization_id = $1 AND patient_id = $3 AND subject = 'Home Care Visit Coordination')`,
            [orgId, userRes.rows[0].id, activePat.id]
          );
        }
      }
    }

    console.log('CareOrbit Home Care seed completed successfully!');
  } catch (err) {
    console.error('Seed error:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seedHomeCare();

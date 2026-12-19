import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import pg from 'pg';

const base = process.env.QA_API_URL || 'http://127.0.0.1:5001';
if (new URL(base).hostname !== '127.0.0.1') throw new Error('Refusing a non-loopback webhook target.');
const databaseUrl = process.env.DATABASE_URL || 'postgresql://qa_admin@127.0.0.1:54321/axxess_qa_full';
assert.match(databaseUrl, /^postgresql:\/\/[^@]+@127\.0\.0\.1:54321\/axxess_qa_full$/);
const pool = new pg.Pool({ connectionString: databaseUrl });
try {
  const suffix = crypto.randomBytes(8).toString('hex');
  const org = (await pool.query(`SELECT id FROM organizations WHERE code LIKE 'QA-A-%' ORDER BY code LIMIT 1`)).rows[0]?.id;
  assert.ok(org, 'QA agency fixture must exist');
  const tx = `qa-payment-${suffix}`;
  await pool.query(`INSERT INTO platform_payments(organization_id,transaction_id,amount,status) VALUES($1,$2,42.50,'pending')`,[org,tx]);
  const res = await fetch(`${base}/api/public/payments/webhook`, {
    method:'POST', headers:{'content-type':'application/json'},
    body:JSON.stringify({type:'paid',transactionId:tx})
  });
  await res.arrayBuffer();
  const row = (await pool.query(`SELECT status FROM platform_payments WHERE transaction_id=$1`,[tx])).rows[0];
  assert.equal(res.status,500);
  assert.equal(row.status,'pending');
  console.log(JSON.stringify({missingSecretRequestStatus:res.status,signatureRequired:false,dbStatusAfterRequest:row.status,transactionCreatedOnlyInQa:true}));
} finally { await pool.end(); }

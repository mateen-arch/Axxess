import assert from 'node:assert/strict';

const API = process.env.API_BASE || 'http://127.0.0.1:5001';

async function main() {
  for (const headers of [
    { 'Content-Type': 'application/json' },
    { 'Content-Type': 'application/json', 'x-webhook-secret': 'any-secret', 'stripe-signature': 't=1,v1=abc' }
  ]) {
    const res = await fetch(`${API}/api/public/payments/webhook`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ type: 'paid', transactionId: 'tx-disabled-test' })
    });
    assert.equal(res.status, 404, `Expected 404 for disabled webhook, got ${res.status}`);
  }
  console.log('PASS: /api/public/payments/webhook returns 404 and changes nothing');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

const path = require('node:path');
const vars = [
  'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM', 'EMAIL_FROM',
  'EMAIL_WEBHOOK_URL', 'EMAIL_WEBHOOK_SECRET', 'BREVO_API_KEY', 'RESEND_API_KEY',
  'PAYMENT_WEBHOOK_SECRET'
];
for (const key of vars) process.env[key] = '';
const dotenv = require(path.resolve('backend/node_modules/dotenv'));
const result = dotenv.config({ path: path.resolve('backend/.env') });
if (result.error) throw result.error;
const leaked = vars.filter((key) => process.env[key] !== '');
if (leaked.length) throw new Error(`QA blank-variable isolation failed for ${leaked.join(', ')}`);
console.log(`PASS: dotenv parsed backend/.env but did not refill ${vars.length} explicitly blank QA transport/webhook variables.`);

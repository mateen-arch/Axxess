import assert from 'node:assert/strict';
const base=process.env.QA_API_URL||'http://127.0.0.1:5001';
if(new URL(base).hostname!=='127.0.0.1')throw new Error('Refusing a non-loopback API target.');
const results=[];
for(const headers of [{},{'x-webhook-secret':'definitely-wrong-qa-signature'}]){
  const res=await fetch(`${base}/api/public/payments/webhook`,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify({type:'paid',transactionId:'qa-nonexistent-transaction'})});
  await res.arrayBuffer();results.push(res.status);
}
assert.deepEqual(results,[401,401]);
console.log(JSON.stringify({configuredSecret:true,missingAndWrongSignatureStatuses:results,secretValuePrinted:false}));

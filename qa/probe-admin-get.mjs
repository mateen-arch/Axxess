import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const base='http://127.0.0.1:5001';
const pool=new pg.Pool({connectionString:'postgresql://qa_admin@127.0.0.1:54321/axxess_qa_full'});
const source=fs.readFileSync(path.resolve('backend/src/seedSuperAdmin.ts'),'utf8');
const fallback=source.match(/let defaultPw\s*=\s*'([^']+)'/)?.[1];
const exceptional=new Map([...source.matchAll(/if \(lowerEmail === '([^']+)'\) \{\s*defaultPw\s*=\s*'([^']+)'/g)].map(m=>[m[1].toLowerCase(),m[2]]));
if(!fallback||exceptional.size<2)throw new Error('Refusing to guess platform account credentials.');
try{
  const user=(await pool.query(`SELECT email FROM users WHERE is_super_admin=true AND is_active=true LIMIT 1`)).rows[0];
  assert.ok(user);
  const password=exceptional.get(String(user.email).toLowerCase())||fallback;
  const login=await fetch(`${base}/api/admin/auth/login`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:user.email,password})});
  const auth=await login.json();assert.equal(login.status,200);assert.ok(auth.token);
  const lines=fs.readFileSync(path.resolve('backend/src/adminRoutes.ts'),'utf8').split(/\r?\n/);
  const routes=[];
  for(let i=0;i<lines.length;i++){
    const m=lines[i].match(/adminRouter\.get\s*\(\s*(['"`])([^'"`]+)\1/);
    if(m)routes.push({path:m[2],source:`backend/src/adminRoutes.ts:${i+1}`});
  }
  const rows=[];
  for(const r of routes){
    const route=r.path.replace(/:([A-Za-z][A-Za-z0-9_]*)/g,()=> '00000000-0000-4000-8000-000000000000');
    let status=0,error='';
    try{const res=await fetch(`${base}/api/admin${route}`,{headers:{authorization:`Bearer ${auth.token}`}});status=res.status;await res.arrayBuffer();}
    catch(e){error=String(e.message).split('\n')[0];}
    const pass=!error&&status>=200&&status<500;
    rows.push({status:pass?'PASS':'FAIL',method:'GET',route:`/api/admin${route}`,source:r.source,http:status,error});
  }
  const csv='status,method,route,source,http,error\n'+rows.map(r=>Object.values(r).map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\n')+'\n';
  fs.writeFileSync('qa/admin-get-probes.csv',csv);
  console.log(JSON.stringify({superAdminLogin:'PASS',adminGetRoutes:rows.length,pass:rows.filter(r=>r.status==='PASS').length,fail:rows.filter(r=>r.status==='FAIL').length,expectedNon2xx:rows.filter(r=>r.http>=400&&r.http<500).length,evidence:'qa/admin-get-probes.csv',credentialPrinted:false}));
  if(rows.some(r=>r.status==='FAIL'))process.exitCode=1;
}finally{await pool.end();}

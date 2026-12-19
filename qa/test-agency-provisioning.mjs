import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const api='http://127.0.0.1:5001';
const pool=new pg.Pool({connectionString:'postgresql://qa_admin@127.0.0.1:54321/axxess_qa_full'});
const seed=fs.readFileSync(path.resolve('backend/src/seedSuperAdmin.ts'),'utf8');
const fallback=seed.match(/let defaultPw\s*=\s*'([^']+)'/)?.[1];
const exceptions=new Map([...seed.matchAll(/if \(lowerEmail === '([^']+)'\) \{\s*defaultPw\s*=\s*'([^']+)'/g)].map(m=>[m[1].toLowerCase(),m[2]]));
if(!fallback||exceptions.size<2)throw new Error('Platform account credential source changed; refusing to guess.');
try{
  const sa=(await pool.query(`SELECT email FROM users WHERE is_super_admin=true AND is_active=true LIMIT 1`)).rows[0];
  assert.ok(sa);
  const login=await fetch(`${api}/api/admin/auth/login`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:sa.email,password:exceptions.get(String(sa.email).toLowerCase())||fallback})});
  const token=(await login.json()).token;assert.equal(login.status,200);assert.ok(token);
  const suffix=crypto.randomBytes(5).toString('hex');
  const code=`QA-${suffix}`;const email=`qa-agency-${suffix}@example.invalid`;
  const body={name:`QA Agency ${suffix}`,code,adminName:'QA Provisioning Admin',email,status:'active',panelAccess:['central','home_health'],moduleAccess:['central','home_health']};
  const create=await fetch(`${api}/api/admin/agencies`,{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify(body)});
  const result=await create.json();assert.equal(create.status,201);
  const id=result.agency?.id;assert.ok(id);
  const read=(await pool.query(`SELECT o.name,o.code,o.is_active,u.email,u.status,u.is_active AS user_active FROM organizations o JOIN users u ON u.organization_id=o.id WHERE o.id=$1`,[id])).rows[0];
  assert.equal(read.name,body.name);assert.equal(read.code,code.toUpperCase());assert.equal(read.email,email);assert.equal(read.is_active,true);
  const duplicate=await fetch(`${api}/api/admin/agencies`,{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal(duplicate.status,409);
  const invalid=await fetch(`${api}/api/admin/agencies`,{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify({...body,code:'bad code'})});
  assert.equal(invalid.status,400);
  const suspend=await fetch(`${api}/api/admin/agencies/${id}/status`,{method:'PATCH',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify({status:'suspended'})});
  assert.ok(suspend.status>=200&&suspend.status<300);
  const inactive=(await pool.query(`SELECT is_active FROM organizations WHERE id=$1`,[id])).rows[0];assert.equal(inactive.is_active,false);
  const activate=await fetch(`${api}/api/admin/agencies/${id}/status`,{method:'PATCH',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify({status:'active'})});
  assert.ok(activate.status>=200&&activate.status<300);
  const active=(await pool.query(`SELECT is_active FROM organizations WHERE id=$1`,[id])).rows[0];assert.equal(active.is_active,true);
  const audit=(await pool.query(`SELECT COUNT(*)::int AS n FROM admin_audit_logs WHERE details::text LIKE $1`,[`%${id}%`])).rows[0].n;
  console.log(JSON.stringify({superAdminAgencyCreate:'PASS',persistenceReadback:'PASS',duplicateConflict:duplicate.status,invalidValidation:invalid.status,suspendReactivatePersistence:'PASS',agencyActionAuditEntries:audit,invitationSent:result.invitationSent===true,requestTargetsLoopback:true,credentialsPrinted:false}));
}finally{await pool.end();}

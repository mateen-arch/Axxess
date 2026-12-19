import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import pg from 'pg';

const api = 'http://127.0.0.1:5001';
const databaseUrl = process.env.DATABASE_URL || 'postgresql://qa_admin@127.0.0.1:54321/axxess_qa_full';
assert.match(databaseUrl, /^postgresql:\/\/[^@]+@127\.0\.0\.1:54321\/axxess_qa_full$/);
const require = createRequire(import.meta.url);
const { hashPassword } = require('../backend/dist/authUtils.js');
const pool = new pg.Pool({ connectionString: databaseUrl });
const suffix = crypto.randomBytes(5).toString('hex');
const users = new Map();

async function req(method, path, token, body) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(`${api}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

async function login(email, password) {
  const response = await req('POST', '/api/auth/login', null, { email, password });
  assert.equal(response.status, 200, `QA login should succeed for fixture account (${response.status})`);
  assert.ok(response.data?.token);
  return response.data.token;
}

try {
  const agencyA = (await pool.query(`INSERT INTO organizations(name, code, is_active) VALUES($1,$2,true) RETURNING id`, [`QA Fixture A ${suffix}`, `QA-A-${suffix}`])).rows[0].id;
  const agencyB = (await pool.query(`INSERT INTO organizations(name, code, is_active) VALUES($1,$2,true) RETURNING id`, [`QA Fixture B ${suffix}`, `QA-B-${suffix}`])).rows[0].id;
  const passwordByEmail = new Map();
  for (const [agency, code] of [[agencyA,'a'], [agencyB,'b']]) {
    for (const role of ['admin','staff','clinician']) {
      const email = `qa-${code}-${role}-${suffix}@example.invalid`;
      const password = crypto.randomBytes(24).toString('base64url');
      const modules = code === 'a' && role === 'staff' ? ['central'] : ['central','home_health','connect'];
      const row = (await pool.query(`INSERT INTO users(organization_id,email,password_hash,full_name,role,is_active,status,is_super_admin,module_access,must_change_password)
        VALUES($1,$2,$3,$4,$5,true,'active',false,$6,false) RETURNING id`,
        [agency,email,hashPassword(password),`QA ${code.toUpperCase()} ${role}`,role,modules])).rows[0];
      users.set(`${code}-${role}`, { id: row.id, email, agency });
      passwordByEmail.set(email, password);
    }
  }
  const patientA = (await pool.query(`INSERT INTO patients(organization_id,mrn,first_name,last_name,dob,service_line,status)
    VALUES($1,$2,'QAOnly','AgencyA','1980-01-01','home_health','active') RETURNING id`, [agencyA,`QA-A-${suffix}`])).rows[0].id;
  const patientB = (await pool.query(`INSERT INTO patients(organization_id,mrn,first_name,last_name,dob,service_line,status)
    VALUES($1,$2,'QAOnly','AgencyB','1981-01-01','home_health','active') RETURNING id`, [agencyB,`QA-B-${suffix}`])).rows[0].id;
  await pool.query(`INSERT INTO patient_tasks(organization_id,patient_id,task_name,schedule_start,schedule_end,assigned_to)
    VALUES($1,$2,$3,CURRENT_DATE,CURRENT_DATE,'QA clinician')`, [agencyB,patientB,`QA task ${suffix}`]);

  for (const [key, user] of users) user.token = await login(user.email, passwordByEmail.get(user.email));
  const aAdmin = users.get('a-admin'), bAdmin = users.get('b-admin');

  const [aList, bList] = await Promise.all([
    req('GET','/api/patients',aAdmin.token), req('GET','/api/patients',bAdmin.token)
  ]);
  assert.equal(aList.status,200); assert.equal(bList.status,200);
  assert.ok(aList.data.some((x) => x.id === patientA));
  assert.ok(!aList.data.some((x) => x.id === patientB));
  assert.ok(bList.data.some((x) => x.id === patientB));
  assert.ok(!bList.data.some((x) => x.id === patientA));

  const create = await req('POST','/api/patients',aAdmin.token,{ mrn:`QA-API-${suffix}`, firstName:'QAOnly', lastName:'Persisted', dob:'1982-02-28', serviceLine:'home_health' });
  assert.equal(create.status,201,`same-agency patient creation returned ${create.status}`);
  const readAfterWrite = await pool.query(`SELECT organization_id, first_name, last_name FROM patients WHERE mrn=$1`,[`QA-API-${suffix}`]);
  assert.equal(readAfterWrite.rows.length,1);
  assert.equal(readAfterWrite.rows[0].organization_id,agencyA);
  assert.equal(readAfterWrite.rows[0].first_name,'QAOnly');
  assert.equal(readAfterWrite.rows[0].last_name,'Persisted');

  const crossTasks = await req('GET',`/api/patients/${patientB}/tasks`,aAdmin.token);
  const crossUpdate = await req('PUT',`/api/patients/${patientB}`,aAdmin.token,{ firstName:'QAOnly',lastName:'Tampered',dob:'1981-01-01' });
  const crossDelete = await req('PATCH',`/api/patients/${patientB}/status`,aAdmin.token,{ status:'deleted' });
  assert.ok(crossTasks.status === 404 || (crossTasks.status === 200 && Array.isArray(crossTasks.data) && crossTasks.data.length === 0), `cross-tenant nested task response ${crossTasks.status}`);
  assert.equal(crossUpdate.status,404);
  assert.equal(crossDelete.status,404);
  const unchanged = await pool.query(`SELECT last_name,status FROM patients WHERE id=$1`,[patientB]);
  assert.equal(unchanged.rows[0].last_name,'AgencyB');
  assert.equal(unchanged.rows[0].status,'active');

  const staffAdminRoute = await req('GET','/api/agency/users',users.get('a-staff').token);
  const clinicianAdminRoute = await req('GET','/api/agency/users',users.get('a-clinician').token);
  assert.equal(staffAdminRoute.status,403);
  assert.equal(clinicianAdminRoute.status,403);
  const moduleDenied = await req('GET','/api/connect/conversations',users.get('a-staff').token);
  assert.equal(moduleDenied.status,403);
  const moduleFailures=[];
  const homeCareModuleDenied = await req('GET','/api/homecare/alerts/statuses',users.get('a-staff').token);
  try { assert.equal(homeCareModuleDenied.status,403); } catch { moduleFailures.push({case:'central-only user reads Home Care alert status',expected:403,actual:homeCareModuleDenied.status}); }
  const alertId=`QA-HC-${suffix}`;
  const homeCareWrite = await req('PUT',`/api/homecare/alerts/${alertId}/status`,users.get('a-staff').token,{status:'resolved'});
  try { assert.equal(homeCareWrite.status,403); } catch { moduleFailures.push({case:'central-only user changes Home Care alert status',expected:403,actual:homeCareWrite.status}); }
  const alertReadback=await pool.query(`SELECT status FROM homecare_alert_statuses WHERE organization_id=$1 AND alert_id=$2`,[agencyA,alertId]);
  const unauthorizedHomeCareWritePersisted=alertReadback.rows[0]?.status==='resolved';
  if(unauthorizedHomeCareWritePersisted)moduleFailures.push({case:'unauthorized Home Care status mutation persisted',expected:'no row/change',actual:'resolved'});
  const homeHealthRead=await req('GET','/api/patients',users.get('a-staff').token);
  try { assert.equal(homeHealthRead.status,403); } catch { moduleFailures.push({case:'central-only user reads Home Health patient list',expected:403,actual:homeHealthRead.status,returnedRows:Array.isArray(homeHealthRead.data)?homeHealthRead.data.length:0}); }
  const unauthorizedPatientWrite=await req('PATCH',`/api/patients/${patientA}/status`,users.get('a-staff').token,{status:'discharged'});
  try { assert.equal(unauthorizedPatientWrite.status,403); } catch { moduleFailures.push({case:'central-only user changes Home Health patient status',expected:403,actual:unauthorizedPatientWrite.status}); }
  const afterUnauthorizedPatientWrite=(await pool.query(`SELECT status FROM patients WHERE id=$1`,[patientA])).rows[0].status;
  if(afterUnauthorizedPatientWrite==='discharged'){
    moduleFailures.push({case:'unauthorized Home Health patient status mutation persisted',expected:'no row/change',actual:'discharged'});
    await req('PATCH',`/api/patients/${patientA}/status`,aAdmin.token,{status:'active'});
  }

  const concurrency = await Promise.all(Array.from({length:20},(_,i)=>req('GET','/api/patients',i%2?aAdmin.token:bAdmin.token)));
  for (let i=0;i<concurrency.length;i++) {
    const response=concurrency[i], expected=i%2?patientA:patientB, forbidden=i%2?patientB:patientA;
    assert.equal(response.status,200);
    assert.ok(response.data.some((x)=>x.id===expected));
    assert.ok(!response.data.some((x)=>x.id===forbidden),`cross-tenant result leaked under concurrency slot ${i}`);
  }

  const rls = await pool.query(`SELECT r.rolsuper,r.rolbypassrls,
       c.relrowsecurity,c.relforcerowsecurity,
       (SELECT COUNT(*) FROM pg_policies WHERE schemaname='public')::int AS policy_count
    FROM pg_roles r JOIN pg_class c ON c.oid='public.patients'::regclass WHERE r.rolname='careorbit_tenant_runtime'`);
  assert.equal(rls.rows.length,1);
  assert.equal(rls.rows[0].rolsuper,false); assert.equal(rls.rows[0].rolbypassrls,false);
  assert.equal(rls.rows[0].relrowsecurity,true); assert.equal(rls.rows[0].relforcerowsecurity,true);
  assert.ok(rls.rows[0].policy_count>0);
  console.log(JSON.stringify({ agencies:2, users:users.size, sameTenantCreateReadback:'PASS', listIsolation:'PASS', crossTenantNestedRead:'PASS', crossTenantUpdate:'PASS', crossTenantDelete:'PASS', roleDenial:'PASS', connectModuleDenied:moduleDenied.status, homeCareReadStatus:homeCareModuleDenied.status, homeCareWriteStatus:homeCareWrite.status, unauthorizedHomeCareWritePersisted, homeHealthReadStatus:homeHealthRead.status, homeHealthWriteStatus:unauthorizedPatientWrite.status, moduleAccessFailures:moduleFailures, concurrentIsolationRequests:concurrency.length, runtimeRoleSuperuser:rls.rows[0].rolsuper, runtimeRoleBypassRls:rls.rows[0].rolbypassrls, rlsForced:rls.rows[0].relforcerowsecurity, policyCount:rls.rows[0].policy_count }));
  if(moduleFailures.length)process.exitCode=1;
} finally { await pool.end(); }

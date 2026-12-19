import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { chromium } from '@playwright/test';

const pool=new pg.Pool({connectionString:'postgresql://qa_admin@127.0.0.1:54321/axxess_qa_full'});
const seed=fs.readFileSync(path.resolve('backend/src/seedSuperAdmin.ts'),'utf8');
const fallback=seed.match(/let defaultPw\s*=\s*'([^']+)'/)?.[1];
const exceptions=new Map([...seed.matchAll(/if \(lowerEmail === '([^']+)'\) \{\s*defaultPw\s*=\s*'([^']+)'/g)].map(m=>[m[1].toLowerCase(),m[2]]));
if(!fallback||exceptions.size<2)throw new Error('Seed login mapping unavailable; refusing to guess.');
const users=(await pool.query(`SELECT email,is_super_admin,module_access FROM users WHERE is_active=true AND status='active' AND email NOT LIKE 'qa-%@example.invalid' ORDER BY is_super_admin DESC,email`)).rows;
const superUser=users.find(u=>u.is_super_admin);
const agencyUser=users.find(u=>!u.is_super_admin&&!u.module_access?.includes('home_care'));
assert.ok(superUser&&agencyUser,'seeded agency and super-admin accounts must exist');
const passwordFor=u=>exceptions.get(String(u.email).toLowerCase())||fallback;
const browser=await chromium.launch({headless:true});
const results={};
try{
  for(const [key,url,user,loginButton,tokenKey] of [
    ['agency','http://127.0.0.1:4173/',agencyUser,/sign in to careorbit/i,'careorbit_auth_token'],
    ['admin','http://127.0.0.1:4174/',superUser,/sign in to admin panel/i,'careorbit_admin_token']
  ]){
    const context=await browser.newContext({viewport:{width:1366,height:900}});
    const page=await context.newPage();
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(['127.0.0.1','localhost'].includes(u.hostname))return route.continue();
      if(u.hostname==='fonts.googleapis.com')return route.fulfill({status:200,contentType:'text/css',body:''});
      return route.abort('blockedbyclient');
    });
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url,{waitUntil:'networkidle'});
    await page.locator('input[type="email"]').fill(user.email);
    await page.locator('input[type="password"]').fill(passwordFor(user));
    await page.getByRole('button',{name:loginButton}).click();
    await page.waitForTimeout(800);
    const tokenPresent=await page.evaluate(k=>Boolean(localStorage.getItem(k)),tokenKey);
    const renderedText=await page.locator('body').innerText();
    const logout=page.getByRole('button',{name:/log ?out|sign out/i}).first();
    const logoutControlPresent=await logout.count()>0;
    let logoutWorks=false;
    if(logoutControlPresent){
      await logout.click();
      await page.waitForTimeout(500);
      logoutWorks=!(await page.evaluate(k=>Boolean(localStorage.getItem(k)),tokenKey));
    }
    results[key]={loginTokenStored:tokenPresent,serverGrantsHomeCare:key==='agency'?Boolean(user.module_access?.includes('home_care')):null,visibleHomeCareLabel:/home care/i.test(renderedText),pageErrors:errors.length,logoutControlPresent,logoutWorks};
    if(key==='agency')await page.screenshot({path:'qa/screenshots/agency-after-login.png',fullPage:true});
    assert.equal(tokenPresent,true,`${key} login should store a session token`);
    assert.equal(errors.length,0,`${key} app should have no page errors`);
    assert.equal(logoutWorks,true,`${key} logout should clear the local session token`);
    await context.close();
  }
}finally{await browser.close();await pool.end();}
fs.writeFileSync('qa/browser-auth-workflow.json',JSON.stringify(results,null,2)+'\n');
console.log(JSON.stringify({agencyLoginTokenStored:results.agency.loginTokenStored,adminLoginTokenStored:results.admin.loginTokenStored,agencyServerGrantsHomeCare:results.agency.serverGrantsHomeCare,agencyDisplaysHomeCare:results.agency.visibleHomeCareLabel,agencyLogoutWorks:results.agency.logoutWorks,adminLogoutWorks:results.admin.logoutWorks,evidence:'qa/browser-auth-workflow.json',credentialsPrinted:false}));

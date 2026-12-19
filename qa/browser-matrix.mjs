import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium, firefox, webkit } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const targets = [
  { name:'frontend', url:'http://127.0.0.1:4173/' },
  { name:'admin', url:'http://127.0.0.1:4174/' }
];
const widths=[375,768,1366,1920];
const engines=[['chromium',chromium],['firefox',firefox],['webkit',webkit]];
const results=[];
const axe=[];
fs.mkdirSync('qa/screenshots',{recursive:true});
for(const [engineName,engine] of engines){
  let browser;
  try{browser=await engine.launch({headless:true});}
  catch(e){results.push({engine:engineName,status:'BLOCKED',reason:String(e.message).split('\n')[0]});continue;}
  try{
    for(const target of targets){
      for(const width of widths){
        const context=await browser.newContext({viewport:{width,height:900}});
        const page=await context.newPage();
        const consoleErrors=[],pageErrors=[],requestFailures=[],externalAttempts=[],mockedExternalOrigins=[];
        page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
        page.on('pageerror',e=>pageErrors.push(e.message));
        page.on('requestfailed',r=>requestFailures.push({url:r.url(),error:r.failure()?.errorText||'failed'}));
        await page.route('**/*',route=>{
          const u=new URL(route.request().url());
          if(['127.0.0.1','localhost'].includes(u.hostname))return route.continue();
          if(u.hostname==='fonts.googleapis.com'){
            mockedExternalOrigins.push(u.origin);
            return route.fulfill({status:200,contentType:'text/css',body:''});
          }
          externalAttempts.push(u.origin);
          return route.abort('blockedbyclient');
        });
        let response;
        try{response=await page.goto(target.url,{waitUntil:'networkidle',timeout:30000});}
        catch(e){results.push({engine:engineName,target:target.name,width,status:'FAIL',reason:`navigation ${String(e.message).split('\n')[0]}`});await context.close();continue;}
        const title=await page.title();
        const rootCount=await page.locator('#root > *').count();
        if(engineName==='chromium'&&width===1366){
          await page.screenshot({path:`qa/screenshots/${target.name}-login.png`,fullPage:true});
          const violations=await new AxeBuilder({page}).analyze();
          axe.push({target:target.name,violations:violations.violations.map(v=>({id:v.id,impact:v.impact,count:v.nodes.length,help:v.help,nodes:v.nodes.map(n=>({target:n.target,html:n.html.slice(0,220),failureSummary:n.failureSummary}))}))});
        }
        const pass=response?.status()===200&&rootCount>0&&consoleErrors.length===0&&pageErrors.length===0&&requestFailures.length===0&&externalAttempts.length===0;
        results.push({engine:engineName,target:target.name,width,status:pass?'PASS':'FAIL',http:response?.status(),title,renderedRoots:rootCount,consoleErrors:consoleErrors.length,consoleMessages:consoleErrors,pageErrors:pageErrors.length,failedRequests:requestFailures.length,requestFailureDetails:requestFailures,blockedExternalOrigins:[...new Set(externalAttempts)],mockedExternalOrigins:[...new Set(mockedExternalOrigins)]});
        await context.close();
      }
    }
  }finally{await browser.close();}
}
fs.writeFileSync('qa/browser-matrix.json',JSON.stringify({results,axe},null,2)+'\n');
console.log(JSON.stringify({checks:results.length,pass:results.filter(r=>r.status==='PASS').length,fail:results.filter(r=>r.status==='FAIL').length,blocked:results.filter(r=>r.status==='BLOCKED').length,accessibilityTargets:axe.length,axeViolations:axe.reduce((n,a)=>n+a.violations.length,0),evidence:'qa/browser-matrix.json'}));
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;

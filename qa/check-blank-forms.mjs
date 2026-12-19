import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const sourceDir=path.resolve('blank forms');
const files=fs.readdirSync(sourceDir).filter(f=>f.toLowerCase().endsWith('.pdf')).sort();
const browser=await chromium.launch({headless:true});
const page=await browser.newPage();
const rows=[];
try{
  for(const file of files){
    const url=`http://127.0.0.1:4173/blank-forms/${encodeURIComponent(file)}`;
    let status=0,type='',match=false,error='';
    try{
      const downloadPromise=page.waitForEvent('download',{timeout:30000});
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000}).catch(()=>{});
      const download=await downloadPromise;
      const response=await page.request.get(url);
      status=response.status();type=response.headers()['content-type']||'';
      const body=await response.body();
      const expected=fs.readFileSync(path.join(sourceDir,file));
      const downloaded=await download.path();
      const actual=downloaded?fs.readFileSync(downloaded):body;
      match=download.suggestedFilename()===file&&Boolean(actual)&&actual.subarray(0,5).toString()==='%PDF-'&&crypto.createHash('sha256').update(actual).digest('hex')===crypto.createHash('sha256').update(expected).digest('hex');
    }catch(e){error=String(e.message).split('\n')[0];}
    const pass=status===200&&type.toLowerCase().includes('application/pdf')&&match;
    rows.push({status:pass?'PASS':'FAIL',file,http:status,contentType:type,sha256MatchesSource:match,error});
  }
}finally{await browser.close();}
const csv='status,file,http,contentType,sha256MatchesSource,error\n'+rows.map(r=>Object.values(r).map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\n')+'\n';
fs.writeFileSync('qa/blank-form-browser-checks.csv',csv);
console.log(JSON.stringify({files:rows.length,pass:rows.filter(r=>r.status==='PASS').length,fail:rows.filter(r=>r.status==='FAIL').length,evidence:'qa/blank-form-browser-checks.csv'}));
assert.equal(rows.filter(r=>r.status==='PASS').length,files.length);

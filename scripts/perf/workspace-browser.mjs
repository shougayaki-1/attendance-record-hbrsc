import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { performance } from 'node:perf_hooks';
import { COHORTS } from './fixtures.mjs';
const fixtureDir=process.argv[2];
const base=process.argv[3] || 'http://127.0.0.1:42721/scripts/attendance-preview/integration/index.html';
const origin = new URL(base).origin;
assert.ok(fixtureDir,'expected a caller-owned synthetic fixture directory');
assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/,'local synthetic preview only');
const key='attendance-synthetic-workspace-v1';
const title='架空の練習 001';
function stats(values) {
  const sorted=values.slice().sort((a,b)=>a-b), r=n=>Math.round(n*100)/100;
  return {n:values.length,min:r(sorted[0]),p50:r(sorted[Math.floor(sorted.length/2)]),p75:r(sorted[Math.ceil(sorted.length*0.75)-1]),max:r(sorted.at(-1))};
}
const browser=await chromium.launch({headless:true,args:['--disable-background-networking','--disable-component-update']});
try {
  const results=[];
  for(const condition of ['standard','slow-cpu4-network2mbits-100ms']) {
    for(const spec of COHORTS) {
      const state=JSON.parse(readFileSync(join(fixtureDir,`${spec.id}.json`),'utf8'));
      const target=state.events[0].slots.length;
      // Only local fixture state; no login, external network or credentials.
      const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
      await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
      await context.addInitScript(({initial,key})=>{if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(initial));},{initial:state,key});
      const page=await context.newPage();
      const errors=[]; let requests=0,documents=0;
      let failed=null;
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{if(new URL(r.url()).origin===origin){requests++;if(r.isNavigationRequest()&&r.frame()===page.mainFrame())documents++;}});
      const session=await context.newCDPSession(page);
      if(condition!=='standard') {
        await session.send('Emulation.setCPUThrottlingRate',{rate:4});
        await session.send('Network.enable');
        await session.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:250000,uploadThroughput:250000,connectionType:'wifi'});
      }
      const nav=name=>page.getByRole('navigation',{name:'主なナビゲーション'}).getByRole('button',{name,exact:true});
      const heading=name=>page.getByRole('heading',{name,exact:true}).first();
      const button=name=>page.getByRole('button',{name,exact:true}).first();
      const openEvent=async()=>{await nav('予定').click();await page.getByRole('button',{name:new RegExp(title)}).first().click();await heading(title).waitFor();};
      const firstPaint=async()=>{await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));};
      const baseline=performance.now();
      const samples=[];
      try {
        await page.goto(base,{waitUntil:'domcontentloaded',timeout:30000});
        await heading('ホーム').waitFor({timeout:30000});
        await nav('予定').waitFor({state:'visible'});
        await firstPaint();
        const initialUsable=performance.now()-baseline;
        const initialRequests=requests, initialDocuments=documents;
        await openEvent();
        const firstStart=performance.now();
        const docBefore=documents,requestsBefore=requests;
        await button('出席').click();await button('回答を変更').waitFor();await firstPaint();
        const firstSave=performance.now()-firstStart;const firstSaveRequests=requests-requestsBefore;
        assert.equal(documents-docBefore,0);
        for (let index=0;index<20;index++) {
          const isAbsent=index%2===0;
          const expected=isAbsent?'欠席':'出席';
          await button('回答を変更').click();await page.getByRole('radio',{name:expected,exact:true}).check();
          const existingPageCount=documents,start=performance.now(),lastRequest=requests;
          // Measure from the ordinary save click to visible confirmation and two frame boundaries.
          await page.evaluate(()=>{
            window.__attendancePerfPaint = new Promise(resolve=>{
              const click=event=>{
                const target=event.target.closest('button');
                if(target?.textContent.trim()!=='回答を保存')return;
                document.removeEventListener('click',click,true);
                const start=performance.now();
                const observer=new MutationObserver(()=>{
                  if(!Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==='回答を変更'))return;
                  observer.disconnect();
                  const confirmed=performance.now()-start;
                  requestAnimationFrame(()=>{const first=performance.now();requestAnimationFrame(()=>{const second=performance.now();resolve({confirmed,first:first-start,second:second-start,interval:second-first});});});
                });
                observer.observe(document.body,{childList:true,subtree:true,characterData:true});
              };
              document.addEventListener('click',click,true);
            });
          });
          await button('回答を保存').click();await button('回答を変更').waitFor();
          await page.getByText(expected,{exact:true}).first().waitFor();
          const frames=await page.evaluate(()=>Promise.race([window.__attendancePerfPaint,new Promise((_,reject)=>setTimeout(()=>reject(new Error('No confirmed paint')),10000))]));
          const save=performance.now()-start;
          assert.equal(documents-existingPageCount,0);
          const reviewStart=performance.now();await button('名簿を見る').click();
          await page.getByText(`保存済みの回答を読戻し：1/${target}人`,{exact:true}).waitFor();
          const review=performance.now()-reviewStart;await button('名簿を閉じる').click();
          const revisitStart=performance.now();await nav('ホーム').click();await heading('ホーム').waitFor();await openEvent();
          await page.getByText(expected,{exact:true}).first().waitFor();
          const revisit=performance.now()-revisitStart;
          assert.equal(documents-existingPageCount,0);
          const storage=await page.evaluate(key=>{const text=localStorage.getItem(key);const s=JSON.parse(text);return {status:s.events[0].currentAnswers[0]?.status,revision:s.events[0].currentAnswers[0]?.revision,utf8Bytes:new TextEncoder().encode(text).length};},key);
          assert.equal(storage.status,isAbsent?'absent':'present');
          assert.equal(storage.revision,index+2);
          assert.ok(frames.second>=frames.first&&frames.first>=frames.confirmed,'monotonic paint-observation clocks');
          samples.push({save,frames,review,revisit,requests:requests-lastRequest,storage});
        }
        const noReloadDocuments=documents-initialDocuments;
        assert.equal(noReloadDocuments,0);
        const reloadStart=performance.now();await page.reload({waitUntil:'domcontentloaded'});await heading(title).waitFor();await page.getByText('出席',{exact:true}).first().waitFor();
        const reloadMs=performance.now()-reloadStart;
        assert.deepEqual(errors,[]);
        results.push({...spec,condition,target,scope:'same synthetic workspace UI',initial:{usableMs:Math.round(initialUsable),requests:initialRequests,documents:initialDocuments},
          firstSave:{ms:Math.round(firstSave),requests:firstSaveRequests},save:stats(samples.map(s=>s.save)),clickToConfirmedDom:stats(samples.map(s=>s.frames.confirmed)),twoFrameReach:stats(samples.map(s=>s.frames.second)),lastFrameInterval:stats(samples.map(s=>s.frames.interval)),review:stats(samples.map(s=>s.review)),revisit:stats(samples.map(s=>s.revisit)),localRequestsPerCycle:stats(samples.map(s=>s.requests)),fullPageRefreshDuring20SavesAndRevisits:noReloadDocuments,reloadConfirmationMs:Math.round(reloadMs),localStorageUtf8Bytes:samples.at(-1).storage.utf8Bytes});
      } catch(error) {
        failed=error.message.split('\n')[0];
        results.push({...spec,condition,target,status:'failed-or-incomplete',cycles:samples.length,reason:failed,pageErrors:errors,network:'local fixture only'});
      } finally { await context.close(); }
      console.log(JSON.stringify(results.at(-1)));
    }
  }
if(results.some(row=>row.status==='failed-or-incomplete'))process.exitCode=1;
} finally { await browser.close(); }

import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const origin = 'http://127.0.0.1:4013';
const path = '/public/offline-shell.html';
const text = 'インターネットに接続できません';
const browser = await chromium.launch({headless:true,args:['--disable-background-networking','--disable-component-update']});
try {
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await context.newPage();
  const initial = await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  assert.equal(initial.status(),200);
  const registration = await page.evaluate(()=>Promise.race([
    navigator.serviceWorker.ready.then(r=>({active:!!r.active})),
    new Promise(resolve=>setTimeout(()=>resolve({active:false}),10000)),
  ]));
  assert.equal(registration.active,true,'worker ready');
  // A new document after activation, rather than waiting on the original uncontrolled page.
  const online = await page.goto(origin+path,{waitUntil:'domcontentloaded'});
  assert.equal(online.status(),200);
  assert.equal(await page.evaluate(()=>!!navigator.serviceWorker.controller),true,'public document controlled');
  await page.getByRole('heading',{name:text}).waitFor({state:'visible'});
  await context.setOffline(true);
  const offline = await page.goto(origin+path+'?synthetic-offline-check=1',{waitUntil:'domcontentloaded',timeout:10000});
  assert.equal(offline.fromServiceWorker(),true,'offline document from worker');
  await page.getByRole('heading',{name:text}).waitFor({state:'visible'});
  await context.setOffline(false);
  console.log(JSON.stringify({state:'pass',scope:'public static offline document only',active:true,controlled:true,servedFromWorker:true}));
} finally { await browser.close(); }

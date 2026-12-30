import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

const origin='http://127.0.0.1:4013';
const browser=await chromium.launch({headless:true, args:['--disable-background-networking','--disable-component-update']});
try {
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
  // Enforce localhost-only browser network for this unauthenticated synthetic smoke.
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await context.newPage();
  const start=performance.now();
  const response=await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  assert.equal(response.status(),200);
  await page.getByRole('link',{name:'ログイン',exact:true}).first().waitFor({state:'visible'});
  const entryMs=performance.now()-start;
  // Ordinary entry page navigation only; no credentials, sign-in, CAPTCHAs, forms submission.
  await page.getByRole('link',{name:'ログイン',exact:true}).first().click();
  await page.getByLabel('Email',{exact:true}).waitFor({state:'visible'});
  assert.equal(await page.getByLabel('Email',{exact:true}).isEditable(),true);
  // Static fallback is intentionally independent of any user data, forms or sessions.
  const fallback=await context.request.get(origin+'/public/offline-shell.html');
  assert.equal(fallback.status(),200);
  assert.match(await fallback.text(),/インターネットに接続できません/);
  console.log(JSON.stringify({state:'pass-synthetic-public-entry-and-static-fallback',viewport:{width:390,height:844},entryMs:Math.round(entryMs),note:'Single run, not authenticated/Home/real-device metric.'}));
} finally { await browser.close(); }

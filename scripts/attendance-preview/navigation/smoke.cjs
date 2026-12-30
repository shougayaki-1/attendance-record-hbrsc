const { chromium }=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,headless:true,args:['--disable-background-networking','--disable-component-update']});
 const context=await b.newContext({viewport:{width:390,height:844}});
 await context.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:42719/')?route.continue():route.abort());
 const p=await context.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://127.0.0.1:42719/');await p.getByRole('heading',{name:'ホーム'}).waitFor();
 assert(await p.getByRole('heading',{name:'回答が必要 2件'}).isVisible());
 const spring=p.locator('.row').filter({hasText:'合同練習'}).filter({hasText:'春'}).first();await spring.getByRole('button',{name:'出席',exact:true}).click();
 assert(await p.getByRole('heading',{name:'回答が必要 1件'}).isVisible());
 await p.getByRole('navigation').getByRole('button',{name:'予定',exact:true}).click();await p.getByLabel('チーム').selectOption('north');await p.getByRole('button',{name:'カレンダー'}).click();await p.getByRole('button',{name:'6年生大会'}).click();
 assert(await p.getByText('回答不要（閲覧のみ）').isVisible());assert.equal(await p.getByRole('button',{name:'欠席',exact:true}).count(),0);await p.getByRole('button',{name:'‹ 予定に戻る'}).click();assert.equal(await p.getByLabel('日付').inputValue(),'2027-01-07');assert.equal(await p.getByRole('button',{name:'カレンダー'}).getAttribute('aria-pressed'),'true');
 await p.getByLabel('チーム').selectOption('south');assert.equal(await p.getByLabel('日付').inputValue(),'2027-01-07');await p.getByRole('button',{name:'01/08'}).click();await p.getByRole('button',{name:'通常練習'}).click();assert(await p.getByText('冬',{exact:true}).isVisible());assert.equal(await p.getByRole('heading',{name:'出欠確認'}).count(),0);
 assert.equal(errs.length,0);
 await p.screenshot({path:'/tmp/attendance-navigation-mobile.png',fullPage:true});
 await p.setViewportSize({width:1280,height:900});await p.getByRole('navigation').getByRole('button',{name:'ホーム'}).click();await p.screenshot({path:'/tmp/attendance-navigation-desktop.png',fullPage:true});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 console.log('PASS synthetic mobile response, view-only, selection preservation, cross-team detail, desktop layout');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});

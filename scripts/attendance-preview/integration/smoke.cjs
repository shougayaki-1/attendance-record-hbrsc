const { chromium }=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const assert=require('node:assert/strict');
const base=process.env.WORKSPACE_URL||'http://127.0.0.1:42720/scripts/attendance-preview/integration/index.html';
const origin=new URL(base).origin;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-background-networking','--disable-component-update']});
 const context=await browser.newContext({viewport:{width:390,height:844}});
 await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 const p=await context.newPage(), errors=[];p.on('pageerror',e=>errors.push(e.message));
 const nav=name=>p.getByRole('navigation',{name:'主なナビゲーション'}).getByRole('button',{name,exact:true});
 const click=async(name)=>p.getByRole('button',{name,exact:true}).first().click();
 const verifyText=async(text)=>p.getByText(text,{exact:true}).first().waitFor();
 const heading=async(name)=>p.getByRole('heading',{name,exact:true}).first().waitFor();
 try{
   await p.goto(base);await heading('チームを始める');await click('チームを作成');
   await p.getByLabel('チーム名').fill('架空サークル');await click('作成する');await heading('メンバー');
   await click('追加');
   for(let n=1;n<=10;n++){
     await p.getByLabel('氏名',{exact:true}).fill('参加者 '+n);
     if(n===1)await p.getByLabel('連続して追加する').check();
     if(n===10)await p.getByLabel('連続して追加する').uncheck();
     await click(n===10?'追加する':'保存して次を追加');
   }
   await verifyText('10人');
   await nav('家族').click();await p.getByText('参加者を連携（合成）',{exact:true}).click();
   await click('連携する');await p.getByRole('button',{name:'連携する',exact:true}).last().click();
   await verifyText('一緒に回答する人');
   await nav('予定').click();await click('カレンダー');await click('予定を作成');await p.getByLabel('予定名').fill('合同練習（合成）');
   await click('チーム全員');await click('下書き保存');await heading('下書き');
   await p.reload();await heading('下書き');assert.equal(await p.getByRole('button',{name:'カレンダー',exact:true}).getAttribute('aria-pressed'),'true');await click('再開する');
   assert.equal(await p.getByLabel('予定名').inputValue(),'合同練習（合成）');await click('公開前に確認');await click('公開する');await heading('合同練習（合成）');
   await nav('ホーム').click();await p.getByRole('button',{name:'出席',exact:true}).click();
   await nav('予定').click();await p.getByRole('button',{name:/合同練習（合成）/}).click();await click('名簿を見る');await verifyText('保存済みの回答を読戻し：1/10人');await verifyText('出席');
   await p.reload();await heading('合同練習（合成）');await click('名簿を見る');await verifyText('保存済みの回答を読戻し：1/10人');
   await click('予定に戻る');assert.equal(await p.getByLabel('日付').inputValue(),'2027-01-07');assert.equal(await p.getByRole('button',{name:'カレンダー',exact:true}).getAttribute('aria-pressed'),'true');
   await nav('家族').click();await verifyText('一緒に回答する人');await nav('管理').click();await click('名簿を開く');await verifyText('10人');
   await p.reload();await verifyText('10人');
   await nav('予定').click();await p.getByRole('button',{name:/合同練習（合成）/}).click();await click('回答を変更');
   await p.getByRole('radio',{name:'欠席',exact:true}).check();await click('回答を保存');await verifyText('欠席');await click('名簿を見る');await verifyText('保存済みの回答を読戻し：1/10人');
   await p.screenshot({path:'/tmp/attendance-unified-mobile.png',fullPage:true});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
   await p.setViewportSize({width:1280,height:900});await nav('ホーム').click();await heading('ホーム');
   await p.screenshot({path:'/tmp/attendance-unified-desktop.png',fullPage:true});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
   assert.deepEqual(errors,[]);
   console.log('PASS named team → 10 members → own share → draft/reload → publish → answer → review → reload → family/roster → change/save → desktop/mobile');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});

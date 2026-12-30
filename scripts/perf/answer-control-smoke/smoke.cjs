(async()=>{
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright-core');
 const {default:assert}=await import('node:assert/strict');
 const root=new URL(process.env.ANSWER_CONTROL_URL||'http://127.0.0.1:42991/scripts/perf/answer-control-smoke/index.html');
 assert.equal(root.hostname,'127.0.0.1');
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-background-networking','--disable-component-update']});
 const c=await b.newContext({viewport:{width:320,height:720}});
 await c.route('**/*',r=>r.request().url().startsWith(root.origin+'/')?r.continue():r.abort());
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const btn=name=>p.getByRole('button',{name,exact:true});
 const wait=text=>p.getByText(text,{exact:true}).waitFor();
 try {
  await p.goto(root.toString());await wait('保存済み：未回答');
  await btn('出席').focus();await p.keyboard.press('Enter');await wait('保存を確認中…');
  assert(await btn('欠席').isDisabled());await wait('保存処理が完了しました。表示を確認中…');await wait('保存済み：未回答');assert(await btn('出席').isDisabled());
  await wait('保存済み：出席');await wait('保存要求 1回・読戻し 1回');
  await btn('欠席').click();await wait('保存済み：出席');await wait('未保存の変更があります');
  await btn('変更を取り消す').click();await wait('保存済み：出席');
  await p.getByLabel('備考（任意）').fill('架空メモ');await p.getByRole('heading').click();await wait('保存要求 1回・読戻し 1回');
  await btn('欠席').click();await btn('回答を保存').click();await wait('保存済み：欠席');await wait('保存要求 2回・読戻し 2回');
  await btn('未回答に戻す').click();await wait('保存済み：欠席');await btn('回答を保存').click();await wait('保存済み：未回答');await wait('保存要求 3回・読戻し 3回');
  await btn('次の保存結果を不明にする').click();await btn('出席').click();await wait('保存結果を確認できません。読み直して確認してください。');assert(await btn('欠席').isDisabled());await wait('保存済み：未回答');
  await btn('保存済みの状態を読み直す').click();await wait('保存済み：未回答');await wait('保存要求 4回・読戻し 4回');assert.equal(await p.getByLabel('備考（任意）').inputValue(),'架空メモ');
  assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true);await p.setViewportSize({width:1280,height:800});assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);console.log('PASS ordinary answer: void acknowledgement vs actual readback, one write per action, no note blur save, cancel, unknown and explicit readback, narrow and PC');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});

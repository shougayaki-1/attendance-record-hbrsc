const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
(async()=>{
  const browser = await chromium.launch({headless: true});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    const errors=[];const requests=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.route('**/*',async route=>{ const u=new URL(route.request().url()); if (u.hostname==='127.0.0.1' && u.port==='4177') return route.continue(); requests.push(u.origin); await route.abort(); });
    await page.goto('http://127.0.0.1:4177/',{waitUntil:'networkidle'});
    assert(await page.getByRole('heading',{name:'家族と共有',exact:true}).isVisible());
    await page.getByRole('button',{name:'家族を招待',exact:true}).first().click();
    await page.getByRole('button',{name:'すべて選択'}).click();
    await page.getByLabel('招待を確認する架空の相手').selectOption('parent-c');
    await page.getByRole('button',{name:'招待画面を確認（合成）'}).click();
    await page.getByLabel('プレビューする例').selectOption('parent-c');
    await page.getByRole('button',{name:'共有を開始',exact:true}).click();
    assert(await page.getByRole('button',{name:/春（北クラブ）/}).isVisible());
    await page.getByRole('button',{name:'配信管理',exact:true}).click();
    await page.getByRole('button',{name:'確認して承認（合成）'}).click();
    await page.getByRole('button',{name:'自分・家族',exact:true}).click();
    assert(await page.getByRole('button',{name:/冬（南クラブ）/}).isVisible());
    await page.getByLabel('プレビューする例').selectOption('parent-a');
    await page.getByRole('button',{name:'共有終了を依頼',exact:true}).first().click();
    await page.getByRole('button',{name:'終了を依頼する',exact:true}).click();
    await page.getByLabel('プレビューする例').selectOption('parent-b');
    await page.getByRole('heading',{name:'共有終了の確認'}).waitFor();
    await page.getByRole('button',{name:'共有を終了',exact:true}).last().click();
    assert(await page.getByText('連携中の参加者はありません。').isVisible());
    await page.getByLabel('プレビューする例').selectOption('parent-a');
    await page.getByRole('button',{name:'予定・回答',exact:true}).click();
    assert(await page.getByText('閲覧のみ · 回答不要').isVisible());
    await page.getByRole('button',{name:'単発回答',exact:true}).click();
    await page.getByRole('button',{name:'出席',exact:true}).click();
    assert(await page.getByText('出席（保存済み・合成デモ）').isVisible());
    await page.getByRole('button',{name:'変更する',exact:true}).click();
    await page.getByLabel('回答',{exact:true}).selectOption('late');
    await page.getByLabel('共有備考（任意・合成例のみ）').fill('あとで到着');
    await page.getByRole('button',{name:'保存',exact:true}).click();
    await page.getByRole('button',{name:'予定・回答',exact:true}).click();
    assert(await page.getByText('遅刻（保存済み・合成デモ）').isVisible());
    await page.getByRole('button',{name:'配信管理',exact:true}).click();
    await page.getByRole('button',{name:'再試行（表示例）'}).click();
    assert.equal(await page.getByRole('button',{name:'再試行（表示例）'}).count(),0);
    for (const width of [320,390,768,1440]) {
      await page.setViewportSize({width,height:900});
      for (const tab of ['自分・家族','予定・回答','単発回答','配信管理']) {
        await page.getByRole('button',{name:tab,exact:true}).click();
        const overflow = await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
        assert.equal(overflow,false,`${width}:${tab} horizontal overflow`);
      }
    }
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log('PASS: normal invite/approval, end request/accept, visible-only, single answer/readback/edit, retry display, all 4 tabs at 320/390/768/1440 px; browser errors=0, external requests=0');
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e);process.exitCode=1; });

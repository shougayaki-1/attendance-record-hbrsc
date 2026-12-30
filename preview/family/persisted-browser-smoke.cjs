const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const errors=[], external=[];page.on('pageerror',e=>errors.push(String(e)));
    await page.route('**/*',async route=>{const u=new URL(route.request().url());if(u.hostname==='127.0.0.1'&&u.port==='4177')return route.continue();external.push(u.origin);await route.abort();});
    await page.goto('http://127.0.0.1:4177/persisted.html',{waitUntil:'networkidle'});
    await page.getByRole('button',{name:'固定S01試験例を用意'}).click();
    await page.getByRole('button',{name:/参加者 1（架空サークル）/}).waitFor();
    await page.getByLabel('合成画面の利用者',{exact:false}).selectOption('s01-parent');
    await page.getByRole('button',{name:'家族を招待',exact:true}).first().click();
    await page.getByLabel('架空の相手',{exact:false}).selectOption('s01-co-parent');
    await page.getByRole('button',{name:'招待を追加（合成）'}).click();
    await page.getByLabel('合成画面の利用者',{exact:false}).selectOption('s01-co-parent');
    await page.getByRole('button',{name:'共有を開始',exact:true}).click();
    await page.getByRole('button',{name:'配信管理',exact:true}).click();
    await page.reload({waitUntil:'networkidle'});
    await page.getByRole('button',{name:'確認して承認（合成）'}).click();
    await page.getByRole('button',{name:'自分・家族',exact:true}).click();
    assert(await page.getByRole('button',{name:/参加者 2（架空サークル）/}).isVisible());
    await page.getByLabel('合成画面の利用者',{exact:false}).selectOption('s01-parent');
    await page.getByRole('button',{name:'共有終了を依頼',exact:true}).click();
    await page.getByRole('button',{name:'終了を依頼する',exact:true}).click();
    await page.reload({waitUntil:'networkidle'});
    assert(await page.getByText('終了確認中',{exact:true}).isVisible());
    await page.getByLabel('合成画面の利用者',{exact:false}).selectOption('s01-co-parent');
    await page.getByRole('heading',{name:'共有終了の確認'}).waitFor();
    await page.getByRole('button',{name:'共有を終了',exact:true}).click();
    assert(await page.getByText('連携中の参加者はありません。').isVisible());
    await page.getByLabel('合成画面の利用者',{exact:false}).selectOption('s01-self');
    await page.getByRole('button',{name:'単発回答',exact:true}).click();
    await page.getByRole('button',{name:'出席',exact:true}).click();
    await page.reload({waitUntil:'networkidle'});
    assert(await page.getByText('出席',{exact:true}).isVisible());
    await page.getByRole('button',{name:'予定・回答',exact:true}).click();
    assert(await page.getByText('閲覧のみ · 回答不要',{exact:true}).isVisible());
    assert(await page.getByText('出席',{exact:true}).isVisible());
    await page.getByRole('button',{name:'配信管理',exact:true}).click();
    await page.getByRole('button',{name:'合成配送結果を用意'}).click();
    await page.getByRole('button',{name:'成功例',exact:true}).first().click();
    await page.getByRole('button',{name:'失敗例',exact:true}).first().click();
    await page.reload({waitUntil:'networkidle'});
    await page.getByRole('button',{name:'再試行（表示例）'}).click();
    assert.equal(await page.getByRole('button',{name:'再試行（表示例）'}).count(),0);
    await page.getByLabel('予定',{exact:true}).selectOption('TOURNAMENT');
    await page.reload({waitUntil:'networkidle'});
    assert.equal(await page.getByLabel('予定',{exact:true}).inputValue(),'TOURNAMENT');
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:900});
      for(const tab of ['自分・家族','予定・回答','単発回答','配信管理']){
        await page.getByRole('button',{name:tab,exact:true}).click();
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false,`${width}:${tab} overflow`);
      }
    }
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log('PASS: shared workspace, strict approval across reload, P6 request and acceptance reload, one-off and family answer read-back, delivery retry and selected event reload, 4x4 viewport, external requests=0, errors=0');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

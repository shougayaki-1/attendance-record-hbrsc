const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}); page.setDefaultTimeout(10000);
  const errors=[],external=[];
  page.on("pageerror",e=>errors.push(String(e)));
  await page.route("**/*",async route=>{
    const u=new URL(route.request().url());
    if(u.hostname==="127.0.0.1"&&u.port==="4181")return route.continue();
    external.push(u.origin);return route.abort();
  });
  await page.goto("http://127.0.0.1:4181/",{waitUntil:"networkidle"});
  await page.getByLabel("チーム名").fill("検証サークル");
  await page.getByRole("button",{name:"作成する",exact:true}).click();
  await page.getByRole("button",{name:"追加",exact:true}).click();
  assert.equal(await page.getByLabel("生年月日（任意）", {exact:true}).count(),0);
  await page.getByLabel("氏名",{exact:true}).fill("参加者10");
  await page.getByRole("button",{name:"追加する",exact:true}).click();
  await page.getByRole("button",{name:"参加者10",exact:true}).waitFor();
  await page.getByLabel("検証ケース").selectOption("school");
  await page.getByText("8人",{exact:true}).waitFor();
  await page.getByRole("button",{name:/選手 4/}).first().click();
  assert(await page.getByRole("heading",{name:"メンバー編集"}).isVisible());
  await page.getByRole("button",{name:"閉じる",exact:true}).click();
  await page.getByRole("button",{name:"グループ",exact:true}).click();
  await page.getByLabel("グループ名",{exact:true}).fill("委員会");
  await page.getByRole("button",{name:"保存する",exact:true}).click();
  await page.getByText("委員会",{exact:true}).waitFor();
  await page.getByRole("button",{name:"分類を追加（任意）",exact:true}).click();
  await page.getByLabel("分類名",{exact:true}).fill("委員会活動");
  await page.getByRole("button",{name:"追加",exact:true}).click();
  await page.getByText("分類を追加しました",{exact:true}).waitFor();
  await page.getByRole("button",{name:"年度",exact:true}).click();
  await page.getByText("選手 1：小4 → 小5",{exact:true}).waitFor();
  await page.getByRole("button",{name:"CSV",exact:true}).click();
  await page.getByRole("textbox",{name:/内容/}).fill("氏名\n新規A\n新規B");
  await page.getByRole("button",{name:"差分を確認",exact:true}).click();
  await page.getByRole("button",{name:"確認した変更を登録する",exact:true}).click();
  await page.getByRole("button",{name:"名簿",exact:true}).click();
  await page.getByText("10人",{exact:true}).waitFor();
  if (process.env.EVIDENCE_DIR) await page.screenshot({path:process.env.EVIDENCE_DIR+"/roster-390.png",fullPage:true});
  await page.getByLabel("検証ケース").selectOption("large");
  await page.getByText("300人",{exact:true}).waitFor();
  await page.getByLabel("氏名検索").fill("参加者075");
  await page.getByText("1人",{exact:true}).waitFor();
  await page.getByRole("button",{name:"参加者075",exact:true}).waitFor();
  await page.getByLabel("検証ケース").selectOption("history");
  await page.getByText("66.7%",{exact:true}).waitFor();
  await page.getByRole("button",{name:"訂正する",exact:true}).first().click();
  await page.getByRole("combobox",{name:/^回答/}).selectOption("absent");
  await page.getByRole("textbox",{name:/訂正理由/}).fill("合成の誤記訂正");
  await page.getByRole("button",{name:"訂正を記録",exact:true}).click();
  await page.getByText("訂正を記録しました",{exact:true}).waitFor();
  if (process.env.EVIDENCE_DIR) await page.screenshot({path:process.env.EVIDENCE_DIR+"/history-390.png",fullPage:true});
  await page.getByLabel("検証ケース").selectOption("school");
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:850});
    for(const tab of ["名簿","グループ","チーム設定","年度","CSV"]){
      await page.getByRole("button",{name:tab,exact:true}).click();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,width+" "+tab);
    }
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log("PASS: name-only team+member, optional groups/category, year projection, CSV confirm, 300th cohort search, explicit correction, 5 views * 4 widths, page errors 0, network external 0.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

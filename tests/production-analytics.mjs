// Read only public pages. Block all third-party requests, including analytics.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const site = 'https://edu-traektoria.online';
const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || undefined,headless:true});
try {
  for (const mobile of [false,true]) {
    const context = await browser.newContext({
      viewport:mobile ? {width:390,height:844} : {width:1366,height:850},
      isMobile:mobile, hasTouch:mobile, serviceWorkers:'block',
    });
    let requests = 0;
    const errors = [];
    context.on('page',page=>page.on('pageerror',err=>errors.push(err.message)));
    await context.route('**/*',route=>{
      const req=route.request();
      const url=new URL(req.url());
      if(url.origin===site && req.method()==='GET') return route.continue();
      if(url.origin==='https://mc.yandex.ru' && url.pathname==='/metrika/tag.js'
          && url.searchParams.get('id')==='114973459'){
        requests++;
        return route.fulfill({contentType:'text/javascript',body:'/* intercepted */'});
      }
      return route.abort();
    });
    context.setDefaultTimeout(15000);
    const page=await context.newPage();
    const seen=new Set();
    async function check(p,goals) {
      const events=await p.evaluate(()=>window.ym.a.filter(c=>c[1]==='reachGoal'));
      assert.deepEqual(events,goals.map(goal=>[114973459,'reachGoal',goal]));
      for(const goal of goals) seen.add(goal);
    }
    const press=locator=>mobile ? locator.tap() : locator.click();
    const visit=async path=>{
      const response=await page.goto(site+path,{waitUntil:'domcontentloaded'});
      assert.equal(response.status(),200);
    };
    // Visit a real article and inspect the queue before following its CTA.
    const path='/articles/pravila-priema-2027/?utm_source=telegram&utm_medium=social&utm_campaign=mvp&utm_content=post_1';
    await visit(path);
    await page.locator('[data-analytics-choice=allow]').waitFor();
    assert.equal(requests,0);
    await press(page.locator('[data-analytics-choice=allow]'));
    await page.waitForFunction(()=>window.ym?.a?.some(c=>c[2]==='article_view'));
    assert.equal(await page.evaluate(()=>window.ym.a.find(c=>c[1]==='hit')[2]),site+path);
    const picker=page.locator('[data-analytics-goal=article_to_catalog]');
    const href=await picker.getAttribute('href');
    assert.equal(href,'/');
    const blockLink=loc=>loc.evaluate(el=>el.addEventListener('click',e=>e.preventDefault(),{once:true}));
    await blockLink(picker);
    await press(picker);
    await check(page,['article_view','article_to_catalog']);
    await visit(href);
    await page.selectOption('#results-sort','seats');
    await press(page.locator('#selection-city summary'));
    await press(page.locator('#selection-city label span').first());
    await press(page.locator('#selection-city [data-done]'));
    await check(page,['sort_used','filter_used']);
    const [program]=await Promise.all([
      context.waitForEvent('page'),
      press(page.locator('#exact-group .result-title a').first()),
    ]);
    await program.waitForLoadState('domcontentloaded');
    await press(program.locator('[data-favorite]').first());
    await press(program.locator('[data-compare]').first());
    for(const selector of ['.program-topics a','a[data-analytics-goal=university_outbound]']){
      const link=program.locator(selector).first();
      await blockLink(link);
      await press(link);
    }
    await check(program,['program_card_view','favorite_added','comparison_added','tag_click','university_outbound']);
    await program.close();
    await visit('/favorites/');
    await page.locator('#favorites-list [data-favorite]').first().waitFor();
    await check(page,['favorites_view']);
    await visit('/compare/');
    await page.locator('#compare-table table').waitFor();
    await check(page,['comparison_view']);
    await context.grantPermissions(['clipboard-write'],{origin:site});
    await press(page.locator('#share'));
    await page.getByText('Ссылка скопирована.',{exact:true}).waitFor();
    await check(page,['comparison_view','comparison_link_copied']);
    assert.equal(requests,5);
    assert.deepEqual(errors,[]);
    console.log(mobile?'Mobile':'Desktop', 'public HTTPS OK, SDK intercepted:',[...seen].join(', '));
    await context.close();
  }
} finally { await browser.close(); }

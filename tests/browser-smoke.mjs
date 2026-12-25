import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

import { preview } from './article-preview.mjs';
let dist = resolve('dist');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
const server = createServer(async (req,res) => {
  try {
    let path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = resolve(dist,'.'+path);
    if (!file.startsWith(dist+sep)) throw Error('Invalid path');
    const data = await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)] ?? 'application/octet-stream'}); res.end(data);
  } catch { res.writeHead(404); res.end('Not found'); }
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const origin = 'http://127.0.0.1:'+server.address().port;
await mkdir('test-results',{recursive:true});
let browser;
const errors = [];
let last;
try {
  browser = await chromium.launch({ executablePath:process.env.CHROME_BIN || undefined, headless:true,args:['--no-sandbox'] });
  const context = await browser.newContext({viewport:{width:1440,height:900}});
  await context.route('**/*',route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
  function watch(page) { page.on('pageerror',error => errors.push(error.message)); last=page; return page; }
  async function go(context,path) { const page=watch(await context.newPage()); await page.goto(origin+path); return page; }
  async function wait(fn, message) { for(let i=0;i<60;i++){if(await fn())return; await new Promise(resolve=>setTimeout(resolve,100));} throw Error(message); }
  async function fits(page,width,name) {
    await page.setViewportSize({width,height:900});
    await page.waitForTimeout(100);
    const sizes=await page.evaluate(()=>({body:document.documentElement.scrollWidth,viewport:innerWidth,offenders:[...document.querySelectorAll('body *')].filter(el=>{const r=el.getBoundingClientRect();return r.width&&r.right>innerWidth+2&&!el.closest('.compare-scroll');}).slice(0,15).map(el=>({tag:el.tagName,cls:el.getAttribute('class'),id:el.id,right:Math.round(el.getBoundingClientRect().right)}))}));
    await page.screenshot({path:'test-results/'+name+'-'+width+'.png',fullPage:false});
    assert.ok(sizes.body<=sizes.viewport+2,name+' overflow '+JSON.stringify(sizes));
  }
  for (const route of ['/compare/','/favorites/']) {
    const short=await go(context,route);
    await short.locator(route==='/compare/'?'#compare-empty':'#favorites-empty').waitFor();
    assert.ok(await short.locator('footer.site-footer').evaluate(el=>Math.abs(el.getBoundingClientRect().bottom-innerHeight)<2));
    await short.close();
  }
  async function checkCurrentTab(page, href) {
    const current=page.locator('#main-nav a[aria-current]');
    assert.equal(await current.count(),1);
    assert.equal(await current.getAttribute('href'),href);
    assert.equal(await current.evaluate(link=>getComputedStyle(link).textDecorationLine),'underline');
  }
  const universityList=await go(context,'/vuz/');
  await checkCurrentTab(universityList,'/vuz/');
  const searchPage=await go(context,'/about/');
  await searchPage.locator('#main-nav a').filter({hasText:'Подбор'}).click();
  await searchPage.locator('#selection').waitFor();
  assert.equal(new URL(searchPage.url()).hash,'');
  assert.equal(await searchPage.evaluate(()=>scrollY),0);
  await searchPage.click('#selection-school summary');
  for(const name of ['itmo','mai']) await searchPage.check('#selection-school input[value="'+name+'"]');
  await searchPage.click('#selection-school [data-done]');
  assert.equal(new URL(searchPage.url()).searchParams.getAll('school').length,2);
  await searchPage.reload();
  await searchPage.waitForSelector('#selection-school input:checked',{state:'attached'});
  assert.equal(await searchPage.locator('#selection-school input:checked').count(),2);
  assert.ok(await searchPage.locator('#exact-group .result').evaluateAll(cards=>cards.length>0&&cards.every(card=>['itmo','mai'].includes(card.dataset.programRoute.split('/')[2]))));
  await searchPage.locator('#selection button[type=reset]').click();

  await searchPage.fill('#selection-search','Ракетные двигатели');
  const longTitle=searchPage.locator('#catalog .result-title-wrap:visible').first();
  await longTitle.hover();
  assert.ok(await longTitle.evaluate(el=>el.dataset.clipped==='true' && getComputedStyle(el,'::after').display==='block' && el.clientHeight<=2*parseFloat(getComputedStyle(el).lineHeight)+1));
  for(const query of ['МГУ','itmo','бауманка','0903','кафедра 304']) {
    await searchPage.locator('#selection-search').fill(query);
    assert.ok(await searchPage.locator('#exact-group .result:not([hidden])').count()>0,query+' returned no results');
  }
  await searchPage.locator('#selection-search').fill('МГУ');
  assert.ok(await searchPage.locator('#exact-group .result:not([hidden])').evaluateAll(cards=>cards.every(card=>card.querySelector('.match-note')?.textContent.includes('ДВИ'))));
  await searchPage.locator('#selection-search').fill('');
  const examPicker=searchPage.locator('#selection [name=exam]');
  assert.equal(await examPicker.count(),11);
  assert.equal(await searchPage.locator('#selection [name=exam]:visible').count(),11);
  await searchPage.locator('[name=exam][value=lit]').check();
  await searchPage.locator('[name=exam][value=hist]').check();
  // Some business-informatics programs really accept history as an elective;
  // require only relevant alternatives, not an artificial empty result.
  assert.equal(await searchPage.locator('#exact-group .result:not([hidden])').count(),0);
  const suggestions=searchPage.locator('#possible-group .result:not([hidden]), #alternative-group .result:not([hidden])');
  assert.ok(await suggestions.count()<30);
  assert.ok(await suggestions.evaluateAll(cards=>cards.every(card=>JSON.parse(card.dataset.program).some(choice=>choice.combos.some(combo=>combo.includes('hist')||combo.includes('lit'))))));
  await searchPage.locator('#selection-search').fill('не_существующий_вуз_123456789');
  assert.ok(await searchPage.locator('#empty-state').isVisible());
  const main=await go(context,'/');
  await main.locator('#score-prompt').filter({hasText:'два предмета'}).waitFor();
  assert.ok(await main.locator('#selection-sum').isHidden());
  await main.locator('#selection input[value=rus]').waitFor();
  assert.ok(await main.locator('#selection input[value=rus]').isChecked());
  assert.ok(await main.locator('#selection input[value=rus]').isDisabled());
  await main.locator('#selection input[value=math]').check();
  const possibleGrid=main.locator('#possible-group .result-grid');
  await possibleGrid.waitFor();
  assert.ok(await possibleGrid.evaluate(grid=>grid.firstElementChild.offsetWidth===grid.clientWidth),'Two-exam results must fill the row');
  await main.locator('#selection input[value=inf]').check();
  await main.locator('#selection-city summary').click();
  await main.fill('#selection-city input[type=search]', 'моск');
  await main.locator('#selection-city label:visible span').first().click();
  assert.equal(await main.inputValue('#selection-city input[type=search]'),'');
  await main.fill('#selection-city input[type=search]', 'петер');
  await main.locator('[name=city][value="Санкт-Петербург"]').check();
  await main.locator('#selection-city summary').click();
  assert.deepEqual(new URL(main.url()).searchParams.getAll('city'),['Москва','Санкт-Петербург']);
  const exact=main.locator('#exact-group .result:not([hidden])');
  assert.ok(await main.locator('#catalog .result').count()<100,'Too many mounted cards before pagination');
  assert.ok(await exact.count()>0,'No exact matches');
  assert.ok(await exact.evaluateAll(cards=>cards.every(card=>['Москва','Санкт-Петербург'].includes(card.dataset.city))));
  const initial=await exact.count();
  const more=main.locator('#show-more');
  if(await more.isVisible()){
    await more.scrollIntoViewIfNeeded();
    await wait(async()=>await exact.count()>initial,'Automatic pagination did not expand');
  }
  assert.ok(await main.locator('#selection-sum').isVisible());
  await main.locator('#selection-sum').fill('250');
  await main.locator('#selection-achievements').fill('5');
  assert.equal(await main.locator('#results-sort').inputValue(), 'score');
  assert.match(await main.locator('#score-help').innerText(),/255/);
  for (const criterion of ['price','seats','score']) {
    await main.locator('#results-sort').selectOption(criterion);
    assert.equal(await main.locator('#results-sort').inputValue(),criterion);
    const ranks=await exact.evaluateAll((cards,criterion)=>cards.map(card=>{
      const metrics=JSON.parse(card.dataset.metrics);
      if(criterion==='price')return metrics.find(m=>m.basis==='paid')?.price ?? Infinity;
      if(criterion==='seats')return -(metrics.find(m=>m.basis==='budget')?.seats ?? -Infinity);
      return Math.min(...[...card.querySelectorAll('[data-score-match] span')].map(line=>Math.abs(Number(line.dataset.diff))));
    }),criterion);
    assert.ok(ranks.some(Number.isFinite) && ranks.every((rank,i)=>!i||rank>=ranks[i-1]),criterion+' order '+ranks);
  }
  await main.locator('#selection input[value=phys]').check();
  assert.ok(await main.locator('#selection-above').isDisabled());
  assert.ok(await main.locator('#selection-sum').isHidden());
  assert.match(await main.locator('#score-prompt').innerText(),/больше трёх/);
  await main.locator('#selection input[value=phys]').uncheck();
  assert.equal(await main.locator('#selection-sum').inputValue(),'250');
  await main.locator('#results-sort').selectOption('score');
  const comparable=await main.locator('[data-score-match]:not([hidden])').evaluateAll(nodes=>nodes.filter(node=>node.closest('article:not([hidden])')&&node.querySelector('[data-diff]')).length);
  assert.ok(comparable>0,'Expected comparable historical scores for this test selection');
  assert.ok(!new URL(main.url()).searchParams.has('sum'));
  assert.ok(!new URL(main.url()).searchParams.has('achievements'));
  await main.locator('#selection-above').check();
  assert.ok(await main.locator('#exact-group .result:not([hidden])').evaluateAll(cards=>cards.every(card=>card.querySelector('[data-score-match] [data-diff][data-state=above]'))));
  await main.locator('#selection-above').uncheck();
  await main.click('#selection-tag summary');
  await main.check('#selection-tag input[value="software"]');
  await main.check('#selection-tag input[value="automation"]');
  assert.deepEqual(new URL(main.url()).searchParams.getAll('tag').sort(),['automation','software']);
  assert.ok(await exact.count()>0 && await exact.evaluateAll(cards=>cards.every(card=>card.dataset.topics.split(' ').some(t=>['software','automation'].includes(t)))));
  assert.ok(await exact.evaluateAll(nodes=>nodes.every(node=>node.querySelector('[data-topic=automation]:not([hidden]),[data-topic=software]:not([hidden])'))));
  await main.click('#selection-tag [data-clear]');
  await main.click('#selection-tag [data-done]');
  await main.locator('#results-sort').selectOption('');
  assert.equal(await main.locator('select').count(),1);
  const card=exact.first();
  assert.equal(await card.locator('details').count(),0);
  assert.ok(await exact.evaluateAll(nodes => nodes.every(node => {
    const count=node.querySelectorAll('.result-topic-text li:not([hidden])').length;
    return count>0 && count<=2;
  })));
  const compareButton = card.locator('[data-compare]');
  await compareButton.scrollIntoViewIfNeeded();
  const geometry = () => card.evaluate(node => ['.result-title','.result-facts','[data-favorite]','[data-compare]'].map(selector => {
    const {x,y,width,height}=node.querySelector(selector).getBoundingClientRect();
    const box=node.getBoundingClientRect();
    return [x-box.x,y-box.y,width,height];
  }));
  const before=await geometry();
  for (const active of ['true','false']) {
    await compareButton.click();
    assert.equal(await compareButton.getAttribute('aria-pressed'),active);
    assert.deepEqual(await geometry(),before,'Comparison changed result layout');
  }
  assert.equal(await main.locator('[data-fav-count], .tray').count(),0);
  const route=await card.getAttribute('data-program-route');
  const detail=watch(await Promise.all([context.waitForEvent('page'),card.locator('h3 a').click()]).then(result=>result[0]));
  await detail.waitForLoadState();
  assert.equal(new URL(detail.url()).pathname,route);
  await checkCurrentTab(detail,'/vuz/');
  assert.ok(await detail.locator('.program-heading .program-topics a').first().isVisible());
  assert.equal(await detail.locator('.program-nav ol a').count(),5);
  await detail.locator('[data-favorite]').click();
  await wait(async()=>await card.locator('[data-favorite]').getAttribute('aria-pressed')==='true','Favorite not synchronized between tabs');
  await detail.locator('[data-compare]').click();
  assert.ok(await detail.locator('[data-compare-count]').isVisible());
  assert.equal(await detail.locator('.tray').count(),0);
  await detail.locator('.program-nav a[href="#scores"]').click();
  assert.ok(await detail.locator('#scores-title').evaluate(h=>h.getBoundingClientRect().top>=0));
  await wait(async()=>await card.locator('[data-compare]').getAttribute('aria-pressed')==='true','Comparison not synchronized');
  const favorites=await go(context,'/favorites/');
  await favorites.locator('#favorites-list .result').waitFor();
  assert.equal(await favorites.locator('#favorites-list .result').count(),1);
  assert.equal(await favorites.locator('[data-favorite]').getAttribute('aria-pressed'),'true');
  await favorites.locator('[data-favorite]').click();
  await wait(async()=>await favorites.locator('#favorites-empty').isVisible(),'Favorite deletion did not update');
  await wait(async()=>await detail.locator('[data-favorite]').getAttribute('aria-pressed')==='false','Favorite deletion not synchronized');
  const second=exact.nth(1);
  await second.locator('[data-compare]').click();
  const compare=await go(context,'/compare/');
  await compare.locator('#compare-table table').waitFor();
  assert.equal(await compare.locator('#compare-table thead th').count(),3);
  await compare.locator('#differences').check();
  assert.equal(await compare.locator('#compare-table tbody tr:not(.different)').count(),0);
  await compare.locator('#differences').uncheck();
  await compare.bringToFront();
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
  await compare.locator('#share').click();
  await wait(async()=>await compare.locator('#compare-status').textContent()==='Ссылка скопирована.'||await compare.locator('#compare-status input').count()>0,'Share link not generated');
  const shareUrl=await compare.locator('#compare-status input').count()?await compare.locator('#compare-status input').inputValue():await compare.evaluate(()=>navigator.clipboard.readText());
  assert.equal(new URLSearchParams(new URL(shareUrl).hash.slice(1)).getAll('p').length,2);
  const other=await browser.newContext({viewport:{width:390,height:844}});
  await other.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const shared=watch(await other.newPage());await shared.goto(shareUrl);
  await shared.locator('#compare-table table').waitFor();
  assert.equal(await shared.locator('#compare-table thead th').count(),3);
  const entries=await main.evaluate(async()=>await (await fetch('/compare.json')).json());
  assert.ok(entries.length>25);
  await main.evaluate(routes=>localStorage.setItem('priem-comparison-v1',JSON.stringify(routes)),entries.slice(0,25).map(entry=>entry.route));
  await compare.reload(); await compare.locator('#compare-table table').waitFor();
  assert.equal(await compare.locator('#compare-table thead th').count(),26);
  const extraCard=await go(context,entries[25].route);
  await extraCard.locator('[data-compare]').click();
  assert.equal(await extraCard.evaluate(()=>JSON.parse(localStorage.getItem('priem-comparison-v1')).length),25);
  assert.match(await extraCard.locator('.list-message').textContent(),/Убери программу/);
  const about=await go(context,'/about/');
  await about.locator('#start-selection input[value=math]').check();
  await about.locator('#start-selection input[value=inf]').check();
  await about.locator('#start-selection #selection-city summary').click();
  await about.locator('#start-selection input[value="Москва"]').check();
  await about.locator('#start-selection input[value="Санкт-Петербург"]').check();
  await about.locator('#start-selection input[value="Самара"]').check();
  await about.click('#selection-city [data-done]');
  await about.click('#selection-basis summary');
  await about.check('#selection-basis input[value="budget"]');
  await about.click('#selection-basis [data-done]');
  await about.click('#selection-tag summary');
  await about.check('#selection-tag input[value="software"]');
  await about.click('#selection-tag [data-done]');
  await about.check('#start-selection input[name=dvi]');
  await about.locator('#start-selection button[type=submit]').click();
  await about.waitForURL(/exam=/);
  assert.ok(new URL(about.url()).searchParams.getAll('exam').includes('inf'));
  assert.deepEqual(new URL(about.url()).searchParams.getAll('city').sort(),['Москва','Самара','Санкт-Петербург']);
  for (let attempt=0;attempt<2;attempt++) {
    if (attempt) await about.reload();
    await about.waitForSelector('#exact-group .result:not([hidden])');
    assert.equal(await about.locator('#selection-basis input:checked').inputValue(),'budget');
    assert.equal(await about.locator('#selection-tag input:checked').inputValue(),'software');
    assert.ok(await about.locator('#selection [name=dvi]').isChecked());
    assert.equal(await about.locator('#selection [name=exam]:checked').count(),3);
    assert.equal(await about.locator('#selection [name=city]:checked').count(),3);
    assert.ok(await about.locator('#exact-group .result').evaluateAll(cards=>cards.length>0&&cards.every(card=>
      ['Москва','Санкт-Петербург','Самара'].includes(card.dataset.city) && card.dataset.topics.split(' ').includes('software') && !card.querySelector('[data-basis-tag=paid]:not([hidden])'))));
  }
  await about.locator('#selection-city summary').click();
  await about.locator('#selection-city [data-clear]').click();
  await about.locator('#selection-city [data-done]').click();
  assert.equal(new URL(about.url()).searchParams.getAll('city').length,0);
  assert.equal(await about.locator('#selection-tag input:checked').inputValue(),'software');
  const calendar=await go(context,'/calendar/#campus-hse-moscow');
  assert.equal(await calendar.locator('#campus input:checked').inputValue(),'campus-hse-moscow');
  assert.ok(await calendar.locator('#budget-dates .timeline').isVisible());
  await calendar.click('#campus summary');
  const extraCampus=calendar.locator('#campus input[type=checkbox]:not(:checked)').first();
  const campusId=await extraCampus.inputValue();
  await extraCampus.check();
  await calendar.click('#campus [data-done]');
  await calendar.reload();
  assert.equal(await calendar.locator('.calendar-item:visible').count(),2);
  assert.ok(await calendar.locator('#'+campusId).isVisible());
  assert.match(await calendar.locator('#extra-intake').innerText(),/28 и 29 августа/);
  const aboutPage=await go(context,'/about/');
  for (const [page,name] of [[main,'catalog'],[detail,'program'],[compare,'compare'],[favorites,'favorites'],[calendar,'calendar'],[aboutPage,'about']]){
    for (const width of [1440,1024,768,390,320]) await fits(page,width,name);
  }
  await aboutPage.locator('#menu-button').click();
  assert.ok(await aboutPage.locator('#main-nav').isVisible());
  await aboutPage.keyboard.press('Escape');
  assert.ok(await aboutPage.locator('#main-nav').isHidden());
  const publicArticles=await go(context,'/articles/');
  if(!await publicArticles.locator('.preview').count()){
    assert.equal(await publicArticles.locator('header a[href="/articles/"]').count(),0);
    assert.match(await publicArticles.locator('meta[name=robots]').getAttribute('content'),/noindex/);
  }
  if(await publicArticles.locator('.preview').count()){
    const search=publicArticles.locator('#article-query');
    const topic=publicArticles.locator('#article-topic');
    const hits=publicArticles.locator('.matches li:not([hidden])');
    const lastLink=publicArticles.locator('.matches a').last();
    const lastHref=await lastLink.getAttribute('href');
    await search.fill(await lastLink.textContent());
    assert.equal(await hits.count(),1);
    assert.equal(await hits.locator('a').getAttribute('href'),lastHref);
    await search.fill('невозможныйзапрос');
    assert.equal(await hits.count(),0);
    assert.match(await publicArticles.locator('#article-status').textContent(),/Совпадений нет/);
    await search.fill('егэ');
    await topic.locator('summary').click();
    await topic.locator('input[value="ЕГЭ по предметам"]').check();
    await topic.locator('[data-done]').click();
    assert.ok(await hits.count()>1);
    assert.ok(await hits.evaluateAll(nodes=>nodes.every(x=>x.dataset.topic==='ЕГЭ по предметам')));
    await publicArticles.locator('#article-reset').click();
    assert.ok(await publicArticles.locator('#article-list').isVisible());
    const routes=await publicArticles.locator('.matches a').evaluateAll(nodes=>nodes.map(a=>a.pathname));
    const narrow=watch(await context.newPage());
    await narrow.setViewportSize({width:320,height:820});
    for(const route of routes){
      await narrow.goto(origin+route);
      const issues=await narrow.evaluate(()=>({
        overflow:document.documentElement.scrollWidth>innerWidth+1,
        brokenContents:[...document.querySelectorAll('.contents a')].some(a=>!document.getElementById(decodeURIComponent(a.hash.slice(1)))),
        unsafeSource:[...document.querySelectorAll('.reader a[href^="https:"]')].some(a=>a.target!=='_blank'||!a.relList.contains('noopener')),
        missingBody:!document.querySelector('.reader .prose h2')
      }));
      assert.ok(!Object.values(issues).some(Boolean),route+' '+JSON.stringify(issues));
    }
    await narrow.close();
    console.log('Library QA: '+routes.length+' mobile articles checked');
    const reader=await go(context,'/articles/pravila-priema-2027/');
    await checkCurrentTab(publicArticles,'/articles/');
    await checkCurrentTab(reader,'/articles/');
    assert.ok(await reader.locator('.prose table').count());
    for(const width of [320,390,768,1024,1440]) {
      await fits(publicArticles,width,'library');
      await fits(reader,width,'reader');
    }
    const checklists=await go(context,'/articles/kak-podat-dokumenty-v-vuz-na-byudzhet/');
    const box=checklists.locator('.task-list-item input').first();
    await box.check({timeout:3000});
    assert.ok(await box.isChecked());
    console.log('Library QA: cross-page search, category, empty results, reset, real tables and checklist OK');
  }
  async function checkMenus(context, touch) {
    const page = await go(context,'/');
    const press = async target => touch ? target.tap({timeout:5000}) : target.click({timeout:5000});
    for (const route of ['/','/about/','/calendar/','/vuz/','/articles/','/tags/software/']) {
      if (route !== '/') await page.goto(origin+route);
      const menus = page.locator('[data-choice]');
      assert.ok(await menus.count(), route);
      for (const menu of await menus.all()) {
        const name = await menu.getAttribute('id');
        await press(menu.locator('summary'));
        const labels = menu.locator('label span');
        for (const n of [0,1]) {
          await press(labels.nth(n));
          assert.equal(await menu.evaluate(el=>el.open), true, name);
          assert.equal(await menu.locator('input:checked').count(), n+1, name);
        }
        await press(menu.locator('[data-done]'));
        assert.ok(!await menu.evaluate(el=>el.open), name);
        if (route === '/tags/software/') {
          assert.equal(await page.locator('[data-topic-city]:visible').count(),2);
          const target = new URL(await page.locator('[data-topic-picker]').getAttribute('href'),origin);
          assert.equal(target.searchParams.getAll('city').length,2);
          assert.equal(target.searchParams.get('tag'),'software');
        }
        await press(menu.locator('summary'));
        await press(menu.locator('[data-clear]'));
        assert.equal(await menu.locator('input:checked').count(),0, name);
        await press(menu.locator('[data-done]'));
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth+1), false,route);
    }
    await page.goto(origin+'/vuz/hse/pmi/');
    assert.ok(await page.locator('.quota-facts').isVisible());
    assert.match(await page.locator('main').innerText(),/Платные места\s+220/);
    await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
    await press(page.locator('#back-to-top'));
    await page.waitForFunction(()=>window.scrollY===0);
    await page.close();
  }
  await checkMenus(context,false);
  const mobile = await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:375,height:720}});
  await mobile.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  await checkMenus(mobile,true);
  await mobile.close();
  console.log('Menu labels, touch, tag handoff, quotas and back to top OK');
  const fixture = preview();
  try {
    dist = resolve(fixture.dist);
    const isolated=await browser.newContext({viewport:{width:390,height:844}});
    let sdkRequests=0;
    await isolated.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(origin)) return route.continue();
      if(url.startsWith('https://mc.yandex.ru/metrika/tag.js')) {
        sdkRequests++;
        return route.fulfill({contentType:'application/javascript',body:'/* external SDK blocked */'});
      }
      return route.abort();
    });
    const consent = await go(isolated,'/?exam=math&exam=inf&city=Москва#selection');
    const deny = consent.locator('[data-analytics-choice=deny]');
    await deny.click();
    assert.equal(sdkRequests,0);
    await consent.locator('[data-analytics-settings]').click();
    await consent.locator('[data-analytics-choice=allow]').click();
    await wait(()=>sdkRequests===1,'Missing consented SDK load');
    await consent.locator('#selection-sum').fill('247');
    await wait(()=>consent.evaluate(()=>window.ym.a.some(call=>call[2]==='score_checked')),'No comparison goal');
    await consent.locator('#selection-search').fill('private-query-788');
    await wait(()=>consent.evaluate(()=>window.ym.a.some(call=>call[2]==='results_empty')),'No empty search goal');
    await consent.locator('#selection input[value=inf]').uncheck();
    await consent.locator('#selection input[value=inf]').check();
    await consent.locator('#selection').evaluate(form=>form.requestSubmit());
    const queue=await consent.evaluate(()=>window.ym.a);
    const goals = new Set(queue.filter(e=>e[1]==='reachGoal').map(e=>e[2]));
    assert.equal(queue.find(call=>call[1]==='hit')[2],origin+'/');
    assert.ok(!JSON.stringify(queue).match(/private-query|247|exam=|city=/));
    await consent.locator('[data-analytics-settings]').click();
    await Promise.all([consent.waitForEvent('load'),deny.click()]);
    assert.equal(sdkRequests,1);
    assert.equal(await consent.evaluate(()=>typeof window.ym),'undefined');
    const tracked=await go(isolated,'/articles/sample-7/?q=private-query#section');
    assert.equal(await tracked.evaluate(()=>typeof window.ym),'undefined');
    await tracked.locator('[data-analytics-settings]').click();
    await tracked.locator('[data-analytics-choice=allow]').click();
    await wait(()=>sdkRequests===2,'Missing consented article SDK load');
    await tracked.evaluate(()=>document.addEventListener('click',e=>e.preventDefault(),{once:true}));
    await tracked.locator('[data-analytics-goal=article_to_catalog]').click();
    const events=await tracked.evaluate(()=>window.ym.a);
    assert.deepEqual(events.filter(e=>e[1]==='reachGoal').map(e=>e[2]),['article_view','article_to_catalog']);
    assert.equal(events.find(e=>e[1]==='hit')[2],origin+'/articles/sample-7/');
    assert.ok(!JSON.stringify(events).includes('private-query'));
    const campus=await go(isolated,'/calendar/');
    await campus.click('#campus summary');
    await campus.locator('#campus input[type=checkbox]').first().check();
    await campus.click('#campus [data-done]');
    for(const selector of ['.calendar-item:visible [data-analytics-goal=university_outbound]','[data-analytics-goal=source_outbound]']) {
      await campus.evaluate(()=>document.addEventListener('click',e=>e.preventDefault(),{once:true}));
      await campus.locator(selector).first().click({timeout:3000});
    }
    const program=await go(isolated,'/vuz/itmo/01-03-02-prikladnaya-matematika-i-informatika/');
    const recordedGoals = page => page.evaluate(()=>window.ym.a.filter(c=>c[1]==='reachGoal').map(c=>c[2]));
    const tagged = await go(isolated,'/?utm_source=telegram&utm_medium=social&utm_campaign=mvp&utm_content=post_1&utm_term=private-query&city=Москва&sort=seats#selection');
    const pageHit = page => page.evaluate(()=>window.ym.a.find(c=>c[1]==='hit')[2]);
    assert.equal(await pageHit(tagged),origin+'/?utm_source=telegram&utm_medium=social&utm_campaign=mvp&utm_content=post_1');
    assert.deepEqual(await recordedGoals(tagged),[], 'restoring filters is not a manual action');
    await tagged.selectOption('#results-sort','price');
    await tagged.selectOption('#results-sort','seats');
    await tagged.click('#selection-city summary');
    await tagged.locator('#selection-city label:has(input:not(:checked)) span').first().click();
    await tagged.click('#selection-city [data-done]');
    assert.deepEqual(await recordedGoals(tagged),['sort_used','filter_used']);
    const emptySaved=await go(isolated,'/favorites/?utm_source=private-query&utm_campaign=247&utm_medium=social&utm_medium=email');
    await emptySaved.locator('#favorites-empty').waitFor();
    assert.equal(await pageHit(emptySaved), origin+'/favorites/');
    assert.deepEqual(await recordedGoals(emptySaved),[]);
    await emptySaved.close();
    const emptyCompare=await go(isolated,'/compare/#p=unknown');
    await emptyCompare.locator('#compare-empty').waitFor();
    assert.deepEqual(await recordedGoals(emptyCompare),[]);
    await emptyCompare.close();
    await program.evaluate(()=>document.addEventListener('click',e=>e.preventDefault(),{once:true}));
    await program.locator('.program-topics a').first().click();
    await program.locator('[data-favorite]').click();
    await program.locator('[data-compare]').click();
    const saved=await go(isolated,'/favorites/');
    await saved.locator('#favorites-list [data-favorite]').click();
    assert.deepEqual(await recordedGoals(saved),['favorites_view']);
    const table=await go(isolated,'/compare/');
    await table.locator('#compare-table table').waitFor();
    await table.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied')}}}));
    await table.click('#share');
    await table.locator('#compare-status input').waitFor();
    assert.deepEqual(await recordedGoals(table),['comparison_view']);
    await table.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async url=>{window.shared=url}}}));
    await table.click('#share');
    await wait(async()=> (await recordedGoals(table)).includes('comparison_link_copied'),'missing copy event');
    const sharedAddress=await table.evaluate(()=>window.shared);
    const sharedTable=await go(isolated, new URL(sharedAddress).pathname+new URL(sharedAddress).hash);
    await sharedTable.locator('#compare-table table').waitFor();
    assert.equal(await pageHit(sharedTable),origin+'/compare/');
    assert.deepEqual(await recordedGoals(sharedTable),['comparison_view']);
    await program.locator('[data-compare]').click();
    assert.deepEqual(await recordedGoals(program),['program_card_view','tag_click','favorite_added','comparison_added']);
    assert.deepEqual(await recordedGoals(table),['comparison_view','comparison_link_copied']);
    for (const page of [tracked,campus,program,tagged,saved,table]) {
      const calls=await page.evaluate(()=>window.ym.a);
      for(const call of calls.filter(e=>e[1]==='reachGoal')){
        assert.equal(call.length,3);
        goals.add(call[2]);
      }
    }
    assert.deepEqual(goals,new Set(['article_view','article_to_catalog','ege_selection','program_card_view',
      'search_used','results_requested','results_empty','score_started','score_checked','calendar_campus_selected',
      'calendar_outbound','university_outbound','source_outbound',
      'favorite_added','comparison_added','comparison_view','comparison_link_copied',
      'sort_used','filter_used','tag_click','favorites_view']));
    console.log('Analytics QA: all '+goals.size+' goal identifiers observed');
    // Follow the same four steps as the article funnel across real navigations.
    const path = await go(isolated,'/articles/sample-7/');
    const observed = [];
    await isolated.exposeFunction('recordStep',goal=>observed.push(goal));
    const observe = async page => {
      await page.evaluate(()=>{
        for (const command of window.ym.a) if(command[1]==='reachGoal') window.recordStep(command[2]);
        const queue=window.ym;
        window.ym=(...command)=>{
          if(command[1]==='reachGoal') window.recordStep(command[2]);
          queue(...command);
        };
      });
    };
    await observe(path);
    await path.click('[data-analytics-goal=article_to_catalog]');
    await path.waitForURL(origin+'/');
    const [opened] = await Promise.all([
      isolated.waitForEvent('page'),
      path.locator('#exact-group .result-title a').first().click(),
    ]);
    await opened.waitForLoadState('domcontentloaded');
    await opened.waitForSelector('[data-program-page]');
    await observe(opened);
    await opened.evaluate(()=>document.addEventListener('click',e=>e.preventDefault(),{once:true}));
    await opened.locator('a[data-analytics-goal=university_outbound]').first().click({timeout:5000});
    await wait(()=>observed.length>=4,'Missing step in article funnel');
    assert.deepEqual(observed,['article_view','article_to_catalog','program_card_view','university_outbound']);
    console.log('Analytics QA: article to catalog to program to university OK');
    await isolated.close();
    console.log('Analytics QA: consent, denial, withdrawal, clean hit URL and goals OK (SDK intercepted)');
    const list=await go(context,'/articles/');
    assert.equal(await list.locator('.preview').count(),6);
    await list.locator('.pages a').last().click();
    await list.waitForURL('**/articles/page/2/');
    assert.equal(await list.locator('.preview').count(),1);
    await list.locator('.preview h2 a').click();
    await list.waitForURL('**/articles/sample-1/');
    assert.equal(await list.locator('.reader header + img').count(),0);
    const article=await go(context,'/articles/sample-7/');
    assert.equal(await article.locator('meta[property="og:type"]').getAttribute('content'),'article');
    assert.equal(await article.locator('.reader img').count(),2);
    assert.ok(await article.locator('script[type="application/ld+json"]').evaluateAll(nodes=>nodes.some(node=>JSON.parse(node.textContent)['@type']==='Article')));
    await article.locator('.contents a').last().click();
    assert.equal(decodeURIComponent(new URL(article.url()).hash),'#выбор-вуза');
    await article.evaluate(()=>window.scrollTo(0,0));
    await list.goto(origin+'/articles/');
    for (const page of [list,article]) if(await page.locator('[data-analytics-choice=deny]').isVisible()) await page.locator('[data-analytics-choice=deny]').click();

    for (const width of [1440,1024,768,390,320]) {
      await fits(list,width,'articles');
      await fits(article,width,'article');
    }
    console.log('Article QA: two list pages, 7 articles, covers, navigation, schema, mobile OK');
  } finally { fixture.dispose(); }
  assert.deepEqual(errors,[],'Browser page errors');
  console.log('Browser smoke OK: cities, Russian default, pagination, scores ('+comparable+' visible comparable), tags, new tab, favorites, comparison 25, share link, landing, calendar, mobile widths');
} catch(error) {
  if(last) await last.screenshot({path:'test-results/failure.png'}).catch(()=>{});
  throw error;
} finally {
  if(browser) await browser.close();
  await new Promise(resolve=>server.close(resolve));
}

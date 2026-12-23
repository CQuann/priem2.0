import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { appendFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const read = path => readFileSync(join('dist',path),'utf8');
const catalog = JSON.parse(read('compare.json'));
assert.ok(catalog.length > 0);
assert.equal(new Set(catalog.map(item=>item.id)).size,catalog.length);
assert.equal(new Set(catalog.map(item=>item.route)).size,catalog.length);
for (const item of catalog) {
  assert.ok(existsSync(join('dist',item.route,'index.html')),item.route);
}
for (const route of ['favorites','compare']) assert.match(read(route+'/index.html'),/noindex, follow/);
const sitemap = read('sitemap.xml');
assert.ok(sitemap.includes('/about/'));
assert.ok(sitemap.includes('/calendar/'));
assert.ok(!sitemap.includes('/favorites/'));
assert.ok(!sitemap.includes('/compare/'));
const main = read('index.html');
for (const needle of ['selection-sum','selection-tag','results-sort','data-favorite','data-compare']) assert.ok(main.includes(needle),needle);
assert.ok(!main.includes('name="sum"'));
assert.equal((main.match(/id="results-sort"/g) ?? []).length,1);
assert.doesNotMatch(main,/id="selection-sort"|программ по ИТ и инженерии в|Условия 2026 года<\/span>/);
assert.doesNotMatch(read('about/index.html'),/пример подбора|без регистрации|бесплатный сервис|последнее обновление каталога/i);
assert.doesNotMatch(main,/program-preview|Добавить баллы/);
assert.doesNotMatch(read('compare/index.html'),/Сравнивай баллы с одинаковым составом|Стоимость за два семестра отмечена отдельно/);
assert.doesNotMatch(read('articles/index.html'),/Выбор профессии, ЕГЭ и поступление/);
assert.ok(main.includes('id="catalog-rest"'));
assert.ok(read('favorites/index.html').includes('id="favorites-cards"'));
const itmo=read('vuz/itmo/01-03-02-prikladnaya-matematika-i-informatika/index.html');
assert.doesNotMatch(itmo,/minimum-details|selection-sum/);
await import('../scripts/check-enrichment.mjs');
assert.match(read('about/index.html'),/start-selection/);
assert.match(read('calendar/index.html'),/27 июля/);
console.log('MVP built routes, sitemap and static UI: OK, programs:',catalog.length);

const cards = [...main.matchAll(/<article\b[^>]*\bdata-program-route="([^"]+)"[^>]*>/g)]
  .map(([mark,route])=>[mark,mark.match(/data-topics="([^"]*)"/)?.[1] ?? '',route]);
const missing = cards.filter(([,tags])=>!tags).map(([,,route])=>catalog.find(entry=>entry.route===route)?.rows[0].split(' · ').at(-1));
console.log('Coverage: unclassified codes',JSON.stringify([...new Set(missing)]));
const decode = data => JSON.parse(data.replaceAll(/&(?:quot|#34);/g,'"'));
const comparable = cards.filter(([mark]) => {
  const metrics = decode(mark.match(/data-metrics="([^"]+)"/)[1]);
  const choices = decode(mark.match(/data-program="([^"]+)"/)[1]);
  return metrics.some(m => m.score != null && m.dvi === false && m.includesDvi === false &&
    m.includesId !== null && m.scale === (m.includesId ? 310 : 300) &&
    choices.some(choice=>choice.basis === m.basis && choice.combos.some(set=>set.length === 3)));
});
console.log('Coverage: comparable three-exam programs',comparable.length);
assert.equal(cards.length, catalog.length);
const counts = new Map();
for (const [, tags] of cards) {
  for (const tag of tags.split(' ').filter(Boolean)) counts.set(tag,(counts.get(tag) ?? 0)+1);
}
console.log('Tags:',JSON.stringify(Object.fromEntries(counts)), 'untagged:',cards.filter(([,tags])=>!tags).length,
  'indexable:',sitemap.match(/<loc>[^<]+\/tags\//g)?.length);
console.log('Cities:',[...new Set(cards.map(([mark])=>mark.match(/data-city="([^"]+)"/)?.[1]))].join(', '));
const prices = JSON.parse(readFileSync('src/data/susu-prices-2026.json','utf8')).prices;
for (const [id, patch] of Object.entries(prices)) {
  const entry = catalog.find(item => item.id === id);
  assert.ok(entry?.rows.some(row=>row.replace(/\s/g,'').includes(String(patch.value))),id);
}
console.log('Verified rendered price overrides:',Object.keys(prices).length);

assert.deepEqual(missing, [], 'New program codes need topic review');
execFileSync(process.platform === 'win32' ? 'python' : 'python3',['tests/seo.py','dist'],{stdio:'inherit'});

const articles = existsSync('src/articles') ? readdirSync('src/articles').filter(file=>file.endsWith('.md')) : [];
for(const file of articles){
  const route='/articles/'+file.slice(0,-3)+'/';
  assert.ok(sitemap.includes(route+'</loc>'),route);
  const html=read(route+'index.html');
  assert.match(html,/data-article-page/);
  assert.doesNotMatch(html,/Исходные статьи:|Варианты заголовка:|Идеи для обложки:|Целевой запрос:|facts-\d+\.md|\|---\|/i);
}
if(process.env.GITHUB_STEP_SUMMARY){
  const mode=process.env.PUBLIC_METRIKA_ENABLED==='true' ? 'после согласия' : 'выключена';
  appendFileSync(process.env.GITHUB_STEP_SUMMARY,[
    '## Состав проверенной сборки','',
    '| Показатель | Значение |','| --- | --- |',
    '| Программы | '+catalog.length+' |',
    '| Сопоставимы по трём ЕГЭ | '+comparable.length+' |',
    '| Темы | '+counts.size+' |',
    '| Статьи | '+articles.length+' |',
    '| Адреса в sitemap | '+(sitemap.match(/<loc>/g) ?? []).length+' |',
    '| Метрика в сборке | '+mode+' |','',
    'Сборка и SEO проверены. Итог браузерных тестов и статус публикации смотри в отдельных шагах запуска.','',
  ].join('\n'));
}

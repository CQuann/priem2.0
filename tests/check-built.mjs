import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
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
for (const needle of ['selection-sum','selection-tag','selection-sort','data-favorite','data-compare']) assert.ok(main.includes(needle),needle);
assert.ok(!main.includes('name="sum"'));
assert.match(read('about/index.html'),/start-selection/);
assert.match(read('calendar/index.html'),/27 июля/);
console.log('MVP built routes, sitemap and static UI: OK, programs:',catalog.length);

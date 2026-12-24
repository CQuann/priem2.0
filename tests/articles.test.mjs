import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareArticles, minutes, listPath } from '../src/data/articles.ts';

const sample = {slug:'test',title:'Пример',author:'Автор',category:'ЕГЭ',subtitle:'Описание',
  publishedAt:'2026-01-15',headings:[{slug:'section',text:'Раздел'}],body:'Текст'};
test('order by publication, stable slug and pagination',()=>{
  const latest={...sample,slug:'second',publishedAt:'2026-12-01'};
  assert.deepEqual(prepareArticles([sample, latest]),[latest,sample]);
  assert.equal(minutes(sample),1);
  assert.equal(listPath(1),'/articles/');
  assert.equal(listPath(2),'/articles/page/2/');
});
test('reject invalid article routes, dates, assets, sources and empty bodies',()=>{
  assert.throws(()=>prepareArticles([sample,sample]));
  for (const patch of [{slug:'../x'},{slug:'page'},{updatedAt:'2025-01-15'}, {publishedAt:'2026-02-29'},
    {image:{src:'https://example.org/a.png',width:1,height:1,alt:'a'}},
    {sources:[{href:'javascript:void(0)',name:'x'}]},{headings:[]},{body:' '},{body:'<script>test</script>'},{body:'**Целевой запрос:** тест'},{priority:-1},{subtitle:''}])
    assert.throws(()=>prepareArticles([{...sample,...patch}]));
});

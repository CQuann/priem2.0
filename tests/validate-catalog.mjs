import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const catalog = JSON.parse(readFileSync(new URL('../src/data/catalog.json',import.meta.url),'utf8'));
const extra = JSON.parse(readFileSync(new URL('../src/data/enrichment.json',import.meta.url),'utf8'));
const verified = fact => fact && ['verified','derived'].includes(fact.status) && fact.value !== null;
const maps = {};
for (const key of ['subjects','topics','cities','universities','campuses','programs','admission_options','competitions','sources']) {
  const values = catalog[key];
  assert.ok(Array.isArray(values),key);
  assert.ok(values.every(x=>typeof x.id==='string'&&x.id),key+' missing ID');
  maps[key]=new Map(values.map(x=>[x.id,x]));
  assert.equal(maps[key].size,values.length,key+' duplicated ID');
}
const routes = new Set();
const has=(kind,id,where)=>assert.ok(maps[kind].has(id),where+': missing '+kind+' '+id);
for (const item of catalog.campuses) {
  has('cities',item.city_id,item.id);
  has('universities',item.university_id,item.id);
}
for (const item of catalog.programs) {
  has('campuses',item.campus_id,item.id);
  for (const id of item.topic_ids??[]) has('topics',id,item.id);
  for (const id of item.similar_option_ids??[]) has('admission_options',id,item.id);
}
for(const option of catalog.admission_options){
  assert.match(option.route,/^\/vuz\/[^/?#]+\/[^/?#]+\/$/,option.id);
  assert.ok(!routes.has(option.route),'Duplicate route '+option.route);
  routes.add(option.route);
  has('cities',option.city_id,option.id); has('universities',option.university_id,option.id);
  assert.ok(option.program_ids.length&&option.competition_ids.length,option.id+' missing links');
  for(const id of option.program_ids)has('programs',id,option.id);
  for(const id of option.competition_ids)has('competitions',id,option.id);
}
let facts=0;
function visit(value,path){
  if(!value||typeof value!=='object')return;
  if(!Array.isArray(value)&&typeof value.status==='string'&&'value'in value){
    facts++;
    if(['verified','derived'].includes(value.status)){
      assert.notEqual(value.value,null,path+' null verified');
      assert.ok(Array.isArray(value.source_ids)&&value.source_ids.length,path+' missing source');
    }
    for(const id of value.source_ids??[])has('sources',id,path);
  }
  for(const [key,child]of Object.entries(value))visit(child,path+'.'+key);
}
visit(catalog,'catalog');
for(const comp of catalog.competitions){
  has('campuses',comp.campus_id,comp.id);
  for(const combo of comp.requirements?.exam_combinations?.value??[])for(const id of combo)has('subjects',id,comp.id);
  if(verified(comp.requirements?.min_scores))for(const [id,n] of Object.entries(comp.requirements.min_scores.value)){
    has('subjects',id,comp.id);assert.ok(Number.isFinite(n)&&n>=0,comp.id+' invalid minimum '+id);
    if(id!=='dvi')assert.ok(n<=100,comp.id+' EGE minimum >100');
  }
  for(const fact of Object.values(comp.places??{}))if(verified(fact)&&typeof fact.value==='number')assert.ok(Number.isInteger(fact.value)&&fact.value>=0,comp.id+' invalid places');
  const score=comp.results?.pass_score;
  if(verified(score)){assert.ok(Number.isFinite(score.value)&&score.value>=0,comp.id+' invalid score');if(score.scale_max!=null)assert.ok(score.value<=score.scale_max,comp.id+' score exceeds scale');}
  const price=comp.cost?.price;if(verified(price))assert.ok(Number.isFinite(price.value)&&price.value>=0,comp.id+' invalid cost');
}
const {prices, source} = JSON.parse(readFileSync(new URL('../src/data/susu-prices-2026.json',import.meta.url),'utf8'));
assert.equal(new URL(source.url).hostname, 'abit.susu.ru');
for (const [optionId, patch] of Object.entries(prices)) {
  const option = maps.admission_options.get(optionId);
  const competition = maps.competitions.get(patch.competition_id);
  assert.ok(option?.readiness.publishable && option.competition_ids.includes(competition?.id),optionId);
  assert.ok(competition.year === 2026 && competition.basis === 'paid',optionId);
  assert.ok(Number.isInteger(patch.value) && patch.value > 0 && patch.evidence.trim(),optionId);
}
const coverage={};
for(const option of catalog.admission_options.filter(o=>o.readiness.publishable)){
  const city=maps.cities.get(option.city_id).name;
  const row=coverage[city]??={programs:0,budget:0,budgetScore:0,paid:0,price:0,housing:0};
  row.programs++;
  const comps=option.competition_ids.map(id=>maps.competitions.get(id));
  const budget=option.has_budget_2026===false?null:comps.find(c=>c.year===2026&&c.basis==='budget');
  const paid=comps.find(c=>c.year===2026&&c.basis==='paid'&&c.places?.planned?.value!==0);
  if(budget){row.budget++;if(verified(budget.results?.pass_score))row.budgetScore++;}
  if(paid){row.paid++;if(verified(paid.cost?.price) || prices[option.id]?.competition_id === paid.id)row.price++;}
  const campus = maps.campuses.get(maps.programs.get(option.program_ids[0]).campus_id);
  if(verified(extra.campuses[campus.id]?.dormitory) || verified(campus?.dormitory))row.housing++;
}
console.table(coverage);
console.log('Catalog structural checks OK; facts:',facts,'published:',Object.values(coverage).reduce((n,r)=>n+r.programs,0));

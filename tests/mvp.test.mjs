import test from 'node:test';
import assert from 'node:assert/strict';
import { compareHistoricalScore, scoreDviFlag } from '../src/data/search-scores.ts';
import { normalizeRoutes, compareLimit } from '../src/data/saved-programs.ts';
import { matchChoice, matchesSearch, searchTerms, universitySearchAliases } from '../src/data/selection.ts';
const base = { basis:'budget',score:250,scale:310,includesId:true,dvi:false,includesDvi:false,seats:50,price:null };
test('score compares exactly like-for-like: EGE plus eligible achievements', () => {
  assert.equal(compareHistoricalScore(base,3,245,8),3);
  assert.equal(compareHistoricalScore({...base,scale:300,includesId:false},3,245,8),-5);
  assert.equal(compareHistoricalScore({...base,score:253},3,245,8),0);
});
test('unknown, incompatible or invalid scores do not produce a comparison', () => {
  for (const patch of [{score:null},{scale:null},{scale:400},{includesId:null},{includesDvi:null},{includesDvi:true},{dvi:true},{dvi:null}]) assert.equal(compareHistoricalScore({...base,...patch},3,245,8),null);
  for (const [exams,sum,id] of [[4,245,8],[2,245,8],[3,301,0],[3,245,11],[3,2.1,0],[3,NaN,0]]) assert.equal(compareHistoricalScore(base,exams,sum,id),null);
});
test('saved routes are unique, limited, and cannot be external URLs', () => {
  const routes = Array.from({length:30},(_,i)=>'/vuz/uni/program-'+i+'/');
  assert.equal(compareLimit,25);
  assert.deepEqual(normalizeRoutes([...routes,...routes,'https://evil.test','/vuz/uni/',''], 'compare'),routes.slice(0,25));
  assert.deepEqual(normalizeRoutes([...routes,...routes], 'favorite'),routes);
  assert.deepEqual(normalizeRoutes({}, 'favorite'),[]);
});
test('matching preserves incomplete and exact alternatives', () => {
  const choice = {basis:'budget',dvi:false,combos:[['rus','math','inf']]};
  assert.equal(matchChoice(choice,new Set(['rus','math']),'').kind,'incomplete');
  assert.equal(matchChoice(choice,new Set(['rus','math','inf']),'').kind,'exact');
  assert.equal(matchChoice(choice,new Set(['rus','math','inf']),'paid'),null);
});

 test('irrelevant profiles are not matched only by mandatory Russian',()=>{
 const choice={basis:'budget',dvi:false,combos:[['rus','math','inf']]};
 assert.equal(matchChoice(choice,new Set(['rus','lit','hist']),''),null);
 assert.equal(matchChoice(choice,new Set(['rus','math','inf','phys']),'').kind,'exact');
 });
 test('university aliases and incomplete codes',()=>{
 assert.ok(matchesSearch(universitySearchAliases('bmstu'),searchTerms('бауманка'),'09.03.04'));
 assert.ok(matchesSearch(universitySearchAliases('itmo'),searchTerms('itmo 0903'),'09.03.04'));
 assert.ok(!matchesSearch('итмо',searchTerms('0103'),'09.03.04'));
 });

test('derive absence of DVI only from consistent three-exam requirements',()=>{
  const sets=[['math','rus','inf'],['math','rus','phys']];
  assert.equal(scoreDviFlag(null,false,sets,310,true),false);
  assert.equal(scoreDviFlag(true,false,sets,310,true),true);
  for (const [required,combos,scale,id] of [
    [null,sets,310,true],[true,sets,310,true],[false,[],310,true],[false,sets,300,true],
    [false,sets,310,null],[false,[...sets,['rus','math']],310,true],[false,[['rus','inf','dvi']],310,true],
  ]) assert.equal(scoreDviFlag(null,required,combos,scale,id),null);
});

test('department numbers can be found without changing code search', () => {
  const text = 'маи кафедра № 304';
  assert(matchesSearch(text,searchTerms('кафедра 304'),'09.03.01'));
  assert(!matchesSearch(text,searchTerms('304'),'09.03.01'));
  assert(!matchesSearch(text,searchTerms('кафедра 30'),'09.03.01'));
});

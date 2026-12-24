import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = file => readFileSync(file, 'utf8');
const catalog = JSON.parse(read('src/data/catalog.json'));
const comparison = JSON.parse(read('dist/compare.json'));
const options = catalog.admission_options.filter(option => option.readiness.publishable);
const extra = JSON.parse(read('src/data/enrichment.json'));
const sources = new Map([...catalog.sources, ...extra.sources].map(source => [source.id, source]));
const rows = new Map(comparison.map(item => [item.route, item.rows]));
const programs = new Map(catalog.programs.map(record => [record.id, record]));
const campuses = new Map(catalog.campuses.map(record => [record.id, record]));

assert.equal(sources.size, catalog.sources.length + extra.sources.length);
assert.equal(rows.size, comparison.length);
assert.equal(rows.size, options.length);

function checkFact(fact, id) {
  if (!fact) return false;
  for (const key of fact.source_ids) assert(sources.has(key), id + ' → ' + key);
  if (!['verified', 'derived'].includes(fact.status)) {
    assert.equal(fact.value, null, id);
    return false;
  }
  assert(fact.source_ids.length && fact.evidence?.trim() && fact.value, id);
  for (const key of fact.source_ids) {
    const url = new URL(sources.get(key).url);
    assert(['https:', 'http:'].includes(url.protocol) && !url.username && !url.password, key);
  }
  return true;
}

for (const id of Object.keys(extra.programs)) assert(programs.has(id), id);
for (const id of Object.keys(extra.campuses)) assert(campuses.has(id), id);
for (const option of options) {
  const { route, id } = option;
  const base = programs.get(option.program_ids[0]);
  const program = { ...base, ...extra.programs[base.id] };
  const campus = { ...campuses.get(program.campus_id), ...extra.campuses[program.campus_id] };
  const html = read(join('dist', route, 'index.html'));
  // The consent-gated analytics script references picker selectors on every page.
  const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  assert.doesNotMatch(markup, /minimum-details|selection-sum/, route);
  const row = rows.get(route);
  assert.equal(row.length, 13, route);
  const hasUnits = checkFact(program.departments, id);
  assert.equal(!html.includes('Подразделение программы пока не подтверждено.'), hasUnits, route);
  if (hasUnits) {
    assert(program.departments.value.length, route);
    for (const unit of program.departments.value) assert(row[9].includes(unit.name), route);
  } else assert.equal(row[9], 'Уточни в вузе', route);
  const hasTraining = checkFact(campus.military_training, campus.id);
  assert.equal(html.includes('О военной подготовке'), hasTraining, route);
  if (campus.military_training?.value?.availability === 'partner_access') {
    assert(row[11].includes(campus.military_training.value.name), route);
  }
  if (campus.dormitory?.status === 'verified') {
    assert((extra.campuses[campus.id]?.dormitory ? checkFact(campus.dormitory, id) : campus.dormitory.source_ids.length > 0) && row[10] !== 'Уточни в вузе', route);
  }
  for (const [key, fact] of Object.entries(option.min_scores_by_competition ?? {})) {
    assert(option.competition_ids.includes(key) && checkFact(fact, id), key);
  }
}

for (const [slug, threshold] of [['prikladnaya-matematika-i-informatika', 75], ['ai360-ml-native', 60]]) {
  const score = rows.get('/vuz/itmo/01-03-02-' + slug + '/')[12];
  assert(score.includes('Математика (профиль): ' + threshold) && score.includes('Информатика: ' + threshold), score);
}
console.log('Проверены карточки программ и сравнение — ' + options.length + '. Проверены отдельные минимумы ИТМО.');

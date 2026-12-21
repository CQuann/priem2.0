import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = file => readFileSync(file, 'utf8');
const catalog = JSON.parse(read('src/data/catalog.json'));
const comparison = JSON.parse(read('dist/compare.json'));
const options = catalog.admission_options.filter(option => option.readiness.publishable);
const sources = new Map(catalog.sources.map(source => [source.id, source]));
const rows = new Map(comparison.map(item => [item.route, item.rows]));
const programs = new Map(catalog.programs.map(record => [record.id, record]));
const campuses = new Map(catalog.campuses.map(record => [record.id, record]));

assert.equal(sources.size, catalog.sources.length);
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

for (const option of options) {
  const { route, id } = option;
  const program = programs.get(option.program_ids[0]);
  const campus = campuses.get(program.campus_id);
  const html = read(join('dist', route, 'index.html'));
  const row = rows.get(route);
  assert.equal(row.length, 11, route);
  const hasUnits = checkFact(program.departments, id);
  assert.equal(html.includes('class="departments panel"'), hasUnits, route);
  if (hasUnits) {
    assert(program.departments.value.length, route);
    for (const unit of program.departments.value) assert(row[8].includes(unit.name), route);
  } else assert.equal(row[8], 'Уточни в вузе', route);
  const hasTraining = checkFact(campus.military_training, campus.id);
  assert.equal(html.includes('О военной подготовке'), hasTraining, route);
  if (campus.military_training?.value?.availability === 'partner_access') {
    assert(row[10].includes(campus.military_training.value.name), route);
  }
  if (campus.dormitory?.status === 'verified') {
    assert(html.includes('class="housing"') && row[9] !== 'Уточни в вузе', route);
  }
  for (const [key, fact] of Object.entries(option.min_scores_by_competition ?? {})) {
    assert(option.competition_ids.includes(key) && checkFact(fact, id), key);
  }
}

for (const [slug, threshold] of [['prikladnaya-matematika-i-informatika', 75], ['ai360-ml-native', 60]]) {
  const page = read('dist/vuz/itmo/01-03-02-' + slug + '/index.html');
  const scores = [...page.matchAll(/<td[^>]*>(\d+)<\/td>/g)].slice(0, 3).map(match => Number(match[1]));
  assert.deepEqual(scores, [threshold, 60, threshold], slug);
}
console.log('Проверены карточки программ и сравнение — ' + options.length + '. Проверены отдельные минимумы ИТМО.');

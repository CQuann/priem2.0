import { basisNames, confirmed, copy, number, priceText, programs, referenceYear, scopeLabel, scoreScale, scoreText, subjectName } from '../data/catalog';
import { campusInfo, programEnrichment, enrichmentValue } from '../data/enrichment';
import { scoreDviFlag } from '../data/search-scores';
import { examPreview } from '../data/selection';

const years = new Intl.NumberFormat('ru', { style: 'unit', unit: 'year', unitDisplay: 'long' });

function entry(program: typeof programs[number]) {
  const { admissions, record } = program;
  const budget = admissions.find(item => item.basis === 'budget');
  const paid = admissions.find(item => item.basis === 'paid');
  const seats = confirmed(budget?.places);
  const score = confirmed(budget?.score);
  const { highlights, dormitory, housingYear, trainingLabel } = campusInfo(program.campus);
  const departments = programEnrichment(record.id)?.departments;
  const units = enrichmentValue(departments);
  const minima = admissions.map(item => {
    const values = confirmed(item.current.requirements?.min_scores);
    if (!values) return 'Уточни в вузе';
    return Object.entries(values).sort(([a],[b]) => a.localeCompare(b))
      .map(([id,value]) => subjectName(id) + ': ' + value).join(' · ') || 'Уточни в вузе';
  });
  const duration = copy(record.duration_years);
  const exams = admissions.map(item => {
    const rows = examPreview([{ basis: item.basis, dvi: item.dvi?.required ?? null, combos: item.combinations ?? [] }]);
    const sets = rows.map(row => row.subjects.map(subjectName).join(row.alternative ? ' или ' : ' + '));
    const subjects = rows.some(row => row.alternative) ? sets[0] + ' + (' + sets[1] + ')' : sets.join(' / ');
    return (subjects || 'Уточни в вузе') + (!item.dvi ? ' · ДВИ уточняется' : item.dvi.required ? ' + ДВИ' : '');
  });
  const scoreFact = budget?.score;
  const includesDvi = scoreDviFlag(scoreFact?.includes_dvi, budget?.dvi?.required ?? null, budget?.combinations,
    scoreScale(scoreFact), scoreFact?.includes_id ?? null);
  const scoreComposition = !budget || score === null ? '—' : [includesDvi === true ? 'С ДВИ' : includesDvi === false ? 'Без ДВИ' : budget.dvi?.required === true ? 'ДВИ требуется; состав балла не подтверждён' : 'Учёт ДВИ не подтверждён', scoreFact?.includes_id === true ? 'с достижениями' : scoreFact?.includes_id === false ? 'без достижений' : 'учёт достижений не подтверждён', scoreScale(scoreFact) ? 'максимум ' + scoreScale(scoreFact) : 'шкала не подтверждена'].join(' · ');
  const price = confirmed(paid?.price);
  const annual = price !== null && paid?.price?.unit === 'RUB/семестр' && paid.price.period ? number.format(price * 2) + ' ₽ / 2 семестра (ориентир)' : priceText(paid?.price) ?? 'Нет данных';
  return {
    id: program.id, route: program.route, university: program.university.short_name, name: program.name,
    rows: [
      program.city + ' · ' + program.code,
      program.level + (duration ? ' · ' + years.format(duration) : ''),
      admissions.map(item => basisNames[item.basis]).join(' · '),
      exams.every(exam => exam === exams[0]) ? exams[0] : exams.map((exam,i) => basisNames[admissions[i].basis] + ' — ' + exam).join('\n'),
      !budget ? '—' : score === null ? 'Нет данных' : scoreText(score, scoreScale(budget?.score)),
      scoreComposition,
      !budget ? '—' : seats === null ? 'Нет данных' : number.format(seats) + (['direction','enlarged_group'].includes(budget.current.scope) ? ' · ' + scopeLabel(budget.current.scope) : ''),
      !paid ? '—' : annual,
      copy(record.disciplines)?.slice(0, 4).join(', ') || 'Уточни в вузе',
      units ? (departments?.year && departments.year < referenceYear ? departments.year + ' г. · ' : '') + units.map(unit => unit.name).join('\n') : 'Уточни в вузе',
      dormitory ? (housingYear ? housingYear + ' г. · ' : '') + (highlights?.join(' ') ?? dormitory) : 'Уточни в вузе',
      trainingLabel,
      minima.every(value => value === minima[0]) ? minima[0] : minima.map((value,i) => basisNames[admissions[i].basis] + ' — ' + value).join('\n'),
    ],
  };
}

export type ComparisonEntry = ReturnType<typeof entry>;

export function GET() {
  return Response.json(programs.map(entry));
}

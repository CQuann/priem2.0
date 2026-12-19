import { basisNames, confirmed, copy, number, priceText, programs, scopeLabel, scoreScale, scoreText, subjectName } from '../data/catalog';
import { scoreDviFlag } from '../data/search-scores';
import { examPreview } from '../data/selection';

const years = new Intl.NumberFormat('ru', { style: 'unit', unit: 'year', unitDisplay: 'long' });

function entry(program: typeof programs[number]) {
  const { admissions, record } = program;
  const budget = admissions.find(item => item.basis === 'budget');
  const paid = admissions.find(item => item.basis === 'paid');
  const seats = confirmed(budget?.places);
  const score = confirmed(budget?.score);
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
    ],
  };
}

export type ComparisonEntry = ReturnType<typeof entry>;

export function GET() {
  return Response.json(programs.map(entry));
}

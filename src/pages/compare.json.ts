import { basisNames, confirmed, copy, number, priceText, programs, scopeLabel, scoreScale, scoreText, subjectName } from '../data/catalog';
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
  return {
    id: program.id, route: program.route, university: program.university.short_name, name: program.name,
    rows: [
      program.city + ' · ' + program.code,
      program.level + (duration ? ' · ' + years.format(duration) : ''),
      admissions.map(item => basisNames[item.basis]).join(' · '),
      exams.every(exam => exam === exams[0]) ? exams[0] : exams.map((exam,i) => basisNames[admissions[i].basis] + ' — ' + exam).join('\n'),
      !budget ? '—' : score === null ? 'Нет данных' : scoreText(score, scoreScale(budget?.score)),
      !budget ? '—' : seats === null ? 'Нет данных' : number.format(seats) + (['direction','enlarged_group'].includes(budget.current.scope) ? ' · ' + scopeLabel(budget.current.scope) : ''),
      !paid ? '—' : priceText(paid.price) ?? 'Нет данных',
      copy(record.disciplines)?.slice(0, 4).join(', ') || 'Уточни в вузе',
    ],
  };
}

export type ComparisonEntry = ReturnType<typeof entry>;

export function GET() {
  return Response.json(programs.map(entry));
}

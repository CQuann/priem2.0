export type Choice = {
  basis: 'budget' | 'paid';
  dvi: boolean | null;
  combos: string[][];
};

const subjectOrder = ['math', 'rus', 'inf', 'phys', 'chem', 'soc', 'lang', 'hist', 'lit', 'bio', 'geo'];

export function compareSubjects(a: string, b: string) {
  const rank = (id: string) => subjectOrder.includes(id) ? subjectOrder.indexOf(id) : subjectOrder.length;
  return rank(a) - rank(b) || a.localeCompare(b);
}

export function subjectComparator(combos: string[][]) {
  const common = new Set(combos[0]?.filter(id => combos.every(combo => combo.includes(id))));
  return (a: string, b: string) => Number(common.has(b)) - Number(common.has(a)) || compareSubjects(a, b);
}

export function examCombinations(combos: string[][]) {
  const combinations = new Map<string, string[]>();
  const compare = subjectComparator(combos);
  for (const combo of combos) {
    if (!combo.length) continue;
    const required = [...new Set(combo)].sort(compare);
    combinations.set(required.join(','), required);
  }
  return [...combinations.values()].sort((a, b) => {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      if (a[i] !== b[i]) return compareSubjects(a[i], b[i]);
    }
    return a.length - b.length;
  });
}

export type ExamRow = { label: string; subjects: string[]; alternative: boolean };

export function examPreview(choices: Choice[]): ExamRow[] {
  const budget = choices.find(choice => choice.basis === 'budget')?.combos ?? [];
  const paid = choices.find(choice => choice.basis === 'paid')?.combos ?? [];
  if (budget.length && paid.length && JSON.stringify(budget) !== JSON.stringify(paid)) {
    return [...examRows(budget, 'Бюджет'), ...examRows(paid, 'Платное')];
  }
  return examRows(budget.length ? budget : paid, '');
}

function examRows(combos: string[][], basis: string): ExamRow[] {
  if (!combos.length) return [];
  const [first, ...others] = combos;
  const label = (name: string) => basis ? basis + ' · ' + name : name;
  const common = first.filter(id => others.every(combo => combo.includes(id)));
  if (others.length && common.length && combos.every(combo => combo.length === common.length + 1)) {
    return [
      { label: label('Обязательно'), subjects: common, alternative: false },
      { label: label('Один на выбор'), subjects: combos.map(combo => combo.find(id => !common.includes(id))!), alternative: true },
    ];
  }
  return combos.map((subjects, i) => ({ label: label(others.length ? 'Набор ' + (i + 1) : 'Предметы ЕГЭ'), subjects, alternative: false }));
}

export type SubjectMatch = {
  kind: 'exact' | 'incomplete' | 'alternative';
  required: string[];
  missing: string[];
  anotherMissing?: string[];
  unused: number;
};

const priority = { exact: 0, incomplete: 1, alternative: 2 };

export function compareMatches(a: SubjectMatch, b: SubjectMatch) {
  return priority[a.kind] - priority[b.kind] || a.unused - b.unused || a.missing.length - b.missing.length;
}

export function matchChoice(choice: Choice, chosen: Set<string>, basis: string) {
  if (basis && basis !== choice.basis) return null;
  if (chosen.size === 0) return { kind: 'exact', required: choice.combos[0] ?? [], missing: [], unused: 0 } satisfies SubjectMatch;
  if (choice.dvi === null) return null;

  const matches = choice.combos.flatMap((combo): SubjectMatch[] => {
    const required = new Set(combo);
    if (!required.size) return [];
    const missing = [...required].filter(subject => !chosen.has(subject));
    if (!missing.length) return [{ kind: 'exact', required: [...required], missing, unused: 0 }];

    const unused = [...chosen].filter(subject => !required.has(subject)).length;
    // Russian is mandatory in this catalog; it is not evidence of a matching profile.
    if (![...chosen].some(subject => subject !== 'rus' && required.has(subject))) return [];
    return [{ kind: unused ? 'alternative' : 'incomplete', required: [...required], missing, unused }];
  });
  const [best, ...rest] = matches.sort(compareMatches);
  if (!best) return null;
  const alternative = rest.find(match => compareMatches(best, match) === 0
    && match.missing.some(subject => !best.missing.includes(subject)));
  return alternative ? { ...best, anotherMissing: alternative.missing } : best;
}

export function searchTerms(value: string) {
  return value.toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/(\d{2})[ -]?(\d{2})[ -]?(\d{2})\b/g, '$1.$2.$3').trim().split(/\s+/).filter(Boolean);
}

export function universitySearchAliases(slug: string): string {
  const aliases: Record<string,string> = { itmo:'итмо itmo', bmstu:'бауманка бауманский бауман bmstu mgtu', msu:'мгу msu мгy ломоносов', hse:'вышка hse вшэ', 'hse-spb':'вышка hse вшэ', 'hse-perm':'вышка hse вшэ', mirea:'мирэа mirea рту', mipt:'физтех mipt мфти', spbstu:'политех политехнический spbstu', mephi:'мифи mephi', mai:'маи mai', miet:'миэт miet', misis:'мисис misis', innopolis:'иннополис innopolis', urfu:'урфу urfu', kpfu:'кфу kfu', nsu:'нгу nsu', nstu:'нгту nstu', susu:'юургу susu', tpu:'тпу tpu', tsu:'тгу tsu' };
  return slug.replaceAll('-', ' ') + ' ' + (aliases[slug] ?? '');
}
export function matchesSearch(text: string, terms: string[], code: string): boolean {
  const digits = code.replaceAll('.', '');
  const byDepartment = terms.some(term => term.startsWith('кафедр') || term.startsWith('институт') || term === '№');
  return terms.every(term => /^\d{2,6}$/.test(term) ? digits.startsWith(term) || (byDepartment && text.split(/\D+/).includes(term)) : term === 'мгу' ? text.split(/[^\p{L}\p{N}]+/u).includes(term) : text.includes(term));
}

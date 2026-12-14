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

export function examPreview(choices: Choice[], subjectName: (id: string) => string) {
  const budget = choices.find(choice => choice.basis === 'budget')?.combos ?? [];
  const paid = choices.find(choice => choice.basis === 'paid')?.combos ?? [];
  if (budget.length && paid.length) {
    const key = (combos: string[][]) => combos.map(combo => combo.join(',')).sort().join('|');
    if (key(budget) !== key(paid)) {
      return 'Бюджет · ' + formatCombinations(budget, subjectName) + ' · Платное · ' + formatCombinations(paid, subjectName);
    }
  }
  return formatCombinations(budget.length ? budget : paid, subjectName);
}

function formatCombinations(combos: string[][], subjectName: (id: string) => string) {
  if (!combos.length) return '';
  const [first, ...others] = combos;
  const names = (ids: string[]) => ids.map(subjectName).join(' + ');
  if (!others.length) return 'ЕГЭ · ' + names(first);
  const common = first.filter(id => others.every(combo => combo.includes(id)));
  if (common.length > 0 && combos.every(combo => combo.length === common.length + 1)) {
    const alternatives = combos.map(combo => subjectName(combo.find(id => !common.includes(id))!));
    return 'ЕГЭ · ' + names(common) + ' + (' + alternatives.join(' или ') + ')';
  }
  return 'Наборы ЕГЭ · ' + combos.map(names).join(' / ');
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
    if (unused === chosen.size) return [];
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

export type Choice = {
  basis: 'budget' | 'paid';
  dvi: boolean | null;
  combos: string[][];
};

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
  return value.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim().split(/\s+/).filter(Boolean);
}

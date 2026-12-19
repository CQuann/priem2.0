export type SearchScore = { basis: 'budget' | 'paid'; score: number | null; scale: number | null; includesId: boolean | null; dvi: boolean | null; includesDvi: boolean | null; seats: number | null; price: number | null };

// When the historical flag is missing, require a verified three-EGE contest
// with no extra examination and an explicit, consistent achievement scale.
export function scoreDviFlag(flag: boolean | null | undefined, required: boolean | null,
  combinations: string[][] | null | undefined, scale: number | null, achievements: boolean | null) {
  if (flag != null) return flag;
  if (required !== false || !combinations?.length || achievements == null) return null;
  if (!combinations.every(combo => combo.length === 3 && new Set(combo).size === 3 && !combo.includes('dvi'))) return null;
  return scale === (achievements ? 310 : 300) ? false : null;
}

export function compareHistoricalScore(row: SearchScore | undefined, exams: number, sum: number, achievements: number): number | null {
  if (!row || row.score === null || exams !== 3 || row.dvi !== false || row.includesDvi !== false || row.includesId === null) return null;
  if (row.scale !== (row.includesId ? 310 : 300)) return null;
  if (!Number.isInteger(sum) || sum < 0 || sum > 300 || !Number.isInteger(achievements) || achievements < 0 || achievements > 10) return null;
  return sum + (row.includesId ? achievements : 0) - row.score;
}

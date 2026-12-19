export type SearchScore = { basis: 'budget' | 'paid'; score: number | null; scale: number | null; includesId: boolean | null; dvi: boolean | null; includesDvi: boolean | null; seats: number | null; price: number | null };
export function compareHistoricalScore(row: SearchScore | undefined, exams: number, sum: number, achievements: number): number | null {
  if (!row || row.score === null || exams !== 3 || row.dvi !== false || row.includesDvi !== false || row.includesId === null) return null;
  if (row.scale !== (row.includesId ? 310 : 300)) return null;
  if (!Number.isInteger(sum) || sum < 0 || sum > 300 || !Number.isInteger(achievements) || achievements < 0 || achievements > 10) return null;
  return sum + (row.includesId ? achievements : 0) - row.score;
}

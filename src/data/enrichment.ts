import raw from './enrichment.json';
import { publicUrl, type Fact } from './catalog';
type Enriched<T> = Fact<T> & { year?: number | null };
type Military = { availability: 'available' | 'partner_access' | 'unavailable'; name: string | null; summary: string; url: string | null };
type Department = { kind: 'graduating' | 'base' | 'institute' | 'department'; name: string; url: string | null };
type Data = { campuses: Record<string,{ military_training?: Enriched<Military>; dormitory?: Enriched<string> }>; programs: Record<string,{ departments?: Enriched<Department[]> }>; sources: { id: string; url: string; title: string; publisher: string }[] };
const data = raw as unknown as Data;
const sources = new Map(data.sources.map(source => [source.id, source]));
export const campusEnrichment = (id?: string) => id ? data.campuses[id] : undefined;
export const programEnrichment = (id: string) => data.programs[id];
export function enrichmentValue<T>(fact?: Enriched<T>) {
  return fact?.status === 'verified' && fact.value !== null && fact.source_ids?.length > 0 && fact.source_ids.every(id => sources.has(id)) ? fact.value : null;
}
export function enrichmentSources<T>(fact?: Enriched<T>) {
  return fact?.source_ids?.flatMap(id => {
    const source = sources.get(id);
    const href = publicUrl(source?.url);
    return source && href ? [{ href, name: source.title || source.publisher }] : [];
  }) ?? [];
}

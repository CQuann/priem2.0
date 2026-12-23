import raw from './enrichment.json';
import { catalogSource, confirmed, publicUrl, referenceYear, type Campus, type Fact } from './catalog';
import { housingSummary } from './housing';
type Enriched<T> = Fact<T>;
type Military = { availability: 'available' | 'partner_access' | 'unavailable'; name: string | null; summary: string; url: string | null };
type Department = { kind: 'chair' | 'graduating' | 'base' | 'institute' | 'department'; name: string; url: string | null };
type Data = { campuses: Record<string,{ military_training?: Enriched<Military>; dormitory?: Enriched<string> }>; programs: Record<string,{ departments?: Enriched<Department[]> }>; sources: { id: string; url: string; title: string; publisher: string }[] };
const data = raw as unknown as Data;
const sources = new Map(data.sources.map(source => [source.id, source]));
const findSource = (id: string) => sources.get(id) ?? catalogSource(id);
export const campusEnrichment = (id?: string) => id ? data.campuses[id] : undefined;
export const programEnrichment = (id: string) => data.programs[id];
export function enrichmentValue<T>(fact?: Enriched<T>) {
  return fact?.status === 'verified' && fact.value !== null && fact.source_ids?.length > 0 && fact.source_ids.every(id => publicUrl(findSource(id)?.url)) ? fact.value : null;
}
export function enrichmentSources<T>(fact?: Enriched<T>) {
  return fact?.source_ids?.flatMap(id => {
    const source = findSource(id);
    const href = publicUrl(source?.url);
    return source && href ? [{ href, name: source.title || source.publisher }] : [];
  }) ?? [];
}

export function campusInfo(campus?: Campus) {
  const extra = campusEnrichment(campus?.id);
  const training = enrichmentValue(extra?.military_training);
  const year = extra?.military_training?.year;
  const housing = enrichmentValue(extra?.dormitory);
  const dormitory = housing ?? confirmed(campus?.dormitory);
  const housingYear = housing ? extra?.dormitory?.year : campus?.dormitory?.year;
  const highlights = campus && dormitory ? housingSummary[campus.id] : null;
  let trainingLabel = 'Уточни в вузе';
  if (training?.availability === 'partner_access') {
    trainingLabel = (training.name || 'ВУЦ другого вуза') + (year ? ' · набор ' + year + ' года' : '') + '. Подготовка в другом вузе.';
  } else if (training?.availability === 'available') {
    trainingLabel = year && year < referenceYear
      ? 'Центр указан в документах ' + year + ' года. Уточни текущий набор.'
      : 'В вузе есть ВУЦ. Уточни условия отбора для своей программы.';
  } else if (training?.availability === 'unavailable') {
    trainingLabel = 'В этом кампусе нет ВУЦ';
  }
  return { extra, training, trainingLabel, housing, dormitory, housingYear, highlights };
}

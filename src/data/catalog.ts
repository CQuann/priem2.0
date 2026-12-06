import catalogData from './catalog.json';
import landingData from './landing-pages.json';

export type Fact<T> = {
  value: T | null;
  status: string;
  source_ids: string[];
  checked_at?: string;
  special?: string;
  unit?: string;
  period?: string;
  metric?: string;
  scale_max?: number | null;
  includes_id?: boolean | null;
  includes_dvi?: boolean | null;
};

type Exam = { required: boolean; name?: string; min?: number; max?: number };
type Requirements = { exam_combinations?: Fact<string[][]>; min_scores?: Fact<Record<string, number>>; dvi?: Fact<Exam> };
export type Basis = 'budget' | 'paid';
type Competition = {
  id: string;
  year: number;
  basis: Basis;
  scope: string;
  requirements?: Requirements;
  results?: { pass_score?: Fact<number> };
  places?: { kcp_total?: Fact<number>; open_competition?: Fact<number>; planned?: Fact<number> };
  cost?: { price?: Fact<number> };
};

type RecordOfProgram = {
  id: string;
  campus_id: string;
  direction_code: string;
  official_name: Fact<string>;
  level: string;
  url: Fact<string>;
  short_description?: Fact<string>;
  long_description?: Fact<string>;
  disciplines?: Fact<string[]>;
  graduate_roles?: Fact<string[]>;
  profile_choice?: Fact<string>;
  duration_years?: Fact<number>;
  similar_option_ids?: string[];
};

type Campus = { id: string; admissions_contacts?: Fact<{ url?: string }>; location_note?: string | null };
type Option = {
  id: string;
  route: string;
  city_id: string;
  university_id: string;
  program_ids: string[];
  competition_ids: string[];
  selection_unit_id: string;
  has_budget_2026?: boolean;
  readiness: { publishable: boolean };
};

export const basisNames: Record<Basis, string> = { budget: 'Бюджет', paid: 'Платное' };
export const referenceYear = 2026;
export const targetYear = catalogData.target_year;
export const checkedAt = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(catalogData.as_of));
export const subjects = catalogData.subjects.filter(subject => subject.id !== 'dvi');
const subjectNames = new Map(subjects.map(subject => [subject.id, subject.name]));
const programsById = new Map((catalogData.programs as RecordOfProgram[]).map(record => [record.id, record]));
const competitionsById = new Map((catalogData.competitions as Competition[]).map(record => [record.id, record]));
const citiesById = new Map(catalogData.cities.map(record => [record.id, record.name]));
const universitiesById = new Map(catalogData.universities.map(record => [record.id, record]));
const campusesById = new Map((catalogData.campuses as Campus[]).map(record => [record.id, record]));
const sourcesById = new Map(catalogData.sources.map(record => [record.id, record]));

export const subjectName = (id: string) => subjectNames.get(id) ?? id;
export const universityPath = (slug: string) => `/vuz/${slug}/`;
export const confirmed = <T>(fact?: Fact<T>) => fact && ['verified', 'derived'].includes(fact.status) ? fact.value : null;
export const copy = <T>(fact?: Fact<T>) => fact?.status === 'editorial' ? fact.value : confirmed(fact);

export function publicUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
      && !/(geekz|gosuslugi|consult|консультац)/i.test(decodeURIComponent(url.href)) ? url.href : null;
  } catch {
    return null;
  }
}

export function sourceLinks(facts: (Fact<unknown> | undefined)[]) {
  const ids = new Set(facts.flatMap(fact => fact?.source_ids ?? []));
  return [...ids].flatMap(id => {
    const source = sourcesById.get(id);
    const href = publicUrl(source?.url);
    return source && href ? [{ href, name: source.title }] : [];
  }).filter((source, index, sources) => sources.findIndex(item => item.href === source.href) === index);
}

function makeProgram(option: Option) {
  const record = programsById.get(option.program_ids[0]);
  const university = universitiesById.get(option.university_id);
  const city = citiesById.get(option.city_id);
  if (!record || !university || !city) throw new Error(`Incomplete catalog record ${option.id}`);

  const competitions = option.competition_ids.map(id => {
    const competition = competitionsById.get(id);
    if (!competition) throw new Error(`Missing competition ${id}`);
    return competition;
  });
  const admissions = (['budget', 'paid'] as const).flatMap(basis => {
    if (basis === 'budget' && option.has_budget_2026 === false) return [];
    const current = competitions.find(competition => competition.basis === basis && competition.year === referenceYear);
    if (!current) return [];
    const places = basis === 'budget' ? current.places?.kcp_total : current.places?.planned;
    if (basis === 'paid' && confirmed(places) === 0) return [];
    const combinations = confirmed(current.requirements?.exam_combinations);
    const dvi = confirmed(current.requirements?.dvi);
    return [{
      basis, current, places, combinations, dvi,
      price: current.cost?.price,
      score: current.results?.pass_score,
      history: competitions.filter(competition => competition.basis === basis && competition.year <= referenceYear)
        .sort((a, b) => b.year - a.year),
    }];
  });
  const campus = campusesById.get(record.campus_id);
  return {
    id: option.id, route: option.route, slug: option.route.split('/').filter(Boolean).at(-1)!,
    unit: option.selection_unit_id, city, university, record, admissions, campus,
    name: confirmed(record.official_name) ?? '', code: record.direction_code,
    level: record.level === 'specialist' ? 'Специалитет' : 'Бакалавриат',
  };
}

export const programs = (catalogData.admission_options as Option[])
  .filter(option => option.readiness.publishable)
  .map(makeProgram)
  .sort((a, b) => a.university.short_name.localeCompare(b.university.short_name, 'ru') || a.name.localeCompare(b.name, 'ru'));

export type Program = typeof programs[number];
export const cities = catalogData.cities.filter(city => programs.some(program => program.city === city.name)).map(city => city.name);
export const universities = [...new Map(programs.map(program => [program.university.id, program.university])).values()];
export const programById = new Map(programs.map(program => [program.id, program]));

type Landing = { route: string; h1: string; title: string; description: string; intro: string; filter: { city: string; subjects?: string[] }; related_routes: string[]; option_ids: string[]; ready_to_publish: boolean };
export const landings = (landingData.pages as Landing[]).filter(page => page.ready_to_publish).map(page => ({
  ...page,
  programs: page.option_ids.flatMap(id => {
    const program = programById.get(id);
    if (!program) return [];
    const subjects = page.filter.subjects;
    return !subjects || program.admissions.some(item => item.dvi?.required === false && item.combinations?.some(combination => combination.every(subject => subjects.includes(subject))))
      ? [program] : [];
  }),
}));

export const unitCount = (items: Program[]) => new Set(items.map(item => item.unit)).size;
export const scopeLabel = (scope: string) => ({ program: 'Конкурс по программе', direction: 'Общий конкурс по направлению', enlarged_group: 'Общий конкурс по группе направлений' })[scope] ?? 'Уровень конкурса уточняется';
export const number = new Intl.NumberFormat('ru-RU');

export function priceText(fact?: Fact<number>) {
  const price = confirmed(fact);
  if (price === null || !fact?.unit || !fact.period) return null;
  const unit = ({ 'RUB/год': '₽ за год', 'RUB/year': '₽ за год', 'RUB/семестр': '₽ за семестр' })[fact.unit];
  return unit ? `${number.format(price)} ${unit}` : null;
}

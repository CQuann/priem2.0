import catalogData from './catalog.json';
import susuPrices from './susu-prices-2026.json';
import landingData from './landing-pages.json';
import { examCombinations, type Choice } from './selection';
import { universityNames, universityTitle } from './university-names';

export type Fact<T> = {
  value: T | null;
  status: string;
  source_ids: string[];
  checked_at?: string;
  year?: number | null;
  special?: string;
  evidence?: string;
  unit?: string;
  period?: string;
  metric?: string;
  scale_max?: number | null;
  includes_id?: boolean | null;
  includes_dvi?: boolean | null;
};

type Exam = { required: boolean; name?: string; min?: number; max?: number; counts_in_total?: boolean };
type Requirements = { exam_combinations?: Fact<string[][]>; min_scores?: Fact<Record<string, number>>; dvi?: Fact<Exam> };
export type Basis = 'budget' | 'paid';
export type PlaceFact = Fact<number> & { level?: string };
type Competition = {
  id: string;
  year: number;
  basis: Basis;
  scope: string;
  cohort: string;
  requirements?: Requirements;
  results?: { pass_score?: Fact<number>; reference_score?: Fact<number> & { label?: string } };
  places?: {
    kcp_total?: PlaceFact;
    open_competition?: PlaceFact;
    planned?: PlaceFact;
    special_quota?: PlaceFact;
    separate_quota?: PlaceFact;
    target_quota?: PlaceFact;
  };
  cost?: { price?: Fact<number> };
};

type RecordOfProgram = {
  id: string;
  campus_id: string;
  direction_code: string;
  official_name: Fact<string>;
  level: string;
  url: Fact<string> & { scope?: 'direction' };
  short_description?: Fact<string>;
  admission_note?: Fact<string>;
  profile_choice?: Fact<string>;
  long_description?: Fact<string>;
  disciplines?: Fact<string[]>;
  graduate_roles?: Fact<string[]>;
  topic_ids?: string[];
  duration_years?: Fact<number>;
  similar_option_ids?: string[];
};

export type Campus = {
  id: string;
  city_id: string;
  admissions_contacts?: Fact<{ url?: string }>;
  individual_achievements?: {
    max_total?: Fact<number>;
    examples?: Fact<{ name: string; points: number | string }[]>;
    document?: Fact<string>;
  };
  dormitory?: Fact<string>;
};
type Option = {
  id: string;
  route: string;
  city_id: string;
  university_id: string;
  program_ids: string[];
  competition_ids: string[];
  min_scores_by_competition?: Record<string, Fact<Record<string, number>>>;
  selection_unit_id: string;
  has_budget_2026?: boolean;
  profile_after_admission?: boolean;
  readiness: { publishable: boolean };
};

export const basisNames: Record<Basis, string> = { budget: 'Бюджет', paid: 'Платное' };
export const referenceYear = 2026;
export const targetYear = catalogData.target_year;
export const catalogAsOf = catalogData.as_of;
export const checkedAt = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(catalogData.as_of));
export const subjects = catalogData.subjects.filter(subject => subject.id !== 'dvi');
const subjectNames = new Map(subjects.map(subject => [subject.id, subject.name]));
const programsById = new Map((catalogData.programs as RecordOfProgram[]).map(record => [record.id, record]));
const competitionsById = new Map((catalogData.competitions as Competition[]).map(record => [record.id, record]));
const citiesById = new Map(catalogData.cities.map(record => [record.id, record.name]));
const universitiesById = new Map(catalogData.universities.map(record => {
  const [short_name, full_name] = universityNames[record.id] ?? [universityTitle(record.short_name), universityTitle(record.full_name)];
  return [record.id, { ...record, short_name, full_name, source_short_name: record.short_name }];
}));
const campusesById = new Map((catalogData.campuses as Campus[]).map(record => [record.id, record]));
const sourcesById = new Map(catalogData.sources.map(record => [record.id, record]));

export const catalogSource = (id: string) => sourcesById.get(id);
export const subjectName = (id: string) => subjectNames.get(id) ?? id;
export const universityPath = (slug: string) => `/vuz/${slug}/`;
export const confirmed = <T>(fact?: Fact<T>) => fact && ['verified', 'derived'].includes(fact.status) ? fact.value : null;
export const copy = <T>(fact?: Fact<T>) => fact?.status === 'editorial' ? fact.value : confirmed(fact);

export function scoreScale(fact?: Fact<number>) {
  const value = confirmed(fact);
  const max = fact?.scale_max;
  return value !== null && max != null && Number.isInteger(max) && max > 0 && max >= value ? max : null;
}

const scorePlural = new Intl.PluralRules('ru');
export function scoreText(value: number, scale: number | null) {
  if (scale !== null) return `${value} из ${scale}`;
  const unit = { one: 'балл', few: 'балла', many: 'баллов', other: 'балла' };
  const form = scorePlural.select(value) as keyof typeof unit;
  return `${value} ${unit[form]}`;
}

export function missingScore(fact?: Fact<number>) {
  if (fact?.status === 'conflict') return 'В источниках разные значения';
  if (fact?.status === 'not_published') return 'Проходной балл не опубликован';
  if (fact?.status !== 'not_applicable' || !fact.source_ids.length) return 'Нет подтверждённого балла';
  const reason = fact.special ?? '';
  if (reason === 'no_budget_places' || /бюджетных мест нет|полностью платная программа/i.test(reason)) return 'Бюджетных мест не было';
  if (/все бюджетные места.*(?:приоритетном порядке|олимпиад)/i.test(reason)) return 'Все бюджетные места заняли поступившие по квотам и олимпиадам';
  if (/по общему конкурсу на бюджет никто не зачислен/i.test(reason)) return 'По приказу вуза по общему конкурсу никого не зачислили';
  if (/платные места отсутствуют/i.test(reason)) return 'Платных мест не было';
  if (/не все платные места/i.test(reason)) return 'Платные места остались свободны';
  return 'Нет подтверждённого балла';
}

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
    const source = sourcesById.get(id) ?? (id === susuPrices.source.id ? susuPrices.source : undefined);
    const href = publicUrl(source?.url);
    return source && href ? [{ href, name: source.title.trim() || source.publisher || 'Документ вуза' }] : [];
  }).filter((source, index, sources) => sources.findIndex(item => item.href === source.href) === index);
}

function displayProgramName(record: RecordOfProgram, universityId: string) {
  const name = (confirmed(record.official_name) ?? '').trim();
  const withoutCode = name.startsWith(record.direction_code + ' ') ? name.slice(record.direction_code.length).trim() : name;
  if (universityId === 'uni-mirea') {
    const profile = withoutCode.match(/, образовательная программа «(.+)»$/u);
    if (profile) return profile[1];
  }
  return withoutCode;
}

function withConfirmedHseScale(competition: Competition) {
  const score = competition.results?.pass_score;
  const value = confirmed(score);
  if (competition.year !== 2026 || competition.cohort !== 'general_ege' || !score || score.includes_id === false
    || scoreScale(score) !== null || value === null || value > 310
    || !score.source_ids.some(id => ['src-hse-pass-2026', 'src-hse-result-2026'].includes(id))) return competition;
  const requirements = competition.requirements;
  const dvi = confirmed(requirements?.dvi);
  const combinations = requirements?.exam_combinations;
  const combos = confirmed(combinations);
  if (dvi?.required !== false || !combinations || !combos?.length || !combos.every(combo => new Set(combo).size === 3)) return competition;
  // The HSE 2026 general competition ranks three exams plus general achievements (up to 10).
  const source_ids = [...new Set([...score.source_ids, ...combinations.source_ids, 'src-hse-docs-2026', 'src-hse-dost-2026'])];
  return { ...competition, results: { ...competition.results, pass_score: { ...score, scale_max: 310, includes_id: true, includes_dvi: false, source_ids } } };
}

// Distinguish identically named NSTU programs using their catalog descriptions.
const focusByOption: Record<string, string> = {
  'opt-nstu-09-03-02-avtf-10': 'обучение на английском',
  'opt-nstu-27-03-04-avtf-8': 'автоматика',
  'opt-nstu-27-03-04-fla-9': 'бортовые системы',
  'opt-nstu-16-03-01-fla-3': 'климатическая и холодильная техника',
  'opt-nstu-16-03-01-ftf-5': 'геофизика',
  'opt-nstu-15-03-04-mtf-2': 'машиностроение',
  'opt-nstu-15-03-04-fma-2': 'нефтегазовый комплекс',
};

function makeProgram(option: Option) {
  const record = programsById.get(option.program_ids[0]);
  const university = universitiesById.get(option.university_id);
  const city = citiesById.get(option.city_id);
  if (!record || !university || !city) throw new Error(`Incomplete catalog record ${option.id}`);

  const competitions = option.competition_ids.map(id => {
    const competition = competitionsById.get(id);
    if (!competition) throw new Error(`Missing competition ${id}`);
    if (competition.id === 'comp-itmo-grp-itmo-01-03-02-2026-budget' && competition.results?.pass_score?.status === 'not_applicable') {
      // The public university statistic does not establish a general-EGE admission;
      // retain the actual order and display the published figure separately.
      const reference_score: Fact<number> & { label: string } = { value: 310, status: 'verified', source_ids: ['src-itmo-bachelor-scores'], checked_at: '2026-12-19', year: 2026, includes_id: true, label: 'Показатель, опубликованный ИТМО (ЕГЭ + ИД); основание конкурса не уточнено', evidence: 'Раздел «Проходной балл (ЕГЭ + ИД)», 2026, 01.03.02 — 310; средний балл 98,4.' };
      return { ...competition, results: { ...competition.results, reference_score } };
    }
    // Audit identified unsupported metadata: keep the original figures as references,
    // never use them as a confirmed general-competition cutoff.
    if (['comp-urfu-01-03-04-prikladnaya-matematika-9987-2026-budget','comp-urfu-01-03-04-prikladnaya-matematika-9987-2025-budget'].includes(competition.id) && competition.results?.pass_score) {
      const fact = competition.results.pass_score;
      return { ...competition, results: { ...competition.results, pass_score: undefined, reference_score: { ...fact, includes_id: null, includes_dvi: null, scale_max: null, label: 'Показатель вуза по бюджету; основание конкурса не подтверждено' } } };
    }
    if (competition.id === 'comp-nstu-09-03-01-avtf-1-2025-budget' && competition.results?.reference_score) {
      return { ...competition, results: { ...competition.results, reference_score: { ...competition.results.reference_score, includes_id: null, scale_max: null } } };
    }
    return university.id === 'uni-hse' ? withConfirmedHseScale(competition) : competition;
  });
  const paidCompetition = competitions.find(competition => competition.basis === 'paid' && competition.year === referenceYear);
  const paidZero = confirmed(paidCompetition?.places?.planned) === 0 ? paidCompetition : undefined;
  const admissions = (['budget', 'paid'] as const).flatMap(basis => {
    if (basis === 'budget' && option.has_budget_2026 === false) return [];
    let current = basis === 'paid' ? paidCompetition
      : competitions.find(competition => competition.basis === basis && competition.year === referenceYear);
    if (!current) return [];
    const minima = option.min_scores_by_competition?.[current.id];
    if (minima) current = { ...current, requirements: { ...current.requirements, min_scores: minima } };
    const pricePatch = (susuPrices.prices as Record<string, { competition_id: string; value: number; evidence: string }>)[option.id];
    if (basis === 'paid' && current.year === 2026 && current.id === pricePatch?.competition_id && confirmed(current.cost?.price) === null) {
      const price: Fact<number> = { value: pricePatch.value, status: 'verified', source_ids: [susuPrices.source.id], checked_at: susuPrices.source.checked_at, year: 2026, unit: 'RUB/год', period: '2026/2027', evidence: pricePatch.evidence };
      current = { ...current, cost: { ...current.cost, price } };
    }
    const places = basis === 'budget' ? current.places?.kcp_total : current.places?.planned;
    if (basis === 'paid' && confirmed(places) === 0) return [];
    const combos = confirmed(current.requirements?.exam_combinations);
    const dvi = confirmed(current.requirements?.dvi);
    const combinations = combos && examCombinations(combos);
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
    unit: option.selection_unit_id, city, university, record, admissions, campus, paidZero,
    name: [displayProgramName(record, university.id), focusByOption[option.id]].filter(Boolean).join(' · '), code: record.direction_code,
    profileAfterAdmission: option.profile_after_admission === true,
    level: ({ specialist: 'Специалитет', basic_higher: 'Базовое высшее образование' } as Record<string, string>)[record.level] ?? 'Бакалавриат',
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

export function programChoices(program: Program, selectedSubjects?: string[]): Choice[] {
  return program.admissions.flatMap(item => {
    const combos = item.combinations ?? [];
    if (!selectedSubjects?.length) return [{ basis: item.basis, dvi: item.dvi?.required ?? null, combos }];
    if (item.dvi?.required !== false) return [];
    const matching = combos.filter(combo => combo.length && combo.every(subject => selectedSubjects.includes(subject)));
    return matching.length ? [{ basis: item.basis, dvi: false, combos: matching }] : [];
  });
}

type Landing = { route: string; h1: string; title: string; description: string; filter: { city: string; subjects?: string[]; code?: string; topic?: string }; related_routes: string[]; option_ids: string[]; ready_to_publish: boolean };
export const unitCount = (items: Program[]) => new Set(items.map(item => item.unit)).size;
export const meetsLandingThreshold = (items: Program[]) => unitCount(items) >= 8
  && new Set(items.map(item => item.university.id)).size >= 3;

const existingLandings = (landingData.pages as Landing[]).filter(page => page.ready_to_publish).map(page => ({
  ...page,
  programs: page.option_ids.flatMap(id => {
    const program = programById.get(id);
    if (!program || program.city !== page.filter.city || (page.filter.code && program.code !== page.filter.code)) return [];
    return !page.filter.subjects?.length || programChoices(program, page.filter.subjects).length ? [program] : [];
  }),
}));

const directionLandings: typeof existingLandings = existingLandings.filter(page => !page.filter.code && !page.filter.subjects?.length
  && page.route.endsWith('/it-napravleniya/')).flatMap(cityPage => {
  const city = cityPage.filter.city;
  return catalogData.directions.flatMap(direction => {
    const { code, name } = direction;
    if (existingLandings.some(page => page.filter.city === city && page.filter.code === code)) return [];
    const items = cityPage.programs.filter(program => program.code === code);
    if (!meetsLandingThreshold(items)) return [];
    const h1 = `${code} ${name} · ${city}`;
    return [{
      route: `${cityPage.route.replace(/it-napravleniya\/$/u, '')}napravlenie-${code.replaceAll('.', '-')}/`,
      h1, title: h1 + ' — Приём 2.0',
      description: `${city}. Программы направления «${name}» (${code}): предметы ЕГЭ, бюджетные места и стоимость обучения.`,
      filter: { city, code },
      related_routes: [cityPage.route], option_ids: items.map(item => item.id), ready_to_publish: true,
      programs: items,
    }];
  });
});
const topicLandings: typeof existingLandings = existingLandings
  .filter(page => page.route.endsWith('/it-napravleniya/')).flatMap(cityPage => {
    const city = cityPage.filter.city;
    return catalogData.topics.flatMap(topic => {
      const items = cityPage.programs.filter(program => program.record.topic_ids?.includes(topic.id));
      if (!meetsLandingThreshold(items)) return [];
      const ids = new Set(items.map(item => item.id));
      const duplicatesExisting = [...existingLandings, ...directionLandings].some(page => page.filter.city === city
        && (page.filter.topic === topic.id || (page.programs.length === ids.size && page.programs.every(item => ids.has(item.id)))));
      if (duplicatesExisting) return [];
      const h1 = `${topic.name} · ${city}`;
      return [{
        route: cityPage.route.replace(/it-napravleniya\/$/u, `tematika-${topic.id}/`),
        h1, title: h1 + ' — Приём 2.0',
        description: `${city}. Программы по теме «${topic.name}»: содержание обучения, условия поступления и прошлогодние баллы.`,
        filter: { city, topic: topic.id },
        related_routes: [cityPage.route], option_ids: items.map(item => item.id), ready_to_publish: true,
        programs: items,
      }];
    });
  });
export const landings = [...existingLandings, ...directionLandings, ...topicLandings];
export const contestCountHelp = 'Общий конкурс нескольких программ считается один раз.';
export const scopeLabel = (scope: string) => ({ program: 'Конкурс по программе', direction: 'Места делят несколько программ', enlarged_group: 'Места делят несколько направлений' })[scope] ?? 'Уровень конкурса уточняется';
export const number = new Intl.NumberFormat('ru-RU');

export function priceText(fact?: Fact<number>) {
  const price = confirmed(fact);
  if (price === null || !fact?.unit || !fact.period) return null;
  const unit = ({ 'RUB/год': '₽ за год', 'RUB/year': '₽ за год', 'RUB/семестр': '₽ за семестр' })[fact.unit];
  return unit ? `${number.format(price)} ${unit}` : null;
}

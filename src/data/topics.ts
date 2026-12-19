import { programs, copy, meetsLandingThreshold, type Program } from './catalog';
import catalog from './catalog.json';

// Existing editorial classification is retained; narrower tags require explicit textual evidence.
const extra = [
  { id: 'data-science', name: 'Data Science', pattern: /data science|наук[аи] о данных|анализ данных|аналитик[аи] данных/u },
  { id: 'artificial-intelligence', name: 'Искусственный интеллект', pattern: /искусственн[а-я]* интеллект|машинн[а-я]* обучен|machine learning|нейронн[а-я]* сет/u },
  { id: 'gamedev', name: 'GameDev', pattern: /gamedev|game development|геймдизайн|гейм-дизайн|разработк[аи] (?:компьютерных |видео)?игр|игровые технологии/u },
  { id: 'system-analysis', name: 'Системный анализ', pattern: /системн[а-я]* анал[а-я]*|системн[а-я]* аналитик/u },
  { id: 'web-development', name: 'Веб-разработка', pattern: /веб[- ]разработ|web development|фронтенд|frontend|бэкенд|backend/u },
  { id: 'mobile-development', name: 'Мобильная разработка', pattern: /мобильн[а-я]* приложени|mobile development/u },
  { id: 'microelectronics', name: 'Микроэлектроника', pattern: /микроэлектроник|наноэлектроник|микросхем/u },
  { id: 'automation', name: 'Автоматизация', pattern: /автоматизац|автоматизированн[а-я]* систем/u },
];
// Broad fields use the direction code in the 2026 catalog, independent of profile wording.
const fields = [
  { id: 'aerospace', name: 'Авиация и космонавтика', code: /^24\./ },
  { id: 'biotech-systems', name: 'Биотехнические системы', code: /^12\.03\.04$/ },
  { id: 'instrumentation', name: 'Приборостроение', code: /^12\.03\.01$/ },
  { id: 'engineering-physics', name: 'Техническая физика', code: /^16\.03\.01$/ },
  { id: 'innovation', name: 'Инноватика', code: /^27\.03\.05$/ },
];
const definitions = [...catalog.topics, ...[...fields, ...extra].map(({ id, name }) => ({ id, name }))];
function ids(program: Program) {
  const evidence = [program.name, copy(program.record.official_name), ...(copy(program.record.disciplines) ?? []), ...(copy(program.record.graduate_roles) ?? [])].join(' ').toLocaleLowerCase('ru').replace(/ё/g, 'е');
  return new Set([...(program.record.topic_ids ?? []), ...fields.filter(item => item.code.test(program.code)).map(item => item.id), ...extra.filter(item => item.pattern.test(evidence)).map(item => item.id)]);
}
const tagged = new Map(programs.map(program => [program.id, ids(program)]));
export const topics = definitions.map(topic => {
  const items = programs.filter(program => tagged.get(program.id)?.has(topic.id));
  const indexable = meetsLandingThreshold(items);
  return { ...topic, items, indexable, route: indexable ? '/tags/' + topic.id + '/' : '/?tag=' + encodeURIComponent(topic.id) + '#catalog' };
}).filter(topic => topic.items.length > 0);
export const programTopics = (program: Program) => topics.filter(topic => tagged.get(program.id)?.has(topic.id));

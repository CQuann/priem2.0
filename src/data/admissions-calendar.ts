// Dates are tied to the campus and applicant route stated by the source.
type Calendar = {
  campus: string;
  name: string;
  year: number;
  source: string;
  document: string;
  entries: { date: string; label: string; time?: string }[];
};

export const publishedCalendars: Calendar[] = [
  {
    campus: 'campus-miet-moscow', name: 'НИУ МИЭТ · бюджет', year: 2027,
    source: 'https://miet.ru/page/188679', document: 'НИУ МИЭТ · сроки основного приёма на бюджет, пункт 12.2',
    entries: [
      { date: '2027-06-20', label: 'Начало подачи документов' },
      { date: '2027-07-10', label: 'Последний день подачи для тех, кто сдаёт экзамены в вузе' },
      { date: '2027-07-25', time: '17:00', label: 'Последний день подачи без сдачи экзаменов в вузе' },
      { date: '2027-07-27', label: 'Публикация конкурсных списков' },
      { date: '2027-08-01', time: '12:00', label: 'Последний срок подачи согласия на приоритетном этапе' },
      { date: '2027-08-05', time: '12:00', label: 'Последний срок подачи согласия на основном этапе' },
      { date: '2027-08-07', label: 'Приказ о зачислении на основном этапе' },
    ],
  },
];

export const archivedCalendars: Calendar[] = [
  {
    campus: 'campus-hse-moscow', name: 'НИУ ВШЭ · Москва', year: 2026,
    source: 'https://ba.hse.ru/faq', document: 'НИУ ВШЭ · сроки приёма за 2026 год',
    entries: [
      { date: '2026-06-20', label: 'Начало приёма документов' },
      { date: '2026-07-14', label: 'Окончание подачи на бюджет со вступительными испытаниями вуза' },
      { date: '2026-07-25', label: 'Окончание подачи на бюджет по результатам ЕГЭ' },
    ],
  },
  {
    campus: 'campus-itmo-spb', name: 'Университет ИТМО', year: 2026,
    source: 'https://abit.itmo.ru/faq', document: 'ИТМО · сроки подачи документов',
    entries: [
      { date: '2026-06-20', label: 'Начало приёма документов' },
      { date: '2026-07-10', time: '17:00', label: 'Окончание подачи со вступительными испытаниями вуза' },
      { date: '2026-07-25', time: '17:00', label: 'Окончание подачи по результатам ЕГЭ или без вступительных испытаний по олимпиадам' },
    ],
  },
  {
    campus: 'campus-msu-moscow', name: 'МГУ имени М. В. Ломоносова', year: 2026,
    source: 'https://www.cpk.msu.ru/files/2026/rules.pdf#page=18', document: 'МГУ · правила приёма 2026, пункт 24',
    entries: [
      { date: '2026-06-20', label: 'Начало приёма документов' },
      { date: '2026-07-15', label: 'Окончание подачи на программы с ДВИ' },
      { date: '2026-07-25', time: '17:00', label: 'Окончание подачи для категорий, поступающих без вступительных испытаний по пункту 24 правил' },
    ],
  },
];

export function calendarPath(campusId: string, year: number) {
  const published = publishedCalendars.find(item => item.campus === campusId && item.year === year);
  return published ? '/calendar/#' + published.campus : '/calendar/';
}

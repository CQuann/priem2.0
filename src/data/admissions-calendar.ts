// Dates are tied to the campus and applicant route stated by the source.
type Calendar = {
  campus: string;
  name: string;
  year: number;
  source: string;
  document: string;
  entries: { date: string; label: string; time?: string }[];
};

export const publishedCalendars: Calendar[] = [];

export const pendingCalendars = [
  {
    campus: 'campus-miet-moscow',
    name: 'НИУ МИЭТ · бюджет',
    year: 2027,
    message: 'Сроки приёма МИЭТ на 2027 год пока не подтверждены.',
    contacts: 'https://miet.ru/contacts/?contacts=%D0%9F%D1%80%D0%B8%D1%91%D0%BC%D0%BD%D0%B0%D1%8F+%D0%BA%D0%BE%D0%BC%D0%B8%D1%81%D1%81%D0%B8%D1%8F',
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
  const pending = pendingCalendars.find(item => item.campus === campusId && item.year === year);
  const calendar = published ?? pending;
  return calendar ? '/calendar/#' + calendar.campus : '/calendar/';
}

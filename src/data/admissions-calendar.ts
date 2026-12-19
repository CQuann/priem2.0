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

export function calendarPath(campusId: string) {
  return '/calendar/#' + campusId;
}

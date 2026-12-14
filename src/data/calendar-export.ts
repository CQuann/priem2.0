function fold(line: string) {
  const encoder = new TextEncoder();
  const lines: string[] = [];
  let current = '';
  for (const char of line) {
    if (encoder.encode(current + char).length > 75) {
      lines.push(current);
      current = ' ';
    }
    current += char;
  }
  return [...lines, current].join('\r\n');
}

export function calendarFile(campus: string, label: string, fields: HTMLInputElement[]) {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Priem 2.0//Admission plan//RU'];
  fields.forEach((field, i) => {
    if (!field.value || !field.validity.valid) return;
    const summary = (field.dataset.task + ' · ' + label).replace(/[\\,;]/g, '\\$&').replace(/\r?\n/g, '\\n');
    lines.push('BEGIN:VEVENT', 'UID:' + campus + '-' + field.value.slice(0, 4) + '-' + i + '@edu-traektoria.online',
      'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + field.value.replaceAll('-', ''), 'SUMMARY:' + summary,
      'TRANSP:TRANSPARENT', 'END:VEVENT');
  });
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}

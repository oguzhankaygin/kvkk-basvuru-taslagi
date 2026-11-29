// UTC yalnızca takvim aritmetiği için kullanılır. Girdiler bir saat dilimini temsil etmez.
function day(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value ? date : null;
}

export function addDays(value, count) {
  const date = day(value);
  if (!date) return '';
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().split('T')[0];
}

export function deadlines(application, reply = '') {
  if (application > '9999-10-31' || !day(application) || (reply && (!day(reply) || reply < application))) return null;
  const response = addDays(application, 30);
  const maximum = addDays(application, 60);
  const fromReply = reply && addDays(reply, 30);
  return { response, complaint: fromReply && fromReply < maximum ? fromReply : maximum };
}

export function localToday(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index ? 2 : 4, '0')).join('-');
}

const encoder = new TextEncoder();

const icsText = value => value.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

export function foldLine(line) {
  const lines = [];
  let part = '';
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      lines.push(part);
      part = ' ';
      bytes = 1;
    }
    part += char;
    bytes += size;
  }
  return [...lines, part].join('\r\n');
}

// Aynı gün farklı veri sorumlularına yapılan başvurular takvimde birbirinin yerine geçmesin.
function labelHash(label) {
  let hash = 2166136261;
  for (const byte of encoder.encode(label.normalize('NFC').trim().toLocaleLowerCase('tr'))) {
    hash = Math.imul(hash ^ byte, 16777619) >>> 0;
  }
  return hash.toString(36);
}

export function makeCalendar(application, reply, now = new Date(), label = '') {
  const dates = deadlines(application, reply);
  if (!dates) return '';
  const key = label.trim() ? `${application}-${labelHash(label)}` : application;
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const events = [
    ['cevap', dates.response, `KVKK başvurusu için cevap son günü${label.trim() ? ` (${label.trim()})` : ''}`],
    ['sikayet', dates.complaint, `KVKK Kurula şikâyet son tarihi${label.trim() ? ` (${label.trim()})` : ''}`],
  ].flatMap(([id, date, title]) => [
    'BEGIN:VEVENT', `UID:${key}-${id}@kvkk-basvuru-taslagi.oguzhankaygin.github.io`,
    `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${date.replaceAll('-', '')}`,
    `DTEND;VALUE=DATE:${addDays(date, 1).replaceAll('-', '')}`, `SUMMARY:${icsText(title)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P1D', `DESCRIPTION:${icsText(title)}`,
    'END:VALARM', 'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//KVKK Basvuru Taslagi//TR',
    ...events, 'END:VCALENDAR', ''].map(foldLine).join('\r\n');
}

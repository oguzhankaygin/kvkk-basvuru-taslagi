import assert from 'node:assert/strict';
import test from 'node:test';
import { addDays, deadlines, foldLine, localToday, makeCalendar } from '../docs/lib/calendar.js';

test('ay sonu, artık gün, geçersiz tarih ve başvurudan önce öğrenilen cevap', () => {
  assert.equal(addDays('2024-01-31', 30), '2024-03-01');
  assert.equal(addDays('2023-01-31', 30), '2023-03-02');
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(deadlines('2023-02-29'), null);
  assert.equal(deadlines('2024-02-29', '2024-02-28'), null);
  assert.equal(localToday(new Date(2024, 1, 29, 23, 59)), '2024-02-29');
});

test('şikâyet tarihi iki sınırın erken olanıdır', () => {
  assert.deepEqual(deadlines('2024-01-01', '2024-02-15'), { response: '2024-01-31', complaint: '2024-03-01' });
  assert.equal(deadlines('2024-01-01', '2024-01-12').complaint, '2024-02-11');
  assert.equal(deadlines('2024-01-01').complaint, '2024-03-01');
});

test('ICS tüm gün tarihler, iki alarm ve değişmeyen farklı UID içerir', () => {
  const first = makeCalendar('2024-01-01', '', new Date('2024-01-01T10:00:00Z'));
  const second = makeCalendar('2024-01-01', '2024-01-12', new Date('2024-01-12T20:00:00Z'));
  assert.equal([...first.matchAll(/BEGIN:VEVENT/g)].length, 2);
  assert.equal([...first.matchAll(/TRIGGER:-P1D/g)].length, 2);
  assert.match(first, /DTSTAMP:20240101T100000Z\r\n/);
  assert.match(first, /DTSTART;VALUE=DATE:20240131\r\nDTEND;VALUE=DATE:20240201/);
  assert.match(first, /DTSTART;VALUE=DATE:20240301/);
  assert.doesNotMatch(first, /TZID/);
  const ids = text => text.split('\r\n').filter(line => line.startsWith('UID:'));
  assert.deepEqual(ids(first), ids(second));
  assert.equal(new Set(ids(first)).size, 2);
});

test('ICS katlaması UTF-8 karakterlerini bölmeden satır başına en fazla 75 oktet kullanır', () => {
  const source = 'X-DESCRIPTION:' + 'şİ🙂'.repeat(50);
  const physical = foldLine(source).split('\r\n');
  assert.ok(physical.length > 1);
  assert.ok(physical.every(line => Buffer.byteLength(line, 'utf8') <= 75));
  assert.ok(physical.slice(1).every(line => line.startsWith(' ')));
  assert.equal(foldLine(source).replaceAll('\r\n ', ''), source);
});

test('farklı veri sorumluları aynı gün ayrı UID alır ve başlık ICS için kaçırılır', () => {
  const now = new Date('2024-01-01T10:00:00Z');
  const uid = text => text.match(/UID:[^\r]+/g).join('|');
  const a = makeCalendar('2024-01-01', '', now, 'Örnek A.Ş.');
  const b = makeCalendar('2024-01-01', '', now, 'Başka; Şirket, Ltd.');
  assert.notEqual(uid(a), uid(b));
  assert.equal(uid(a), uid(makeCalendar('2024-01-01', '2024-01-05', now, '  örnek a.ş. ')));
  assert.ok(b.replace(/\r\n /g, '').includes('SUMMARY:KVKK başvurusu için cevap son günü (Başka\\; Şirket\\, Ltd.)'));
});

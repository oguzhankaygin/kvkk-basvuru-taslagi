import assert from 'node:assert/strict';
import test from 'node:test';
import { exampleNotice, inspectNotice } from '../docs/lib/notice.js';

test('örnek metindeki her aday kaynaktan birebir alıntı taşır', () => {
  const findings = inspectNotice(exampleNotice);
  assert.deepEqual(findings.map(({ topic }) => topic),
    ['title', 'controllerAddress', 'kep', 'controllerEmail', 'saklama', 'aktarim', 'riza', 'pazarlama']);
  assert.ok(findings.every(({ quote }) => exampleNotice.includes(quote)));
  assert.equal(findings[0].value, 'Örnek Yemek Teknolojileri A.Ş.');
  assert.match(findings[1].value, /Kurgusal Mahalle/);
});

test('KEP alan adı kep.tr ile bitmeli ve alan adı sınırı korunmalı', () => {
  const results = inspectNotice('İletişim: a@HS01.KEP.TR, b@kep.tr.example, c@notkep.tr ve d@kep.tr.');
  assert.deepEqual(results.filter(item => item.topic === 'kep').map(item => item.value), ['a@HS01.KEP.TR', 'd@kep.tr']);
});

test('ilgisiz cümleler aktarım, saklama, rıza, adres veya unvan olarak işaretlenmez', () => {
  const source = 'Yurt dışı seyahatleri. Rıza isimli kullanıcı. Saklama kabı satılır. ' +
    'Süre yarın başlar. Profil fotoğrafı seçin. Kapalı oturum. Adres: bilinmiyor. ' +
    'Veri sorumlusu başvuruları inceler. Örnek A.Ş. iş ortağımızdır.';
  assert.deepEqual(inspectNotice(source), []);
});

test('Türkçe büyük harfler ve olumsuz ifadeler aday olarak algılanır', () => {
  const source = 'YURT DIŞINA AKTARIM YAPILMAZ. AÇIK RIZA İSTENİR. PROFİL ÇIKARMA. VERİLER BEŞ YIL SAKLANIR.';
  assert.deepEqual(inspectNotice(source).map(item => item.topic), ['aktarim', 'riza', 'pazarlama', 'saklama']);
});

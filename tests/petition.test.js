import assert from 'node:assert/strict';
import test from 'node:test';
import { disclaimer, makePetition, rights, storageData, subject, validTc } from '../docs/lib/petition.js';

test('algoritmayla üretilen sentetik T.C. numarasının iki kontrol hanesi', () => {
  // İlk dokuz hane sentetik. Ağırlıklı toplam 116, ilk on hanenin toplamı 42.
  assert.equal(validTc('31415926562'), true);
  for (const invalid of ['31415926573', '31415926563', '01415926562', '3141592657', '31415926562x', '']) {
    assert.equal(validTc(invalid), false, invalid);
  }
});

test('her hak kendi numaralı paragrafını üretir ve diğer hakları dışarıda bırakır', () => {
  const expected = {
    a: 'işlenip işlenmediğinin', b: 'saklama sürelerinin ve verilerin kaynağının',
    c: 'bu amaca uygun kullanılıp kullanılmadığının', ç: 'yurt içinde veya yurt dışında',
    d: 'eksik veya yanlış işlenen', e: '7. maddesinde öngörülen',
    f: 'üçüncü kişilere bildirilmesini', g: 'münhasıran otomatik sistemlerle',
    ğ: 'uğradığım zararın giderilmesini',
  };
  for (const key of Object.keys(rights)) {
    const text = makePetition({ rights: [key] });
    const demands = text.split('\n').filter(line => /^\d+\. /.test(line));
    assert.equal(demands.length, 1);
    assert.ok(demands[0].toLocaleLowerCase('tr').includes(expected[key]), key);
    for (const [other, [, paragraph]] of Object.entries(rights)) {
      if (other !== key) assert.ok(!text.includes(paragraph), other);
    }
    assert.ok(text.endsWith(disclaimer));
  }
});

test('yabancı uyruk, gerekçe, ekler, elektronik cevap ve ek soru', () => {
  const text = makePetition({ rights: ['e'], title: 'Örnek A.Ş.', reason: 'Hesap kapatıldı.',
    questions: ['Kayıt ne zaman silinecek?'], foreign: true, nationality: 'Örnek uyruk', passport: 'PAS-01',
    tc: '31415926562', reply: 'electronic', email: 'ogrenci@example.org', attachments: 'Hesap kapanış belgesi' });
  for (const expected of ["Örnek A.Ş.'ne\nVeri Sorumlusuna", subject, 'Gerekçe: Hesap kapatıldı.',
    '2. Kayıt ne zaman silinecek?', 'Uyruk: Örnek uyruk', 'Pasaport veya kimlik no: PAS-01',
    '30 gün', 'elektronik ortamda ogrenci@example.org', 'İmza:', 'Ekler: Hesap kapanış belgesi']) {
    assert.ok(text.includes(expected), expected);
  }
  assert.doesNotMatch(text, /31415926562|T\.C\. kimlik no/);
});

test('depolama yalnızca unvanı ve tanınan hak seçimlerini içerir', () => {
  const saved = storageData({ title: 'Örnek A.Ş.', rights: ['b', 'invalid'], tc: '31415926562',
    address: 'Tebligat adresi', controllerAddress: 'Şirket adresi', kep: 'kep@hs00.kep.tr',
    fullName: 'Kurgusal Öğrenci', phone: '555', reason: 'Özel gerekçe' });
  assert.deepEqual(saved, { title: 'Örnek A.Ş.', rights: ['b'] });
});

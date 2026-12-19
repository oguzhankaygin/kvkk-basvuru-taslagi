import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { ACIK_SINIR, docxMetni, dosyaTuru, metniTemizle, pdfSayfaMetni, pdfSayfalariBirlestir, wordXmlMetni, aydinlatmaDosyasiOku, METIN_SINIRI } from '../docs/lib/notice-file.js';

function zip(dosyalar, sikistir = true) {
  const yerel = [];
  const merkez = [];
  let konum = 0;
  for (const [ad, icerik] of Object.entries(dosyalar)) {
    const adB = Buffer.from(ad);
    const ham = Buffer.from(icerik);
    const veri = sikistir ? deflateRawSync(ham) : ham;
    const y = Buffer.alloc(30);
    y.writeUInt32LE(0x04034b50, 0); y.writeUInt16LE(sikistir ? 8 : 0, 8);
    y.writeUInt32LE(veri.length, 18); y.writeUInt32LE(ham.length, 22); y.writeUInt16LE(adB.length, 26);
    const m = Buffer.alloc(46);
    m.writeUInt32LE(0x02014b50, 0); m.writeUInt16LE(sikistir ? 8 : 0, 10);
    m.writeUInt32LE(veri.length, 20); m.writeUInt32LE(ham.length, 24); m.writeUInt16LE(adB.length, 28);
    m.writeUInt32LE(konum, 42);
    yerel.push(y, adB, veri);
    merkez.push(m, adB);
    konum += 30 + adB.length + veri.length;
  }
  const merkezB = Buffer.concat(merkez);
  const son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(Object.keys(dosyalar).length, 8);
  son.writeUInt16LE(Object.keys(dosyalar).length, 10); son.writeUInt32LE(merkezB.length, 12); son.writeUInt32LE(konum, 16);
  const tum = Buffer.concat([...yerel, merkezB, son]);
  return tum.buffer.slice(tum.byteOffset, tum.byteOffset + tum.length);
}

const XML = '<?xml version="1.0"?><w:document><w:body>'
  + '<w:p><w:pPr><w:pStyle w:val="Baslik"/></w:pPr><w:r><w:t>Ayşe Yılmaz</w:t></w:r></w:p>'
  + '<w:p><w:r><w:t xml:space="preserve">Python &amp; SQL </w:t></w:r><w:r><w:tab/><w:t>Git</w:t></w:r></w:p>'
  + '<w:p/><w:tbl><w:tr><w:tc><w:p><w:r><w:t>Staj</w:t><w:br/><w:t>2025 &#8211; Ankara</w:t></w:r></w:p></w:tc></w:tr></w:tbl>'
  + '</w:body></w:document>';

test('dosya türü uzantı veya MIME ile bulunur', () => {
  assert.equal(dosyaTuru('YONETMELIK.PDF'), 'pdf');
  assert.equal(dosyaTuru('yonetmelik.docx'), 'docx');
  assert.equal(dosyaTuru('x', 'text/plain'), 'txt');
  assert.equal(dosyaTuru('yonetmelik.doc'), null);
  assert.equal(dosyaTuru('yonetmelik.pages'), null);
});

test('Word XML paragraf, sekme, satır sonu ve varlıkları korur', () => {
  assert.equal(wordXmlMetni(XML), 'Ayşe Yılmaz\nPython & SQL \tGit\n\nStaj\n2025 – Ankara\n');
});

test('docx sıkıştırılmış ve sıkıştırılmamış okunur', async () => {
  const beklenen = metniTemizle(wordXmlMetni(XML)).metin;
  for (const sikistir of [true, false]) {
    const metin = await docxMetni(zip({ '[Content_Types].xml': '<Types/>', 'word/document.xml': XML }, sikistir));
    assert.equal(metniTemizle(metin).metin, beklenen);
  }
  assert.equal(beklenen, 'Ayşe Yılmaz\nPython & SQL Git\n\nStaj\n2025 – Ankara');
});

test('bozuk veya belgesiz zip anlaşılır hata verir', async () => {
  await assert.rejects(docxMetni(new ArrayBuffer(10)), /Word dosyası okunamadı/);
  await assert.rejects(docxMetni(zip({ 'a.txt': 'x' })), /Word dosyası okunamadı/);
  const kesik = new Uint8Array(zip({ 'word/document.xml': XML }, false));
  new DataView(kesik.buffer).setUint32(kesik.length - 22 - 46 - 'word/document.xml'.length + 20, 1_000_000, true);
  await assert.rejects(docxMetni(kesik.buffer), /Word dosyası okunamadı/);
  const bozuk = new Uint8Array(zip({ 'word/document.xml': XML }));
  bozuk.fill(0xff, 30 + 'word/document.xml'.length, 30 + 'word/document.xml'.length + 8);
  await assert.rejects(docxMetni(bozuk.buffer), /Word dosyası okunamadı/);
});

test('temizleme denetim karakterlerini atar, boşlukları sadeleştirir ve sınırlar', () => {
  assert.deepEqual(metniTemizle('﻿A\u0000  B\r\n\r\n\r\n\r\nC­'), { metin: 'A B\n\nC', kisaltildi: false });
  const uzun = metniTemizle('ğ'.repeat(METIN_SINIRI + 5));
  assert.equal([...uzun.metin].length, METIN_SINIRI);
  assert.equal(uzun.kisaltildi, true);
});

test('pdf.js öğeleri satırlara dizilir', () => {
  assert.equal(pdfSayfaMetni([{ str: 'Ali', hasEOL: false }, { str: ' Veli', hasEOL: true }, { str: 'Java' }]), 'Ali Veli\nJava');
});

test('aydinlatmaDosyasiOku tür, boyut ve boş içerik denetler', async () => {
  const dosya = (icerik, ad, boyut) => ({ name: ad, type: '', size: boyut ?? icerik.length, arrayBuffer: async () => new TextEncoder().encode(icerik).buffer });
  assert.deepEqual(await aydinlatmaDosyasiOku(dosya('Ali\n\nPython', 'yonetmelik.txt')), { metin: 'Ali\n\nPython', kisaltildi: false, tur: 'txt', atlananSayfa: 0 });
  await assert.rejects(aydinlatmaDosyasiOku(dosya('x', 'yonetmelik.doc')), /Yalnızca/);
  await assert.rejects(aydinlatmaDosyasiOku(dosya('x', 'yonetmelik.txt', 16 * 1024 * 1024)), /15 MB/);
  await assert.rejects(aydinlatmaDosyasiOku(dosya('  \n ', 'yonetmelik.txt')), /metin bulunamadı/);
});

test('beyan edilen boyutu küçük gösteren ZIP bombası akışta durdurulur', async () => {
  const bomba = new Uint8Array(zip({ 'word/document.xml': 'a'.repeat(ACIK_SINIR + 1024) }));
  const dv = new DataView(bomba.buffer);
  const m = bomba.length - 22 - 46 - 'word/document.xml'.length;
  dv.setUint32(m + 24, 100, true);
  await assert.rejects(docxMetni(bomba.buffer), /Word dosyası okunamadı/);
});

test('PDF üst/alt bilgisi ve sayfa numarası atılır, madde başlıkları korunur', () => {
  const sayfalar = [1, 2, 3].map(no => pdfSayfaMetni([
    { str: 'Örnek Üniversitesi Yönetmeliği', hasEOL: true }, { str: 'MADDE ' }, { str: `${no + 10} –`, hasEOL: true },
    { str: '(1) Öğrenci yönet-', hasEOL: true }, { str: 'melik hükümlerine', hasEOL: true },
    { str: 'uyar.', hasEOL: true }, { str: 'Resmî Gazete', hasEOL: true }, { str: String(no) },
  ]));
  const metin = pdfSayfalariBirlestir([...sayfalar, 'MADDE 14 –\nTürk-\nAlman programı']);
  assert.doesNotMatch(metin, /Örnek Üniversitesi|Resmî Gazete|^\d$/mu);
  assert.equal(metin, [11, 12, 13].map(no => `MADDE ${no} –\n(1) Öğrenci yönetmelik hükümlerine uyar.`).join('\n') + '\nMADDE 14 –\nTürk-Alman programı');
});

test('gövdedeki kısa tekrarlar, sayılar ve kısa sayfalar korunur', () => {
  const sayfa = no => `Başlık\nÜst bilgi\nMADDE ${no} –\nİtiraz süresi\n5\niş günüdür.\nİtiraz edilemez.\nGövde\nAlt bilgi\n${no}`;
  const metin = pdfSayfalariBirlestir([sayfa(1), sayfa(2), sayfa(3), 'MADDE 4 –\nİtiraz edilemez.', 'MADDE 5 –\nİtiraz edilemez.', 'MADDE 6 –\nİtiraz edilemez.']);
  assert.equal(metin.match(/İtiraz süresi 5 iş günüdür\./g)?.length, 3);
  assert.equal(metin.match(/İtiraz edilemez\./g)?.length, 6);
  assert.doesNotMatch(metin, /Başlık|Üst bilgi|Alt bilgi/);
});

test('PDF satır sonları paragraf içinde birleştirilir', () => {
  const metin = pdfSayfalariBirlestir(['MADDE 7 – (1) Sonuçların ilan tarihinden itibaren beş\niş günü içinde itiraz edilir.']);
  assert.equal(metin, 'MADDE 7 – (1) Sonuçların ilan tarihinden itibaren beş iş günü içinde itiraz edilir.');
});

test('büyük harfli madde eki tireyle birleştirilmez', () => {
  assert.equal(pdfSayfalariBirlestir(['MADDE 12/A-\nbaşvuru süresi beş gündür.']), 'MADDE 12/A-\nbaşvuru süresi beş gündür.');
});

test('kenardaki yıl ve negatif değer korunur, sıralı sayfa numarası atılır', () => {
  const tek = pdfSayfalariBirlestir(['Bulgular\n2024\nkatılımcı sayısı arttı.\nOrtalama değişim\nşöyledir.\n-12']);
  assert.match(tek, /2024/);
  assert.match(tek, /-12/);
  const sayfalar = [1, 2, 3].map(no => `Gövde ${no} birinci satır.\nKontrol grubu\nikinci cümle burada.\nüçüncü cümle burada.\ndördüncü cümle burada.\nbeşinci cümle.\n${no + 4}`);
  const metin = pdfSayfalariBirlestir(sayfalar);
  assert.equal(metin.match(/Kontrol grubu/g)?.length, 3);
  assert.doesNotMatch(metin, /(^|\n)[567](\n|$)/);
});

test("iki sayfalık belgede sayfa numarasının yanındaki tekrar eden dergi satırı atılır", () => {
  const sayfa = no => `Gövde ${no} birinci.\nikinci satır.\nüçüncü satır.\ndördüncü satır.\nEğitim Dergisi, 2025\n${no}`;
  const metin = pdfSayfalariBirlestir([sayfa(1), sayfa(2)]);
  assert.doesNotMatch(metin, /Eğitim Dergisi/);
  assert.match(metin, /Gövde 2 birinci/);
});

test('aydınlatma metni PDF’inde şirket üst bilgisi ve "Sayfa N / M" atılır, iletişim satırı korunur', () => {
  const dolgu = ['Bu bölüm, metnin gerçek bir sayfa uzunluğunda olması için eklenmiş', 'kurgusal açıklama satırlarını içerir ve gövdenin parçasıdır.'];
  const sayfa = (no, govde) => ['Örnek Teknoloji A.Ş. Kişisel Verilerin Korunması Aydınlatma Metni', ...govde, ...dolgu, `Sayfa ${no} / 3`].join('\n');
  const metin = pdfSayfalariBirlestir([
    sayfa(1, ['1. Veri Sorumlusu', 'Kişisel verileriniz veri sorumlusu sıfatıyla', 'işlenmektedir.']),
    sayfa(2, ['2. Aktarım', 'Verileriniz yurt dışındaki bulut', 'hizmet sağlayıcılarına aktarılabilir.']),
    sayfa(3, ['3. Başvuru', 'kvkk@ornek.com.tr adresine başvurabilirsiniz.']),
  ]);
  assert.doesNotMatch(metin, /Aydınlatma Metni|Sayfa \d/);
  assert.match(metin, /Verileriniz yurt dışındaki bulut hizmet sağlayıcılarına aktarılabilir\./);
  assert.match(metin, /kvkk@ornek\.com\.tr adresine başvurabilirsiniz\./);
});

test('her sayfanın altında tekrarlanan başvuru e-postası ve web adresi korunur', () => {
  const govde = ['Kişisel verileriniz açık rızanıza dayanarak', 'pazarlama amacıyla işlenebilir ve', 'iş ortaklarımıza aktarılabilir.', 'Başvurularınızı yazılı olarak iletebilirsiniz.'];
  const metin = pdfSayfalariBirlestir([1, 2, 3].map(no => ['Acme A.Ş.', ...govde, 'kvkk@acme.com.tr', `Sayfa ${no} / 3`].join('\n')));
  assert.equal(metin.match(/kvkk@acme\.com\.tr/g)?.length, 3);
  assert.doesNotMatch(metin, /Sayfa \d|^Acme A\.Ş\.$/mu);
});

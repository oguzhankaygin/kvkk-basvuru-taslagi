export const exampleNotice = `Veri sorumlusu: Örnek Yemek Teknolojileri A.Ş.
Adres: Kurgusal Mahalle, Örnek Sokak No: 0 (kurgusal).
KEP: ornek-yemek-kurgusal@hs00.kep.tr (kurgusal).
E-posta: kvkk@ornek-yemek.example.
Sipariş verileri iki yıl süreyle saklanır.
Hizmet sağlayıcılarına yurt dışına veri aktarımı yapılabilir.
Açık rıza ile pazarlama ve profil çıkarma faaliyetleri yürütülebilir.`;

export const topics = {
  aktarim: 'Yurt dışına aktarım', saklama: 'Saklama süresi', riza: 'Açık rıza',
  pazarlama: 'Pazarlama / profil çıkarma', iletisim: 'İletişim', diger: 'Diğer',
  title: 'Veri sorumlusu unvanı', controllerAddress: 'Adres', kep: 'KEP', controllerEmail: 'E-posta',
};

// Şirketlerin yanı sıra öğrencilerin en sık başvurduğu kamu kurumları ve vakıf üniversiteleri.
const titleEnd = [
  'a\\.\\s*ş\\.', 'aş', 'anonim şirketi', 'ltd\\.?\\s*şti\\.?', 'limited şirketi',
  'üniversitesi(?:\\s+(?:rektörlüğü|mütevelli heyeti))?', 'rektörlüğü', 'müdürlüğü', 'başkanlığı', 'bakanlığı',
  'belediyesi', 'vakfı', 'derneği', 'kurumu(?:\\s+(?:başkanlığı|genel müdürlüğü))?',
].join('|');

export function inspectNotice(source) {
  const findings = [];
  // Alan adları ve unvan kısaltmaları gibi noktalı dizileri birlikte tut.
  const sentences = source.match(/[^\n.!?]+(?:(?:\.(?!\s|$)|(?<=\b(?:A\.Ş|Ltd|Şti|Tic|San|Mah|Cad|Sk|Sok|Bul|No))\.)[^\n.!?]*)*[.!?]?/gu) ?? [];
  const add = (topic, quote, value = '') => findings.push({ topic, quote, value });
  for (const raw of sentences) {
    const quote = raw.trim();
    if (!quote) continue;
    const lower = quote.normalize('NFC').toLocaleLowerCase('tr');
    const title = new RegExp(`veri sorumlusu(?:nun)?(?:\\s+(?:olarak|unvan[ıi]|sıfatıyla))?\\s*[:–-]?\\s*([\\p{L}\\d][\\p{L}\\d &.'’()-]{1,150}?\\s(?:${titleEnd}))(?![\\p{L}\\d])`, 'u').exec(lower);
    if (title) {
      const start = title.index + title[0].lastIndexOf(title[1]);
      const value = quote.normalize('NFC').slice(start, start + title[1].length);
      // Küçük harfle başlayan yakalama bir unvan değil, cümlenin devamıdır.
      if (/^[\p{Lu}\d]/u.test(value)) add('title', quote, value);
    }
    const address = /(?:^|\s)(?:(?:tebligat|iletişim|posta|başvuru)\s+)?adres(?:i|imiz)?\s*:\s*(.+)/u.exec(lower);
    if (address && /\b(?:mahallesi|mahalle|sokak|caddesi|cadde|bulvarı|no\s*:|mah\.|sk\.)/u.test(address[1])) {
      const start = address.index + address[0].lastIndexOf(address[1]);
      add('controllerAddress', quote, quote.normalize('NFC').slice(start).replace(/\.$/, ''));
    }
    for (const email of quote.match(/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+/g) ?? []) {
      const domain = email.split('@')[1].toLocaleLowerCase('tr');
      add(domain === 'kep.tr' || domain.endsWith('.kep.tr') ? 'kep' : 'controllerEmail', quote, email);
    }
    if (/(?:yurt\s*dış[ıi]|uluslararası|ülke\s+dış[ıi])/.test(lower) && /aktar|transfer/.test(lower)) add('aktarim', quote);
    if (/sakla|muhafaza/.test(lower) && /süre|yıl|\bay\b|gün|boyunca/.test(lower)) add('saklama', quote);
    if (/(?:^|[^\p{L}])açık\s+rıza/u.test(lower)) add('riza', quote);
    if (/(?:^|[^\p{L}])(?:pazarlama|profilleme|profil\s+(?:çıkar|oluştur)|hedefli\s+reklam)/u.test(lower)) add('pazarlama', quote);
  }
  return findings;
}

export const normalizeQuote = value => value.normalize('NFC').replace(/\r\n/g, '\n').replace(/\s+/gu, ' ').trim();

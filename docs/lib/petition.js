export const subject = "6698 sayılı KVKK'nın 11. maddesi kapsamında başvuru";
export const disclaimer = "Bu bir dilekçe taslağıdır. Hukuki danışmanlık değildir.";

export const rights = {
  a: ["İşlenip işlenmediğini öğrenme", "Kişisel verilerimin işlenip işlenmediğinin tarafıma bildirilmesini talep ederim."],
  b: ["İşlenen veriler hakkında bilgi", "Kişisel verilerim işlenmişse hangi veri kategorilerinin işlendiğinin, işleme amaçlarının, verilerin aktarıldığı üçüncü kişilerin, saklama sürelerinin ve verilerin kaynağının açıklanmasını talep ederim."],
  c: ["İşleme amacı ve amaca uygun kullanım", "Kişisel verilerimin işlenme amacının ve verilerimin bu amaca uygun kullanılıp kullanılmadığının açıklanmasını talep ederim."],
  ç: ["Verilerin aktarıldığı üçüncü kişiler", "Kişisel verilerimin yurt içinde veya yurt dışında aktarıldığı üçüncü kişilerin bildirilmesini talep ederim."],
  d: ["Eksik veya yanlış verilerin düzeltilmesi", "Eksik veya yanlış işlenen kişisel verilerimin düzeltilmesini talep ederim."],
  e: ["Silme veya yok etme", "İşleme şartlarının ortadan kalktığı durumlarda, KVKK'nın 7. maddesinde öngörülen şartlar çerçevesinde kişisel verilerimin silinmesini veya yok edilmesini talep ederim."],
  f: ["Düzeltme veya silme işleminin üçüncü kişilere bildirilmesi", "KVKK m.11/1-(d) ve (e) uyarınca yapılan işlemlerin, kişisel verilerimin aktarıldığı üçüncü kişilere bildirilmesini talep ederim."],
  g: ["Otomatik analizle ortaya çıkan aleyhe sonuca itiraz", "Kişisel verilerimin münhasıran otomatik sistemlerle analiz edilmesi suretiyle aleyhime ortaya çıkan sonuca itiraz ederim."],
  ğ: ["Kanuna aykırı işlemeden doğan zararın giderilmesi", "Kişisel verilerimin kanuna aykırı olarak işlenmesi sebebiyle uğradığım zararın giderilmesini talep ederim."],
};

export const methods = {
  yazili: ["Yazılı başvuru", "Taslağı yazdırıp imzalayın. Dilekçeyi ve ilgili belgeleri veri sorumlusunun başvuru adresine iletin."],
  kep: ["Kayıtlı elektronik posta (KEP)", "Kendi KEP hesabınızdan veri sorumlusunun başvuru için belirttiği KEP adresine gönderin."],
  eimza: ["Güvenli elektronik imza", "Dilekçeyi güvenli elektronik imza ile imzalayıp veri sorumlusunun belirttiği kanaldan iletin."],
  mobil: ["Mobil imza", "Dilekçeyi mobil imza ile imzalayıp veri sorumlusunun belirttiği kanaldan iletin."],
  eposta: ["Sistemde kayıtlı e-posta", "Veri sorumlusuna daha önce bildirdiğiniz ve sisteminde kayıtlı e-posta adresinizden gönderin."],
  uygulama: ["Başvuru yazılımı veya uygulaması", "Veri sorumlusunun KVKK başvurularına ayırdığı form veya uygulamaya taslağı ve ilgili belgeleri ekleyin."],
};

export function validTc(value) {
  if (!/^[1-9][0-9]{10}$/.test(value)) return false;
  const digits = Array.from(value, Number);
  const sum = indexes => indexes.reduce((total, index) => total + digits[index], 0);
  const tenth = 7 * sum([0, 2, 4, 6, 8]) - sum([1, 3, 5, 7]);
  return (tenth % 10 + 10) % 10 === digits[9] &&
    digits.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === digits[10];
}

export function storageData(data) {
  return {
    title: typeof data.title === 'string' ? data.title.slice(0, 240) : '',
    rights: Object.keys(rights).filter(key => Array.isArray(data.rights) && data.rights.includes(key)),
  };
}

export function makePetition(data) {
  const line = (label, value) => value ? `${label}: ${value}` : '';
  const details = Object.entries({
    'Kullanıcı adı': data.username, 'Kayıtlı e-posta': data.accountEmail,
    'Üyelik tarihi': data.membership, 'Müşteri no': data.customer,
  }).map(([label, value]) => line(label, value)).filter(Boolean);
  const demands = Object.entries(rights).filter(([key]) => data.rights.includes(key))
    .map(([key, [, paragraph]]) => key === 'e' && data.reason
      ? `${paragraph}\nGerekçe: ${data.reason}` : paragraph);
  demands.push(...(data.questions ?? []));
  const identity = data.foreign
    ? [`Uyruk: ${data.nationality || '[Uyruk]'}`, `Pasaport veya kimlik no: ${data.passport || '[Numara]'}`]
    : [`T.C. kimlik no: ${data.tc || '[T.C. kimlik no]'}`];
  const channel = data.reply === 'electronic'
    ? `elektronik ortamda ${data.email || '[bildirime esas e-posta adresi]'} adresine`
    : 'yazılı olarak aşağıdaki tebligat adresine';
  const title = data.title || '[Veri sorumlusunun unvanı]';
  const addressee = /a\.\s*ş\.$/.test(title.toLocaleLowerCase('tr')) ? `${title}'ne` : title;
  return [
    [`${addressee}\nVeri Sorumlusuna`,
      line('Adres', data.controllerAddress), line('KEP', data.kep), line('E-posta', data.controllerEmail)],
    [`Konu: ${subject}`, line('Başvuru yöntemi', methods[data.method]?.[0])],
    ['6698 sayılı Kişisel Verilerin Korunması Kanunu’nun 11. maddesi kapsamında aşağıdaki taleplerimin değerlendirilmesini arz ederim.'],
    details,
    demands.length ? demands.map((demand, index) => `${index + 1}. ${demand}`) : ['[Talep konusu]'],
    [`Kanun’un 13. maddesi uyarınca başvurumun en kısa sürede ve en geç 30 gün içinde sonuçlandırılmasını ve cevabın ${channel} bildirilmesini arz ederim.`],
    [`Tarih: ${data.date || '[Tarih]'}`, `Ad Soyad: ${data.fullName || '[Ad soyad]'}`, ...identity,
      `Tebligat adresi: ${data.address || '[Yerleşim yeri veya iş yeri adresi]'}`,
      line('Bildirime esas e-posta', data.email), line('Telefon', data.phone), line('Faks', data.fax),
      'İmza: ____________________'],
    [`Ekler: ${data.attachments || '[Varsa konuyla ilgili belgeleri listeleyin]'}`],
    [disclaimer],
  ].map(block => block.filter(Boolean).join('\n')).filter(Boolean).join('\n\n');
}

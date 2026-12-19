# KVKK Başvuru Taslağı Hazırlayıcı

Öğrencilerin 6698 sayılı KVKK kapsamındaki talepleri için bir dilekçe taslağı hazırlar. Başvuruyu öğrenci kendi seçtiği yöntemle gönderir. Araç hukuki danışmanlık değildir.

[Tarayıcıda kullan](https://oguzhankaygin.github.io/kvkk-basvuru-taslagi/)

## Kullanım

1. **Çevrimdışı kural modu.** Aydınlatma metnini yapıştırın veya PDF, Word (.docx) ya da .txt dosyasından açıp inceleyin (dosya cihazda okunur; üst bilgi ve sayfa numaraları atılır). İletişim adaylarını forma aktarın. Hakları seçin, taslağı kopyalayın, indirin veya yazdırın. Başvuru ve cevap tarihlerini izlemek için takvim dosyası indirebilirsiniz.
2. **Claude’da aç.** Yayımlanmış aydınlatma metni ve seçtiğiniz haklarla istemi hazırlayın. İstemi gözden geçirin, kişisel bilgi görürseniz kaynak metinden çıkarın. Panoya kopyalanan istemi kendi Claude hesabınıza yapıştırın.
3. **Claude’un yanıtını yapıştır.** Yanıtı araçta inceleyin. Aydınlatma metninde doğrulanabilen alıntılar gösterilir. Önerilen soruları seçerek dilekçeye ekleyebilirsiniz.

## Gizlilik

Form ve inceleme bu araçta tarayıcıda işlenir. Varsayılan olarak hiçbir form alanı kaydedilmez. Onay verirseniz yalnızca veri sorumlusunun unvanı ve seçilen haklar yerel depolamaya yazılır. T.C. kimlik no ve adres dahil diğer alanlar yerel depolamaya yazılmaz. **Verilerimi sil** düğmesi formu ve yerel kaydı temizler. Claude, öğrencinin istemi kendi hesabına yapıştırdığı harici hizmettir.

Aydınlatma metni dosyası (PDF, .docx, .txt) yalnızca tarayıcıda okunur. PDF okuyucu (PDF.js, Apache-2.0; [lisans metni](docs/lib/vendor/pdfjs-LICENSE)) ilk PDF açılışında bir kez indirilir ve sonra çevrimdışı da çalışır.

## Yerel çalıştırma

```sh
python3 -m http.server -d docs
```

Tarayıcıda `http://localhost:8000` adresini açın. Çevrimdışı kullanım için ilk yüklemede servis çalışanının kurulması gerekir. GitHub Pages için yayın klasörü `docs/` olarak seçilir.

## Test

Node.js 22 ile `npm test` çalıştırın. JavaScript dosyalarının sözdizimini denetlemek için:

```sh
for file in docs/*.js docs/lib/*.js; do node --check "$file" || exit 1; done
```

## Sınırlamalar

- Aydınlatma metni kuralları aday bulgu üretir. Şirket unvanını, adresini ve başvuru kanalını göndermeden önce kontrol edin.
- T.C. kimlik no denetimi biçim ve kontrol hanelerini sınar. Kimlik eşleştirmesi veri sorumlusu tarafından yapılır.
- Takvim dosyası girilen takvim günlerine göre hatırlatma oluşturur. Claude önerilerini eklemeden önce okuyun.
- Panoya kopyalama tarayıcı iznine bağlıdır. Erişim olmadığında elle kopyalanabilecek metin sunulur.

## Gerekli bilgiler

Yok.

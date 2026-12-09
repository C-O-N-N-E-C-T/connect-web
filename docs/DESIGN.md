# CONNECT Web Tasarım Dili

Bu belge connect-web (koordinatör ve yönetici paneli) için görsel ve metin kurallarını tanımlar.
Mobil uygulamanın kuralları (connect-android-ui) ile **aynı tasarım dilidir**. Renk paleti iki tarafta birebir
aynıdır. Platform farkı olan yerler bu belgede "Web farkı" diye açıkça işaretlenmiştir.

Yeni bir sayfa, bileşen veya stil eklerken önce bu belgeye, sonra `src/styles.css` içindeki mevcut sınıflara bak.

## 1. İlkeler

Panel bir afet sırasında, yorgun ve baskı altındaki kişilerce kullanılır. Kararlar şu sırayla verilir:

1. **Güvenlik:** Yanlış tıklama ciddi sonuç doğurmamalı. Yıkıcı işlemler onay penceresi ister.
2. **Okunabilirlik:** Ekran bir bakışta anlaşılmalı. Veritabanı adları, ham kimlikler ve teknik terimler
   kullanıcıya gösterilmez.
3. **Tutarlılık:** Mobil ile aynı renkler, aynı ton ve aynı terimler kullanılır.

Görsel karakter: sakin, kurumsal, güven veren. Ana ton laciverttir. Kırmızı yalnızca marka vurgusunda ve
tehlikeli işlemlerde kullanılır.

## 2. Renkler

Tüm renkler `src/styles.css` içindeki `:root` değişkenlerinden gelir. Bileşen stillerinde **ham hex yazılmaz**.
Yeni bir renk gerekiyorsa önce `:root`'a token olarak eklenir. Aynı token mobilde `ConnectPalette`'e de
eklenir; iki taraf birlikte güncellenir.

| Rol | Token | Değer | Kullanım |
|---|---|---|---|
| Ana ton | `--color-primary` | #1E3A5F | Başlıklar, birincil buton (veri ekranları), ikincil buton yazısı |
| Marka kırmızısı | `--color-alert` | #B42328 | Logo, kart üst şeridi, aktif sekme çizgisi, tehlikeli işlem butonu |
| Vurgu | `--color-accent` | #2563EB | Bağlantı, odak halkası |
| Metin | `--color-text` / `--color-text-muted` | #1F2937 / #4B5563 | Gövde / açıklama |
| Zemin | `--color-bg` | #EEF2F6 | Sayfa zemini, seçili satır |
| Yüzey | `--color-surface` / `--color-surface-muted` | #FFFFFF / #F8FAFC | Kart / filtre paneli, tablo satırı vurgusu |
| Çizgi | `--color-border` | #CBD5E1 | Kenarlık, tablo ayırıcı |
| Uyarı | `--color-warning-*` | sarı zemin, turuncu çizgi | Bilgilendirme kutusu, yasal uyarı |
| Hata | `--color-danger-*` | kırmızı tonlar | Hata kutusu, alan hatası, "Devre dışı" etiketi |
| Başarı | `--color-success-*` | yeşil tonlar | Başarı bildirimi, "Etkin" etiketi |
| Ana ton açık | `--color-primary-bg` / `--color-primary-border` | #EAF0F7 / #B6C6DA | Lacivert etiket (Koordinatör, Giriş/Çıkış) |
| Bilgi | `--color-info-*` | mavi tonlar | Bilgi etiketi (kazazede ve senkronizasyon işlemleri) |
| Pasif | `--color-disabled` | #64748B | Pasif buton |

Kurallar:

- Bir ekranda **en fazla bir** kırmızı dolu buton olur.
- Kırmızı "tehlike / geri alınamaz işlem" demektir. Başarı veya nötr bilgi için kullanılmaz.
- Metin kontrastı en az **WCAG AA** olmalıdır: normal metinde 4.5:1, büyük metinde 3:1.
- Durum yalnızca renkle verilmez, yanında her zaman metin bulunur ("Etkin", "Devre dışı", "Oturum yok").
- Tek ve açık tema kullanılır.

**Mobil karşılıkları.** Web'deki `--color-success*`, `--color-info*`, `--color-primary-bg/-border` ve
`--color-disabled` mobilde `ConnectPalette`'e eklendi: `Success*`, `Info*`, `PrimaryBackground/Border`,
`Disabled`. `--color-surface-muted` mobilde `InputBackground` ile aynıdır. Mobilde `ConnectPalette`'e de eklenmeleri gerekir. Örneğin yayın durumu "On" yeşili şu an
`BroadcastColors` içinde ham hex olarak duruyor.

## 3. Tipografi

Yazı tipi sistem fontudur (`system-ui`, Segoe UI, Roboto…). Kök boyut 16px'tir.

| Kullanım | Boyut | Ağırlık |
|---|---|---|
| Sayfa başlığı (`header h1`) | 1.3rem | 700, lacivert |
| Bölüm başlığı (`h2`) | 1.15rem | 600, lacivert |
| Alt başlık (`h3`) | ~1rem | 600, lacivert |
| Gövde | 1rem | 400 |
| Tablo | 0.92rem | 400 (başlık 600, soluk renk) |
| Etiket, açıklama, ipucu | 0.8125–0.875rem | 400–600 |

Kurallar:

- **En küçük metin 12px (0.75rem)'dir.** Yasal uyarı ve güvenlik bilgisi de bu sınırın altına düşmez.
- Geniş harf aralığı (`letter-spacing` 0.1em ve üstü) yalnızca kısa, tamamı büyük harfli etiketlerde
  kullanılır ("CONNECT"). Diğer başlıklarda en fazla 0.02em olur.
- Büyük harf metni kaynakta büyük harfle yazılır. `text-transform: uppercase` kullanılmaz, çünkü Türkçe i/İ
  dönüşümünü bozar.
- Saat ve tarih sütunlarında `font-variant-numeric: tabular-nums` kullanılır (`.cell-nowrap`). Böylece rakamlar
  alt alta hizalanır.

## 4. Yerleşim ve boşluk

- **Boşluk ölçeği: 4 · 8 · 12 · 16 · 20 · 24 · 32 px.** Bu değerlerin dışına çıkılmaz. Tek istisna, mobil kart
  iç boşluğuyla aynı olan 28px panel kenar boşluğudur.
- Panel kartı: beyaz yüzey, `--radius` (10px) köşe, yumuşak gölge, üstte marka şeridi. Normal genişlik
  720px'tir. Tablolu yönetici ekranları `main-wide` sınıfıyla 1200px kullanır.
- Köşe yarıçapları: input ve buton 8px, kart ve panel 10px, etiket (chip) tam yuvarlak.
- **Web farkı:** Mobilde kart köşesi 14dp'dir. Web'de mevcut 10px korunur, çünkü geniş tablolu ekranlarda daha
  sade durur.

**Panel kabuğu (`components/AppLayout.tsx`).** Tüm panel sayfaları giriş ekranıyla aynı görünümdedir:

- Zemin aynı açık gradyan, kareli ızgara ve sismograf izidir. Panelde iz daha soluktur (%20), çünkü ekran
  okumak içindir.
- Kart beyazdır, 12px köşelidir, üstte 4px kırmızı şerit ve giriş kartındaki gölgeyi taşır.
- Başlıkta solda CONNECT işareti (`BrandMark`), küçük kırmızı sistem satırı ve sayfa başlığı vardır. Sağda
  oturum açan kişinin profil simgesi, e-postası, rolü ve "Çıkış yap" bulunur.
- Yasal uyarı başlığın altında, sol şeritli tek satırlık sakin bir not olarak durur. Her zaman görünür.

**Profil simgesi.** Mobildeki `ic_profile_person` (baş ve omuz silueti) web'de `ProfileIcon` olarak
kullanılır; `ProfileAvatar` onu lacivert bir daire içinde gösterir (xs 28px, sm 40px, lg 64px). Simge
süstür (`aria-hidden`); anlamı yanındaki ad taşır. Kişinin göründüğü her yerde aynı simge kullanılır: panel
başlığı, kullanıcı listesi, kullanıcı profil kartı.

**Kullanıcı sayfası.** Tek bir profil kartından oluşur: solda büyük profil simgesi, ortada ad, e-posta ve
etiketler, sağda ilgili sayfalara giden butonlar. Altında "Kayıtlı cihazlar" ve "Hesap işlemleri" bölümleri
yer alır. Geri dönüş butonu sade görünümdedir (`button-link is-quiet`).

**Duyarlı (responsive) davranış**

- Filtre formu `auto-fit` ızgarasıdır ve dar ekranda tek sütuna iner.
- 640px altında form butonları tam genişliğe yayılır.
- Tablolar `.table-scroll` içinde yatay kaydırılır. Tablo hücreleri kart görünümüne dönüştürülmez, çünkü tablo
  anlamı ekran okuyucular için korunmalıdır.
- 480px altında panel kenar boşluğu 20px'e iner.

## 5. Butonlar

| Tür | Sınıf | Görünüm | Ne zaman |
|---|---|---|---|
| Birincil | `.button-primary` | Dolu lacivert, beyaz yazı | Veri ekranının ana işlemi: Filtrele, Yeni kullanıcı, Hesabı yeniden etkinleştir |
| İkincil | `.button-secondary` | Şeffaf, gri kenarlık, lacivert yazı | Temizle, Tekrar dene, Önceki/Sonraki, Çıkış yap |
| Tehlikeli | `.button-danger` | Dolu kırmızı | Geri alınması zor işlem (tüm oturumları kapat). Ekranda en fazla bir tane olur. |
| Tehlikeli (hafif) | `.button-danger-outline` | Kırmızı yazı, açık kırmızı kenarlık | Satır içi tehlikeli işlem (yalnızca bu cihazı iptal et) |

Kurallar:

- Tıklama alanı **en az 44px** yüksekliktedir. Mobilde bu değer 48dp'dir; web için WCAG 2.5.5 hedefi
  uygulanır.
- **Web farkı:** Mobilde birincil buton kırmızıdır, çünkü giriş ekranında tek bir işlem vardır. Web'in veri
  ekranlarında ise "Filtrele" gibi sıradan işlemler kırmızı olursa tehlikeli işlemlerle karışır. Bu yüzden
  web'de **birincil buton laciverttir**. Kırmızı dolu buton yalnızca giriş kartında ve tehlikeli işlemlerde
  kullanılır.
- Form butonlarında ikincil buton solda, birincil buton sağdadır (`Temizle | Filtrele`).
- Başka bir sayfaya götüren işlemler (← Kullanıcı listesi, Bu kullanıcıyla ilgili denetim kayıtları) **ikincil
  buton görünümünde bir bağlantıdır** (`<Link className="button-link">`). Gezinme anlamı korunur, metin içinde
  altı çizili mavi bağlantı olarak görünmez. Düz metin bağlantısı yalnızca tablo hücresindeki kişi adında
  kullanılır.
- Tehlikeli işlem önce onay penceresi (`ConfirmDialog tone="danger"`) açar. İşlem doğrudan yapılmaz.
- İşlem sürerken buton pasifleşir ve metni değişir ("Çıkış yapılıyor…").

## 6. Formlar

- Her alanın görünür bir `<label>`'ı vardır. Yer tutucu (placeholder) etiketin yerine geçmez, yalnızca örnek
  verir.
- İpucu `.field-hint`, hata ise `.field-error` ile gösterilir. İkisi de alana `aria-describedby` ile bağlanır.
  Hatalı alanda `aria-invalid="true"` bulunur.
- Gönderimde ilk hatalı alana odak taşınır.
- Filtre formları `.filter-form` panelinde durur (açık gri yüzey, kenarlık, 20px iç boşluk). Butonlar son
  satırda sağa yaslanır.

**Filtre davranışı.**

- Seçim yapılan alanlar (liste, kişi seçimi, hazır aralık) **hemen uygulanır**. Elle yazılan alanlar, yani
  tarihler, yarım yazılabildiği için "Filtrele" butonuyla uygulanır.
- Uygulanan filtreler formun altında **etiket** olarak gösterilir ("İşlem: Giriş ×"). × bir filtreyi tek
  başına kaldırır.
- Zaman filtresinde hazır aralıklar bulunur: Son 1 saat, Bugün, Dün, Son 7 gün. Günler Türkiye takvimine
  göre hesaplanır; "Bugün" 00:00 TR'den başlar.
- Boş sonuçta "Filtreleri temizle" butonu gösterilir.

**Uzun seçim listeleri.** Yaklaşık 7'den fazla seçeneği olan `<select>` listeleri `<optgroup>` ile anlamlı
gruplara ayrılır. Örneğin işlem türü listesi dört gruba ayrılır: Oturum, Hesap ve cihaz yönetimi, Kazazede
kayıtları, Sistem. Grup içindeki sıra alfabetik değil, mantıksaldır (Giriş → Çıkış → Reddedilen giriş).
Gruplar `admin/labels.ts` içindeki `ACTION_TYPE_GROUPS` ile tanımlanır.

**Kişi seçimi.** Kullanıcıdan **UUID yazması istenmez.** Kişi alanları `admin/UserPicker.tsx` (combobox)
ile ad, soyad veya e-postayla aranır ve listeden seçilir.

- Arama Türkçe büyük/küçük harf kurallarıyla yapılır (İ/i, I/ı).
- Klavyeyle ↑/↓ tuşları gezer, Enter seçer, Esc kapatır.
- Kullanıcı olmayan bir kaydı (ör. kazazede kaydı) aramak için kimlik yapıştırılabilir.

**Pencereler (dialog).** Giriş kartıyla aynı köşe ve gölgeyi kullanır. Üst şerit normal pencerede lacivert,
tehlikeli onayda kırmızıdır. Şifre alanlarında giriş ekranındaki göster/gizle düğmesi bulunur.

## 7. Tablolar

- `<table className="data-table">` gizli bir `<caption>` taşır. Başlık hücreleri `scope="col"` kullanır.
- Sütun başlıkları kullanıcının dilindedir. **Veritabanı sütun adları (`device_id`, `target_record_id`),
  enum değerleri (`LOGIN`) ve "UTC" gibi teknik ekler gösterilmez.**
- Kişiler adıyla gösterilir, e-posta altında soluk satır olarak (`.cell-sub`) yer alır. Ad, kişinin
  sayfasına bağlantı verir.
- Cihaz adı olarak kaydedilen tarayıcı bilgisi (User-Agent: "Mozilla/5.0 (Windows NT…") gösterilmez. Bunun
  yerine `friendlyDeviceName` ile "Chrome · Windows" gibi okunur bir ad gösterilir; ham metin `title` ile
  görülebilir. Telefon modeli gibi gerçek adlar olduğu gibi kalır.
- Satırdan bir sayfaya gitmek için küçük buton görünümlü bağlantı kullanılır (`button-link button-link-sm`).
- Kullanıcı listesinde ad/e-posta araması ile rol ve durum filtresi bulunur. Bunlar URL'de tutulur
  (`?q&role&status`).
- Yükleme durumu `.loading` kutusuyla gösterilir: dönen gösterge ve "Yükleniyor…" metni. Hareket azaltma
  açıksa gösterge döndürülmez.
- Son 7 günün zamanları tam saatin altında soluk bir göreli zamanla gösterilir ("5 dk önce", "dün").
  Kesin saat her zaman birincil değerdir.
- Çoğu satırda boş kalan sütunlar (ör. "Etkilenen") yalnız sayfada dolu bir değer varsa gösterilir.
- Tablolar kendi kutusu içinde kayar ve başlık satırı sabit kalır.
- **Dar ekranda (640px altı)** denetim tablosunun her satırı bir karta dönüşür. Sütun adı, değerin üstünde
  küçük etiket olarak görünür (`data-label`).
- Denetim kaydındaki cihaz, işlemi yapanın kayıtlı cihaz listesinden okunur adıyla gösterilir. Her kişi
  için tek istek yapılır. Ad bulunamazsa kısa kimlik gösterilir.
- Başarı bildirimi (`Notice`) kapatma düğmesi taşır ve 8 saniye sonra kendiliğinden kapanır. Hatalar
  kendiliğinden kapanmaz.
- Her sayfa tarayıcı sekmesine kendi başlığını yazar (`useDocumentTitle`), örneğin "Denetim kayıtları ·
  Yönetici Paneli · CONNECT". Site simgesi CONNECT işaretidir (`public/favicon.svg`).
- Adı bilinmeyen kimlikler kısaltılmış gösterilir (`11111111…`, `.id-chip`). Tam kimlik `title` ile
  görülebilir.
- Bilinmeyen değer "—" ile gösterilir. Boş liste `.empty-state` kutusuyla, durumu anlatan bir cümleyle
  gösterilir ("Filtrelere uyan kayıt bulunamadı.").
- Durumlar `.status-pill` ile gösterilir (`status-ok`, `status-off`, `status-neutral`): metin, renk ve
  kenarlık birlikte kullanılır.
- **Rol ve işlem türü etiket (tag) olarak gösterilir** (`admin/Tags.tsx`, `.tag` + ton sınıfı). Her rolün ve
  Giriş/Çıkış gibi karşıt işlemlerin rengi farklıdır. Renk taramayı kolaylaştırır, anlamı her zaman metin
  taşır.

  | Ton | Roller | İşlemler |
  |---|---|---|
  | `tag-alert` (kırmızı) | Kurtarıcı (mobil mod rengi) | Hesap devre dışı bırakıldı |
  | `tag-primary` (lacivert) | Koordinatör | Kazazede listesi / kaydı görüntülendi |
  | `tag-violet` (mor) | Yönetici | — |
  | `tag-success` (yeşil) | — | Giriş |
  | `tag-neutral` (gri) | — | Çıkış, Saklama süresi temizliği, bilinmeyen tür |
  | `tag-warning` (amber) | — | Reddedilen giriş |
  | `tag-orange` (turuncu) | — | Cihaz iptal edildi |
  | `tag-info` (mavi) | — | Kullanıcı oluşturuldu |
  | `tag-teal` (camgöbeği yeşili) | — | Hesap yeniden etkinleştirildi |
  | `tag-cyan` (camgöbeği) | — | Kazazede kaydı güncellendi, Gözlem senkronizasyonu |

  Etiket renklerinin hepsi `:root` token'ıdır ve mobilde `ConnectPalette` içinde aynı değerlerle bulunur.
  Metin/zemin kontrastı AA'yı (4.5:1) karşılar.

- **Tablodaki kişi** mavi, altı çizili bir bağlantı değildir. Satır içinde bir "kişi kartı" (`.person-link`)
  olarak gösterilir: küçük profil simgesi, lacivert kalın ad ve altında e-posta. Kartın tamamı kullanıcı
  sayfasını açar. Üzerine gelince ya da odaklanınca kenarlık, beyaz zemin ve sağda "›" oku belirir;
  `title` "Kullanıcı sayfasını aç" der.

- **Sayfalama** (`components/Pagination.tsx`) liste boş değilse her zaman görünür, tek sayfada bile.
  Önceki/Sonraki butonları, "Sayfa N" ve kayıt aralığını ("Kayıt 1–25 · sayfa başına 25") gösterir.
  Gidilemeyen yön pasiftir.

## 8. Tarih ve saat

- Ekranda tüm zamanlar **Türkiye saatiyle (UTC+3)** gösterilir ve girilir. Gösterim biçimi
  `GG.AA.YYYY SS:dd:ss`'dir, örneğin `26.11.2026 12:05:03`.
- **Giriş önce gün, sonra ay, sonra yıl** sırasıyla yapılır: `GG.AA.YYYY SS:dd`. Tarayıcının
  `<input type="datetime-local">` alanı **kullanılmaz**, çünkü sırayı tarayıcı dili belirler (İngilizce
  tarayıcıda aa/gg/yyyy olur). Bunun yerine sayısal klavyeli bir metin alanı kullanılır; `maskTurkeyInput`
  yazarken nokta, boşluk ve iki nokta işaretlerini kendisi ekler. Saat yazılmazsa başlangıç için 00:00, bitiş
  için 23:59 alınır.
- Kullanılacak fonksiyonlar `src/lib/turkeyTime.ts` içindedir: `formatTurkeyTime` gösterim için;
  `turkeyInputToIso`, `isoToTurkeyInput` ve `maskTurkeyInput` form alanları için.
- Backend'e ve URL'ye her zaman UTC ISO (`…Z`) gider. Dönüşüm yalnızca ekran sınırında yapılır.
- Sütun başlığı "(TR saati)" ekini taşır. Filtre içeren sayfalarda "Saatler Türkiye saatiyle (UTC+3) gösterilir
  ve girilir." notu bulunur.
- `<time dateTime={iso}>` ile makine okunur değer korunur.

## 9. Metin

- Arayüz dili **Türkçedir.** Terimler mobil ile aynıdır: Kurtarıcı, Koordinatör, Yönetici, Kazazede.
- İşlem türleri `admin/labels.ts` içindeki `ACTION_TYPE_LABELS` ile gösterilir. Yeni bir backend işlem türü
  eklenince etiketi de buraya eklenir. Etiketi olmayan tür, ekranda olduğu gibi gösterilir; bu bir geçiş
  durumudur.
- Mesajlar kısa, somut ve emir kipindedir: "Listeden bir kullanıcı seçin…"
- Yasal uyarı (`SupplementaryDisclaimer`) metni değiştirilmez.

## 10. Erişilebilirlik

- Klavye odağı her zaman görünürdür: 3px `--color-focus` halkası ve 2px boşluk.
- Yükleme durumu `role="status"`, hata ise `role="alert"` ile duyurulur.
- Onay pencereleri odağı içinde tutar. Kapanınca odak anlamlı bir başlığa döner.
- `prefers-reduced-motion` ayarında geçiş animasyonları kapanır.

## 11. Kontrol listesi (PR öncesi)

- [ ] Ham hex yok; yeni renk `:root`'ta ve mobilde de tanımlı.
- [ ] Ekranda en fazla bir kırmızı dolu buton var; birincil buton lacivert.
- [ ] Ekranda veritabanı adı, enum adı, ham UUID veya "UTC" görünmüyor.
- [ ] Zamanlar Türkiye saatiyle; tarih GG.AA.YYYY sırasıyla giriliyor; backend'e UTC gidiyor.
- [ ] Rol ve işlem türü etiket olarak; sayfa geçişleri buton görünümlü bağlantı.
- [ ] Kişi seçimi adla yapılıyor, UUID yazdırılmıyor.
- [ ] Her alanın etiketi var; hata ve ipucu `aria-describedby` ile bağlı.
- [ ] Durumlar metinle de veriliyor; kontrast AA.
- [ ] 375px genişlikte sayfa kullanılabiliyor (form tek sütun, tablo yatay kayıyor).
- [ ] Boşluklar 4/8/12/16/20/24/32 ölçeğinde.

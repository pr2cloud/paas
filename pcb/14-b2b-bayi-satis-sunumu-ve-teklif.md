# 14. B2B Bayi ve Filo Satış Sunumu & Teklif Şablonu

## Pocket S3 Vault & Media Bridge — İş Ortaklığı Programı

> **Özet:** Kablo, sürücü ve internet bağımlılığı olmadan; siber güvenlik, kurumsal saha operasyonları, ulaşım filoları ve eğitim kurumları için **kredi kartı boyutunda (`85.6 × 54 × 6.8 mm`) taşınabilir Zero-Trust S3 Depolama ve Çevrimdışı İçerik Sunucusu.**

---

## 1. Yönetici Özeti: Müşterileriniz Neden Bu Ürünü Talep Ediyor?

Günümüz iş dünyasında ve mobil yaşamda üç kronik sorun çözümsüz kalmaktadır:
1. **Fiziksel Port ve Virüs Riski:** USB bellekler ve harici diskler, takıldıkları bilgisayar veya telefonlarla doğrudan blok seviyesinde (`FAT/exFAT`) iletişim kurar. Bu durum fidye yazılımlarının (ransomware) yayılmasına, veri sızıntısına ve mobil cihazlarda dönüştürücü/port uyumsuzluğuna yol açar.
2. **İnternetsiz Ortamda Yüksek Maliyet:** Şehirlerarası otobüsler, yatlar, uçaklar, şantiyeler ve kırsal okullar; yolcularına veya ekiplerine medya ve eğitim içeriği sunmak için yüksek maliyetli uydu/mobil veri paketlerine bağımlıdır.
3. **Çocuklar İçin Güvensiz Ekran Süresi:** Aileler seyahatlerde çocuklarına tablet verirken reklam, uygulama içi satın alma ve kontrolsüz internet algoritmalarından endişe duymaktadır.

**Pocket S3**, bu üç sorunu tek bir donanımla çözer: Kendisini asla USB disk olarak tanıtmaz; kendi **5 GHz Wi-Fi 6** ağını kurar, **TLS 1.3** şifreli tünel üzerinden **S3 Uyumlu (S3-Compatible) API** ve tarayıcı tabanlı interaktif arayüz (PWA) sunar.

---

## 2. Ürün Varyantları ve Teknik Üstünlükler

| Özellik | Varyant A: Pocket S3 Vault (Dahili 1 TB) | Varyant B: Pocket S3 Bridge (Çoklu Yuva) |
| :--- | :--- | :--- |
| **Hedef Kitle** | Kurumsal saha ekipleri, denetçiler, yöneticiler, aileler | Fotoğraf/video prodüksiyon, IT güvenliği, mevcut diski olanlar |
| **Depolama Yapısı** | Dahili 1 TB M.2 2230 NVMe SSD (LUKS2 Şifreli) | M.2 2230/2242 NVMe + UHS-II SD + USB-C Host Yuvası |
| **Fiziksel Yazma Koruması** | Yazılımsal Kova (Bucket) & IAM İzolasyonu | **Donanımsal Write-Blocker Anahtarı** (Adli bilişim seviyesi) |
| **Boyut & Kalınlık** | `85.6 × 54 × 6.8 mm` (Alüminyum CNC Gövde) | `85.6 × 54 × 7.8 mm` (Alüminyum CNC Gövde) |
| **Eşzamanlı Akış** | 4 Cihaza aynı anda takılmadan 1080p/4K video akışı | 4 Cihaza aynı anda takılmadan 1080p/4K video akışı |
| **İzole İşleme** | RAM (`tmpfs`) üzerinde iz bırakmayan belge düzenleme | RAM (`tmpfs`) üzerinde iz bırakmayan belge düzenleme |
| **Dahili Wasm Portallar** | Çevrimdışı Wikipedia/Dersler + Retro Oyun + Çocuk Kilidi | Çevrimdışı Wikipedia/Dersler + Retro Oyun + Çocuk Kilidi |

---

## 3. Dikey Pazar Çözümleri (Bayiler İçin Satış Senaryoları)

### A. Kurumsal IT, Siber Güvenlik ve Denetim Firmaları
* **Senaryo:** Müşteri sahasına giden denetçilerin veya mühendislerin USB bellek kullanmasının yasak olduğu yüksek güvenlikli kurumlar.
* **Değer Önerisi:** Fiziksel Write-Blocker anahtarı (`Varyant B`) ve `noexec` mimarisi sayesinde virüslü bir bilgisayardan dosya alırken dahi cihaza zararlı yazılım bulaşmaz. Belgeler RAM üzerinde düzenlenir ve iz bırakmadan silinir.

### B. Ulaşım ve Turizm Filoları (Otobüs, Yat, Karavan, Butik Otel)
* **Senaryo:** Yolculara internet maliyeti olmadan film, müzik, tur rehberi ve çocuk oyun portalı sunmak.
* **Değer Önerisi:** Koltuk arkası ekran altyapısına binlerce dolar harcamak yerine her araca/kamaraya yerleştirilen tek bir `Pocket S3`, yolcuların kendi telefon/tabletlerinden QR kod okutarak reklamsız sinema ve çocuk portalına bağlanmasını sağlar.

### C. Eğitim Kurumları ve Özel Okullar
* **Senaryo:** Öğrencilere internet bağlantısı gerektirmeyen, reklamsız ve filtreli dijital ders kütüphanesi sunmak.
* **Değer Önerisi:** İçine yüklenen ZIM (Wikipedia/Khan Academy) ve HTML5 etkileşimli ders paketleri sayesinde öğrenciler sıfır veri kotasıyla ders çalışır; ebeveyn/öğretmen zaman kilidi ile oyun ve video süreleri sınırlandırılır.

### D. Fotoğraf, Video ve Medya Prodüksiyon Bayileri
* **Senaryo:** Çekim sahasında SD kartlardaki ham görüntülerin yönetmene veya müşteriye anında kablosuz izletilmesi.
* **Değer Önerisi:** Kameradan çıkan SD kart `Varyant B` yuvasına takılır; ekip üyeleri kartı bilgisayara takıp silme riski olmadan kendi telefonlarından 4K önizleme yapar.

---

## 4. Bayi Kâr Marjı ve Fiyatlandırma Tablosu (Kasım 2026)

*Fiyatlar KDV hariç USD bazlıdır; faturalandırma günün TCMB/serbest piyasa kuru (`1 USD ≈ 50,80 TL`) üzerinden TL veya döviz bazlı yapılır.*

| Ürün Modeli | Tavsiye Edilen Son Kullanıcı Fiyatı (MSRP) | Standart Bayi Alış (%22–%25 İskonto) | Kurucu / Filo Bayi Alış (25+ Adet / %30 İskonto) | Bayi Birim Brüt Kârı |
| :--- | :--- | :--- | :--- | :--- |
| **Varyant B (Yuvalı Adaptör)** | **229 \$** *(~11.630 TL)* | **172 \$** *(~8.740 TL)* | **160 \$** *(~8.130 TL)* | **57 \$ – 69 \$** *(~2.900 – 3.500 TL)* |
| **Varyant A (Dahili 1 TB)** | **349 \$** *(~17.730 TL)* | **272 \$** *(~13.820 TL)* | **244 \$** *(~12.400 TL)* | **77 \$ – 105 \$** *(~3.910 – 5.330 TL)* |

### Bayilere Özel Ek Gelir (Bundle & Hizmet) Fırsatları
1. **Depolama Paketleme (Bundle) Kârı:** Bayiler `Varyant B` cihazını kendi stoklarındaki 1 TB / 2 TB NVMe SSD veya UHS-II SD kartlarla birleştirip hazır paket olarak satarak ek donanım marjı elde eder.
2. **İçerik ve Kurulum Hizmeti:** Turizm filoları veya okullar için cihazların içine kurumsal logo, özel ders arşivi veya tur rehberi yükleyerek **kurulum/danışmanlık bedeli** faturalandırabilir.

---

## 5. Bayi Başlangıç Paketi (Demo Kit Teklifi)

İş ortaklığına hızlı başlamak isteyen bayiler için tek seferlik özel tanıtım paketi:
* **1 × Varyant A (1 TB Yüklü Demo Cihaz)** + **1 × Varyant B (Çoklu Yuvalı Demo Cihaz)**
* Önceden yüklenmiş kurumsal sunum videoları, örnek ZIM ansiklopedi paketi ve çocuk koruma demo profili.
* Baskılı masaüstü QR tanıtım standı ve dijital satış kataloğu.
* **Kurucu Bayi Demo Paketi Özel Fiyatı:** **360 \$ + KDV** *(İlk 10 adetlik toplu siparişte demo bedelinin %50'si faturadan mahsup edilir).*

---

## 6. B2B Teklif ve Sözleşme Şablonu (Kopyala-Kullan)

```text
KONU: Pocket S3 Taşınabilir Zero-Trust Depolama & Çevrimdışı İçerik Sunucusu — Yetkili Bayi Teklifi

Sayın [Yetkili Adı / Firma Adı],

Kurumsal müşterilerinize ve saha ekiplerinize yönelik geliştirdiğimiz, kredi kartı boyutunda 
(6.8 mm inceliğinde), kablo ve internet bağlantısına ihtiyaç duymadan çalışan yeni nesil 
"Pocket S3 Vault & Media Bridge" ürün ailemiz için Yetkili Bayi İş Ortaklığı teklifimizi 
bilgilerinize sunarız.

Öne Çıkan Ticari Avantajlarınız:
- %25 ile %30 arasında yüksek bayi kâr marjı ve bölge/dikey koruma desteği,
- Sıfır bulut/abonelik maliyeti ile müşterilerinize tek seferde satabileceğiniz donanım-yazılım çözümü,
- Siber güvenlik, ulaşım filoları, eğitim kurumları ve medya prodüksiyon sektörlerinde hazır talep,
- 2 Yıl Üretici Donanım Garantisi ve ömür boyu ücretsiz A/B güvenlik güncellemeleri.

Talep etmeniz halinde ekibinize özel 15 dakikalık canlı ürün demosu gerçekleştirmek ve 
Kurucu Bayi Demo Paketi koşullarını paylaşmak isteriz.

Saygılarımızla,
[Adınız Soyadınız / Unvanınız]
[Firma Adı / İletişim Bilgileri]
```

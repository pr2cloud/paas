# 14. B2B Bayi Satış Sunumu ve Ticari Teklif Şablonu (Güncellenmiş Sürüm)

## 1. Yönetici Özeti ve Değer Önerisi (Ürün Ailesi)
**Pocket S3 Appliance**, taşınabilir depolama pazarındaki iki büyük kronik sorunu —**fiziksel port/kablo uyumsuzluğunu** ve **zararlı yazılım (virüs) bulaşma riskini**— donanım ve yazılım izolasyonuyla kökten çözen yeni nesil bir **çevrimdışı mikro bulut sunucusudur**. 

Klasik taşınabilir disklerin aksine kendisini hiçbir cihaza USB yığın depolama (Mass Storage) olarak bağlamaz; kendi şifreli **Wi-Fi 6 / 6E** ağını kurarak tarayıcı veya standart S3 API üzerinden **sıfır kurulumla (Zero-Config)** çalışır.

### Ürün Ailesi Konumlandırması
1. **Pocket S3 Air / Card (`6.8 – 7.8 mm`):** Bireysel profesyoneller, yöneticiler, gezginler ve küçük ekipler (1–6 kullanıcı) için cüzdan boyutunda ultra ince model (**Varyant A: Dahili 1 TB** ve **Varyant B: Yuvalı Adaptör**).
2. **Pocket S3 Pro / Enterprise (`15 mm`):** Kurumsal saha ekipleri, otobüs/yat filoları, film setleri ve 25–30 kişilik geçici ofisler için **çift M.2 2280 NVMe (RAID-1)**, **Wi-Fi 6E 2x2 MU-MIMO** ve **2.5GbE** portlu taşınabilir kurumsal sunucu.

---

## 2. Hedef Dikey Pazarlar ve Satış Senaryoları

### A. Kurumsal IT, Denetim ve Siber Güvenlik Firmaları (Air + Pro)
* **Sorun:** Denetçilerin ve saha mühendislerinin müşteri bilgisayarlarına USB bellek takması yasaktır; bulut erişimi ise kapalı ağlarda (hava boşluklu / air-gapped) mümkün değildir.
* **Çözüm:** **Varyant B (Write-Blocker)** veya **Pro Enterprise** ile harici diskler donanımsal yazma korumasıyla taranır; belgeler cihazın **RAM (`tmpfs`)** alanında izole düzenlenir.

### B. Ulaşım ve Turizm Filoları (Otobüs, Yat, Karavan, Butik Otel) (Pro Enterprise)
* **Sorun:** Yolculara internet üzerinden film/eğlence sunmak yüksek uydu/mobil veri maliyeti yaratır ve bağlantı sık sık kopar.
* **Çözüm:** **Pocket S3 Pro**, aylık sıfır internet maliyetiyle aynı anda **25–30 yolcuya** 4K/1080p film, çevrimdışı Wikipedia/ders portalı ve **ekran süresi kotalı çocuk oyun/çizgi film merkezi** sunar.

### C. Eğitim Kurumları ve Özel Okullar (Air + Pro)
* **Sorun:** Öğrencilere dağıtılan içeriklerde internet kaynaklı reklamlar, zararlı yazılımlar ve dikkat dağıtıcı algoritmalar bulunur.
* **Çözüm:** Dış internete kapalı (Air-Gapped) ağ üzerinde müfredat videoları, etkileşimli ders kitapları (`.zim`/SCORM) ve yaş grubuna göre kilitlenmiş çocuk koruma profilleri sunulur.

### D. Medya Prodüksiyon, Fotoğraf ve Video Ekipleri (Pro Enterprise)
* **Sorun:** Çekim sahasında SD kartlardaki ham görüntüleri yedeklemek için dizüstü bilgisayar taşıma zorunluluğu ve disk bozulma riski.
* **Çözüm:** **Çift M.2 2280 RAID-1** aynalama özelliği sayesinde sahada anında yedekleme yapılır; yönetmen ve müşteriler kendi tabletlerinden çekimleri kablosuz olarak izler.

---

## 3. Bayi Fiyatlandırma ve Kâr Marjı Tablosu (KDV Hariç)
*(Referans Kur: 1 USD = 50,80 TL)*

| Model / Paket | Tavsiye Son Kullanıcı (MSRP) | Standart Bayi Alış (%22–25 İskonto) | Kurucu Bayi Alış (%28–30 İskonto) | Bayi Birim Net Kârı |
| :--- | :--- | :--- | :--- | :--- |
| **Air — Varyant B (Yuvalı Adaptör)** | 229 $ (~11.630 TL) | 172 $ (~8.740 TL) | 160 $ (~8.130 TL) | **57 $ – 69 $ (2.895 – 3.505 TL)** |
| **Air — Varyant A (Dahili 1 TB)** | 349 $ (~17.730 TL) | 272 $ (~13.820 TL) | 251 $ (~12.750 TL) | **77 $ – 98 $ (3.910 – 4.980 TL)** |
| **Pro — Barebone (Çift M.2 2280 Yuvalı)** | 449 $ (~22.810 TL) | 345 $ (~17.525 TL) | 314 $ (~15.950 TL) | **104 $ – 135 $ (5.280 – 6.860 TL)** |
| **Pro — 4 TB Kurumsal Vault (RAID Hazır)** | 849 $ (~43.130 TL) | 640 $ (~32.510 TL) | 594 $ (~30.175 TL) | **209 $ – 255 $ (10.615 – 12.955 TL)** |
| **Kurumsal MDM & White-Label Lisansı (Yıllık)** | 49 $ / cihaz | 32 $ / cihaz | 29 $ / cihaz | **17 $ – 20 $ / yıl (Yinelenen Gelir)** |

---

## 4. Kurucu Bayi Başlangıç Paketleri

### Paket 1: Standart B2B Başlangıç Kiti (10 Adet Karışık)
* **İçerik:** 6 adet Air Varyant B + 2 adet Air Varyant A + 2 adet Pro Barebone.
* **Avantajlar:** Tüm modellerde **%28–30 Kurucu Bayi İskontosu**, 1 adet ücretsiz mağaza/saha demo ünitesi, 90 gün bölge koruma önceliği ve ortak teknik eğitim desteği.

### Paket 2: Kurumsal Filo & Entegratör Paketi (25 Adet)
* **İçerik:** Müşteri dikeyine göre özelleştirilebilir Air ve Pro dağılımı + ilk 1 yıl ücretsiz Merkezi Filo Yönetimi (MDM) paneli.
* **Avantajlar:** Açılış ekranında ve kutuda **bayiye özel marka logosu (Co-Branding / White-Label)** seçeneği ve 48 saat içinde birebir donanım değişim (RMA) garantisi.

---

## 5. Bayi Adaylarına Gönderilecek Teklif E-Posta / Sunum Metni

> **Konu:** Yeni Nesil Donanım İş Ortaklığı: Sıfır Virüs Riskli, Kredi Kartı Boyutunda Çevrimdışı S3 Sunucu Ailesi
> 
> Sayın **[Yetkili Adı / Firma Adı]**,
> 
> Kurumsal müşterilerinizin ve saha ekiplerinizin veri taşıma, medya paylaşımı ve siber güvenlik süreçlerini kökten değiştiren **Pocket S3 Air** ve **Pocket S3 Pro** donanım ailemiz için seçkin çözüm ortakları ağımızı genişletiyoruz.
> 
> **Neden Mevcut Müşterileriniz Bu Ürünü Talep Edecek?**
> * **Zero-Mount Güvenlik:** Bilgisayara veya telefona kablo ile bağlanmaz; kendi şifreli Wi-Fi 6/6E ağını kurarak virüs bulaşma ve port uyumsuzluğu riskini sıfırlar.
> * **Kredi Kartı İnceliği & Pro Gücü:** Air serisi yalnızca **6.8 mm** kalınlığında cüzdana sığarken; Pro serisi **çift M.2 2280 yuvası** ve **2.5GbE** desteğiyle aynı anda **30 kullanıcıya** kesintisiz hizmet verir.
> * **Aylık Maliyetsiz İçerik & Çocuk Koruma Merkezi:** Ulaşım filoları, okullar ve aileler için internetsiz ortamda film akışı, çevrimdışı ansiklopedi ve ekran süresi kotalı güvenli çocuk portalı sunar.
> 
> **İş Ortaklığı Avantajlarımız:**
> * Donanım satışında **%22 ile %30 arası net bayi kâr marjı**,
> * Kurumsal müşteriler için **yıllık MDM yazılım lisansı** üzerinden düzenli tekrarlayan gelir,
> * Kendi stokunuzdaki M.2 NVMe veya microSD kartları **Yuvalı (Barebone)** modellerle birleştirerek yüksek marjlı paketler oluşturma esnekliği.
> 
> Teknik şartnameyi ve size özel **Kurucu Bayi Demo Paketi** koşullarını paylaşabilmemiz için bu hafta 15 dakikalık kısa bir çevrimiçi görüşme planlayabilir miyiz?
> 
> Saygılarımızla,  
> **[Adınız Soyadınız / Unvanınız]**  
> **[Şirket Adı & İletişim Bilgileri]**

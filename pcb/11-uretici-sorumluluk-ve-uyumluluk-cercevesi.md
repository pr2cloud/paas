# 11. Üretici Sorumluluk ve Yasal Uyumluluk Çerçevesi

## 1. Yönetici Özeti ve Konumlandırma
Ticari pazara sunulacak olan **Pocket S3 Mobile Server** (Varyant A ve Varyant B); üretici tarafından yönetilen bir bulut hizmeti değil, son kullanıcıya izole bir donanım ve işlem ortamı sunan **"Kendi Kendine Yönetilen (Self-Managed) Çevrimdışı Donanım Aracı"** olarak konumlandırılır.

Bu konumlandırma, üreticiyi veri içeriği ve şifre kurtarma yükümlülüklerinden korurken; fiziksel donanım güvenliği, radyo frekans uyumluluğu ve çekirdek yazılım kararlılığı konusundaki sorumluluk sınırlarını kesinleştirir.

---

## 2. Paylaşımlı Sorumluluk Matrisi

| Katman / Alan | Üreticinin Sorumluluğu | Son Kullanıcının Sorumluluğu |
| :--- | :--- | :--- |
| **Fiziksel Donanım & Pil** | Üretim hatalarına karşı yasal garanti süresi boyunca onarım/değişim; LiPo şarj/ısı koruma devrelerinin çalışması. | Cihazı fiziksel darbe, sıvı teması, ezilme ve aşırı sıcaktan (>60°C) korumak. |
| **Veri Bütünlüğü & Yedekleme** | Depolama arayüzünün (NVMe/SD/USB) teknik spesifikasyonlara uygun çalışmasını sağlamak. | Kritik verilerin ikincil bir ortama yedeklenmesi; donanım arızası kaynaklı veri kaybı riskini yönetmek. |
| **Şifreleme & Erişim (Zero-Knowledge)** | LUKS2 ve Local Root CA algoritmalarının standartlara uygun çalışmasını sağlamak. | Yönetici PIN/Passkey ve S3 `Secret Key` bilgilerini saklamak (kayıp anahtar kurtarılamaz). |
| **Çekirdek Yazılım (Firmware)** | Bilinen kritik güvenlik açıkları (CVE) için kriptografik imzalı A/B güncellemeleri yayınlamak. | Yayınlanan yazılım güncellemelerini indirmek ve cihaza yüklemek. |
| **Ağ & Yerel Erişim** | Varsayılan olarak WPA2/WPA3 şifreleme, `ap_isolate=1` ve kapalı port politikası sunmak. | Misafir QR kodlarını yetkisiz kişilerle paylaşmamak ve ağ modunu (AP/Köprü) doğru seçmek. |
| **Barındırılan İçerik & Sandbox** | Çalıştırılabilir dosya engelini (`noexec`) ve RAM (`tmpfs`) oturum izolasyonunu sağlamak. | Cihaza yüklenen dosyaların telif hakları, yasallığı ve kaynak güvenliği. |

---

## 3. Zero-Knowledge İlkesi ve Veri Kaybı Sınırları

1. **Kriptografik Kurtarma İmkansızlığı:** Cihaz üzerinde üreticiye ait hiçbir arka kapı (backdoor), ana anahtar (master key) veya uzaktan erişim kanalı bulunmaz. Kullanıcının kendi belirlediği LUKS2 şifresini veya erişim anahtarlarını unutması durumunda üretici teknik destek ekibi dahil hiç kimse verilere erişemez.
2. **Salt-Okunur Yazma Koruması (Varyant B):** Fiziksel Write-Blocker anahtarı açıkken cihazın hedef diske yazma yapmayacağı donanımsal olarak tasarlanmıştır; ancak kullanıcının anahtarı "Yazma Açık (R/W)" konumuna getirerek kendi verilerini silmesi veya üzerine yazmasından üretici sorumlu tutulamaz.
3. **Sınırlı Garanti Kapsamı:** Yasal garanti (Türkiye'de 2 yıl) yalnızca donanım bileşenlerinin fiziksel değişimini veya onarımını kapsar; arızalanan depolama biriminden veri kurtarma (Data Recovery) hizmeti garanti kapsamı dışındadır.

---

## 4. Fiziksel, Elektriksel ve Termal Güvenlik Yükümlülükleri

Kredi kartı boyutunda (`85.6 × 54 × 6.8–7.8 mm`) ve dahili lityum polimer (LiPo) bataryalı bir elektronik cihaz olarak üreticinin doğrudan yasal ürün sorumluluğu (Product Liability) kapsamındaki zorunluluklar:

* **Termal Güvenlik Standardı (IEC/EN 62368-1):** 4 eşzamanlı kullanıcı akışı ve tam şarj yükü altında CNC alüminyum dış kasa yüzey sıcaklığının insan cildi için güvenli dokunma sınırını (**48°C**) aşmaması donanım tasarım ve doğrulama testleriyle garanti altına alınır.
* **Batarya Koruma Devresi (PCM / NTC):** Bataryanın aşırı şarj, aşırı deşarj, kısa devre ve yüksek sıcaklık (>65°C) durumlarında donanımsal olarak akımı kesmesi sağlanır. Kullanım kılavuzunda cihazın kapalı araç içi gibi yüksek sıcaklıklı ortamlarda bırakılmaması ve delinmemesi gerektiği açıkça uyarılır.
* **Şarj Adaptörü Uyumluluğu:** Cihaz standart USB-C 5V/3A (15W) girişiyle çalışır; standart dışı yüksek voltajlı (modifiye) güç kaynaklarının kullanımından doğacak hasarlar garanti dışıdır.

---

## 5. Yasal Mevzuat, CE/RED ve KVKK/GDPR Uyumu

### A. Radyo ve Elektromanyetik Uygunluk (CE / RED / RoHS / WEEE)
* **Radyo Ekipmanları Direktifi (2014/53/EU - RED):** Cihazın 5 GHz Wi-Fi yayın gücünün bölgesel yasal sınırlar içinde kaldığı (ETSI EN 301 893) akredite laboratuvar testleri ve **AB Uygunluk Beyanı (Declaration of Conformity)** ile belgelenir.
* **Çevresel Uygunluk:** Üretimde kurşun ve zararlı maddelerin kısıtlandığı (**RoHS**) ve kullanım ömrü dolan cihazların elektronik atık kapsamında geri dönüştürülmesi gerektiği (**WEEE** sembolü) ürün ambalajında ve kılavuzda belirtilir.

### B. Veri Gizliliği (KVKK & GDPR Konumu)
* Cihaz tamamen çevrimdışı (air-gapped) çalışacak şekilde tasarlanmıştır ve üretici sunucularına hiçbir kullanıcı dosyası, kullanım istatistiği veya konum verisi (telemetri) göndermez.
* Bu mimari gereği üretici, 6698 sayılı **KVKK** ve Avrupa **GDPR** mevzuatı kapsamında **"Veri İşleyen" (Data Processor) değildir**. Cihaz içinde saklanan kişisel verilerin hukuki sorumluluğu tamamen cihaz sahibine (**"Veri Sorumlusu"**) aittir.

---

## 6. EULA (Son Kullanıcı Lisans Sözleşmesi) Temel Maddeleri

Ürün kutusu içinde ve ilk kurulum (Captive Portal) ekranında kullanıcının onayına sunulacak sözleşme özeti:

1. **Lisans Kapsamı:** Cihaz üzerindeki gömülü yazılımın mülkiyeti üreticiye aittir; kullanıcıya yalnızca satın aldığı donanım üzerinde sınırsız süreli kullanım hakkı (lisans) verilir. Açık kaynak bileşenlerin (Linux Kernel, Go, MIT/BSD kütüphaneleri) lisans bildirimleri (SBOM) cihaz arayüzündeki *"Hakkında / Lisanslar"* sekmesinde sunulur.
2. **Dolaylı Zararların Hariç Tutulması:** Cihazın ticari veya kurumsal ortamlarda kullanımında; kablosuz sinyal kesintisi, pil tükenmesi veya donanım arızası nedeniyle meydana gelebilecek **iş kaybı, kâr mahrumiyeti, operasyonel gecikme veya üçüncü parti tazminat taleplerinden** üretici sorumlu değildir.
3. **Yüksek Riskli Kullanım Kısıtı:** Cihaz; nükleer tesisler, hava trafik kontrolü, yaşam destek üniteleri veya kritik savunma sistemleri gibi kesintisiz çalışma gerektiren hayati altyapılarda tekil depolama/iletişim birimi olarak kullanılmak üzere tasarlanmamıştır.
4. **Garanti Dışı Bırakan Müdahaleler:** Salt-okunur sistem kilidinin (Read-Only RootFS) kırılması, üretici imzası taşımayan özel yazılım (custom firmware) yüklenmesi veya cihaz kasasının açılması donanım ve yazılım garantisini geçersiz kılar.

*Not: Bu belge mühendislik ve ticari ürün uyumluluk standartlarını tanımlar; ürün seri üretime ve satışa sunulmadan önce EULA ve Garanti Belgesi metinlerinin bilişim ve ticaret hukuku uzmanlarınca son onayı tamamlanmalıdır.*

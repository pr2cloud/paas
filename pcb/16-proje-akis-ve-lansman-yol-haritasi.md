# 16. Uçtan Uca Proje Akışı, Şirketleşme, Üretim ve Lansman Yol Haritası

## 1. Genel Bakış ve Zaman Çizelgesi (16–20 Hafta)

**Pocket S3** donanım-yazılım (appliance) ürününün Ar-Ge prototipleme aşamasından şirketleşmeye, yasal sertifikasyonlara, kısmi üretime (SKD) ve B2B bayi lansmanına kadar tüm yaşam döngüsü **5 ana fazda** kurgulanmıştır:

```text
[FAZ 1: AR-GE & PROTOTİP] ──► [FAZ 2: ŞİRKET & RUHSAT] ──► [FAZ 3: TEST & SERTİFİKA] ──► [FAZ 4: KISMİ ÜRETİM] ──► [FAZ 5: BAYİ SATIŞI]
       (Hafta 1–4)                  (Hafta 3–5)                  (Hafta 5–8)                  (Hafta 8–12)              (Hafta 12+)
```

---

## 2. Faz Bazlı Operasyonel Plan ve Çıktılar

### Faz 1: Ar-Ge ve İlk Çalışan Prototip (Hafta 1–4)
* **Yazılım Çekirdeği & Gömülü PWA:**
  * Seçilen ARM64 geliştirme kartı (`Radxa Zero 3W` / `RPi CM4`) üzerinde salt-okunur (`ro`) Linux imajının hazırlanması.
  * Go tabanlı **S3 + AWS SigV4 + HTTP Range + RAM (`tmpfs`) Sandbox + Otomatik Local CA TLS 1.3** sunucu motorunun derlenmesi.
  * Sıfır dış bağımlılıklı PWA arayüzü, ebeveyn/çocuk zaman kotası ara katmanı (`parental_guard.go`) ve Wasm çevrimdışı içerik okuyucularının entegrasyonu.
* **PCB & Kasa Mühendisliği:**
  * KiCad üzerinde 4 katmanlı (`0.8 mm`) taşıyıcı kartın (Air `6.8–7.8 mm` veya Pro `15 mm`) çizilmesi, M.2 oyuk (cutout) yerleşimi ve `BQ25895` + `TPS63070` Power-Path güç devresi şeması.
  * `AL6061-T6` CNC alüminyum gövde ve Polikarbonat RF pencere CAD çizimlerinin üretime hazır hale getirilmesi.
* **Faz Çıktısı:** Elde çalışan 3–5 adet mühendislik numunesi (**EVT**).

### Faz 2: Şirket Kurulumu, Ruhsatlar ve Fikri Mülkiyet (Hafta 3–5)
* **Şirket Yapılanması & Ar-Ge Teşvikleri:**
  * Üretim ve B2B satış faaliyetleri için Limited veya Anonim Şirket kuruluşu.
  * Ar-Ge personel ve kurumlar vergisi istisnalarından yararlanmak için **Teknopark / Teknoloji Geliştirme Bölgesi** başvurusunun değerlendirilmesi.
* **Resmi NACE Kodları & İşyeri Ruhsatı:**
  * Şirket ana sözleşmesine **Bilgisayar ve Çevre Birimleri İmalatı (`26.20`)**, **Yazılım Geliştirme (`62.01`)** ve **Toptan Ticaret** NACE kodlarının eklenmesi.
  * İç bünye montaj, yazılım basımı ve kalite test atölyesi için ilgili belediyeden **İşyeri Açma ve Çalışma Ruhsatı** alınması.
* **Marka & Hukuki Uyum:**
  * Ürün markası ve logosu için **TÜRKPATENT** marka tescil başvurusu.
  * Açık kaynak yazılım lisans bildirimlerinin (**SBOM / NOTICE**), **EULA (Son Kullanıcı Lisans Sözleşmesi)** ve Garanti Belgesi metinlerinin bilişim/ticaret hukuku uzmanı tarafından onaylanması.
* **Faz Çıktısı:** Yasal olarak fatura kesebilen, üretim ruhsatlı ve marka başvurusu tamamlanmış ticari yapı.

### Faz 3: Laboratuvar Testleri ve Yasal Sertifikasyon (Hafta 5–8)
* **İç Bünye Mühendislik ve Stres Testleri (DVT):**
  * 4–30 eşzamanlı kullanıcı altında Wi-Fi 5 GHz / 6E bant genişliği ve HTTP Range video akış kararlılığı testi.
  * `IEC/EN 62368-1` standardına uygun olarak tam yük altında dış kasa yüzey sıcaklığının (`<48°C`) doğrulanması.
  * LiPo pil şarj/deşarj döngüsü, aşırı akım/ısı koruması ve LUKS2 disk şifreleme güvenlik testleri.
* **Akredite Laboratuvar Sertifikasyonu (CE-RED / EMC / LVD):**
  * Ön sertifikalı (Pre-certified) Wi-Fi modülü avantajı kullanılarak akredite laboratuvarda radyo frekansı (`ETSI EN 301 893`), elektromanyetik uyumluluk (`EMC`) ve elektriksel güvenlik (`LVD`) testlerinin tamamlanması.
* **Resmi Uygunluk ve Sanayi Kayıtları:**
  * **AB Uygunluk Beyanı (Declaration of Conformity - DoC)** hazırlanması, **RoHS / WEEE** çevre beyanları ve **Sanayi Sicil Belgesi / Kapasite Raporu** başvurusu.
* **Faz Çıktısı:** Yasal satışa uygun **CE belgeli** tasarım doğrulama numuneleri (**DVT**).

### Faz 4: Kısmi Üretim (SKD) ve Kalite Kontrol (Hafta 8–12)
* **Fason Tedarik ve Üretim (Hafta 8–10):**
  * 100 adetlik pilot parti için 4 katmanlı PCB üretimi ve SMD komponent dizgisinin (EMS) verilmesi.
  * CNC alüminyum kasaların, polikarbonat RF pencerelerinin ve termal pedlerin kestirilmesi.
* **İç Bünye Montaj, Yazılım Basımı ve Test (Hafta 11–12):**
  * SOM modüllerinin (`CM4`/`Radxa CM3`/`CM5`) takılması, batarya ve E-Ink ekran montajı.
  * İmzalı A/B salt-okunur işletim sistemi imajının ve cihaz bazlı seri numaralarının yüklenmesi.
  * Her cihazın otomatik test düzeneğinde (**Test Jig**) RF, USB-C güç, Write-Blocker anahtarı ve hız testlerinden geçirilmesi.
  * Garanti belgesi, güvenlik uyarı kartı ve hızlı başlangıç QR kılavuzu ile kutulama.
* **Faz Çıktısı:** Satışa hazır 100 adetlik ilk ticari parti (**PVT** — 85 adet stok + 15 adet bayi demo kiti).

### Faz 5: Düşük Reklamlı B2B Bayi Lansmanı ve Ölçekleme (Hafta 12+)
* **Kurucu Bayi Kanalı Aktivasyonu:**
  * Kurumsal IT entegratörleri, siber güvenlik danışmanları, otobüs/yat filo tedarikçileri ve eğitim teknolojisi bayilerine **15 adet demo kitinin** teslim edilmesi.
* **Ön Sipariş ve Başa Baş (Break-Even) Hedefi:**
  * İlk 10 kurucu bayiye yüksek iskonto (%25–%30) ile peşin/ön ödemeli başlangıç paketlerinin satılması.
  * **~110–140 adetlik** toplam satışta (yaklaşık 4. ayda) Ar-Ge, sertifikasyon ve kalıp giderleri dahil tüm başlangıç yatırımının geri kazanılması.
* **2. Parti Ölçekleme (500+ Adet) & Tekrarlayan Gelir:**
  * 500 adetlik 2. üretim partisine geçilerek birim BOM maliyetinin %15–20 düşürülmesi.
  * Kurumsal Pro müşterilerine yıllık merkezi filo yönetimi (**MDM**) ve otomatik bulut senkronizasyon yazılım lisansı sunulması.

---

## 3. Kritik Yol (Critical Path) ve Risk Yönetimi Matrisi

| Aşama | En Kritik Darboğaz | Teknik / Ticari Risk Azaltma Stratejisi |
| :--- | :--- | :--- |
| **Ar-Ge → Sertifika** | CE-RED radyo testlerinin uzaması veya kalması | Sıfırdan Wi-Fi çipi tasarlamak yerine **ön sertifikalı (Pre-certified) SOM/Wi-Fi modülü** kullanmak |
| **Şirket → Ruhsat** | Montaj atölyesi ruhsat ve Sanayi Sicil süreçleri | Üretimi **SKD (kısmi montaj)** olarak tanımlayıp ağır sanayi sınıfına girmeden hafif montaj ruhsatı almak |
| **Üretim → Nakit Akışı** | 1 TB / 4 TB NVMe SSD'lerin yüksek stok maliyeti | İlk partide ağırlıklı olarak **yuvalı (Barebone) modelleri** üretip SSD sermayesini bayiye/müşteriye bırakmak |
| **Satış → Kârlılık** | Son kullanıcı dijital reklam maliyetlerinin (CAC) kârı eritmesi | Bireysel reklam yerine **B2B bayi ve filo kanalına** odaklanarak düşük maliyetli toplu satış yapmak |

---

## 4. Lansman Öncesi Son Kontrol Listesi (Go-to-Market Checklist)

* [ ] **Donanım & Termal:** 4–30 kullanıcı yük testinde dış kasa sıcaklığı `48°C` altında doğrulandı.
* [ ] **Yazılım & Güvenlik:** A/B atomik güncelleme geri dönüşü (Watchdog Rollback) ve LUKS2 şifreleme test edildi.
* [ ] **Yasal & Sertifika:** CE-RED test raporu, AB Uygunluk Beyanı (DoC) ve TÜRKPATENT başvurusu tamamlandı.
* [ ] **Hukuki Dokümanlar:** EULA, Garanti Belgesi, KVKK bilgi notu ve Açık Kaynak Lisans Bildirimi (SBOM) kutu içeriğine eklendi.
* [ ] **Satış Kanalı:** 15 adet bayi demo kiti ve B2B fiyat/iskonto kataloğu hazırlandı.

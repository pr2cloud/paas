# Donanım Mühendisliği, PCB Yerleşimi ve Kasa Tasarımı

## 1. Fiziksel Hedefler ve Mekanik Sınırlar
Cihazın taşınabilirlik standardını yakalaması için kredi kartı ölçüleri referans alınmıştır:
* **Genişlik × Uzunluk:** `85.6 mm × 54.0 mm`
* **Kalınlık Hedefi:**
  * **Varyant A (Dahili Depolama):** `6.8 mm`
  * **Varyant B (Yuvalı / Adaptör Versiyonu):** `7.8 mm`
* **Toplam Ağırlık:** ~55 – 70 gram (CNC Alüminyum gövde ve batarya dahil)

---

## 2. Z-Ekseni Yükseklik Bütçesi (Stack-up Analizi)

4–8 mm kalınlık sınırını aşmamak için bileşenler üst üste bindirilmez; **düzlemsel (co-planar)** dizilim ve **PCB içi oyuk (cutout)** tekniği uygulanır.

### Varyant A: Standalone Model (`6.8 mm`)
| Katman (Alttan Üste) | Kalınlık | Mühendislik Detayı |
| :--- | :--- | :--- |
| **Alt Kasa Kapağı** | `0.8 mm` | Eloksallı CNC Alüminyum (Pasif soğutucu yüzey) |
| **Termal Ped** | `0.2 mm` | Elektriksel yalıtımlı yüksek iletkenlikli silikon ped |
| **Taşıyıcı Ana Kart (PCB)** | `0.8 mm` | 4 Katmanlı FR-4, empedans kontrollü PCIe & USB hatları |
| **İşlemci Modülü (SOM)** | `4.2 mm` | Radxa CM3 / CM5 veya RPi CM4 (1.5 mm düşük profilli B2B konnektör) |
| **Üst Kasa Kapağı** | `0.8 mm` | CNC Alüminyum + Üst kenarda RF geçirgen polikarbonat pencere |
| **TOPLAM KALINLIK** | **`6.8 mm`** | *Kredi kartı formunda kapalı kasa* |

### Varyant B: Yuvalı & Adaptör Modeli (`7.8 mm`)
Varyant B'de dışarıdan kolayca takılıp çıkarılabilen yaylı (push-push) M.2 2230 veya microSD yuvası ve fiziksel **Write-Blocker (Yazma Koruması)** sürgü anahtarı için kasa kalınlığı `1.0 mm` artırılarak `7.8 mm` seviyesinde tutulur.

---

## 3. Düzlemsel Bileşen Yerleşimi (PCB Layout)

### Varyant A Yerleşim Planı
```text
┌──────────────────────────────────────────────────────────────────────┐ 54.0 mm
│ ┌──────────────────────────────┐  ┌────────────────────────────────┐ │
│ │                              │  │     M.2 2230 NVMe SSD          │ │
│ │   SOM MODÜL                  │  │     (22 × 30 × 2.1 mm)          │ │
│ │   (RPi CM4 / Radxa CM3)      │  │     [PCB Oyuğu İçine Gömülü]   │ │
│ │   (55.0 × 40.0 × 4.2 mm)     │  └────────────────────────────────┘ │
│ │                              │  ┌────────────────────────────────┐ │
│ │                              │  │  İnce LiPo Batarya (3.7V)      │ │
│ └──────────────────────────────┘  │  (28 × 45 × 3.2 mm - 1200mAh)  │ │
│ [USB-C Güç] [Güç Butonu] [e-Ink] └────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
                                 85.6 mm
```

### Varyant B (Adaptör & Yuvalı) Ek Donanım Mimarisi
```text
┌──────────────────────────────────────────────────────────────────────┐ 54.0 mm
│ ┌──────────────────────────────┐  ┌────────────────────────────────┐ │
│ │                              │  │  [DIŞ YUVA] M.2 2230 NVMe Slot │ │
│ │   SOM MODÜL                  │  │  (Kızaklı / Kapaklı Erişim)    │ │
│ │   (55.0 × 40.0 × 4.2 mm)     │  └────────────────────────────────┘ │
│ │                              │  ┌──────────────┐ ┌───────────────┐ │
│ │                              │  │ microSD Slot │ │ Tampon LiPo   │ │
│ └──────────────────────────────┘  │ (Push-Push)  │ │ (800mAh)      │ │
│ [USB-C Güç] [USB-C Host] [RO Sw]  └──────────────┘ └───────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
                                 85.6 mm
```
* **RO Sw (Hardware Write-Blocker Anahtarı):** Varyant B'nin yan kenarında bulunan fiziksel 2 konumlu anahtardır. Konum `LOCK` (Kilitli) iken PCIe/USB/SD veri hatlarındaki yazma yetkilendirme pinleri (WP) donanım seviyesinde kesilir ve işletim sistemi diski yalnızca `read-only` olarak görür.
* **USB-C Host Portu (Varyant B):** Harici bir USB flash bellek veya taşınabilir SSD bağlandığında, güç dağıtım anahtarı (TI TPS2553) üzerinden akım sınırlaması uygulanarak takılan diskin ana kartı çökertmesi engellenir.

---

## 4. Güç Yönetimi ve Kesintisiz Geçiş (Power-Path)

Sistem tam yük altında (4 kullanıcı Wi-Fi 6 akışı + NVMe okuma/yazma) ortalama **3.2W – 4.2W** güç tüketir.

```text
[USB-C Girişi (5V/3A)] ──► [CC Kontrolcü (5.1kΩ Pull-Down)]
                                     │
                                     ▼
                       [TI BQ25895 PMIC] ◄───► [3.7V LiPo Batarya + NTC Isı Sensörü]
                       (Dynamic Power-Path)
                                     │ (VSYS: 3.7V - 4.2V)
                                     ▼
                       [TI TPS63070 Buck-Boost Dönüştürücü]
                       (Sabit 5.0V / 3A Regülasyon - %95 Verim)
                                     │
                 ┌───────────────────┼───────────────────┐
                 ▼                   ▼                   ▼
        [SOM Modül (5V)]    [M.2 NVMe (3.3V LDO)]  [Watchdog / Güvenlik MCU]
```

* **Kesintisiz Geçiş (Power-Path):** USB-C kablosu takılıyken sistem doğrudan adaptörden beslenir ve batarya şarj edilir. Kablo çekildiğinde mikrosaniyeler içinde bataryaya geçilir; aktif medya akışları ve dosya aktarımları kesilmez.
* **Termal Koruma:** Kasa içi sıcaklık NTC sensörü ile sürekli izlenir. 65°C üzerine çıkılırsa işlemci frekansı kademeli düşürülür (thermal throttling); 75°C'de sistem güvenli kapanma (graceful shutdown) başlatır.

---

## 5. Kasa Üstü Arayüz ve RF Mühendisliği
* **1.02" E-Ink Bilgi Ekranı:** Cihaz kapalıyken dahi pil tüketmeden bağlantı QR kodunu, cihaz modunu (Read-Only / Read-Write) ve kalan depolama yüzdesini gösterir.
* **RF Penceresi:** Alüminyum gövdenin Faraday kafesi etkisi yaratıp Wi-Fi 6 sinyalini kesmemesi için antenin bulunduğu üst dar kenar **polikarbonat / ABS** malzemeden üretilir.

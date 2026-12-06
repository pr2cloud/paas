# 08 — PCB Şema Mimarisi, Üretim Kuralları ve BOM (Malzeme Listesi)

Bu doküman; **Pocket S3 & Sandbox Appliance** projesinin donanım mühendisliği paketini oluşturur. Kredi kartı boyutlarında (`85.6 × 54.0 mm`) ve `6.8 mm` (Varyant A) / `7.8 mm` (Varyant B) kalınlık sınırında üretilecek 4 katmanlı (4-Layer) taşıyıcı kartın (Carrier Board) elektriksel blok şemalarını, PCB yerleşim/empedans kurallarını ve PCBA üretim evlerine (JLCPCB / PCBWay / yerel SMT hatları) doğrudan verilebilecek **BOM (Bill of Materials)** tablosunu içerir.

---

## 1. Elektriksel Blok Şema ve Güç Ağacı (Power Tree)

Cihaz; harici USB-C kaynağından beslenirken bataryayı şarj eden, kablo çekildiğinde mikrosaniyeler içinde bataryaya kesintisiz geçiş yapan (Dynamic Power-Path) ve voltaj düşümlerine karşı 5.0V çıkışını sabit tutan çift aşamalı bir güç mimarisi kullanır.

```text
[USB-C Mid-Mount (J1)]
   ├── CC1 / CC2 ──► [2x 5.1kΩ Pull-Down] (Standart 5V/3A UFP Tanımlama)
   ├── D+ / D-   ──► [ESD Koruma (USBLC6-2SC6)] ──► [SOM USB2 OTG / Konsol]
   └── VBUS (5V) ──► [OVP / Ters Akım Koruması]
                         │
                         ▼
               [TI BQ25895RTWR (U2)] ◄───► [3.7V LiPo Batarya + 10k NTC (J2)]
               (I2C Yönetimli Power-Path & 3A LiPo Şarj)
                         │ (VSYS: 3.5V – 4.35V)
                         ▼
               [TI TPS63070RNMR (U3)]
               (Senkron Buck-Boost Dönüştürücü -> Sabit 5.0V / 3.0A)
                         │
        ┌────────────────┼────────────────┬────────────────────┐
        ▼                ▼                ▼                    ▼
[SOM Modül (U1)]  [3.3V LDO/Buck]  [3.3V / 1.8V LDO]   [Güvenlik MCU (U4)]
(RPi CM4 /        (TI TPS62130)    (TI TLV75533P)      (STM32G030F6P6)
 Radxa CM3)            │                  │             - Watchdog Reset
                       ▼                  ▼             - NTC Isı Kesici
             [M.2 2230 NVMe (J3)]   [1.02" E-Ink (J4)]  - Panic Lock Butonu
             (3.3V / 2.5A Max)      (SPI Arayüzü)
```

---

## 2. Donanım Alt Sistemleri ve Bağlantı Detayları

### A. SOM Modül Arayüzü (`U1` — RPi CM4 / Radxa CM3 Uyumlu)
* **Konnektör:** 2 adet **Hirose DF40C-100DS-0.4V(51)** (100-pin, 0.4 mm pitch) dişi B2B konnektör.
* **Yükseklik Seçimi:** `1.5 mm` istifleme yüksekliğine (stacking height) sahip `DF40C` serisi seçilir. Bu sayede SOM modül ile taşıyıcı PCB arasındaki boşluk 1.5 mm'de tutulur ve modülün üst yüzeyi PCB tabanından yalnızca `4.2 mm` yukarıda kalır.
* **Aktif Hatlar:**
  * `PCIe Gen2 x1` (TX±, RX±, CLK±) → M.2 2230 Key-M soketine gider.
  * `USB 2.0 Host` → Varyant B'de yüksek hızlı USB 3.2/2.0 kart okuyucu köprüsüne (`GL3224`) gider.
  * `SPI0 + GPIO` → 1.02" E-Ink durum ekranını sürer.
  * `I2C1` → BQ25895 şarj entegresi ve STM32G0 güvenlik mikrodenetleyicisi ile haberleşir.

### B. M.2 2230 NVMe Yuvası ve PCB Oyuğu (`J3`)
* **Konnektör:** **Amphenol MDT420M01001** (H=2.3 mm düşük profilli M.2 Key-M soket) veya **Lotus SMA-M2-2.3H**.
* **PCB Cutout (Oyuk) Ölçüsü:** `22.6 mm × 30.8 mm` dikdörtgen freze kesimi. SSD kartı PCB'nin içine gömülür; arka yüzeye taşmasını önlemek için alt alüminyum kapak üzerindeki yalıtım pedine yaslanır.
* **Kapasitör Filtreleme:** NVMe yazma sıçramalarında voltaj çökmesini önlemek için M.2 soketinin hemen yanına `2 × 47µF (0805)` ve `4 × 100nF (0402)` seramik dekuplaj kapasitörleri yerleştirilir.

### C. Varyant B Özel Devreleri (Çoklu Yuva & Donanımsal Write-Blocker)
1. **USB 3.0 / SDXC Çoklu Köprü Entegresi (`U5` — Genesys Logic GL3224):** Tek bir yonga üzerinden hem UHS-I microSD yuvasını (`J5`) hem de harici USB-C Host portunu (`J6`) yönetir.
2. **Donanımsal Yazma Koruması (Hardware Write-Blocker):**
   * **microSD Yuvası (`J5`):** Yuvanın mekanik `WP (Write Protect)` pini ile `GL3224` kontrolcüsünün `WP` girişi arasına fiziksel bir sürgülü mikro anahtar (`SW2`) bağlanır. Anahtar "Kilitli" konumdayken kontrolcü donanım seviyesinde yazma komutlarını (CMD24/CMD25) reddeder.
   * **Harici USB/NVMe Hattı:** Fiziksel anahtar ikinci kutbu (DPDT) üzerinden `U4 (STM32G0)` güvenlik denetleyicisine sinyal gönderir; yazılım katmanı sürücüyü çekirdek seviyesinde `blockdev --setro` ile kilitler.

---

## 3. 4 Katmanlı (4-Layer) PCB Tasarım ve Üretim Kuralları

Yüksek hızlı `PCIe Gen2 (5 Gbps)` ve `USB 2.0/3.0` sinyallerinin kredi kartı boyutundaki dar alanda bozulmadan iletilmesi için **0.8 mm toplam kalınlıkta 4 katmanlı yığın (Stack-up)** zorunludur:

### Katman Yığını (JLCPCB JLC04161H-7628 veya Eşdeğeri — 0.8 mm)
| Katman | İşlev | Bakır Kalınlığı | Teknik Kural |
| :--- | :--- | :--- | :--- |
| **L1 (Top Layer)** | Sinyal + Komponent Yerleşimi | 1 oz (35 µm) | PCIe/USB diferansiyel çiftler, kısa güç hatları |
| **L2 (Inner 1)** | **Kesintisiz Toprak Düzlemi (GND)** | 0.5 oz (17.5 µm) | Yüksek hızlı hatlar için kesintisiz referans düzlemi |
| **L3 (Inner 2)** | Güç Düzlemi (`5V_SYS`, `3V3_NVME`) | 0.5 oz (17.5 µm) | Geniş bakır adalar (polygon pour) |
| **L4 (Bottom Layer)** | **Tamamen Düz (Komponentsiz)** | 1 oz (35 µm) | Alt alüminyum kasaya tam temas için sıfır komponent |

### Kritik Yerleşim (Layout) Kuralları
1. **Diferansiyel Empedans Kontrolü:**
   * `PCIe TX± / RX±` ve `PCIe CLK±` hatları **85 Ω (±10%)** diferansiyel empedansa göre çizilmelidir.
   * `USB D+ / D-` hatları **90 Ω (±10%)** diferansiyel empedansa göre yönlendirilmelidir.
   * Diferansiyel çiftler arası uzunluk farkı (intra-pair skew) **0.15 mm (6 mil)** değerini aşmamalıdır.
2. **RF (Wi-Fi) İzolasyon Bölgesi (Keep-Out Zone):** SOM modülün üzerindeki yerleşik antenin altına denk gelen `15 mm × 8 mm` alanda L1, L2, L3 ve L4 katmanlarının tamamında bakır kaplama (GND/Power) boşaltılmalıdır.
3. **Mekanik Tolerans:** Kart dış ölçüleri `85.0 mm × 53.4 mm` tutulur; kasa duvar kalınlığı (`0.3 mm` yan duvarlar) eklendiğinde bitmiş ürün tam kredi kartı ölçüsü olan `85.6 mm × 54.0 mm` boyutuna oturur.

---

## 4. Malzeme Listesi — BOM (Bill of Materials)

Aşağıdaki liste, 1 adet taşıyıcı kartın üretimi için gereken ana aktif ve mekanik bileşenleri içerir (pasif direnç/kapasitör grupları standart 0402/0603 SMD paketlerdir):

| Ref | Bileşen Adı / İşlevi | Üretici & Parça Kodu (MPN) | Paket / Ölçü | Adet | Ortak / Varyant |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **U1** | İşlemci Modülü (SOM) | Raspberry Pi **CM4004000** (4GB RAM, Wi-Fi, Lite) veya **Radxa CM3** | 55 × 40 mm | 1 | Ortak |
| **J1A, J1B** | SOM B2B Konnektör (H=1.5mm) | Hirose **DF40C-100DS-0.4V(51)** | SMD 0.4mm | 2 | Ortak |
| **U2** | Power-Path & LiPo Şarj Entegresi | Texas Instruments **BQ25895RTWR** | WQFN-24 | 1 | Ortak |
| **U3** | 5V/3A Buck-Boost Dönüştürücü | Texas Instruments **TPS63070RNMR** | VQFN-15 | 1 | Ortak |
| **U4** | 3.3V/3A Senkron Buck (NVMe) | Texas Instruments **TPS62130RGTR** | QFN-16 | 1 | Ortak |
| **U5** | Güvenlik & Watchdog MCU | STMicroelectronics **STM32G030F6P6** | TSSOP-20 | 1 | Ortak |
| **U6** | 3.3V Düşük Gürültülü LDO (Ekran) | Texas Instruments **TLV75533PDBVR** | SOT-23-5 | 1 | Ortak |
| **D1** | USB-C ESD Koruma Diyodu | STMicroelectronics **USBLC6-2SC6** | SOT-23-6 | 1 | Ortak |
| **J1** | Mid-Mount İnce USB-C Portu | GCT **USB4125-GF-A** (Mid-Mount, 16-pin) | SMD Mid-Mount | 1 | Ortak |
| **J2** | Batarya Konnektörü (Düşük Profil) | JST **BM03B-ACHSS-GAN-TF** (1.25mm pitch) | SMD Horizontal | 1 | Ortak |
| **J3** | M.2 Key-M Soket (H=2.3mm) | Amphenol **MDT420M01001** | SMD M.2 | 1 | Ortak |
| **J4** | E-Ink Ekran FPC Konnektörü | Molex **503480-2400** (24-pin, 0.5mm, H=1.0mm) | SMD ZIF | 1 | Ortak |
| **DISP1** | 1.02" E-Ink Durum Ekranı | Good Display **GDEW0102T4** (128×80 px) | 32.6 × 18.6 × 1.18 mm | 1 | Ortak |
| **BAT1** | Ultra İnce LiPo Batarya | Özel Ölçü **302845** (3.7V, 1200mAh, NTC'li) | 28 × 45 × 3.0 mm | 1 | Ortak |
| **SW1** | Yan Kenar Güç / Panic Butonu | Alps Alpine **SKRPACE010** (Yandan basmalı) | 4.2 × 3.2 × 1.45 mm | 1 | Ortak |
| **U7** | USB 3.0 / SDXC Kart Köprüsü | Genesys Logic **GL3224-OBA02** | QFN-48 | 1 | **Sadece Varyant B** |
| **J5** | Push-Push microSD Yuvası | Molex **503398-1892** (H=1.42mm, WP pinli) | SMD Ultra-Thin | 1 | **Sadece Varyant B** |
| **J6** | Harici Disk USB-C Host Portu | GCT **USB4125-GF-A** | SMD Mid-Mount | 1 | **Sadece Varyant B** |
| **SW2** | Fiziksel Write-Blocker Anahtarı | C&K **JS202011SCQN** (DPDT Sürgülü) | SMD Sub-miniature | 1 | **Sadece Varyant B** |

---

## 5. Prototip PCB Sipariş ve Üretim Kontrol Listesi

KiCad 8.0+ üzerinde çizim tamamlandıktan sonra üretim evine (JLCPCB / PCBWay) gönderilecek pakette şu dosyalar yer almalıdır:

1. **Gerber & Drill Dosyaları (`.zip`):**
   * `F_Cu`, `In1_Cu`, `In2_Cu`, `B_Cu`, `F_Mask`, `B_Mask`, `F_Silkscreen`, `Edge_Cuts` (M.2 2230 oyuk kesimi `Edge_Cuts` katmanında kapalı poligon olarak tanımlanmalıdır).
   * `NPTH` (Kaplamasız) ve `PTH` (Kaplamalı) delik dosyaları (Excellon formatı).
2. **Üretim Parametreleri (Fab Notes):**
   * **Board Thickness:** `0.8 mm`
   * **Layer Count:** `4 Layers`
   * **Surface Finish:** `ENIG (Electroless Nickel Immersion Gold)` — 0.4 mm pitch Hirose B2B konnektörlerin düzlemsel lehimlenmesi için HASL yerine ENIG zorunludur.
   * **Impedance Control:** `Evet (L1/L2 Referanslı 85Ω ve 90Ω diferansiyel çiftler)`.
3. **PCBA (Dizgi) Dosyaları:**
   * `BOM.csv` (Üretici parça kodları ve LCSC/DigiKey eşleşmeleri ile) ve `CPL.csv` (Component Placement / Pick-and-Place koordinat dosyası).
   * Sadece **Top Side (Üst Yüzey)** dizgisi seçilir; alt yüzeyde komponent olmadığı için çift taraflı dizgi maliyeti sıfırlanır.

---

## 6. Kasa ve Mekanik Üretim Spesifikasyonları (CNC + RF Pencere)

* **Ana Gövde (Alt ve Üst Kapak):** `AL6061-T6` havacılık alüminyumu, CNC freze ile tek bloktan işlenir ve mat siyah/uzay grisi **tip-II eloksal (anodize)** kaplanır.
* **Alt Kapak İç Cep:** SOM modülün arka yüzeyi ve M.2 2230 SSD'nin oturduğu bölgede `0.3 mm` derinliğinde cep açılır; bu alana `0.2 mm` kalınlığında **3M 5590H** veya **Laird Tflex HD90000** yalıtımlı termal ped yapıştırılır.
* **RF Pencere Parçası:** Wi-Fi anteninin baktığı üst dar kenar (`85.6 × 6.8 mm` kesitli U-profil), siyah **Polikarbonat (PC)** veya **POM (Delrin)** malzemeden CNC ile işlenip alüminyum gövdeye geçmeli tırnaklarla (snap-fit) kilitlenir.
* **Kasa Birleştirme Vidaları:** Alt ve üst alüminyum kapaklar, 4 köşeden `M1.4 × 4 mm` havşa başlı (countersunk) siyah paslanmaz Torx vidalarla kasa yüzeyine sıfır olacak şekilde kapatılır.

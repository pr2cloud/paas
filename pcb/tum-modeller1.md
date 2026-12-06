---
title: "Pocket S3 Donanım Varyantları ve Ürün Ailesi Referansı"
description: "πr² Cloud taşınabilir S3 cihaz ailesi için konuşulan tüm donanım modelleri, hazır kasa setleri, özel CM4 PCB varyantları, teknik farklar ve maliyet matrisi."
outline: [2,3]
sidebarTitle: "Tüm Donanım Varyantları"
index: 0
isContent: true
hidden: false
status: "published"
tags: ["pr2cloud", "pocket-s3", "hardware-variants", "raspberry-pi-5", "cm4", "geekworm", "pisugar", "bom", "architecture"]
---

# Pocket S3 Donanım Varyantları ve Ürün Ailesi Referansı

::: info Tek Yazılım Çekirdeği — Modüler Donanım Ailesi
Bu doküman; **Pocket S3** projesi kapsamında değerlendirilen **hazır (COTS) endüstriyel setlerden** seri üretim **özel CM4 PCB** modellerine kadar tüm donanım varyantlarını, fiziksel ölçülerini, ağ/güç yeteneklerini ve birim maliyetlerini tek kaynakta toplar. Tüm modeller aynı `pocket-s3` Go çekirdeği, Salt-Okunur (Read-Only) OS, LUKS2 şifreli `/opt/pr2data` dizini ve `pr2cloud` senkronizasyon mimarisiyle çalışır.
:::

---

## 1. Karar Verilen 3 Ana Ürün Segmenti (Ürün Ailesi)

Pazar konumlandırması ve üretim sırasına göre belirlenen ana ürün ailesi 3 katmandan oluşur:

| Segment / Ürün Adı | Mimari Taban | Kalınlık & Form | Güç / Batarya Yapısı | Ağ & Bağlantı | Hedef Kitle & Faz |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Kalın: Endüstriyel & Başlangıç**<br>*(Pocket S3 Industrial)* | Raspberry Pi 5 (4 GB) + Hazır Metal Kasa Seti | **~42 – 56 mm**<br>Endüstriyel metal veya Clean-Face kasa | **Dahili UPS** (`Geekworm X1200/X1202` veya `PiSugar 3 Plus`) | **Açık Gigabit Ethernet (RJ45)** + Dahili Wi-Fi (`50+` istemci router köprüsü) | **Faz 1 (Hemen Bugün):** B2B saha, otobüs/VIP filo, tekne, prodüksiyon, ilk demo. |
| **2. Orta: Son Kullanıcı Amiral Gemisi**<br>*(Pocket S3 Go)* | Özel CM4 Taşıyıcı PCB (`85.6×54 mm`) + PiSugar | **~18.5 – 19.0 mm**<br>İnce powerbank inceliği | **PiSugar 3 Plus (5000 mAh)** (Alt pogo-pin montajlı) | Dahili Wi-Fi (`8–12` istemci) + Harici U.FL anten | **Faz 2 (30+ Adet):** Bireysel son kullanıcılar (B2C), gezginler, aileler. |
| **3. İnce: White-Label & Ofis**<br>*(Pocket S3 Desk / OEM)* | **Aynı Özel CM4 PCB** (Pilsiz montaj) | **~7.5 mm**<br>Akıllı telefon inceliği (`0.75 cm`) | **Pilsiz — USB-C 5V/3A** (Masaüstü standlı veya adaptörlü) | Dahili Wi-Fi + Harici U.FL anten (Opsiyonel USB-Ethernet) | **Faz 2 / Faz 3:** Avukat/mali müşavir ofisleri, oteller, fason/white-label bayiler. |

---

#### 2. Değerlendirilen Tüm Donanım Konfigürasyonları (Detaylı Karşılaştırma)

##### A. Hazır (Sıfır PCB Ar-Ge'si) Raspberry Pi 5 Modelleri
Hemen bugün tedarik edilip 15 dakikada monte edilebilen, CE/FCC/UN38.3 sertifikalı modüllerden oluşan modellerdir:

| Model Kodu | Bileşen Listesi (SKU) | Boyut & Fiziksel Özellik | Çalışma Süresi & Güç | Yaklaşık Maliyet *(SSD Hariç)* |
| :--- | :--- | :--- | :--- | :--- |
| **Model A1: Endüstriyel Bataryalı Metal Set** *(Önerilen Faz 1)* | • Raspberry Pi 5 (4 GB) + Official Active Cooler<br>• **Geekworm X1200** (2× 18650) veya **X1202** (4× 18650) UPS<br>• **Geekworm X1001** M.2 NVMe HAT<br>• **Geekworm P580** Metal Kasa + Silikon Port Tıpaları<br>• 32 GB SanDisk Extreme A2 microSD | • Fabrikasyon siyah çelik/alüminyum gövde.<br>• **Gigabit Ethernet** ve USB-C portları açıkta.<br>• Üst kapağa lazer logo basılabilir. | • `X1200` (7.000 mAh): **4–5 saat**<br>• `X1202` (14.000 mAh): **9–10 saat**<br>• `5.1V / 5A` tam yük desteği & Soft Shutdown. | **~11.920 ₺** *(X1200)*<br>**~12.870 ₺** *(X1202)* |
| **Model A2: Clean-Face Kapalı Kutu** *(Kompakt Küp)* | • Raspberry Pi 5 (4 GB)<br>• **PiSugar 3 Plus (5000 mAh)**<br>• Waveshare PCIe M.2 HAT+ & Soğutucu<br>• `92 × 63 × 42 mm` Kızaklı ASA/PA12 Kasa | • **42 mm** kalınlık.<br>• Tüm USB/Ethernet portları içeride kapalı (sadece şarj USB-C ve güç sürgüsü dışarıda). | • 5000 mAh LiPo: **3.5–4.5 saat** aktif, **9+ saat** bekleme.<br>• I2C (`0x57`) pil yüzdesi + 2 sn dokunma koruması. | **~11.365 ₺** |
| **Model A3: Sabit / Powerbank'li Pro Set** *(Pilsiz Pi 5)* | • Raspberry Pi 5 (4 GB)<br>• **Argon NEO 5 M.2 NVMe** Alüminyum Kasa<br>• Harici 30W USB-C PD Powerbank (opsiyonel) | • Döküm alüminyum, dahili PWM fanlı.<br>• Gigabit Ethernet portu açıkta.<br>• Masada veya harici powerbank ile kullanılır. | • Prizde kesintisiz; 10.000 mAh 30W PD powerbank ile **5–6 saat**. | **~9.600 ₺** *(Powerbank hariç)* |

---

##### B. Compute Module 4 (CM4) Hazır ve Özel PCB Modelleri
Pi 5 üzerindeki yüksek USB-A/Ethernet soketlerinin kaldırıldığı, işletim sisteminin dahili eMMC üzerinde bulunduğu kompakt modellerdir:

| Model Kodu | Bileşen Listesi | Boyut & Termal Tasarım | Güç & Pil Yapısı | Yaklaşık Maliyet *(SSD Hariç)* |
| :--- | :--- | :--- | :--- | :--- |
| **Model B1: CM4 Hazır Bataryalı Board** *(Ara Prototip)* | • CM4 (`CM4102032` — 2GB RAM, 32GB eMMC, Wireless)<br>• **Waveshare CM4-IO-BASE-UPS** (Dahili NVMe + 3× 18650 yuvalı tek kart)<br>• Alüminyum Soğutucu + U.FL Anten | • Tek kart üzerinde CM4, NVMe ve 3 pil yan yana durur.<br>• Modül ileride özel PCB'ye sökülüp takılabilir. | • 3× 18650 pil (**10.500 mAh**): **4–5 saat** tam yük, **11+ saat** bekleme. | **~11.715 – 13.290 ₺** |
| **Model B2: Özel CM4 PCB — Bataryalı** *(Faz 2 Amiral Gemisi)* | • Toptan CM4 (`CM4102016` / `CM4102032`)<br>• **Özel Tasarım PCB (`85.6 × 54 mm`)**<br>• Alt pogo-pin ile **PiSugar 3 Plus**<br>• CNC Alüminyum Kasa + U.FL Anten | • **~18.5 – 19.0 mm** kalınlık.<br>• Kredi kartı yüzey alanında ince powerbank formu. | • PiSugar 3 Plus (5000 mAh) ile tam I2C pil kontrolü ve Soft Shutdown. | **~6.800 ₺** *(100+ adet toptan)*<br>**~10.300 ₺** *(10–20 adet)* |
| **Model B3: Özel CM4 PCB — İnce / White-Label** *(Faz 2/3 Ofis)* | • **Model B2 ile Birebir Aynı Özel PCB**<br>• Altına PiSugar takılmaz (Pilsiz montaj)<br>• Fansız CNC Eloksallı Alüminyum Kasa | • **~7.5 mm** (`0.75 cm` — akıllı telefon inceliği).<br>• `0.5 mm` termal pedle ısıyı doğrudan CNC kasaya aktarır. | • **Pilsiz** — Doğrudan USB-C `5V / 3A` giriş (masaüstü standı veya adaptör). | **~4.950 ₺** *(100+ adet toptan)* |

---

#### 3. Depolama (NVMe SSD) Maliyet Eklentisi
Yukarıdaki tüm modellere kullanım amacına göre aşağıdaki M.2 2280 PCIe NVMe SSD seçeneklerinden biri eklenir:
* **1 TB M.2 NVMe SSD** *(Kioxia Exceria G2 / Kingston NV2 — DRAM'li/düşük güç tüketimli)*: **+ ~3.200 ₺**
* **2 TB M.2 NVMe SSD** *(Samsung 990 EVO Plus / Kingston NV3)*: **+ ~14.000 ₺**

---

#### 4. Tek Bakışta Seçim Özeti

1. **Bugün hemen satışa başlamak ve kurumsal sahaya (50+ kullanıcı router köprülü) çıkmak için:** **Model A1 (`Geekworm X1200/X1202 + X1001 + P580` Metal Kasa)** seçilir. Sıfır PCB Ar-Ge maliyeti vardır, Ethernet portu açıktır ve kendi lazer logonuzla hemen kutulanabilir.
2. **İlk satışlardan gelen gelirle son kullanıcıya (B2C) ve kurumsal bayilere (White-Label) açılmak için:** Tek bir **`85.6 × 54 mm` Özel CM4 PCB** çizdirilir. Bu tek anakarttan hem **Model B2 (`19 mm` PiSugar bataryalı)** hem de **Model B3 (`7.5 mm` pilsiz ince ofis/fason)** varyantları hiçbir devre değişikliği olmadan üretilir.


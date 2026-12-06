---
title: "Üretim Maliyeti, Süre Planı ve Kârlılık Analizi"
description: "Pocket S3 & Sandbox Mobile Server projesi için kısmi üretim (SKD) modeli, 100 ve 500 adetlik birim maliyet tabloları, düşük reklam bütçeli B2B bayi satış kanalı ve başa baş (break-even) nakit akışı senaryosu."
outline: [2, 3]
sidebarTitle: "Üretim Maliyeti & Kârlılık"
index: 120
isContent: true
hidden: false
status: "published"
tags: ["pocket-s3", "manufacturing", "cost-analysis", "b2b", "channel-sales", "break-even", "skd"]
---

### Üretim Maliyeti, Süre Planı ve Kârlılık Analizi

::: info Finansal ve Operasyonel Özet
Bu doküman; **Pocket S3 & Sandbox Mobile Server** cihazının sıfırdan fabrika yatırımı gerektirmeyen **Kısmi Üretim (SKD — Semi-Knocked Down)** modeliyle pazara sunulması, **100 adetlik pilot parti** ve **500 adetlik ölçek** birim maliyetleri, düşük reklam bütçeli **B2B bayi satış stratejisi** ve **6 aylık başa baş (break-even)** nakit akışı projeksiyonunu içerir.
*(Not: Tüm hesaplamalarda Kasım 2026 güncel piyasa koşulları ve **1 USD = 50,80 TL** kuru baz alınmıştır.)*
:::

---

#### 1. Kısmi Üretim (SKD) Modeli ve Pazara Çıkış Süresi

Sıfırdan montaj hattı kurmak yerine mühendislik yoğun adımların fason (EMS / CNC) yaptırıldığı, kritik yazılım/şifreleme ve son montajın iç bünyede tutulduğu **SKD üretim modeli** uygulanır:

| Üretim Aşaması | Sorumlu Taraf | Kapsam ve Kalite Kontrol Standardı |
| :--- | :--- | :--- |
| **PCB Üretimi & SMD Dizgi** | Fason EMS (JLCPCB / Yerli Dizgi) | 4 katmanlı empedans kontrollü PCB üretimi, SMD bileşen dizgisi ve AOI (Otomatik Optik Kontrol) |
| **CNC Kasa & RF Pencere** | Yerel CNC Atölyesi | `AL6061-T6` eloksallı alüminyum gövde kesimi ve Polikarbonat RF pencere montajı |
| **Kritik Bileşen Montajı** | İç Bünye (Atölye) | SOM modül (`CM4`/`Radxa CM3`), M.2 2230 NVMe SSD, LiPo batarya ve E-Ink ekran entegrasyonu |
| **Firmware & Kripto Yükleme** | İç Bünye (Test Jig) | Salt-okunur (Read-Only) Linux imajı, benzersiz cihaz seri numarası ve başlangıç yapılandırması |
| **Stres Testi & Paketleme** | İç Bünye (QA) | 4 eşzamanlı akış termal testi (`<48°C` yüzey sınırı), Wi-Fi sinyal ölçümü ve lazer markalama |

##### 12 Haftalık Üretim ve Lansman Takvimi

```text
Hafta 1–3   [Mühendislik & DFM]     ──► KiCad Gerber finalizasyonu, CNC tolerans çizimi, 5 adet EVT numune
Hafta 4–6   [Sertifika & Pilot]     ──► CE-RED / EMC laboratuvar testi, 100 adetlik ilk seri (PVT) siparişi
Hafta 7–8   [Montaj & Kalite Testi] ──► 100 cihazın iç bünye montajı, yazılım basımı ve 15 bayi demo kiti
Hafta 9–12  [Bayi Kanalı Lansmanı]  ──► Kurumsal IT ve saha bayilerine teslimat, ilk toplu sevkiyatlar
```

---

#### 2. Birim Üretim Maliyeti (100 Adet Pilot vs. 500 Adet Ölçek)

##### A. Değişken Birim Maliyet Tablosu (KDV Hariç)

| Maliyet Kalemi | Varyant B: Yuvalı Adaptör (100 Adet) | Varyant A: Dahili 1 TB (100 Adet) | Varyant B (500 Adet Ölçek) | Varyant A (500 Adet Ölçek) |
| :--- | :--- | :--- | :--- | :--- |
| **SOM İşlemci Modülü** (`CM4`/`Radxa CM3`, 2GB, Wi-Fi) | 45 \$ *(2.286 TL)* | 45 \$ *(2.286 TL)* | 40 \$ *(2.032 TL)* | 40 \$ *(2.032 TL)* |
| **Taşıyıcı PCB + SMD Dizgi + Konnektörler** | 15 \$ *(762 TL)* | 15 \$ *(762 TL)* | 11 \$ *(559 TL)* | 11 \$ *(559 TL)* |
| **1 TB M.2 2230 NVMe SSD** *(Toptan OEM)* | *Yok (Kullanıcı takar)* | 75 \$ *(3.810 TL)* | *Yok* | 68 \$ *(3.454 TL)* |
| **CNC Alüminyum Kasa + RF Pencere + Termal Ped** | 14 \$ *(711 TL)* | 12 \$ *(610 TL)* | 9 \$ *(457 TL)* | 8 \$ *(406 TL)* |
| **İnce LiPo Batarya + E-Ink Ekran + Kutu/Kablo** | 13 \$ *(660 TL)* | 12 \$ *(610 TL)* | 11 \$ *(559 TL)* | 10 \$ *(508 TL)* |
| **İç Bünye Montaj, Test, Fire (%3) & Lojistik** | 25 \$ *(1.270 TL)* | 24 \$ *(1.219 TL)* | 23 \$ *(1.168 TL)* | 21 \$ *(1.067 TL)* |
| **TOPLAM BİRİM ÜRETİM MALİYETİ** | **112 \$ (~5.690 TL)** | **183 \$ (~9.295 TL)** | **94 \$ (~4.775 TL)** | **158 \$ (~8.025 TL)** |

##### B. Tek Seferlik Sabit Başlangıç Yatırımı (NRE — Non-Recurring Engineering)

| Gider Kalemi | Tahmini Tutar (USD) | Tahmini Tutar (TL) | Açıklama |
| :--- | :--- | :--- | :--- |
| **CE-RED / EMC Test & Uygunluk Raporu** | 4.500 \$ | 228.600 TL | Ön sertifikalı (Pre-certified) Wi-Fi modülü kullanılarak düşürülmüş test maliyeti |
| **PCB Stencil, Test Aparatı (Jig) & Fikstür** | 1.200 \$ | 61.000 TL | Seri yazılım yükleme ve pogo-pin elektriksel doğrulama düzeneği |
| **B2B Lansman & Bayi Demo Kitleri** | 1.800 \$ | 91.400 TL | 15 adet bayi demo cihazı, teknik broşür, kurumsal B2B web portalı |
| **TOPLAM SABİT YATIRIM (NRE)** | **7.500 \$** | **381.000 TL** | *İlk 100 adetlik parti öncesinde gereken sabit kurulum sermayesi* |

---

#### 3. Düşük Reklam Bütçeli B2B Bayi Satış Modeli

Bireysel son kullanıcı reklamlarına (Meta/Google Ads) yüksek müşteri edinme maliyeti (CAC) ödemek yerine; **kurumsal sistem entegratörleri, fotoğraf/video prodüksiyon bayileri, siber güvenlik danışmanlık firmaları ve saha mühendisliği tedarikçileri** üzerinden B2B kanal satışı kurgulanır.

##### Fiyatlandırma ve Marj Yapısı (KDV Hariç)

| Fiyat / Marj Katmanı | Varyant B (Yuvalı Adaptör) | Varyant A (Dahili 1 TB Vault) |
| :--- | :--- | :--- |
| **Son Kullanıcı Tavsiye Satış Fiyatı (MSRP)** | **229 \$ (~11.630 TL)** | **349 \$ (~17.730 TL)** |
| **Bayi Alış Fiyatı** *(B: %25 / A: %22 İskonto)* | **172 \$ (~8.740 TL)** | **272 \$ (~13.820 TL)** |
| **Bayi Birim Kârı** *(MSRP Satışında)* | 57 \$ (~2.890 TL) | 77 \$ (~3.910 TL) |
| **Üretici Brüt Kârı (100 Adetlik Parti)** | **60 \$ (~3.050 TL) — %34,9 Marj** | **89 \$ (~4.520 TL) — %32,7 Marj** |
| **Üretici Brüt Kârı (500 Adetlik Ölçek)** | **78 \$ (~3.960 TL) — %45,3 Marj** | **114 \$ (~5.790 TL) — %41,9 Marj** |

---

#### 4. 6 Aylık Kademeli Satış ve Başa Baş (Break-Even) Projeksiyonu

*Senaryo Varsayımı: Karma ürün sepeti (**%70 Varyant B + %30 Varyant A**), ortalama bayi satış fiyatı **202 \$ (~10.260 TL)**, ilk 100 adetlik partide ortalama birim maliyet **133,3 \$ (~6.770 TL)**.*

| Dönem | Satış Adedi | Bayi Cirosu (TL) | Üretim & Stok Maliyeti (TL) | Brüt Kâr (TL) | Kümülatif Net Nakit Akışı *(NRE Dahil)* |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Ay 1–2** *(Üretim & Sertifika)* | 0 adet | 0 TL | 677.000 TL *(100 adet stok)* | 0 TL | **-1.058.000 TL** *(Tepe Sermaye İhtiyacı)* |
| **Ay 3** *(İlk 10 Pilot Bayi)* | 60 adet | 615.600 TL | *(Mevcut stoktan)* | +209.400 TL | **-442.400 TL** |
| **Ay 4** *(1. Parti Bitişi + 2. Parti)* | 90 adet | 923.400 TL | 338.500 TL *(+50 adet üretim)* | +314.100 TL | **+142.500 TL (Başa Baş Geçildi)** |
| **Ay 5–6** *(25 Aktif Bayi & Ölçek)* | 200 adet | 2.052.000 TL | 1.149.000 TL *(500'lük maliyet)* | +903.000 TL | **+1.045.500 TL Net Kâr** |

::: tip Başa Baş Noktası (Break-Even Point) Özeti
* **Adet Bazlı Başa Baş:** Sabit başlangıç yatırımını (381.000 TL) tamamen karşılamak için satılması gereken minimum ürün adedi **~110 adettir** (Karma sepette ortalama ~3.490 TL birim brüt kâr üzerinden).
* **Zaman Bazlı Başa Baş:** 10–15 aktif B2B bayinin aylık ortalama 3–5 adetlik düzenli siparişiyle **4. ayın ortasında** tüm NRE ve ilk stok maliyeti geri kazanılarak pozitif nakit akışına geçilir.
:::

---

#### 5. Sermaye Verimliliğini ve Kârlılığı Artıran Stratejik Kaldıraçlar

1. **Varyant B Ağırlıklı Stok Planlaması:** 1 TB NVMe SSD maliyetini (75 \$) üretim sermayesinde bağlamak yerine ilk partinin %70–80'ini **Varyant B (Yuvalı Adaptör)** olarak üretmek, başlangıç stok sermayesi ihtiyacını **%39 oranında azaltır**. Bayiler kendi ellerindeki disk/SD kart stoklarını cihaza takarak müşterilerine özel kapasite paketleri oluşturabilir.
2. **Kurucu Bayi Ön Sipariş Paketi (Pre-Order):** İlk 100 adetlik pilot üretim başlamadan önce 10 kurucu bayiye *"10 adet peşin alımda liste bayi fiyatına ek %5 iskonto"* sunularak ~830.000 TL tutarında ön tahsilat sağlanabilir; bu tutar ilk üretimin ve CE testlerinin tamamını öz sermaye harcamadan finanse eder.
3. **B2B Tekrarlayan Yazılım Geliri (SaaS / Fleet Lisansı):** Kurumsal müşterilere (inşaat, denetim, medya ajansları) donanım satışına ek olarak; merkezi cihaz filo yönetimi, otomatik şifreli bulut senkronizasyonu veya özel kurumsal logo/arayüz (White-Label) paketi cihaz başına yıllık lisans bedeliyle sunularak donanım sonrası sürekli kâr marjı yaratılır.

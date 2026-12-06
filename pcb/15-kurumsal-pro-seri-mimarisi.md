# 15 — Kurumsal Pro Seri Mimarisi (Pocket S3 Enterprise)

## 1. Ürün Konumlandırması ve Mimari Farklar

Kredi kartı formundaki standart seri (`85.6 × 54 × 6.8–7.8 mm`) bireysel mobilite ve küçük çalışma grupları (1–6 kullanıcı) için optimize edilirken; **Kurumsal Pro Seri (Pocket S3 Enterprise)**, saha denetim ekipleri, film/medya prodüksiyon setleri, ulaşım/turizm filoları ve geçici saha ofisleri (**20–30 eşzamanlı kullanıcı**, **4 TB – 8 TB depolama**) için geliştirilmiş yüksek performanslı taşınabilir sunucu modelidir.

| Özellik / Parametre | Standart Seri (Pocket S3 Card) | Kurumsal Pro Seri (Pocket S3 Enterprise) |
| :--- | :--- | :--- |
| **Fiziksel Boyutlar** | 85.6 × 54 × 6.8–7.8 mm (Cüzdan/Kart) | **115 × 70 × 15 mm** (Kompakt Powerbank Formu) |
| **İşlemci & RAM** | RK3566 / RPi CM4 (2–4 GB LPDDR4) | **RK3588S / RPi CM5 (8 GB LPDDR4X)** |
| **Depolama Yuvası** | Tekil M.2 2230 veya microSD/USB | **Çift M.2 2280 NVMe PCIe Gen3 x2/x4 Yuvası** |
| **Maksimum Kapasite** | 1 TB – 2 TB | **4 TB – 8 TB** (RAID-1 Aynalama veya JBOD) |
| **Kablosuz Ağ (Wi-Fi)** | Wi-Fi 6 (1x1 / 2x2 SISO/MIMO, 4–6 Kullanıcı) | **Wi-Fi 6E / Wi-Fi 7 (2x2 MU-MIMO + OFDMA, 25–30 Kullanıcı)** |
| **Kablolu Ağ** | Yok (Sadece USB-C Güç/Veri) | **1× 2.5GbE RJ45 (Katlanır/Düşük Profil) + USB-C 10Gbps** |
| **Soğutma Mimarisi** | Pasif Düz Alüminyum Gövde (4W TDP) | **Kanatçıklı (Finned) CNC Gövde + Akıllı Mikro Blower Fan (12W TDP)** |
| **Batarya & Şarj** | 1200–1500 mAh LiPo (5V/3A USB-C) | **5000 mAh LiPo + 30W USB-C PD (Power Delivery)** |

---

## 2. Donanım ve Termal Mühendislik Detayları

### 2.1. Çift M.2 2280 NVMe ve RAID-1 Veri Güvenliği
* **Neden M.2 2280?** 4 TB ve 8 TB yüksek dayanımlı (TBW) kurumsal SSD'ler standart `22 × 80 mm` form faktöründe üretilir. 115 mm kasa uzunluğu, iki adet M.2 2280 yuvasının yan yana yerleşmesine olanak tanır.
* **Donanımsal/Yazılımsal RAID-1 Seçeneği:** Kurumsal sahada tek bir SSD arızasında bile sıfır veri kaybı sağlamak için `mdadm` veya ZFS/Btrfs mirror üzerinden iki diskin birebir eş zamanlı aynalanması (RAID-1) desteklenir.

### 2.2. Çok Kullanıcılı RF ve Anten İzolasyonu (25–30 İstemci)
* **MU-MIMO & OFDMA:** 25–30 kullanıcının aynı anda 1080p/4K video izlemesi veya büyük CAD/medya dosyaları indirmesi için çoklu anten dizilimi (2x2 veya 3x3 MIMO) şarttır.
* **Anten Ayrım Mesafesi:** Antenlerin birbirini sönümlememesi (mutual coupling) için kasanın iki ayrı kısa kenarında yer alan polikarbonat RF pencereleri arasına en az **65 mm** fiziksel mesafe konulur.

### 2.3. Hibrit Termal Yönetim (12W Sürekli Yük)
* **Birincil Pasif Soğutma:** Cihazın üst alüminyum kapağı **1.5 mm derinliğinde mikro soğutma kanatçıkları (fins)** ile işlenir; normal yüklerde (6W'a kadar) fan hiç çalışmaz ve cihaz tamamen sessizdir.
* **İkincil Aktif Destek:** 20+ kullanıcı aynı anda yüksek bant genişliği tükettiğinde iç sıcaklık `52°C` üzerine çıkarsa, kasa içine gömülü **3 mm kalınlığındaki ultra ince piezoelektrik / mikro blower fan** devreye girerek yüzey sıcaklığını **IEC 62368-1 (`<48°C`)** sınırının altında tutar.

---

## 3. Kurumsal Yazılım Ekosistemi (Enterprise Edition)

Standart modeldeki tüm özelliklere (S3 API, HTTP Range akışı, RAM Sandbox, Local Root CA) ek olarak Kurumsal Pro serisinde şu modüller aktif gelir:

1. **Merkezi Filo Yönetimi (MDM & Telemetry Agent):** Kurumsal IT yöneticilerinin sahadaki 50 adet Pocket S3 Pro cihazını tek bir yönetim panelinden (Tailscale VPN üzerinden) izleyebilmesi, uzaktan kova (bucket) politikası atayabilmesi ve toplu A/B firmware güncellemesi gönderebilmesi.
2. **Kurumsal Kimlik Entegrasyonu (OIDC / LDAP Önbellekleme):** Cihaz internete bağlıyken kurumun mevcut SSO (Dex, Keycloak, Entra ID) sunucusundan kullanıcı yetki listesini önbelleğe alır; sahada internet kesildiğinde bile çalışanlar kendi kurumsal şifreleriyle çevrimdışı oturum açabilir.
3. **2.5GbE Yüksek Hızlı Stüdyo Köprüsü:** Film/prodüksiyon setlerinde kameralardan alınan yüksek boyutlu RAW videoların saniyeler içinde cihaza aktarılması için 2.5 Gigabit Ethernet portu üzerinden doğrudan S3 yükleme desteği.
4. **Denetim İzi (Immutable Audit Log):** Cihaza kimin, hangi IP/MAC adresinden, hangi saatte eriştiği ve hangi nesneyi okuduğu/değiştirdiği silinemez (`append-only`) kriptografik günlüklerde tutulur.

---

## 4. Üretim Maliyeti ve Kârlılık Analizi (Kurumsal Pro Seri)

*Hesaplamalarda 100 adetlik ilk üretim partisi ve 1 USD = 50,80 TL kuru baz alınmıştır.*

| Maliyet / Gelir Kalemi | Pro Barebone (Yuvalı - SSD Hariç) | Pro 4 TB Kurumsal Paket (Dahili NVMe) |
| :--- | :--- | :--- |
| **SOM Modülü (RK3588S / CM5, 8GB RAM)** | 78 \$ (3.962 TL) | 78 \$ (3.962 TL) |
| **4 Katmanlı Çift M.2 Taşıyıcı PCB + 2.5GbE + Wi-Fi 6E** | 34 \$ (1.727 TL) | 34 \$ (1.727 TL) |
| **1× 4 TB Kurumsal M.2 2280 NVMe SSD (OEM)** | *Yok (Müşteri/Bayi takar)* | 245 \$ (12.446 TL) |
| **Kanatçıklı CNC Kasa + Mikro Blower Fan + Termal Kit** | 26 \$ (1.321 TL) | 26 \$ (1.321 TL) |
| **5000 mAh LiPo Batarya + 30W PD Devresi + OLED Ekran** | 25 \$ (1.270 TL) | 25 \$ (1.270 TL) |
| **İç Bünye Montaj, 24 Saat Stres Testi & Kutu** | 35 \$ (1.778 TL) | 37 \$ (1.880 TL) |
| **TOPLAM BİRİM ÜRETİM MALİYETİ (KDV Hariç)** | **198 \$ (~10.060 TL)** | **445 \$ (~22.610 TL)** |
| **Bayi Satış Fiyatı (%23 Bayi İskontosu)** | **345 \$ (~17.525 TL)** | **640 \$ (~32.510 TL)** |
| **Tavsiye Son Kullanıcı Fiyatı (MSRP)** | **449 \$ (~22.810 TL)** | **849 \$ (~43.130 TL)** |
| **ÜRETİCİ NET BİRİM KÂRI** | **147 \$ (~7.465 TL)** | **195 \$ (~9.900 TL)** |

---

## 5. Stratejik Ürün Ailesi Özeti

* **Pocket S3 Air (6.8 mm — Dahili 1 TB):** Bireysel profesyoneller, yöneticiler ve gezginler için cüzdan boyutu tam izole kasa.
* **Pocket S3 Adapter (7.8 mm — Çoklu Yuva + Write-Blocker):** Siber güvenlik uzmanları, denetçiler ve bayiler için mevcut diskleri/kartları S3'e çeviren akıllı köprü.
* **Pocket S3 Pro (15 mm — Çift M.2 2280 + Wi-Fi 6E + 2.5GbE):** Kurumsal ekipler, prodüksiyon stüdyoları ve ulaşım filoları için yüksek kapasiteli taşınabilir sunucu.

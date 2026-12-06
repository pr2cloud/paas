# Ar-Ge Bütçesi, Lisans Uyumluluğu ve Üretim Yol Haritası

## 1. Güncel Başlangıç ve Ar-Ge Maliyet Analizi (Kasım 2026)

Yazılım yığını tamamen açık kaynak araçlardan (Go, Alpine/Buildroot Linux, PWA) oluştuğu için **yazılım lisans maliyeti 0 TL**'dir. Donanım prototip maliyetleri iki varyant için aşağıdadır:

### A. Varyant A Prototip Maliyeti (Standalone 1 TB Pocket S3)
| Bileşen | Seçilen Donanım | Tahmini Maliyet (TL) |
| :--- | :--- | :--- |
| **Ana İşlemci Kartı** | Radxa Zero 3W (4 GB RAM, Wi-Fi 6) veya RPi CM4 | 4.500 – 7.500 TL |
| **1 TB Depolama** | 1 TB M.2 2230 NVMe SSD veya Endüstriyel A2 microSD | 13.500 – 16.000 TL |
| **Batarya & Güç Yönetimi** | 3.7V 1200mAh Ultra İnce LiPo + USB-C Power-Path BMS | 500 – 900 TL |
| **Prototip Kasa & Termal Ped** | 3D Baskı Kredi Kartı Kasası + Grafen Isı Yayıcı | 400 – 750 TL |
| **TOPLAM (Varyant A)** | **1 TB Tam Fonksiyonel Prototip** | **18.900 – 25.150 TL** |

### B. Varyant B Prototip Maliyeti (Yuvalı & Adaptör Versiyonu)
| Bileşen | Seçilen Donanım | Tahmini Maliyet (TL) |
| :--- | :--- | :--- |
| **Ana İşlemci Kartı** | Radxa CM3 / RPi CM4 + Taşıyıcı IO Kartı | 6.500 – 10.500 TL |
| **Tak-Çıkar Yuva Modülleri** | M.2 2230 Kızaklı Soket + Push-Push microSD + USB-C Host | 600 – 1.100 TL |
| **Donanım Write-Blocker & Güç** | Fiziksel Anahtar Devresi + 800mAh Tampon LiPo + BMS | 500 – 850 TL |
| **Prototip Kasa** | Çift Parçalı Modüler Kasa (Yuva Kapaklı) | 500 – 900 TL |
| **TOPLAM (Varyant B)** | **Hariç Depolama (Kullanıcı kendi diskini takar)** | **8.100 – 13.350 TL** |

*İpucu: İlk yazılım ve arayüz testlerinde 1 TB yerine 128 GB veya 256 GB depolama kullanılarak Varyant A ilk kurulum maliyeti **8.500 – 11.000 TL** bandına çekilebilir.*

---

## 2. Ticari Ürün İçin Telif ve Lisans Uyumluluğu

| Bileşen | Lisans Türü | Ticari Kullanım Durumu | Dikkat Edilmesi Gereken Kural |
| :--- | :--- | :--- | :--- |
| **Çekirdek S3 & Sandbox Yazılımı** | Özel / Kapalı Kaynak (Sizin kodunuz) | **Ücretsiz / Telifsiz** | Go standart kütüphanesi (BSD-3) kapalı kaynak ticarileştirmeye izin verir. |
| **S3 Protokolü Uyumluluğu** | Açık REST API Spesifikasyonu | **Ücretsiz / Telifsiz** | Pazarlamada tescilli "Amazon S3" yerine **"S3-Compatible"** ibaresi kullanılmalıdır. |
| **Linux Çekirdeği & udev** | GPLv2 | **Ücretsiz / Telifsiz** | Çekirdek kaynak kodunda değişiklik yapılırsa yalnızca o değişiklik yayınlanır. |
| **AGPLv3 Kütüphaneler (MinIO vb.)** | AGPLv3 | **Kullanılmamalı** | Ağ üzerinden sunulan ticari ürünlerde tüm kaynak kodunu açmayı zorunlu kılar; kendi Go/Rust motorumuz bu riski sıfırlar. |
| **CE / FCC Kablosuz Sertifikası** | Yasal Uygunluk Testi | **Test Laboratuvarı Bütçesi** | Üzerinde hazır CE/FCC sertifikalı RF kalkanı bulunan SOM modülü seçilerek test maliyeti %75 düşürülür. |

---

## 3. Faz Bazlı Üretim Yol Haritası

1. **Faz 1 — Yazılım ve Çekirdek Doğrulama (1–2 Hafta):**
   * Hazır geliştirici kartı üzerinde Go S3 + HTTP Range + `tmpfs` motorunun derlenmesi.
   * 4 eşzamanlı cihaz ile 1080p/4K video akışı ve RAM sandbox belge düzenleme stres testleri.
2. **Faz 2 — Varyant B (Adaptör & Yuvalı) Donanım Entegrasyonu (3–4 Hafta):**
   * Fiziksel Write-Blocker anahtarı ve `udev` otomatik bağlama kurallarının test edilmesi.
   * Farklı dosya sistemlerine (exFAT, NTFS, ext4, APFS) sahip disklerin salt-okunur S3 yayını testleri.
3. **Faz 3 — Özel Taşıyıcı PCB ve `6.8 mm` Kasa Tasarımı (5–8 Hafta):**
   * KiCad üzerinde 4 katmanlı, M.2 oyuklu (cutout) ve Power-Path BMS entegreli özel PCB çizimi.
   * CNC alüminyum + RF pencereli polikarbonat kasa prototip üretimi ve termal testler.
4. **Faz 4 — Sertifikasyon ve Pilot Üretim (9–12 Hafta):**
   * Atomik A/B güncelleme ve LUKS2 şifreleme akışlarının kilitlenmesi.
   * CE (RED) uyumluluk testleri ve ilk pilot parti (50–100 adet) üretimi.

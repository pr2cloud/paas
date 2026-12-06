# Pocket S3 Mobile Server: Ürün Vizyonu ve Sistem Mimarisi

## 1. Proje Özeti ve Amaç
**Pocket S3 Mobile Server**, fiziksel port bağımlılığını, sürücü karmaşasını ve zararlı yazılım (virüs) bulaşma risklerini ortadan kaldıran; veriyi yalnızca saklarken değil **işlerken ve görüntülerken de izole eden** cepte taşınabilir, çok kullanıcılı bir mikro nesne depolama (Object Storage) ve çalışma alanı cihazıdır.

### Temel Hedefler
* **Sıfır Fiziksel Bağlantı Riski (Zero-Mount):** Cihaz kendisini asla bir USB yığın depolama (Mass Storage) aygıtı olarak tanıtmaz. İstemci cihazlar (telefon, tablet, PC) diskin blok sektörlerine veya dosya sistemine (FAT/exFAT/ext4) erişemez; tüm iletişim yalnızca yetkili HTTP/S3 API katmanı üzerinden yürütülür.
* **Çift Ürün Varyantı (Modüler Ekosistem):**
  1. **Varyant A (Standalone Pocket S3):** Dahili 1 TB NVMe/eMMC depolamaya ve entegre LiPo bataryaya sahip, kredi kartı boyutunda (`85.6 × 54 × 6.8 mm`) bağımsız mobil sunucu.
  2. **Varyant B (Slot & Adapter Bridge Edition):** Mevcut M.2 2230 NVMe SSD, microSD kart veya harici USB-C bellekleri tak-çıkar yuvalar üzerinden kabul edip izole bir S3 sunucusuna dönüştüren taşınabilir güvenlik köprüsü/adaptörü.
* **İzole İşleme Alanı (Ephemeral RAM Sandbox):** Belgeler ve medyalar düzenlenmek istendiğinde kalıcı depolamaya dokunulmaz; dosya cihazın RAM diskine (`tmpfs`) kopyalanır, tarayıcı tabanlı WebAssembly (Wasm) veya hafif editörde işlenir ve temiz çıktı yeni sürüm olarak diske yazılır.

---

## 2. Ürün Varyantları Karşılaştırması

| Özellik | Varyant A: Standalone Pocket S3 | Varyant B: Yuvalı & Adaptör Versiyonu (Bridge) |
| :--- | :--- | :--- |
| **Hedef Kullanım** | Kişisel mobil bulut, seyahat, saha ekipleri | Mevcut diskleri güvenli hale getirme, veri transfer istasyonu |
| **Depolama Yapısı** | Dahili 1 TB M.2 2230 NVMe (Lehimli veya iç gömülü) | Dıştan erişilebilir M.2 2230 NVMe yuvası + microSD slot + USB-C Host |
| **Fiziksel Boyut** | `85.6 × 54 × 6.8 mm` (Kredi kartı formu) | `85.6 × 54 × 7.8 mm` (Yuva mekanizması dahil) |
| **Güç Kaynağı** | Dahili 1200mAh LiPo + USB-C Power-Path | Dahili 800mAh tampon batarya + USB-C (5V/3A) harici güç |
| **Disk Yazma Koruması** | S3 IAM & Versioning ile yazılımsal koruma | Fiziksel donanımsal **Salt Okunur (Write-Blocker)** anahtarı + S3 katmanı |
| **Çoklu Kullanıcı** | Aynı anda 4+ kullanıcı (1080p/4K HTTP Range akışı) | Aynı anda 4+ kullanıcı (Takılan diskin hızına bağlı) |

---

## 3. Çok Katmanlı Sistem Mimarisi

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                        İSTEMCİ CİHAZLAR (Telefon / PC)                  │
│   [Mobil Tarayıcı / PWA]      [S3 İstemcileri: rclone, aws-cli, SDK]    │
└──────────────┬───────────────────────────────────────┬──────────────────┘
               │ HTTPS (Yerel CA TLS)                  │ S3 REST API (SigV4)
               ▼                                       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    AĞ VE GÜVENLİK KATMANI (Wi-Fi 6 / mDNS)              │
│   [WPA3 Hotspot (hostapd)] + [Captive Portal (dnsmasq)] + [Tailscale]   │
└──────────────────────────────────────┬──────────────────────────────────┘
                                       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                  GÖMÜLÜ UYGULAMA MOTORU (Go / Rust Binary)              │
│  ┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────┐  │
│  │  IAM & Kova İzole   │  │ HTTP Range Streaming│  │ RAM (tmpfs)     │  │
│  │  Yetkilendirme      │  │ (4x Medya Akışı)    │  │ Belge Sandbox   │  │
│  └──────────┬──────────┘  └──────────┬──────────┘  └────────┬────────┘  │
└─────────────┼────────────────────────┼──────────────────────┼───────────┘
              ▼                        ▼                      ▼
┌──────────────────────────────────────┴──────┐ ┌─────────────────────────┐
│        KALICI DEPOLAMA (LUKS2 Şifreli)      │ │  GEÇİCİ BELLEK (/dev/shm)│
│  • Varyant A: Dahili 1 TB NVMe SSD          │ │  • Oturum bazlı çalışma │
│  • Varyant B: Yuvalı NVMe / SD / USB (ro)   │ │  • Çıkışta anında imha  │
└─────────────────────────────────────────────┘ └─────────────────────────┘
```

---

## 4. Kullanım Senaryoları

### A. Bireysel ve Mobil Kullanım
* **Port Sorununa Çözüm:** Farklı girişlere (Lightning, USB-C, microUSB) sahip telefon ve tabletler, kablo veya dönüştürücü aramadan Wi-Fi üzerinden cihaza bağlanıp fotoğraflarını yedekler.
* **Eşzamanlı Medya İstasyonu:** Seyahat sırasında (uçak, tren, kamp) 4 farklı kişi kendi cihazından bağlanarak cihaz üzerindeki filmleri takılmadan izleyebilir.

### B. Kurumsal ve Profesyonel Kullanım
* **Virüslü / Güvensiz Bilgisayar İzolasyonu:** Matbaa, ortak sunum bilgisayarı veya müşteri cihazına dosya aktarılırken cihazın Wi-Fi ağı açılır. Karşı bilgisayar diske blok seviyesinde erişemediği için cihazdaki diğer verilere virüs bulaşma riski sıfırdır.
* **Adli Bilişim ve Saha Veri Toplama (Varyant B):** Sahada çekilen kamera SD kartları veya saha sensör diskleri cihazın yuvasına takılır; donanımsal salt-okunur (Write-Blocker) anahtarı açıkken ekip üyeleri S3 API üzerinden verileri kendi bilgisayarlarına çeker.

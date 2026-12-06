# Pocket S3 & Ephemeral Sandbox Appliance — Teknik ve Ticari Proje Dokümantasyonu

**Pocket S3 Appliance**; telefon, tablet ve bilgisayarlarda fiziksel port uyumsuzluğunu, sürücü karmaşasını ve zararlı yazılım (virüs) bulaşma riskini ortadan kaldıran, veriyi yalnızca saklarken değil **işlerken ve görüntülerken de izole eden** taşınabilir, çok kullanıcılı, **S3 Uyumlu (S3-Compatible) Mikro Bulut Sunucusu** projesidir.

---

## 1. Ürün Ailesi ve Varyant Karşılaştırma Matrisi

| Özellik | Air — Varyant A (Dahili 1 TB) | Air — Varyant B (Yuvalı Adaptör) | Pro — Enterprise (Kurumsal Seri) |
| :--- | :--- | :--- | :--- |
| **Fiziksel Boyutlar** | `85.6 × 54 × 6.8 mm` (Kredi Kartı) | `85.6 × 54 × 7.8 mm` (Kredi Kartı) | `115 × 70 × 15 mm` (Cep Powerbank) |
| **İşlemci & RAM** | ARM64 SOM (RK3566 / CM4) — 2/4 GB | ARM64 SOM (RK3566 / CM4) — 2/4 GB | RK3588S / RPi CM5 — 8 GB LPDDR4X |
| **Depolama Yapısı** | Dahili 1 TB M.2 2230 NVMe SSD | Harici M.2 2230/2242 + microSD + USB-C | Çift M.2 2280 NVMe (RAID-1 Aynalama) |
| **Donanım Yazma Koruması** | Salt-Okunur OS + IAM Kova Kilidi | **Fiziksel Write-Blocker (RO/RW) Anahtarı** | Fiziksel Anahtar + Silinemez Audit Log |
| **Ağ & Eşzamanlı Kapasite** | Wi-Fi 6 (5 GHz) — **4–6 Eşzamanlı Akış** | Wi-Fi 6 (5 GHz) — **4–6 Eşzamanlı Akış** | Wi-Fi 6E 2x2 MU-MIMO + 2.5GbE — **25–30 Kişi** |
| **Termal & Güç** | Pasif CNC Gövde — 1200 mAh LiPo | Pasif CNC Gövde — 1200 mAh LiPo | Kanatçıklı Gövde + Mikro Fan — 5000 mAh PD |
| **Hedef Kullanım Alanı** | Bireysel kasa, seyahat, yönetici çantası | Siber güvenlik, adli bilişim, çoklu kart köprüsü | Filolar (otobüs/yat), okullar, film setleri, ofisler |

---

## 2. Modüler Dokümantasyon Haritası (15 Teknik & Ticari Belge)

Projenin tüm mühendislik, yazılım, güvenlik, hukuk ve ticarileştirme aşamaları aşağıdaki sırayla belgelenmiştir:

### Katman I: Mimari, Donanım ve Mekanik Tasarım
* **[01-urun-vizyonu-ve-mimari.md](./01-urun-vizyonu-ve-mimari.md):** Sistem mimarisi, Zero-Mount güvenlik prensibi ve Varyant A/B çalışma senaryoları.
* **[02-donanim-ve-kasa-tasarimi.md](./02-donanim-ve-kasa-tasarimi.md):** 6.8 mm / 7.8 mm kalınlık bütçesi (Z-Axis Stack-up), düzlemsel PCB yerleşimi, PCB oyuk (cutout) tekniği ve Power-Path güç yönetimi.
* **[08-pcb-sema-ve-bom.md](./08-pcb-sema-ve-bom.md):** 4 katmanlı PCB empedans kuralları, üretici parça kodlarıyla tam Malzeme Listesi (BOM) ve CNC alüminyum kasa üretim toleransları.
* **[15-kurumsal-pro-seri-mimarisi.md](./15-kurumsal-pro-seri-mimarisi.md):** Yüksek kapasite (4–8 TB) ve 25–30 eşzamanlı kullanıcı için çift M.2 2280 yuvalı, Wi-Fi 6E 2x2 MIMO ve aktif/pasif hibrit soğutmalı Kurumsal Pro mimarisi.

### Katman II: Çekirdek Yazılım, Arayüz ve Ağ Altyapısı
* **[03-kullanici-deneyimi-ve-guvenlik.md](./03-kullanici-deneyimi-ve-guvenlik.md):** QR kod + Captive Portal sıfır konfigürasyonlu başlangıç, RAM (`tmpfs`) izole düzenleme döngüsü, LUKS2 tam disk şifreleme ve A/B atomik güncelleme.
* **[04-yazilim-iskeleti-ve-s3-motoru.md](./04-yazilim-iskeleti-ve-s3-motoru.md):** ARM64 için statik tek ikili dosya olarak derlenen Go tabanlı S3 + HTTP Range medya akış + `tmpfs` sandbox sunucu kodu ve `udev` yuva bağlama kuralları.
* **[06-gomulu-pwa-ve-aws-sigv4.md](./06-gomulu-pwa-ve-aws-sigv4.md):** Standart S3 istemcileri (`aws-cli`, `rclone`) için harici bağımlılıksız AWS SigV4 imza doğrulama modülü ve binary içine gömülü sıfır bağımlılıklı PWA arayüzü.
* **[07-linux-servisi-ve-wifi-captive-portal.md](./07-linux-servisi-ve-wifi-captive-portal.md):** Salt-okunur kök dosya sistemi (`ro`), donanım Watchdog destekli `systemd` servisi, `hostapd` ve RFC 8910 uyumlu `dnsmasq` Captive Portal yapılandırması.
* **[09-tls-ve-yerel-sertifika-yonetimi.md](./09-tls-ve-yerel-sertifika-yonetimi.md):** Çevrimdışı ortamlarda tarayıcı onaylı HTTPS / HTTP/2 ve PWA çalıştırmak için otomatik ECDSA P-256 Local Root CA üretici (`tls_manager.go`) ve yönlendirme mimarisi.
* **[10-ag-calisma-parametreleri-ve-modlar.md](./10-ag-calisma-parametreleri-ve-modlar.md):** 5 GHz sabit kanal planlaması, `ap_isolate=1` istemci izolasyonu, mobil veri kopma koruması ve 3 çalışma modu (Air-Gapped AP, Hibrit Köprü, Tailscale VPN).
* **[13-dahili-servisler-ve-cocuk-koruma-mimarisi.md](./13-dahili-servisler-ve-cocuk-koruma-mimarisi.md):** Sıfır işlemci yüklü WebAssembly (Kiwix/ZIM ansiklopedi, EmulatorJS retro oyunlar) servisleri ve Go tabanlı günlük ekran süresi kotalı Çocuk Koruma ara katmanı.

### Katman III: Hukuk, Maliyet ve Ticarileştirme
* **[05-maliyet-lisans-ve-yol-haritasi.md](./05-maliyet-lisans-ve-yol-haritasi.md):** Güncel Ar-Ge prototip maliyetleri, açık kaynak lisans uyumluluğu (MIT/Apache vs. GPL/AGPL) ve 12 haftalık prototipten üretime yol haritası.
* **[11-uretici-sorumluluk-ve-uyumluluk-cercevesi.md](./11-uretici-sorumluluk-ve-uyumluluk-cercevesi.md):** Zero-Knowledge şifreleme sorumluluk sınırları, CE-RED / IEC 62368-1 güvenlik standartları, KVKK/GDPR konumu ve EULA garanti şartları.
* **[12-uretim-maliyeti-ve-karlilik-analizi.md](./12-uretim-maliyeti-ve-karlilik-analizi.md):** Kısmi üretim (SKD) modeliyle 100 ve 500 adetlik birim üretim maliyetleri, sabit NRE yatırımları ve 6 aylık başa baş (Break-Even) nakit akışı analizi.
* **[14-b2b-bayi-satis-sunumu-ve-teklif.md](./14-b2b-bayi-satis-sunumu-ve-teklif.md):** Air ve Pro ürün ailesi için B2B bayi iskonto/kâr marjı tabloları, dikey pazar satış senaryoları ve kurucu bayi teklif şablonu.

---

## 3. Hızlı Başlangıç (ARM64 Prototip Derleme)

Geliştirme bilgisayarınızdan hedef ARM64 donanımına (`Radxa Zero 3W`, `RPi CM4/CM5`, `RK3588S`) tek komutla statik ikili dosya derlemek için:

```bash
# 1. Projeyi başlat ve harici C bağımlılığı olmadan statik ARM64 binary üret (~8 MB)
go mod init pocket-s3
CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -ldflags="-s -w" -o pocket-s3-arm64 .

# 2. Prototip karta aktar ve CAP_NET_BIND_SERVICE yetkisiyle çalıştır
scp pocket-s3-arm64 user@10.77.0.1:~/
ssh user@10.77.0.1 "sudo setcap 'cap_net_bind_service=+ep' ~/pocket-s3-arm64 && ~/pocket-s3-arm64"
```

---

## 4. Çekirdek Güvenlik İlkeleri
1. **Zero-Mount:** İstemci cihazlar hiçbir koşulda blok aygıtına (FAT/exFAT/ext4) doğrudan erişemez; tüm veri alışverişi S3 HTTP/TLS 1.3 API üzerinden yürütülür.
2. **Ephemeral Sandbox:** Dosya düzenleme oturumları yalnızca RAM disk (`/dev/shm`) üzerinde açılır ve işlem tamamlandığında kalıcı iz bırakmadan imha edilir.
3. **Immutable OS:** İşletim sistemi kök dizini salt-okunur (`ro`) ve çalıştırma korumalı (`noexec`) olarak kilitlidir; A/B bölüm yapısıyla kesintisiz güncelleme sağlar.
4. **Air-Gapped by Default:** Varsayılan çalışma modunda dış internet çıkışı kapalıdır ve Wi-Fi ağına bağlı istemciler (`ap_isolate=1`) birbirinden tamamen izoledir.

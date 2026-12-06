# Pocket S3 & Ephemeral Sandbox Appliance (Zero-Trust Mobile Server)

Kablo, sürücü veya blok düzeyinde disk bağlantısı (USB Mass Storage / Bluetooth) risklerini ortadan kaldıran; veriyi yalnızca depolarken değil **işlerken ve görüntülerken de RAM (`tmpfs`) üzerinde izole eden**, kredi kartı boyutlarında (`85.6 × 54 × 6.8–7.8 mm`) çok kullanıcılı mobil S3 sunucu ve donanımsal depolama köprüsü projesinin tam mühendislik dokümantasyonudur.

---

## 1. Proje Özeti ve Varyantlar

Sistem, ortak bir gömülü Linux + Go S3 çekirdeği üzerinde iki farklı fiziksel form faktörünü destekler:

| Özellik | Varyant A: Standalone Pocket S3 | Varyant B: Universal Write-Blocker Bridge |
| :--- | :--- | :--- |
| **Form Faktörü** | `85.6 × 54 × 6.8 mm` (Kredi kartı boyutu) | `85.6 × 54 × 7.8 mm` (Çoklu yuva adaptör gövde) |
| **Depolama Yapısı** | Dahili `1 TB M.2 2230 NVMe` + `LUKS2` şifreleme | Harici `M.2 NVMe` + `microSD` + `USB-C Host` yuvaları |
| **Donanım Koruması** | Salt-okunur (`ro`) OS + Kova bazlı IAM | Fiziksel 3 konumlu **Write-Blocker** anahtarı + `udev` salt-okunur bağlama |
| **Hedef Kullanım** | Kişisel taşınabilir bulut, 4 kişilik 4K medya akışı, saha ekipleri | Adli bilişim, güvenli veri aktarımı, mevcut diskleri izole S3'e çevirme |

---

## 2. Dokümantasyon Mimarisi ve Okuma Sırası

Proje dokümantasyonu sistem tasarımından seri üretim malzeme listesine kadar 8 modüler teknik dosyadan oluşur:

1. **[01-urun-vizyonu-ve-mimari.md](./01-urun-vizyonu-ve-mimari.md)**
   * Ürünün temel problemi (Zero-Mount güvenlik yaklaşımı), Varyant A ve B mimari karşılaştırması, 4 kullanıcılı 4K medya akışı (`HTTP Range`) ve `tmpfs` izolasyon prensipleri.
2. **[02-donanim-ve-kasa-tasarimi.md](./02-donanim-ve-kasa-tasarimi.md)**
   * `6.8 mm` ve `7.8 mm` Z-ekseni yükseklik bütçesi, düzlemsel (co-planar) PCB yerleşimi, M.2 oyuk (cutout) tekniği, kesintisiz Power-Path güç yönetimi ve CNC alüminyum + RF pencere kasa tasarımı.
3. **[03-kullanici-deneyimi-ve-guvenlik.md](./03-kullanici-deneyimi-ve-guvenlik.md)**
   * QR kod ve Captive Portal tabanlı sıfır konfigürasyonlu ilk bağlantı akışı, misafir/ekip yetkilendirmesi, LUKS2 tam disk şifreleme ve A/B atomik güncelleme mekanizması.
4. **[04-yazilim-iskeleti-ve-s3-motoru.md](./04-yazilim-iskeleti-ve-s3-motoru.md)**
   * Harici bağımlılığı olmayan Go (`net/http`) tabanlı S3 + HTTP Range + `/dev/shm` RAM Sandbox sunucu kodu ve Varyant B için `udev` otomatik salt-okunur bağlama kuralları.
5. **[05-maliyet-lisans-ve-yol-haritasi.md](./05-maliyet-lisans-ve-yol-haritasi.md)**
   * Güncel Ar-Ge prototip maliyet tabloları, açık kaynak lisans uyumluluğu (MIT/Apache 2.0/GPLv2 sınırları, AGPLv3 kaçınma stratejisi), CE/RED sertifikasyon rehberi ve 12 haftalık üretim planı.
6. **[06-gomulu-pwa-ve-aws-sigv4.md](./06-gomulu-pwa-ve-aws-sigv4.md)**
   * `aws-cli`, `rclone` ve mobil S3 uygulamalarıyla tam uyumluluk için AWS Signature Version 4 (`sigv4.go`) modülü ve binary içine gömülü (`embed`) sıfır bağımlılıklı PWA arayüzü (`web/`).
7. **[07-linux-servisi-ve-wifi-captive-portal.md](./07-linux-servisi-ve-wifi-captive-portal.md)**
   * İzole 5 GHz Wi-Fi Hotspot (`hostapd`), RFC 8910 uyumlu Captive Portal DNS yönlendirmesi (`dnsmasq` + `captive.go`), salt-okunur `/etc/fstab` ve Watchdog destekli `systemd` servis dosyaları.
8. **[08-pcb-sema-ve-bom.md](./08-pcb-sema-ve-bom.md)**
   * Elektriksel güç ağacı (`TI BQ25895` + `TPS63070` + `STM32G0`), `0.8 mm` 4 katmanlı PCB empedans kuralları, Varyant A/B tam malzeme listesi (MPN kodları) ve PCBA/CNC üretim spesifikasyonları.

---

## 3. Hızlı Başlangıç (Prototip Derleme Akışı)

Ar-Ge kartı (Radxa Zero 3W veya Raspberry Pi CM4/CM5) üzerinde yazılım çekirdeğini derleyip çalıştırmak için:

```bash
# 1. Klasör yapısını oluşturun
mkdir -p pocket-s3/web && cd pocket-s3

# 2. Doküman 04 ve 06'daki Go kaynak dosyalarını (main.go, sigv4.go, captive.go)
#    ve web/ (index.html, manifest.json, sw.js) dosyalarını yerleştirin.
go mod init pocket-s3

# 3. ARM64 hedef donanım için tek dosyalık statik binary derleyin (~8 MB)
CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -ldflags="-s -w" -o pocket-s3-arm64 .

# 4. Hedef cihaza aktarın ve çalıştırın
scp pocket-s3-arm64 root@10.77.0.1:/usr/local/bin/pocket-s3
ssh root@10.77.0.1 "chmod +x /usr/local/bin/pocket-s3 && systemctl restart pocket-s3"
```

---

## 4. Temel Güvenlik İlkeleri

* **Zero-Mount:** İstemci cihazlar (telefon/PC) hiçbir koşulda dosya sistemi bloklarına (`FAT32/exFAT/ext4`) erişemez; tüm veri alışverişi HTTP/S3 API katmanından geçer.
* **Ephemeral Sandbox:** Düzenlenen belgeler diske değil `/dev/shm` (RAM) üzerine açılır; oturum kapandığında veya 15 dakika işlem yapılmadığında otomatik imha edilir.
* **Immutable OS:** İşletim sistemi bölümleri salt-okunur (`ro`) bağlanır; S3 kovalarına yüklenen dosyalar `noexec,nosuid,nodev` bayraklarıyla izole edilir.
* **Air-Gapped Network:** Wi-Fi Hotspot arayüzünde IP yönlendirme (`IPMasquerade=no`) ve istemciler arası trafik (`ap_isolate=1`) kapalıdır.

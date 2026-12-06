# Pocket S3 Mobile Server & Zero-Trust Media Bridge

> **Kredi kartı boyutunda (`85.6 × 54 × 6.8 mm`), USB/Bluetooth blok erişimi ve virüs riski olmadan kendi Wi-Fi 6 ağı üzerinden TLS 1.3 şifreli S3 API, 4 kullanıcılı medya akışı, RAM (`tmpfs`) izole belge düzenleme ve çevrimdışı Wasm eğitim/çocuk portalı sunan taşınabilir donanım-yazılım (appliance) projesi.**

---

## 1. Ürün Varyantları Özeti

| Özellik | Varyant A: Bağımsız Vault (Dahili 1 TB) | Varyant B: Çoklu Yuvalı Adaptör (Bridge) |
| :--- | :--- | :--- |
| **Fiziksel Boyut** | `85.6 × 54 × 6.8 mm` | `85.6 × 54 × 7.8 mm` |
| **Depolama Birimi** | Dahili 1 TB M.2 2230 NVMe SSD (LUKS2 Şifreli) | M.2 2230/2242 NVMe + UHS-II SD + USB-C Host Yuvası |
| **Yazma Koruması** | Yazılımsal Kova (Bucket) & IAM İzolasyonu | **Donanımsal Fiziksel Write-Blocker Anahtarı** |
| **Ağ & Güvenlik** | 5 GHz Wi-Fi 6 Hotspot, TLS 1.3 (Local Root CA), Captive Portal | 5 GHz Wi-Fi 6 Hotspot, TLS 1.3 (Local Root CA), Captive Portal |
| **Dahili Servisler** | 4K/1080p HTTP Range Akış, RAM Sandbox, Wasm Ders/Oyun/Çocuk Kilidi | 4K/1080p HTTP Range Akış, RAM Sandbox, Wasm Ders/Oyun/Çocuk Kilidi |
| **Birim Üretim Maliyeti (100 Adet)** | ~183 \$ (~9.295 TL) | ~112 \$ (~5.690 TL) |

---

## 2. Proje Dokümantasyon Haritası (Tam Set — 14 Doküman)

### Faz 1: Mimari, Donanım ve Güvenlik Tasarımı
1. **[01-urun-vizyonu-ve-mimari.md](./01-urun-vizyonu-ve-mimari.md)** — Ürün vizyonu, Varyant A/B sistem mimarisi ve Zero-Mount yaklaşımı.
2. **[02-donanim-ve-kasa-tasarimi.md](./02-donanim-ve-kasa-tasarimi.md)** — `6.8 mm` düzlemsel PCB yerleşimi, M.2 oyuk (cutout) tekniği, kesintisiz Power-Path devresi ve Write-Blocker şeması.
3. **[03-kullanici-deneyimi-ve-guvenlik.md](./03-kullanici-deneyimi-ve-guvenlik.md)** — QR kod ile sıfır konfigürasyonlu başlangıç, LUKS2 tam disk şifreleme ve A/B atomik güncelleme mimarisi.

### Faz 2: Çekirdek Yazılım, Ağ ve TLS Katmanı
4. **[04-yazilim-iskeleti-ve-s3-motoru.md](./04-yazilim-iskeleti-ve-s3-motoru.md)** — Go tabanlı S3 API, 4 kullanıcılı HTTP Range medya akışı, `/dev/shm` (`tmpfs`) sandbox motoru ve `udev` yuva otomasyonu.
5. **[06-gomulu-pwa-ve-aws-sigv4.md](./06-gomulu-pwa-ve-aws-sigv4.md)** — `aws-cli`/`rclone` uyumlu AWS SigV4 imza doğrulama modülü (`sigv4.go`) ve binary içine gömülü sıfır bağımlılıklı PWA arayüzü.
6. **[07-linux-servisi-ve-wifi-captive-portal.md](./07-linux-servisi-ve-wifi-captive-portal.md)** — Salt okunur (`ro`) sistem yapılandırması, `hostapd`, `dnsmasq` RFC 8910 Captive Portal ve `systemd` Watchdog servisi.
7. **[09-tls-ve-yerel-sertifika-yonetimi.md](./09-tls-ve-yerel-sertifika-yonetimi.md)** — Çevrimdışı otomatik ECDSA P-256 Local Root CA üreticisi (`tls_manager.go`), Port 80 sertifika dağıtımı ve TLS 1.3 yapılandırması.
8. **[10-ag-calisma-parametreleri-ve-modlar.md](./10-ag-calisma-parametreleri-ve-modlar.md)** — 5 GHz sabit kanal (36–48) radyo kuralları, `ap_isolate=1` istemci izolasyonu ve Air-Gapped / Hibrit Köprü / Tailscale VPN geçiş betiği.
9. **[13-dahili-servisler-ve-cocuk-koruma-mimarisi.md](./13-dahili-servisler-ve-cocuk-koruma-mimarisi.md)** — Sıfır işlemci yüklü Wasm ansiklopedi (Kiwix/ZIM) ve retro oyun entegrasyonu ile günlük ekran süresi kotalı Çocuk Koruma ara katmanı (`parental_guard.go`).

### Faz 3: Üretim, Hukuk ve Ticarileştirme
10. **[05-maliyet-lisans-ve-yol-haritasi.md](./05-maliyet-lisans-ve-yol-haritasi.md)** — Ar-Ge prototip maliyetleri, MIT/Apache/BSD açık kaynak lisans uyumluluğu ve 12 haftalık geliştirme takvimi.
11. **[08-pcb-sema-ve-bom.md](./08-pcb-sema-ve-bom.md)** — 4 katmanlı PCB empedans kuralları, üretici parça kodlu (MPN) tam malzeme listesi (BOM) ve CNC alüminyum kasa toleransları.
12. **[11-uretici-sorumluluk-ve-uyumluluk-cercevesi.md](./11-uretici-sorumluluk-ve-uyumluluk-cercevesi.md)** — Paylaşımlı sorumluluk matrisi, Zero-Knowledge garanti sınırları, CE-RED / KVKK uyumluluğu ve EULA maddeleri.
13. **[12-uretim-maliyeti-ve-karlilik-analizi.md](./12-uretim-maliyeti-ve-karlilik-analizi.md)** — Kısmi üretim (SKD) modeli, 100/500 adetlik birim maliyetler, NRE yatırımı ve 6 aylık başa baş (break-even) nakit akışı analizi.
14. **[14-b2b-bayi-satis-sunumu-ve-teklif.md](./14-b2b-bayi-satis-sunumu-ve-teklif.md)** — Dikey pazar satış senaryoları, bayi iskonto/kâr marjı tabloları, demo kit paketi ve kurumsal teklif şablonu.

---

## 3. Hızlı Başlangıç (Geliştirici Derleme Komutu)

```bash
# 1. Bağımlılıksız ARM64 statik sunucu ikilisini (PWA + TLS + S3 + Wasm Host) derle
CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -ldflags="-s -w" -o pocket-s3-arm64 .

# 2. Prototip karta (Radxa Zero 3W / RPi CM4) dağıt ve çalıştır
scp pocket-s3-arm64 admin@10.77.0.1:/usr/local/bin/pocket-s3
ssh admin@10.77.0.1 "sudo systemctl restart pocket-s3"
```

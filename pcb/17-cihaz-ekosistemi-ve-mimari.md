# 17 — Cihaz Ekosistemi, Donanım Seçimi ve Modüler Yazılım Mimarisi

## 1. Amaç ve Tasarım Felsefesi
Bu belge; **Pocket S3** cihazının sıfır lehimli geliştirme/satış donanım konfigürasyonlarını, güç tüketimi ve batarya yönetimini, merkezi `pr2cloud` altyapısıyla uyumlu çevrimdışı/çevrimiçi içerik dağıtım mekanizmasını ve root yetkisiz (Rootless) konteyner ekosistemini tanımlar.

Temel mimari ilkeler:
* **Sıfır Cihaz İçi Derleme (Zero On-Device Build):** Cihaz üzerinde kaynak kod derlemesi (`go build`, `npm build`) yapılmaz; tüm çıktılar merkezi `pr2cloud` sunucusunda derlenip `linux/arm64` imajları veya statik paketler halinde cihaza indirilir.
* **Uyuyan Çekirdek (Sleep-First Architecture):** Herkes cihazı 7/24 sunucu olarak kullanmayacağı için sürekli çalışan tek süreç düşük tüketimli Go çekirdeğidir (`pocket-s3`). Ağır servisler, Rootless Docker ve veritabanı motoru yalnızca ihtiyaç duyulduğunda uyanır (On-Demand).
* **Fiziksel OS ve Veri İzolasyonu:** İşletim sistemi salt-okunur (Read-Only) kilitli medya üzerinde tutulurken, kullanıcı dosyaları ve add-on veri blokları LUKS2 ile şifrelenmiş NVMe SSD üzerinde izole edilir.

---

## 2. Donanım Konfigürasyonları ve Tedarik Matrisi

### 2.1. Geliştirme ve Ticari "Hazır Kutu" (Turnkey Appliance) Seçenekleri

| Paket / Platform | Ana Kart | Kasa ve Soğutma | Depolama Yapısı | Güç / Batarya | Kullanım Senaryosu |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Taşınabilir 2 TB Pro Paket** *(Ar-Ge & Saha Demo)* | Raspberry Pi 5 (4 GB) | Argon NEO 5 M.2 NVMe Alüminyum Kasa (Dahili PWM fan + PCIe) | 32 GB A2 microSD (Read-Only OS) + **2 TB M.2 NVMe SSD** (LUKS2 Veri) | 10.000 mAh / **30W USB-C PD Powerbank** | Canlı Ar-Ge sunumları, VIP transfer/tekne filoları, prodüksiyon ekipleri. |
| **Temel Ofis Kutusu** *(Giriş Seviyesi)* | Raspberry Pi 5 (4 GB) | Kanallı Alüminyum Kasa + Aktif Soğutucu | 256 GB A2/V30 microSD (Bölümlenmiş OS + LUKS2 Veri) | 27W (5.1V/5A) Orijinal USB-C Adaptör | Avukatlık ve mali müşavirlik büroları (KVKK uyumlu yerel kasa). |
| **Modüler Endüstriyel / Seri Üretim** | Raspberry Pi CM4 (`CM4102032` / `CM4104016` — Wireless) | Waveshare CM4 Mini Base Board (B) (`85×56 mm`) veya Özel PCB | 16/32 GB Dahili eMMC (OS) + M.2 NVMe SSD (Veri) | 5V/3A USB-C veya GPIO `5V/GND` üzerinden UPS | Özel kredi kartı boyutunda (`6.8 mm`) seri üretime doğrudan geçiş. |

### 2.2. Donanım Güvenlik ve Uyumluluk Kuralları
* **PCIe 5W Güç Sınırı:** Raspberry Pi 5 ve Argon NEO 5 PCIe şerit hattı SSD'ye maksimum **5W (5V/1A)** güç sağlar; bu nedenle düşük güç tüketimli Gen 3 NVMe SSD'ler (ör. *Kioxia Exceria Plus G3/G2*, *Kingston NV2*) kullanılmalıdır.
* **Harici Batarya / UPS Bağlantısı:** USB-C veri/şarj portunu kapatmadan dahili kesintisiz güç sağlamak için UPS modülleri (*Waveshare UPS Module 3S* / *PiSugar 3*) doğrudan 40-pin GPIO başlığındaki **Pin 2/4 (`5V`)** ve **Pin 6 (`GND`)** hatları üzerinden bağlanır.

---

## 3. Güç Yönetimi ve Çalışma Modları

### 3.1. Donanım Seviyesi Güç Tasarruf Profili (`/boot/firmware/config.txt`)
Gereksiz çevre birimlerinin (Bluetooth, HDMI, durum LED'leri) kapatılması boşta güç tüketimini ~1W düşürür ve 4 GB RAM'in tamamını sisteme bırakır:

```ini
# Pocket S3 Guc ve Kaynak Optimizasyonu
usb_max_current_enable=1
dtoverlay=disable-bt
gpu_mem=16
hdmi_blanking=2
dtparam=pwr_led_trigger=none
dtparam=act_led_trigger=none
```

### 3.2. Yazılım Çalışma Profilleri

| Mod Adı | Aktif Bileşenler | Bekleme Tüketimi (CM4 / Pi 5) | Davranış |
| :--- | :--- | :--- | :--- |
| **1. Taşınabilir / Aile Modu** *(Varsayılan)* | Yalnızca `pocket-s3` Go çekirdeği + Wi-Fi Hotspot | ~2.0W / ~2.8W | Docker ve MariaDB tamamen kapalıdır (**0W**). İstemci kalmadığında 5 dk içinde NVMe SSD `D3cold` uykusuna geçer. |
| **2. Akıllı İsteğe Bağlı (On-Demand) Mod** | Go çekirdeği + Tetiklemeli Rootless Docker | ~2.2W / ~3.0W | Add-on arayüzüne istek geldiğinde ilgili konteyner 3–4 sn içinde uyanır; 15 dk işlem yapılmazsa kapanır. |
| **3. Kesintisiz Sunucu Modu** *(Priz / Adaptör)* | Go çekirdeği + Sürekli Aktif Konteynerler + `pr2-sync` | ~4.5W / ~6.5W | Harici güç bağlıyken tüm arka plan servisleri ve periyodik `pr2cloud` senkronizasyonu kesintisiz çalışır. |

---

## 4. Depolama ve Dizin Mimarisi (`/opt/pr2data` Standardı)

İşletim sistemi diski (microSD veya CM4 eMMC) `OverlayFS` ile **Salt-Okunur (Read-Only)** kilitlenir. 2 TB şifreli NVMe SSD (`/dev/mapper/pocket_vault`), `/mnt/vault_storage` noktasına bağlanır ve mevcut PaaS standardıyla uyum için `/opt/pr2data` dizinine bağlanır:

```text
/opt/pr2data/                       # 2 TB LUKS2 Şifreli NVMe SSD (noexec, nosuid, nodev)
├── buckets/                        # Son kullanıcı S3 kovaları (Medya, Belgeler, Çocuk Profili)
├── static/                         # Merkezi pr2cloud'dan inen statik siteler (*.s3.local)
├── docker-rootless/                # Rootless Docker imaj ve fuse-overlayfs katmanları
├── stack/                          # Aktif docker-compose.yml ve pr2cloud katalog önbelleği
└── addons/                         # ADD-ON VERİ BLOĞU (İzole Uygulama Verileri & Yapılandırma)
    ├── _mariadb/                   # Ön yüklü sistem paketi (sys-mariadb) veri bloğu
    │   ├── data/                   # InnoDB veritabanı dosyaları
    │   ├── conf/my.cnf             # 256MB buffer pool ile düşük RAM profili
    │   └── backups/                # Otomatik sıkıştırılmış SQL yedekleri (.sql.zst)
    └── <addon-adi>/                # Her add-on uygulamasına özel izole klasör
        ├── config/                 # Otomatik üretilen .env ve yapılandırma dosyaları
        ├── data/                   # Uygulamaya özel kalıcı dosyalar
        └── manifest.json           # Sürüm, port ve veritabanı gereksinim bildirimi
```

---

## 5. Güvenlik ve Rootless Konteyner İzolasyonu

Konteyner içindeki herhangi bir uygulamanın ana işletim sistemine (Host OS) veya diğer kullanıcı verilerine müdahale etmesini önlemek için üç katmanlı izolasyon uygulanır:

1. **Rootless Docker Engine (`pr2runner` Kullanıcısı):**
   * Docker servisi `root` olarak değil, `sudo` yetkisi bulunmayan `pr2runner` (`UID 1000`) kullanıcısı altında çalışır.
   * Port `80` ve `443` erişimi yalnızca çekirdek parametresi (`net.ipv4.ip_unprivileged_port_start=80`) ile sağlanır.
   * Yerel ağ gecikmesini sıfıra indirmek için ağ sürücüsü olarak `pasta` (`passt`) kullanılır.
2. **Çift İzole Ağ Katmanı:**
   * `edge_net`: Yalnızca istemci erişimine açık ters vekil ve `pocket-s3` çekirdeğinin bulunduğu ağ.
   * `internal_net` (`internal: true`): Dış ağa ve Wi-Fi istemcilerine tamamen kapalı; yalnızca add-on backend'leri ve `sys-mariadb` servisinin haberleştiği iç ağ.
3. **Konteyner Çalışma Zamanı Sıkılaştırması (Hardening):**
   * Tüm add-on konteynerleri `user: "1000:1000"`, `read_only: true`, `cap_drop: [ALL]` ve `no-new-privileges:true` kısıtlarıyla başlatılır; yalnızca kendi `/opt/pr2data/addons/<addon-adi>/data` dizinine yazabilir.

---

## 6. Standart MariaDB Sistem Paketi (`sys-mariadb`)

Veritabanı gerektiren add-on uygulamalar için MariaDB, sürekli çalışan bir servis yerine **imajı SSD'de ön yüklü (offline hazır), kendisi kapalı duran bir sistem paketi (`sys-mariadb`)** olarak konumlandırılır:

* **Kaynak Tüketimi:** Kullanılmadığında **0W güç ve 0 MB RAM** tüketir. Aktif olduğunda `innodb_buffer_pool_size=256M` ve `performance_schema=OFF` ayarlarıyla ~220 MB RAM sınırında çalışır.
* **Otomatik Sağlama (Auto-Provisioning):** Servis personeli arayüzden veritabanı gerektiren bir add-on kurduğunda veya yönetim panelinden veritabanı oluşturduğunda Go çekirdeği:
  1. `sys-mariadb` konteynerini otomatik uyandırır.
  2. Uygulamaya özel izole veritabanı (`addon_<ad>`) ve yalnızca `172.30.%` iç ağından erişebilen rastgele şifreli kullanıcı oluşturur.
  3. Bağlantı bilgilerini (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`) doğrudan ilgili uygulamanın `/opt/pr2data/addons/<addon-adi>/config/.env` dosyasına yazar.

---

## 7. Merkezi `pr2cloud` İçerik ve Uygulama Dağıtım Akışı

Cihaz internete (veya Tailscale yönetim ağına) bağlandığında ya da çevrimdışı güncelleme paketi yüklendiğinde şu akış işler:

```text
[Merkezi pr2cloud Sunucusu]                     [Pocket S3 Cihazı (ARM64)]
 ├── catalog.json (İmzalı Paket Listesi) ───►   1. Go Sync Agent farkları denetler
 ├── Statik Siteler (.tar.zst)           ───►   2. SHA-256 doğrular -> /opt/pr2data/static/
 ├── Medya / Eğitim Arşivleri (S3)       ───►   3. İlgili S3 kovalarına eşitler
 └── ARM64 Docker İmajları (Registry)    ───►   4. Rootless Docker'a çeker (Build yok)
```

* **Statik Siteler:** `*.s3.local` alt alan adları üzerinden doğrudan Go çekirdeği tarafından sıfır ek konteyner maliyetiyle sunulur.
* **Çevrimdışı (Air-Gapped) Güncelleme:** İnternete hiç çıkmayan saha cihazları için imzalı `.tar.zst` paketleri yönetim arayüzünden yüklenerek yerel olarak kurulabilir.

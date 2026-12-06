# 07. Linux Sistem Servisi, Wi-Fi Hotspot ve Captive Portal Kurulumu

**Proje:** Pocket S3 & Zero-Trust Sandbox Appliance  
**Doküman Kodu:** PR2-S3M-007  
**Sürüm:** 1.0  
**Kapsam:** Gömülü Linux Ağ İzolasyonu, Wi-Fi 6 Hotspot (`hostapd`), Yerel DNS & DHCP (`dnsmasq`), Captive Portal Tetikleme ve `systemd` Servis Yönetimi

---

## 1. Ağ ve Karşılama Mimarisi (Zero-Config Onboarding)

Kullanıcının cihazı açtığı anda IP adresi veya port numarası bilmeden doğrudan arayüze ulaşabilmesi için cihaz üzerinde tam izole bir yerel ağ katmanı kurulur. Telefon veya bilgisayar cihazın Wi-Fi ağına bağlandığında işletim sisteminin (iOS, Android, Windows, macOS) yerleşik **Captive Portal** mekanizması otomatik tetiklenir ve tarayıcı doğrudan `http://s3.local` adresini açar.

```text
[İstemci Cihaz (Telefon / PC)]
       │
       ├── 1. Wi-Fi Bağlantısı (WPA2/WPA3) ──► hostapd (wlan0: 10.77.0.1/24)
       │
       ├── 2. IP & DNS İsteği ───────────────► dnsmasq (DHCP + Wildcard DNS: * -> 10.77.0.1)
       │
       ├── 3. Captive Portal Kontrolü ───────► Go Sunucu (HTTP 302 Redirect -> http://s3.local)
       │     (captive.apple.com / connectivitycheck.gstatic.com / msftconnecttest.com)
       │
       └── 4. Uygulama & S3 Trafiği ─────────► Pocket S3 & PWA (:80 / :9000)
```

---

## 2. İşletim Sistemi Ağ Hazırlığı ve Statik IP (`systemd-networkd`)

Wi-Fi arayüzünün (`wlan0`) başka ağ yöneticileriyle (NetworkManager vb.) çakışmaması ve cihaz açılışında milisaniyeler içinde sabit `10.77.0.1` IP adresini alması için `systemd-networkd` yapılandırılır.

### `/etc/systemd/network/10-wlan0-ap.network`
```ini
[Match]
Name=wlan0

[Network]
Address=10.77.0.1/24
DHCPServer=no
IPMasquerade=no
ConfigureWithoutCarrier=yes
```

> **Güvenlik Notu (`IPMasquerade=no`):** Cihaz varsayılan olarak istemci trafiğini dış internete yönlendirmez (Air-Gapped izolasyon). Böylece telefondaki uygulamalar arka planda veri sızdıramaz ve tüm trafik yalnızca cihaz içindeki S3 sunucusuna akar.

---

## 3. Wi-Fi 6 / Wi-Fi 5 Erişim Noktası (`hostapd`)

4 kullanıcının aynı anda 1080p/4K video akışı izleyebilmesi için 5 GHz bandı (802.11ac/ax) ve 40/80 MHz kanal genişliği tercih edilir.

### `/etc/hostapd/hostapd.conf`
```ini
# Arayüz ve Sürücü
interface=wlan0
driver=nl80211

# Ağ Adı (SSID) ve Ülke Kodu
ssid=PocketS3-Vault
country_code=TR
ieee80211d=1

# 5 GHz Yüksek Hızlı Bant Ayarları (4 Eşzamanlı Akış İçin)
hw_mode=a
channel=36
ieee80211n=1
ieee80211ac=1
wmm_enabled=1

# VHT (80 MHz Kanal Genişliği)
vht_oper_chwidth=1
vht_oper_centr_freq_seg0_idx=42

# Güvenlik (WPA2-PSK / WPA3-SAE Hibrit)
wpa=2
wpa_passphrase=PocketVault2026!
wpa_key_mgmt=WPA-PSK SAE
rsn_pairwise=CCMP
ieee80211w=1

# İstemci İzolasyonu (İsteğe bağlı: 1 yapılırsa bağlı cihazlar birbirini göremez)
ap_isolate=1
```

> **İstemci İzolasyonu (`ap_isolate=1`):** Bu parametre aktif edildiğinde, aynı Wi-Fi ağına bağlı 4 farklı kullanıcı veya misafir birbirinin cihazına ağ üzerinden ping atamaz veya port taraması yapamaz; yalnızca S3 sunucusu (`10.77.0.1`) ile haberleşebilir.

---

## 4. DHCP, mDNS ve Captive Portal DNS Yönlendirmesi (`dnsmasq`)

`dnsmasq`, hem bağlanan cihazlara hızlıca IP dağıtır hem de işletim sistemlerinin internet kontrolü için sorguladığı tüm alan adlarını (`captive.apple.com`, `connectivitycheck.gstatic.com` vb.) cihazın kendi IP adresine (`10.77.0.1`) yönlendirir.

### `/etc/dnsmasq.d/pocket-s3.conf`
```ini
# Sadece Wi-Fi arayüzünü dinle
interface=wlan0
bind-interfaces

# DHCP IP Havuzu (12 saat kiralama)
dhcp-range=10.77.0.10,10.77.0.100,255.255.255.0,12h

# Ağ Geçidi ve DNS Sunucusu olarak cihazın kendisini bildir
dhcp-option=option:router,10.77.0.1
dhcp-option=option:dns-server,10.77.0.1

# RFC 8910 Captive Portal DHCP Seçeneği (Modern iOS ve Android için doğrudan URL)
dhcp-option=114,http://s3.local/

# Yerel Alan Adı ve Wildcard DNS (Captive Portal Tetikleyici)
address=/s3.local/10.77.0.1
address=/#/10.77.0.1

# Loglamayı kapat (Salt okunur dosya sistemini korumak için)
no-resolv
log-facility=/dev/null
```

---

## 5. Go Sunucusuna Captive Portal ve Port 80 Desteği Ekleme

Tarayıcıların ve işletim sistemlerinin otomatik oturum açma penceresini (Captive Portal) açabilmesi için sunucunun **Port 80** üzerinden gelen bağlantı kontrol isteklerine `302 Found` yönlendirmesi dönmesi gerekir.

### `captive.go` (Go Sunucu Eklentisi)
```go
package main

import (
	"net/http"
	"strings"
)

// captivePortalMiddleware: İşletim sistemlerinin internet kontrolü isteklerini yakalar
func captivePortalMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host := strings.ToLower(r.Host)

		// Apple, Google (Android) ve Microsoft Captive Portal kontrol adresleri
		isCaptiveCheck := strings.Contains(host, "captive.apple.com") ||
			strings.Contains(host, "connectivitycheck.gstatic.com") ||
			strings.Contains(host, "clients3.google.com") ||
			strings.Contains(host, "msftconnecttest.com") ||
			strings.Contains(host, "detectportal.firefox.com")

		if isCaptiveCheck {
			w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate")
			http.Redirect(w, r, "http://s3.local/", http.StatusFound)
			return
		}

		// Eğer kullanıcı farklı bir domain yazdıysa s3.local adresine yönlendir
		if host != "s3.local" && host != "10.77.0.1" && !strings.HasPrefix(host, "10.77.0.1:") {
			http.Redirect(w, r, "http://s3.local"+r.RequestURI, http.StatusFound)
			return
		}

		next.ServeHTTP(w, r)
	})
}
```

> **Port 80 ve Port 9000 Birlikteliği:** `main.go` içinde sunucu hem standart web/captive portal trafiği için `:80` portunu, hem de harici S3 istemcileri (`aws-cli`, `rclone`) için `:9000` portunu paralel olarak dinleyecek şekilde başlatılır:
> ```go
> go func() {
>     log.Fatal(http.ListenAndServe(":80", captivePortalMiddleware(mux)))
> }()
> log.Fatal(http.ListenAndServe(":9000", mux))
> ```

---

## 6. Salt Okunur (Read-Only) RAM Disk (`tmpfs`) Yapılandırması

Cihazın işletim sistemi bölümünün elektrik kesintilerinde bozulmaması ve virüs/zararlı yazılım yazılamaması için `/etc/fstab` dosyasında kök dizin salt okunur (`ro`) bağlanır; geçici işlemler tamamen RAM üzerinde tutulur.

### `/etc/fstab` Örneği
```text
# Sistem Bölümü (Salt Okunur - Immutable)
/dev/mmcblk0p2  /                 ext4    ro,noatime,errors=remount-ro  0  1

# RAM Disk (tmpfs) - İzole Belge Düzenleme Alanı (512 MB Sınırı)
tmpfs           /dev/shm          tmpfs   defaults,noexec,nosuid,nodev,size=512M  0  0

# Geçici Sistem Logları ve PID Dosyaları (RAM Üzerinde)
tmpfs           /var/log          tmpfs   defaults,noexec,nosuid,nodev,size=64M   0  0
tmpfs           /tmp              tmpfs   defaults,noexec,nosuid,nodev,size=128M  0  0
```

---

## 7. `systemd` Servis Tanımı ve Donanım Watchdog Koruması

Cihaz açıldığında önce ağ arayüzünün ayağa kalkmasını bekleyen, ardından `pocket-s3` motorunu kısıtlı sistem yetkileriyle başlatan ve yazılım kilitlenirse cihazı otomatik yeniden başlatan `systemd` servis dosyasıdır.

### `/etc/systemd/system/pocket-s3.service`
```ini
[Unit]
Description=Pocket S3 & Zero-Trust RAM Sandbox Server
After=network.target systemd-networkd.service hostapd.service dnsmasq.service
Wants=hostapd.service dnsmasq.service

[Service]
Type=simple
ExecStart=/usr/local/bin/pocket-s3-arm64
Restart=always
RestartSec=2

# Port 80 bağlayabilme yetkisi (Root olmadan çalıştırmak için)
AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE

# Güvenlik Sıkılaştırma (Systemd Sandboxing)
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
ReadWritePaths=/mnt/vault_storage /dev/shm/s3_sandbox
PrivateTmp=yes

# Donanım Watchdog (30 saniye yanıt vermezse servisi/cihazı kurtar)
WatchdogSec=30s

[Install]
WantedBy=multi-user.target
```

---

## 8. Tek Seferlik Kurulum ve Aktivasyon Komutları

Prototip kartı (Radxa Zero 3W / Raspberry Pi CM4) üzerinde hazırlanan yapılandırmaları devreye almak için aşağıdaki adımlar uygulanır:

```bash
# 1. Gerekli ağ paketlerini kur
sudo apt-get update && sudo apt-get install -y hostapd dnsmasq cryptsetup

# 2. Çakışan varsayılan ağ servislerini devre dışı bırak
sudo systemctl disable --now NetworkManager wpa_supplicant 2>/dev/null || true

# 3. Ağ, Hotspot ve DNS servislerini aktif et
sudo systemctl unmask hostapd
sudo systemctl enable --now systemd-networkd hostapd dnsmasq

# 4. Pocket S3 ikili dosyasını yerleştir ve servisi başlat
sudo install -m 0755 pocket-s3-arm64 /usr/local/bin/pocket-s3-arm64
sudo systemctl daemon-reload
sudo systemctl enable --now pocket-s3.service

# 5. Durum ve Captive Portal testi
systemctl status pocket-s3.service hostapd dnsmasq --no-pager
curl -I -H "Host: captive.apple.com" http://127.0.0.1/hotspot-detect.html
```

*(Son komutta `HTTP/1.1 302 Found` ve `Location: http://s3.local/` çıktısı görülüyorsa Captive Portal mekanizması başarıyla çalışıyor demektir.)*

# 10. Ağ Çalışma Parametreleri, RF Standartları ve Çoklu Çalışma Modları

## 1. Ağ Mimarisi Özeti
Pocket S3 Mobile Server, harici bir yönlendiriciye (router) veya internet bağlantısına ihtiyaç duymadan kendi özerk kablosuz ağını (**Autonomous SoftAP**) kuran bir ağ cihazıdır. 4 eşzamanlı kullanıcının yüksek bit hızlı medya akışı (streaming) yapabilmesi, mobil işletim sistemlerinin (iOS/Android) çevrimdışı Wi-Fi ağlarını otomatik koparmasını engellemek ve aynı ortamda birden fazla cihazın frekans çakışması yaşamasını önlemek için aşağıda tanımlanan radyo (RF), IP ve modüler ağ kuralları zorunludur.

---

## 2. Fiziksel Radyo ve Frekans Parametreleri (RF & Wi-Fi)

| Parametre | Zorunlu Teknik Değer | Mühendislik Gerekçesi |
| :--- | :--- | :--- |
| **Frekans Bandı** | **5 GHz (802.11ac / 802.11ax)** *(Fallback: 2.4 GHz)* | 2.4 GHz bandı kalabalık ortamlarda maksimum 40–50 Mbps gerçek verim sunar. 4 kullanıcılı eşzamanlı akış ve düşük gecikme için **5 GHz** zorunludur. |
| **Kanal Genişliği** | **40 MHz** (Düşük parazitli ortamda **80 MHz**) | 4 eşzamanlı HD/4K akış için yeterli hava arayüzü kapasitesi sağlarken batarya tüketimini dengede tutar. |
| **Kanal Seçimi** | **DFS Olmayan Sabit Kanallar: 36, 40, 44, 48** | Radar taraması (DFS) gerektiren kanallar (52–140), cihaz açılışında 60 saniye bekleme süresine ve anlık bağlantı kopmalarına yol açar. |
| **Yasal Bölge (RegDomain)** | `TR` / `DE` / `US` (Cihaz ilk kurulumda seçilebilir) | Yasal TX çıkış gücü sınırlarına (ETSI/CE için 5 GHz'de maksimum 200 mW / 23 dBm) tam uyum sağlar. |
| **SSID Formatı** | `PocketS3-<SON_4_HANE>` (Örn: `PocketS3-A4F2`) | Aynı ofis, toplantı odası veya uçakta birden fazla cihaz açıldığında ağ adlarının çakışmasını önler. |
| **Hava Arayüzü Güvenliği** | **WPA2-PSK / WPA3-SAE (CCMP/AES)** | Kriptografik şifreleme; misafir erişimi için cihaz üzerindeki E-Ink/OLED ekranda dinamik QR kod sunulur. |
| **Güç Tasarrufu Kilidi** | `iw dev wlan0 set power_save off` | Wi-Fi yongasının uyku moduna geçmesini engelleyerek video akışında kare atlamalarını (micro-stutter) sıfırlar. |

---

## 3. IP Adresleme, DHCP ve İstemci İzolasyon Kuralları

| Parametre | Yapılandırma Değeri | Güvenlik ve Performans Etkisi |
| :--- | :--- | :--- |
| **Alt Ağ (Subnet)** | `10.77.0.0/24` (Cihaz IP: `10.77.0.1`) | Ev/ofis ağlarında yaygın kullanılan `192.168.x.x` ve `10.0.x.x` bloklarıyla çakışmayı önler. |
| **DHCP IP Havuzu** | `10.77.0.10` – `10.77.0.30` (Maksimum 20 İstemci) | Donanım RAM ve Wi-Fi bant genişliğini korumak için eşzamanlı bağlı cihaz sayısını sınırlar. |
| **DHCP Kira Süresi** | `15 dakika` (`15m`) | Kısa süreli misafirler ayrıldığında IP adreslerinin hızla havuza geri dönmesini sağlar. |
| **İstemci İzolasyonu** | `ap_isolate=1` (Katman-2 İzolasyon) | Ağa bağlı Telefon A ile Bilgisayar B birbirini göremez, ping atamaz; trafik yalnızca `10.77.0.1` ile sınırlıdır. |
| **İsim Çözümleme (mDNS)** | `s3.local` (Avahi / mDNS + Yerel DNS) | Telefonlarda hücresel veri (4G/5G) açık kalsa bile `.local` isteklerinin doğrudan Wi-Fi arayüzüne yönlenmesini garantiler. |

---

## 4. Mobil İşletim Sistemi (iOS & Android) Uyumluluk Şartları

Akıllı telefonlar internet çıkışı olmayan Wi-Fi ağlarını tespit ettiğinde bağlantıyı arka planda devre dışı bırakma eğilimindedir. Bunu önlemek için **RFC 8910 (Captive Portal Identification)** ve durum bazlı HTTP yanıt yönetimi uygulanır:

1. **İlk Bağlantı Aşaması (Onboarding):**
   * `dnsmasq` DHCP sunucusu `dhcp-option=114,http://10.77.0.1/onboarding` başlığını yayınlar.
   * Telefon bağlandığı anda işletim sistemi otomatik olarak sertifika kurulum ekranını açar.
2. **Kurulum Sonrası Kararlı Bağlantı (Connected State):**
   * Kullanıcı sertifika profilini indirip ana arayüze (`https://s3.local`) geçtiğinde, sunucu işletim sistemlerinin bağlantı kontrol uç noktalarına (`/generate_204`, `/hotspot-detect.html`) standart **`HTTP 204 No Content`** yanıtı döner.
   * Bu sayede telefon ekranındaki "İnternet bağlantısı yok" uyarısı kalkar ve cihaz Wi-Fi bağlantısını koparmadan yüksek hızda S3/medya trafiğini sürdürür.

---

## 5. Çoklu Çalışma Modları (Ağ Profilleri)

Cihaz; fiziksel mod anahtarı veya PWA yönetim paneli üzerinden kullanım senaryosuna göre **3 farklı ağ çalışma moduna** geçebilir:

| Mod | Ağ Topolojisi | `IPForward` Durumu | Kullanım Senaryosu |
| :--- | :--- | :--- | :--- |
| **Mod 1: Kapalı Kasa (Air-Gapped AP)** *(Varsayılan)* | Yalnızca kendi 5 GHz Wi-Fi ağını yayınlar; dış ağlarla fiziksel/mantıksal bağı yoktur. | `Kapalı (no)` | Uçak, saha çalışması, gizli belge düzenleme, virüs izolasyonu. |
| **Mod 2: Hibrit Köprü (AP + STA Eşzamanlı)** | Tek Wi-Fi çipi üzerinde sanal arayüz (`uap0` + `wlan0`) ile hem kendi ağını yayınlar hem mevcut bir Wi-Fi'a bağlanır. | `Açık (NAT/Masquerade)` | Otel veya ofiste istemcilerin internetini kesmeden yerel S3 sunucusuna erişim. |
| **Mod 3: İstemci + Tailscale VPN Modu** | Kendi Hotspot yayınını kapatır, mevcut Wi-Fi ağına bağlanır ve **πr² Cloud** Tailscale ağına (`100.x.y.z`) dahil olur. | `Kapalı (Yalnızca VPN)` | Evde veya ofiste cihazın ana sunucuyla (SILO/Gitea) otomatik yedekleme ve senkronizasyon yapması. |

---

## 6. Otomatik Ağ Modu Geçiş Betiği (`net-mode-switch.sh`)

```bash
#!/bin/bash
set -euo pipefail

MODE="${1:-airgapped}" # airgapped | bridge | tailscale

echo "[NET] Pocket S3 ag modu degistiriliyor: ${MODE}"

case "$MODE" in
  airgapped)
    systemctl stop tailscaled 2>/dev/null || true
    sysctl -w net.ipv4.ip_forward=0 >/dev/null
    iptables -t nat -F
    iw dev wlan0 set power_save off 2>/dev/null || true
    systemctl restart hostapd dnsmasq
    echo "[OK] Kapali Kasa (Air-Gapped AP) modu aktif."
    ;;

  bridge)
    # Sanal AP (uap0) + Istemci (wlan0) eszamanli kopruleme
    sysctl -w net.ipv4.ip_forward=1 >/dev/null
    iptables -t nat -F
    iptables -t nat -A POSTROUTING -o wlan0 -j MASQUERADE
    systemctl restart hostapd dnsmasq
    echo "[OK] Hibrit Kopru (AP + STA) modu aktif."
    ;;

  tailscale)
    systemctl stop hostapd dnsmasq 2>/dev/null || true
    sysctl -w net.ipv4.ip_forward=0 >/dev/null
    iptables -t nat -F
    systemctl restart wpa_supplicant@wlan0
    systemctl enable --now tailscaled
    echo "[OK] Tailscale Mesh VPN istemci modu aktif ($(tailscale ip -4 2>/dev/null))."
    ;;

  *)
    echo "Kullanim: $0 {airgapped|bridge|tailscale}"
    exit 1
    ;;
esac
```

---

## 7. Gelişmiş Kablosuz Performans Ayarları (`hostapd.conf` Ekleri)

4 kullanıcılı eşzamanlı medya akışında gecikmeyi (jitter) minimumda tutmak için `hostapd` yapılandırmasına aşağıdaki 802.11ac/WMM parametreleri eklenir:

```ini
# --- 5 GHz YUKSEK PERFORMANS & COKLU AKIS OPTIMIZASYONU ---
hw_mode=a
channel=36
country_code=TR
ieee80211d=1
ieee80211n=1
ieee80211ac=1
wmm_enabled=1

# 40 MHz Kanal Genisligi (HT40+)
ht_capab=[HT40+][SHORT-GI-20][SHORT-GI-40][DSSS_CCK-40]
vht_oper_chwidth=0

# Istemciler Arasi Tam Izolasyon (Zero-Trust LAN)
ap_isolate=1

# Dusuk Gecikmeli Beacon ve DTIM Ayari (Mobil Pil + Akis Dengesi)
beacon_int=100
dtim_period=2
max_num_sta=20
```

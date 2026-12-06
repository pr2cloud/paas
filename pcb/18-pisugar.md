# 18 — PiSugar 3 Plus Kapalı Kasa Tasarımı ve Güç Yönetim Algoritması

## 1. Amaç ve Kapsam
Bu doküman; **Raspberry Pi 5 (4 GB) + M.2 NVMe HAT+ (2 TB) + PiSugar 3 Plus (5000 mAh)** donanım bloğunun amatör geliştirme kartı görüntüsünden çıkarılarak ticari bir son kullanıcı ürününe dönüştürülmesi için **endüstriyel kapalı kasa şartnamesini** ve veri kaybını önleyen **atomik güç yönetim algoritmasını** tanımlar.

---

## 2. Endüstriyel Kapalı Kasa Şartnamesi ("Clean-Face" Gövde)

### 2.1. Dış Boyutlar ve Katman Dizilimi
* **Dış Kasa Ölçüleri:** `92.0 mm (Boy) × 63.0 mm (En) × 42.0 mm (Kalınlık)` — `R4` köşe radyüslü.
* **İç Katman Yerleşimi (Alttan Üste):**
  1. **Alt Katman (`Z = 0 – 11 mm`):** PiSugar 3 Plus (5000 mAh entegre LiPo + yaylı pogo-pin bağlantısı).
  2. **Orta Katman (`Z = 11 – 26 mm`):** Raspberry Pi 5 (4 GB) + Düşük profilli aktif soğutucu.
  3. **Üst Katman (`Z = 26 – 36.5 mm`):** M.2 NVMe HAT+ adaptörü + 2 TB M.2 NVMe SSD.

*(Montaj Notu: PiSugar 3 Plus alt pogo-pinlerinin tam temas etmesi için Pi 5'in altındaki GPIO lehim uçları düzeltilmeli veya 0.5 mm izolasyon pulu kullanılmalıdır.)*

### 2.2. Dış Tasarım Kuralları (Port Gizleme & Kızaklı Gövde)
1. **Clean-Face Mimari (Gereksiz Portların Kapatılması):** Cihaz kablosuz (Wi-Fi Hotspot) çalıştığı için Pi 5 üzerindeki 4× USB-A, çift micro-HDMI ve RJ45 Ethernet portları kasa içinde kapalı bırakılır; dışarıya açılmaz.
2. **Kızaklı Çekmece (Slide-In Unibody) Yapısı:** Üstten/alttan vidalı kapak yerine yekpare tüp gövde kullanılır. 3 katmanlı donanım bloğu iç raylara sürülür ve ön kapak yalnızca 2 adet havşa başlı (gömme) `M2.5` siyah imbus vidayla kilitlenir.
3. **Gizli Hava Kanalları:** Üst kapağı delmek yerine sağ ve sol üst yan kenarlarda `35 × 2 mm` ölçüsünde 4'er adet eğimli gizli havalandırma yarığı (louvered vents) açılır.
4. **Üst Yüzey Markalama Havuzu:** Üst kapakta `60 × 40 × 0.6 mm` derinliğinde girinti bırakılır; buraya fırçalanmış alüminyum veya mat siyah plaka üzerine **lazer kazıma logo + Wi-Fi bağlantı QR kodu** yerleştirilir.

### 2.3. Dış Yüzey Port ve LED Koordinatları (CAD Referansı)
* **Sol Yan Yüz (`X = 14 mm`, `Z = 5.5 mm`):** PiSugar USB-C şarj girişi (`9.2 × 3.4 mm` oval kesim).
* **Sol Yan Yüz (`X = 32 mm`, `Z = 5.5 mm`):** Gömme güç düğmesi yuvası (`8.0 × 4.0 mm` — çantada yanlışlıkla basılmayı önlemek için `1.5 mm` içeride).
* **Ön Yüz (`Y = 20, 25, 30 mm`, `Z = 5.5 mm`):** Pil durumu LED'leri için 3 adet `1.2 mm` şeffaf ışık kanalı (light-pipe).
* **Arka Yüz:** Bakım/acil durum için kauçuk tıpalı 1× servis USB-C açıklığı.

### 2.4. Malzeme ve Üretim Seçenekleri
* **Prototip / Az Adet (1–50 adet):** Endüstriyel **SLS Naylon PA12** veya **Mat Siyah ASA / CF-PETG** 3D baskı + mat koruyucu kaplama (~200–250 ₺/adet).
* **Seri Üretim (50+ adet):** Eloksallı (Anodized) uzay grisi **CNC alüminyum dış kılıf** + mat siyah ABS ön/arka kapaklar.

---

## 3. Güç Yönetim Algoritması ve Güvenli Kapanma

### 3.1. Çalışma Durum Makinesi (State Machine)

```text
[KAPALI (0W)] 
   │  (Güç Düğmesine 2 sn Basılı Tutma — Anti-Mistaken Touch)
   ▼
[AÇILIŞ (0–8 sn)] ──► Read-Only OS Başlar ──► LUKS2 SSD Açılır (/opt/pr2data) ──► Go Çekirdeği & Wi-Fi Aktif
   │
   ▼
[ÇALIŞMA MODLARI]
   ├── Şarjda / Adaptörde ──► Kesintisiz Sunucu Modu (Tam Performans)
   └── Bataryada (%100–%16) ─► Taşınabilir Mod (5 dk boşta kalınca SSD D3cold uykusu)
          │
          ├── Pil <= %15 ───► Uyarı Durumu: Yeni büyük S3 yüklemeleri kısıtlanır, arayüzde uyarı gösterilir.
          └── Pil <= %8 veya Düğme Kapatma Sinyali
                 │
                 ▼
[ATOMİK GÜVENLİ KAPANMA (Graceful Shutdown — 5–8 sn)]
   1. Go çekirdeği (pocket-s3) SIGTERM alır, yeni yazma isteklerini reddeder.
   2. Aktif S3 aktarımları tamamlanır, RAM Sandbox (/dev/shm) temizlenir.
   3. Aktifse sys-mariadb ve Rootless Docker konteynerleri temiz durdurulur.
   4. Dosya sistemi tamponları yazılır (sync) -> /opt/pr2data çözülür (umount) -> LUKS2 kilitlenir.
   5. OS "System Halted" olduktan 5 saniye sonra PiSugar MCU fiziksel 5V gücünü keser.
```

### 3.2. Donanım Seviyesi Korumalar (PiSugar MCU Ayarları)
* **Anti-Mistaken Touch (Yanlış Dokunma Koruması):** Güç tuşu tek tıklamaya kapatılır; yalnızca **2 saniye basılı tutulduğunda** açılış/kapanış tetiklenir.
* **Soft Shutdown Eşiği:** Pil seviyesi **`%8`** (veya `3.35V`) altına indiğinde PiSugar mikrodenetleyicisi `pisugar-server` üzerinden otomatik `sudo shutdown -h now` komutunu tetikler; pil tamamen bitmeden sistem güvenle kapanır.
* **Pass-Through Şarj:** Cihaz USB-C adaptöre bağlandığında hem sistemi doğrudan besler hem de bataryayı şarj eder; fiş çekildiğinde `0 ms` kesintiyle bataryaya geçer.

---

## 4. Go Çekirdeği (`pocket-s3`) Güç ve Pil Entegrasyon Kodu

PiSugar arka plan servisi (`pisugar-server`) yerel Unix soketi (`/tmp/pisugar-server.sock`) üzerinden pil yüzdesini ve şarj durumunu sunar. Go çekirdeğine eklenecek izleme ve güvenli kapanma modülü:

```go
package main

import (
	"context"
	"fmt"
	"log"
	"net"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"
)

type BatteryStatus struct {
	Level      float64 `json:"level"`
	Charging   bool    `json:"charging"`
	LowBattery bool    `json:"low_battery"`
}

// GetBatteryStatus PiSugar Unix soketinden anlik pil yuzdesini ve sarj durumunu okur
func GetBatteryStatus() (BatteryStatus, error) {
	conn, err := net.DialTimeout("unix", "/tmp/pisugar-server.sock", 2*time.Second)
	if err != nil {
		return BatteryStatus{}, err
	}
	defer conn.Close()

	query := func(cmd string) (string, error) {
		_, err := conn.Write([]byte(cmd + "\n"))
		if err != nil {
			return "", err
		}
		buf := make([]byte, 128)
		n, err := conn.Read(buf)
		if err != nil {
			return "", err
		}
		parts := strings.SplitN(strings.TrimSpace(string(buf[:n])), ":", 2)
		if len(parts) == 2 {
			return strings.TrimSpace(parts[1]), nil
		}
		return "", fmt.Errorf("gecersiz yanit: %s", string(buf[:n]))
	}

	levelStr, err := query("get battery")
	if err != nil {
		return BatteryStatus{}, err
	}
	level, _ := strconv.ParseFloat(levelStr, 64)

	chargingStr, _ := query("get battery_charging")
	charging := (chargingStr == "true")

	return BatteryStatus{
		Level:      level,
		Charging:   charging,
		LowBattery: (!charging && level <= 15.0),
	}, nil
}

// StartPowerMonitor pil seviyesini 30 saniyede bir denetler ve SIGTERM sinyalini yakalar
func StartPowerMonitor(shutdownCallback func(ctx context.Context)) {
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGINT, syscall.SIGTERM)

	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			status, err := GetBatteryStatus()
			if err != nil {
				continue
			}
			if !status.Charging && status.Level <= 8.0 {
				log.Printf("KRITIK PIL SEVIYESI (%%%.1f): Guvenli kapanma baslatiliyor...", status.Level)
				ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
				shutdownCallback(ctx)
				cancel()
				return
			}
		case sig := <-sigChan:
			log.Printf("Kapatma sinyali alindi (%v): Aktif islemler durduruluyor...", sig)
			ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
			shutdownCallback(ctx)
			cancel()
			return
		}
	}
}
```

---

## 5. Donanım & Maliyet Özeti (PiSugar Kapalı Kutu)

| Bileşen | Model | Yaklaşık Maliyet (KDV Dahil) |
| :--- | :--- | :--- |
| **Ana Kart** | Raspberry Pi 5 (4 GB) | ~7.500 ₺ |
| **Batarya & Güç Yönetimi** | PiSugar 3 Plus (5000 mAh + RTC + Soft Shutdown) | ~2.300 ₺ |
| **Depolama Adaptörü & Soğutma** | Waveshare PCIe to M.2 HAT+ & Aktif Soğutucu | ~865 ₺ |
| **OS Güvenlik Kartı** | 32 GB SanDisk Extreme A2 microSD (Read-Only OS) | ~450 ₺ |
| **Kapalı Kasa** | Clean-Face Mat Siyah ASA / PA12 Kasa (`92×63×42 mm`) | ~220 ₺ |
| **TOPLAM (SSD Hariç)** | **1 TB NVMe SSD ile ~14.535 ₺ / 2 TB NVMe SSD ile ~25.035 ₺** | **~11.335 ₺** |


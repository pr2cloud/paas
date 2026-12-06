---
title: "13. Dahili Servisler, Wasm Uygulama Motoru ve Çocuk Koruma Mimarisi"
description: "Pocket S3 Mobile Server üzerinde işlemci yükü yaratmayan WebAssembly (Wasm) oyun/eğitim portalları, Go tabanlı ekran süresi kotası (Parental Control) ve yeni B2B pazar dikeyleri."
outline: [2, 3]
sidebarTitle: "13. Dahili Servisler & Çocuk Koruma"
index: 130
status: "published"
tags: ["pocket-s3", "wasm", "parental-control", "kiosk", "edtech", "b2b", "golang"]
---

# 13. Dahili Servisler, Wasm Uygulama Motoru ve Çocuk Koruma Mimarisi

**Pocket S3 Mobile Server**, 6.8 mm – 7.8 mm kalınlığındaki pasif soğutmalı kapalı kasasında ağır arka plan konteynerleri (Docker, veritabanı veya medya dönüştürücü) çalıştırmak yerine; hesaplama yükünü bağlı olan istemci cihazın (telefon, tablet, dizüstü bilgisayar) tarayıcısına aktaran **"Sıfır İşlemci Yüklü (Zero-Compute) S3 App Engine"** mimarisini kullanır.

---

## 1. Teknik Mimari: İstemci Tarafı WebAssembly (Wasm) Motoru

Cihazın Go tabanlı HTTP/2 ve HTTP Range sunucusu yalnızca statik Wasm paketlerini ve S3 kovalarındaki içerik dosyalarını yüksek hızla akıtır. Tüm görüntüleme, emülasyon ve arama işlemleri istemci tarayıcısının **WebAssembly Sandbox** ortamında gerçekleşir.

```text
[Pocket S3 Cihazı (ARM64 - Pasif Soğutma)]
 ├── Bucket: edu-vault/     ──► (Wikipedia .zim, Khan Academy, SCORM Paketleri)
 ├── Bucket: games-vault/   ──► (HTML5 Bulmaca & Açık Kaynak Retro ROM Paketleri)
 └── Bucket: kids-cinema/   ──► (Çizgi Film & Eğitim Videoları + poster.jpg)
         │
         ▼  (HTTP/2 + HTTP Range Streaming — Cihaz CPU Yükü < %5)
[İstemci Tablet / Telefon Tarayıcısı (PWA)]
 ├── Wasm ZIM Reader        ──► 50+ GB ansiklopedi ve ders içeriğinde anlık arama
 ├── EmulatorJS (Wasm)      ──► Tarayıcı içinde donanım hızlandırmalı retro oyun motoru
 └── Medya Vitrini          ──► Afiş/kategori tabanlı reklamsız çizgi film arayüzü
```

### Entegre Edilen 3 Temel Dahili Servis

| Servis Kategorisi | Açık Kaynak Teknoloji Yığını | Lisans Modeli | Cihaz Kaynak Etkisi |
| :--- | :--- | :--- | :--- |
| **Çevrimdışı Eğitim & Ansiklopedi** | **Kiwix JS / Wasm ZIM Reader** + Statik HTML5 Ders Paketleri | GPLv3 / MIT / CC-BY-SA | Yalnızca S3 dosya okuma (0 MB ekstra RAM) |
| **Güvenli Oyun Merkezi** | **EmulatorJS (Wasm)** + Saf HTML5 Eğitici Oyunlar | MIT / GPLv3 | Oyun motoru istemci RAM'inde çalışır |
| **Aile & Çocuk Sineması** | Mevcut Go **HTTP Range** Akış Motoru + PWA Poster Vitrini | MIT / Apache 2.0 | 4 eşzamanlı akışta ~15–20 MB/s okuma |

---

## 2. Çocuk Koruma (Parental Control) ve Ekran Süresi Kotası

Ebeveynlerin, öğretmenlerin veya filo yöneticilerinin cihazı çocuklara/yolculara güvenle teslim edebilmesi için Go sunucusuna **Profil ve Zaman Kilidi (`parental_guard.go`)** katmanı eklenir:

1. **Kova (Bucket) Bazlı Yaş & İçerik İzolasyonu:** Çocuk profili için üretilen QR kod (`KIDS_TOKEN`), yalnızca `kids-cinema`, `edu-vault` ve `safe-games` kovalarını listeleyebilir. Yetişkin medyaları veya iş dokümanları (`admin-vault`) API seviyesinde tamamen görünmezdir.
2. **Kategori Bazlı Günlük Süre Kotası:** Ebeveyn panelinden çocuğun profiline günlük kategori kotaları tanımlanır (ör. *Video: 60 dk/gün, Oyun: 30 dk/gün, Eğitim/Dersler: Sınırsız*).
3. **%100 Reklamsız ve Algoritmasız Kapalı Ağ:** Cihaz **Kapalı Kasa (Air-Gapped AP)** modunda çalıştığı için dış internet erişimi yoktur; çocuk zararlı reklamlara, uygulama içi satın alımlara veya öneri algoritmalarının yönlendirdiği uygunsuz içeriklere maruz kalmaz.

### Go Sunucu Katmanı: Ekran Süresi ve Profil Kontrolü (`parental_guard.go`)

```go
package main

import (
	"net/http"
	"strings"
	"sync"
	"time"
)

type UserProfile struct {
	Name            string
	AllowedBuckets  []string
	DailyVideoLimit time.Duration
	DailyGameLimit  time.Duration
	VideoUsedToday  time.Duration
	GameUsedToday   time.Duration
	LastResetDay    int
}

var (
	profileMux sync.Mutex
	profiles   = map[string]*UserProfile{
		"KIDS_TOKEN_01": {
			Name:            "Çocuk Profili (7-12 Yaş)",
			AllowedBuckets:  []string{"kids-cinema", "edu-vault", "safe-games"},
			DailyVideoLimit: 60 * time.Minute,
			DailyGameLimit:  30 * time.Minute,
			LastResetDay:    time.Now().YearDay(),
		},
	}
)

// ParentalGuardMiddleware: S3 isteklerinde profil yetkisi ve günlük ekran süresini denetler
func ParentalGuardMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		token := r.URL.Query().Get("token")
		if token == "" {
			token = r.Header.Get("X-Access-Key")
		}

		profileMux.Lock()
		prof, isManagedProfile := profiles[token]
		if isManagedProfile {
			// Yeni güne geçildiyse günlük kullanım sayaçlarını sıfırla
			today := time.Now().YearDay()
			if prof.LastResetDay != today {
				prof.VideoUsedToday = 0
				prof.GameUsedToday = 0
				prof.LastResetDay = today
			}

			// İstek yapılan kovayı (bucket) ayıkla (/s3/{bucket}/...)
			rel := strings.TrimPrefix(r.URL.Path, "/s3/")
			bucket := strings.SplitN(rel, "/", 2)[0]

			if !containsBucket(prof.AllowedBuckets, bucket) {
				profileMux.Unlock()
				http.Error(w, "Cocuk Koruma: Bu icerik alanina erisim izniniz yok.", http.StatusForbidden)
				return
			}

			// Kategori bazlı süre kotası kontrolü (Eğitim kovası 'edu-vault' her zaman sınırsızdır)
			if bucket == "kids-cinema" && r.Method == http.MethodGet {
				if prof.VideoUsedToday >= prof.DailyVideoLimit {
					profileMux.Unlock()
					http.Error(w, "Gunluk video izleme sureniz doldu. Ders ve kitap bolumu aciktir.", http.StatusTooManyRequests)
					return
				}
				// Her 10 saniyelik Range akış parçasında süreyi artır
				prof.VideoUsedToday += 10 * time.Second
			}

			if bucket == "safe-games" && r.Method == http.MethodGet {
				if prof.GameUsedToday >= prof.DailyGameLimit {
					profileMux.Unlock()
					http.Error(w, "Gunluk oyun sureniz doldu.", http.StatusTooManyRequests)
					return
				}
				prof.GameUsedToday += 1 * time.Minute
			}
		}
		profileMux.Unlock()

		next(w, r)
	}
}

func containsBucket(list []string, target string) bool {
	for _, b := range list {
		if b == target {
			return true
		}
	}
	return false
}
```

---

## 3. Maliyet ve Ticari Talep Etkisi Analizi

Bu mimari, donanım üzerinde hiçbir fiziksel değişiklik gerektirmediği için üretim maliyetini sabit tutarken ürünün hitap ettiği pazar büyüklüğünü katlar.

| Değerlendirme Metriği | Etki Durumu | Teknik & Finansal Karşılığı |
| :--- | :--- | :--- |
| **Birim Donanım Maliyeti (BOM)** | **+0 \$ (Değişmez)** | Ek işlemci gücü, RAM veya fan gerektirmez; mevcut 6.8 mm kasa korunur. |
| **Yazılım & İçerik Telif Maliyeti** | **+0 \$ (Açık Kaynak)** | Wasm motorları (MIT/GPL) ve Creative Commons eğitim paketleri ücretsizdir. |
| **Ar-Ge Geliştirme Süresi** | **+2 Hafta** | PWA vitrin arayüzü ve `parental_guard.go` süre kotası modülünün eklenmesi. |
| **Tavsiye Satış Fiyatı (MSRP)** | **+%15 – %25 Artış** | Standart donanım üzerine **"Family & Edu Edition"** yazılım paketiyle yüksek katma değer. |

### Açılan Yeni B2B Bayi ve Filo Kanalları

1. **Ulaşım ve Turizm Filoları (Yüksek Adetli B2B):** Şehirlerarası otobüs firmaları, yat/tekne kiralama filoları ve karavan üreticileri; pahalı uydu/mobil internet kotası harcamadan yolculara film, çizgi film ve oyun portalı sunmak için araç başına 1 cihaz konumlandırır.
2. **Eğitim Kurumları ve Özel Okullar:** İnternet altyapısı zayıf bölgelerdeki okullar veya öğrencilere dikkat dağıtıcı internet erişimi olmadan dijital kütüphane ve interaktif ders materyali dağıtmak isteyen kurumlar.
3. **Oteller, Tatil Köyleri ve Bekleme Salonları:** Çocuk kulüpleri, klinik bekleme salonları ve aile odaları için sıfır bakım gerektiren kapalı devre eğlence ve eğitim kutusu.
4. **Aile & Seyahat Perakendesi:** Uzun uçak ve otomobil yolculuklarında çocuklarına reklamsız, güvenli ve süre kontrollü ekran deneyimi sunmak isteyen ebeveynler.

---

## 4. Üretici Sorumluluk Notu (İçerik Politikası)

* Cihaz fabrikadan **boş kova yapısıyla** veya yalnızca kamuya açık Creative Commons / açık kaynak örnek paketlerle sevk edilir.
* Son kullanıcı veya kurumsal işletmeci (otobüs firması, okul vb.) tarafından cihaza yüklenen üçüncü parti video, ROM veya ders materyallerinin telif hakkı ve yaş uygunluğu sorumluluğu tamamen cihaz sahibine aittir (`11-uretici-sorumluluk-ve-uyumluluk-cercevesi.md` Madde 2).

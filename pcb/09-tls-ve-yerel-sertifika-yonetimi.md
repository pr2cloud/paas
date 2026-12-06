---
title: "TLS 1.3 Mimarisi ve Çevrimdışı Yerel Sertifika Yönetimi"
description: "Pocket S3 Mobile Server için çevrimdışı (air-gapped) ortamda otomatik ECDSA Root CA üretimi, TLS 1.3/HTTP-2 yapılandırması ve istemci sertifika profili dağıtımı."
outline: [2, 3]
sidebarTitle: "09. TLS & Yerel Sertifika"
index: 90
isContent: true
hidden: false
status: "published"
tags: ["pocket-s3", "tls", "https", "ecdsa", "root-ca", "pwa", "captive-portal", "security"]
---

# 09. TLS 1.3 Mimarisi ve Çevrimdışı Yerel Sertifika Yönetimi

Modern web tarayıcıları; **PWA (Service Worker)** kurulumu, **WebAuthn / Passkey** biyometrik girişi ve **Web Crypto API** işlemlerini yalnızca güvenli bağlamlarda (**HTTPS**) çalıştırır. Ancak **Pocket S3 Mobile Server** internetsiz (air-gapped) ortamlarda kendi Wi-Fi Hotspot ağı üzerinden hizmet verdiği için klasik genel sertifika otoritelerine (Let's Encrypt vb.) her zaman erişemez.

Bu doküman; cihazın ilk açılışta kendi donanımına özgü **ECDSA P-256 Yerel Kök Sertifika Otoritesi (Local Root CA)** üretmesini, **TLS 1.3 + HTTP/2** sunucusunu ayağa kaldırmasını ve istemci cihazlara tek dokunuşla sertifika profili dağıtmasını tanımlar.

---

## 1. Kriptografik ve Protokol Standartları

| Parametre | Seçilen Standart / Değer | Mimari Gerekçesi |
| :--- | :--- | :--- |
| **Protokol Sürümü** | **TLS 1.3** (Minimum: **TLS 1.2**) | Tek gidiş-dönüş (1-RTT) el sıkışma ile mobil cihazlarda düşük gecikme ve maksimum güvenlik sağlar. |
| **Şifreleme Paketleri** | `TLS_AES_128_GCM_SHA256`<br>`TLS_CHACHA20_POLY1305_SHA256` | ARM64 işlemcilerin (RK3566 / BCM2711) donanımsal ARMv8 Crypto hızlandırmasıyla yüksek hızda medya akışı sunar. |
| **Uygulama Katmanı** | **HTTP/2 (`h2`)** + HTTP/1.1 | PWA arayüzündeki çoklu küçük varlıkları ve S3 API isteklerini tek TCP bağlantısı üzerinden paralel iletir. |
| **Anahtar Algoritması** | **ECDSA P-256** (`elliptic.P256()`) | RSA-2048'e kıyasla çok daha küçük anahtar boyutuyla el sıkışma süresini ve işlemci yükünü düşürür. |
| **Sertifika Kapsamı (SAN)** | `DNS: s3.local`, `DNS: *.s3.local`<br>`IP: 10.77.0.1` | Hem mDNS alan adı hem de doğrudan statik IP erişimlerinde tarayıcı uyarısını önler. |

---

## 2. Çift Portlu Hibrit Yönlendirme Mimarisi

Cihaz aynı anda iki farklı portu dinleyerek hem işletim sistemlerinin Captive Portal kontrollerini hatasız geçirir hem de tüm gerçek veri trafiğini şifreli tünele aktarır:

```text
[İstemci Telefon / PC]
       │
       ├──► Port 80 (HTTP)  ──► Captive Portal Karşılama + Root CA İndirme (/ca.crt)
       │                        (Diğer tüm istekler HTTP 308 ile HTTPS'e yönlendirilir)
       │
       └──► Port 443 (HTTPS) ──► TLS 1.3 + HTTP/2 (S3 API, PWA Arayüzü, RAM Sandbox)
```

---

## 3. Otomatik Local CA ve TLS Sunucu Modülü (`tls_manager.go`)

Aşağıdaki Go modülü, harici OpenSSL komutuna ihtiyaç duymadan cihaz ilk açıldığında `/mnt/vault_storage/certs/` dizinini kontrol eder; sertifika yoksa 10 yıl geçerli bir **Root CA** ve onunla imzalanmış 2 yıl geçerli bir **Sunucu Sertifikası** üretir.

```go
package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/pem"
	"fmt"
	"math/big"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

const CertDir = "/mnt/vault_storage/certs"

type TLSManager struct {
	CACertPath     string
	ServerCertPath string
	ServerKeyPath  string
}

func InitTLSManager() (*TLSManager, error) {
	if err := os.MkdirAll(CertDir, 0700); err != nil {
		return nil, err
	}

	tm := &TLSManager{
		CACertPath:     filepath.Join(CertDir, "pocket-s3-root-ca.crt"),
		ServerCertPath: filepath.Join(CertDir, "server.crt"),
		ServerKeyPath:  filepath.Join(CertDir, "server.key"),
	}

	if _, err := os.Stat(tm.ServerCertPath); os.IsNotExist(err) {
		if err := tm.generateCertificates(); err != nil {
			return nil, fmt.Errorf("sertifika uretilemedi: %w", err)
		}
	}
	return tm, nil
}

func (tm *TLSManager) generateCertificates() error {
	// 1. Yerel Kök Sertifika Otoritesi (Root CA) Üretimi
	caKey, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return err
	}

	caSerial, _ := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 128))
	caTemplate := &x509.Certificate{
		SerialNumber: caSerial,
		Subject: pkix.Name{
			Organization: []string{"Pocket S3 Local Security"},
			CommonName:   "Pocket S3 Device Root CA",
		},
		NotBefore:             time.Now().Add(-1 * time.Hour),
		NotAfter:              time.Now().AddDate(10, 0, 0),
		KeyUsage:              x509.KeyUsageCertSign | x509.KeyUsageCRLSign,
		BasicConstraintsValid: true,
		IsCA:                  true,
		MaxPathLen:            0,
	}

	caBytes, err := x509.CreateCertificate(rand.Reader, caTemplate, caTemplate, &caKey.PublicKey, caKey)
	if err != nil {
		return err
	}

	if err := writePEM(tm.CACertPath, "CERTIFICATE", caBytes, 0644); err != nil {
		return err
	}

	// 2. Cihaz Sunucu Sertifikası (s3.local & 10.77.0.1) Üretimi
	srvKey, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return err
	}

	srvSerial, _ := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 128))
	srvTemplate := &x509.Certificate{
		SerialNumber: srvSerial,
		Subject: pkix.Name{
			Organization: []string{"Pocket S3 Appliance"},
			CommonName:   "s3.local",
		},
		NotBefore:   time.Now().Add(-1 * time.Hour),
		NotAfter:    time.Now().AddDate(2, 0, 0),
		KeyUsage:    x509.KeyUsageDigitalSignature | x509.KeyUsageKeyEncipherment,
		ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
		DNSNames:    []string{"s3.local", "*.s3.local", "pocket-s3.local"},
		IPAddresses: []net.IP{net.ParseIP("10.77.0.1"), net.ParseIP("127.0.0.1")},
	}

	srvBytes, err := x509.CreateCertificate(rand.Reader, srvTemplate, caTemplate, &srvKey.PublicKey, caKey)
	if err != nil {
		return err
	}

	if err := writePEM(tm.ServerCertPath, "CERTIFICATE", srvBytes, 0644); err != nil {
		return err
	}

	keyBytes, err := x509.MarshalECPrivateKey(srvKey)
	if err != nil {
		return err
	}
	return writePEM(tm.ServerKeyPath, "EC PRIVATE KEY", keyBytes, 0600)
}

func writePEM(path, blockType string, data []byte, perm os.FileMode) error {
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, perm)
	if err != nil {
		return err
	}
	defer f.Close()
	return pem.Encode(f, &pem.Block{Type: blockType, Bytes: data})
}

// Sertifika Profili İndirme Uç Noktası (Port 80 HTTP üzerinden erişilebilir)
func (tm *TLSManager) HandleDownloadCA(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/x-x509-ca-cert")
	w.Header().Set("Content-Disposition", `attachment; filename="pocket-s3-root-ca.crt"`)
	http.ServeFile(w, r, tm.CACertPath)
}

// HTTP -> HTTPS Yönlendirme ve Sertifika Dağıtım Sunucusu (Port 80)
func StartHTTPRedirector(tm *TLSManager, captiveHandler http.HandlerFunc) {
	httpMux := http.NewServeMux()
	httpMux.HandleFunc("/ca.crt", tm.HandleDownloadCA)
	httpMux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		// İşletim sistemi Captive Portal kontrol URL'lerini yakala
		if r.Host != "s3.local" && r.Host != "10.77.0.1" {
			captiveHandler(w, r)
			return
		}
		target := "https://s3.local" + r.URL.RequestURI()
		http.Redirect(w, r, target, http.StatusPermanentRedirect)
	})

	go http.ListenAndServe(":80", httpMux)
}

// Sertleştirilmiş TLS 1.3 Sunucu Yapılandırması (Port 443)
func BuildTLSConfig(tm *TLSManager) (*tls.Config, error) {
	cert, err := tls.LoadX509KeyPair(tm.ServerCertPath, tm.ServerKeyPath)
	if err != nil {
		return nil, err
	}

	return &tls.Config{
		Certificates: []tls.Certificate{cert},
		MinVersion:   tls.VersionTLS12,
		CurvePreferences: []tls.CurveID{
			tls.X25519,
			tls.CurveP256,
		},
		CipherSuites: []uint16{
			tls.TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256,
			tls.TLS_ECDHE_ECDSA_WITH_CHACHA20_POLY1305_SHA256,
		},
	}, nil
}
```

---

## 4. Platform Bazlı Sertifika Profili Kurulum Akışı

Kullanıcı Wi-Fi ağına bağlandığında açılan Captive Portal karşılama sayfasındaki **"Güvenli Bağlantıyı Etkinleştir (`http://10.77.0.1/ca.crt`)"** bağlantısına tıklandığında işletim sistemine göre şu adımlar izlenir:

1. **iOS / iPadOS:**
   * Profil indirildiğinde *"Profil İndirildi"* uyarısı çıkar.
   * **Ayarlar › Genel › VPN ve Aygıt Yönetimi** altından `Pocket S3 Device Root CA` profili yüklenir.
   * **Ayarlar › Genel › Hakkında › Sertifika Güven Ayarları** menüsünden kök sertifika için tam güven anahtarı aktif edilir.
2. **Android:**
   * İndirilen `pocket-s3-root-ca.crt` dosyasına dokunulur veya **Ayarlar › Güvenlik › Şifreleme ve Kimlik Bilgileri › Sertifika Yükle › CA Sertifikası** adımından seçilerek onaylanır.
3. **Windows / macOS:**
   * İndirilen `.crt` dosyasına çift tıklanarak *"Güvenilen Kök Sertifika Yetkilileri"* (Trusted Root Certification Authorities) deposuna eklenir.

---

## 5. Hibrit Bulut / Gerçek Alan Adı Modu (İsteğe Bağlı)

Cihaz mevcut bir Wi-Fi ağına bağlandığında veya kurumsal ortamda kullanıldığında, özel bir alan adı (`*.vault.sirket.com`) için **DNS-01 (Cloudflare / DuckDNS)** yöntemiyle üretilen gerçek bir Wildcard TLS sertifikası (`fullchain.pem` ve `privkey.pem`) doğrudan `/mnt/vault_storage/certs/` dizinine kopyalanabilir.

Bu durumda:
* İstemci telefon veya bilgisayarlara herhangi bir yerel CA profili yüklemeye gerek kalmaz.
* Cihaz çevrimdışı modda bile gerçek alan adı ve geçerli tarayıcı sertifikasıyla sıfır uyarı vererek çalışır.

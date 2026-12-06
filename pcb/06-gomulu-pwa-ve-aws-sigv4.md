---
title: "Gömülü PWA Arayüzü ve AWS SigV4 İmza Doğrulama Modülü"
description: "Pocket S3 & Sandbox cihazı için harici bağımlılığı olmayan gömülü PWA arayüzü, standart S3 istemci uyumlu AWS SigV4 doğrulama modülü ve genişletilmiş Go sunucu mimarisi."
outline: [2, 3]
sidebarTitle: "06 - Gömülü PWA & AWS SigV4"
index: 60
isContent: true
hidden: false
status: "published"
tags: ["pwa", "sigv4", "aws-s3", "golang", "embedded-ui", "web-audio-video", "sandbox"]
---

# Gömülü PWA Arayüzü ve AWS SigV4 İmza Doğrulama Modülü

Bu doküman, `04-yazilim-iskeleti-ve-s3-motoru.md` dosyasında temeli atılan sunucu çekirdeğini ticari ürün seviyesine taşıyan iki kritik modülü kapsar:
1. **Tam AWS Signature Version 4 (SigV4) Doğrulama Modülü:** `aws-cli`, `rclone`, Cyberduck, Mountain Duck ve mobil S3 uygulamalarının sıfır ayar değişikliğiyle doğrudan cihaza bağlanabilmesi için standart kriptografik imza doğrulaması.
2. **Sıfır Bağımlılıklı Gömülü PWA (Progressive Web App):** Cihazın Wi-Fi ağına bağlanıldığında Captive Portal üzerinden açılan, çevrimdışı önbellekleme (Service Worker), çoklu dosya yükleme (ilerleme çubuklu), gömülü medya oynatıcı (video/ses/galeri), QR kod ile misafir paylaşımı ve RAM (`tmpfs`) belge düzenleyicisi barındıran tek dosyalık mobil/masaüstü arayüz.

---

## 1. Genişletilmiş Proje Klasör Yapısı

Tüm web varlıkları Go'nun `//go:embed` direktifiyle derleme anında tek bir statik ikili dosyanın (binary) içine gömülür. Cihaz üzerinde ek bir HTTP sunucusuna (Nginx/Caddy) ihtiyaç duyulmaz.

```text
pocket-s3-server/
├── go.mod
├── main.go                  # Ana sunucu, yönlendirici ve sistem durumu API'si
├── sigv4.go                 # AWS Signature V4 (HMAC-SHA256) doğrulama modülü
└── web/
    ├── index.html           # Ana PWA kabuğu ve responsive tasarım
    ├── manifest.json        # Ana ekrana ekleme (Installable PWA) tanımı
    ├── sw.js                # Service Worker (Arayüz önbellekleme)
    └── app.js               # S3 istemci mantığı, medya oynatıcı ve RAM Sandbox kontrolcüsü
```

---

## 2. AWS Signature Version 4 Doğrulama Modülü (`sigv4.go`)

Standart S3 istemcileri her istekte `Authorization: AWS4-HMAC-SHA256 Credential=ACCESS_KEY/20261128/us-east-1/s3/aws4_request, SignedHeaders=..., Signature=...` başlığı gönderir. Aşağıdaki modül harici hiçbir SDK kullanmadan yalnızca Go standart kütüphanesiyle (`crypto/hmac`, `crypto/sha256`) imzayı doğrular:

```go
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"net/url"
	"sort"
	"strings"
)

// Kullanıcı kimlik bilgisi yapısı (AccessKey -> SecretKey & Bucket eşleşmesi)
type UserCredential struct {
	AccessKey string
	SecretKey string
	Bucket    string
	Role      string // "admin" | "guest"
	ReadOnly  bool
}

// Örnek kullanıcı veritabanı (Üretimde LUKS2 disk üzerindeki şifreli SQLite'dan okunur)
var userStore = map[string]UserCredential{
	"PR2ADMIN2026": {
		AccessKey: "PR2ADMIN2026",
		SecretKey: "SuperSecretAdminKeyForPocketS3Device2026!",
		Bucket:    "admin-vault",
		Role:      "admin",
		ReadOnly:  false,
	},
	"PR2GUEST01": {
		AccessKey: "PR2GUEST01",
		SecretKey: "GuestReadOnlyAccessKey2026!",
		Bucket:    "guest-media",
		Role:      "guest",
		ReadOnly:  true,
	},
}

// VerifySigV4 gelen HTTP isteğinin AWS4-HMAC-SHA256 imzasını doğrular
func VerifySigV4(r *http.Request) (UserCredential, error) {
	authHeader := r.Header.Get("Authorization")
	if !strings.HasPrefix(authHeader, "AWS4-HMAC-SHA256 ") {
		return UserCredential{}, fmt.Errorf("eksik veya gecersiz Authorization basligi")
	}

	// Başlık parametrelerini ayrıştır
	params := make(map[string]string)
	rawParams := strings.TrimPrefix(authHeader, "AWS4-HMAC-SHA256 ")
	for _, part := range strings.Split(rawParams, ",") {
		kv := strings.SplitN(strings.TrimSpace(part), "=", 2)
		if len(kv) == 2 {
			params[kv[0]] = kv[1]
		}
	}

	credParts := strings.Split(params["Credential"], "/")
	if len(credParts) < 5 {
		return UserCredential{}, fmt.Errorf("gecersiz Credential formati")
	}

	accessKey := credParts[0]
	dateStamp := credParts[1]
	region := credParts[2]
	service := credParts[3]

	user, exists := userStore[accessKey]
	if !exists {
		return UserCredential{}, fmt.Errorf("bilinmeyen AccessKey")
	}

	// 1. Canonical Query String oluştur
	canonicalQuery := buildCanonicalQueryString(r.URL.Query())

	// 2. Canonical Headers ve SignedHeaders oluştur
	signedHeadersList := strings.Split(params["SignedHeaders"], ";")
	var canonicalHeaders strings.Builder
	for _, h := range signedHeadersList {
		hLower := strings.ToLower(strings.TrimSpace(h))
		var val string
		if hLower == "host" {
			val = r.Host
		} else {
			val = strings.Join(r.Header.Values(hLower), ",")
		}
		canonicalHeaders.WriteString(fmt.Sprintf("%s:%s\n", hLower, strings.TrimSpace(val)))
	}

	// 3. Payload Hash (Genellikle istemci x-amz-content-sha256 başlığında gönderir)
	payloadHash := r.Header.Get("X-Amz-Content-Sha256")
	if payloadHash == "" {
		payloadHash = "UNSIGNED-PAYLOAD"
	}

	// 4. Canonical Request birleştirme
	canonicalURI := r.URL.EscapedPath()
	if canonicalURI == "" {
		canonicalURI = "/"
	}

	canonicalRequest := strings.Join([]string{
		r.Method,
		canonicalURI,
		canonicalQuery,
		canonicalHeaders.String(),
		params["SignedHeaders"],
		payloadHash,
	}, "\n")

	// 5. StringToSign oluşturma
	amzDate := r.Header.Get("X-Amz-Date")
	if amzDate == "" {
		amzDate = r.Header.Get("Date")
	}
	credentialScope := fmt.Sprintf("%s/%s/%s/aws4_request", dateStamp, region, service)
	hashedCanonicalRequest := sha256Hex([]byte(canonicalRequest))

	stringToSign := strings.Join([]string{
		"AWS4-HMAC-SHA256",
		amzDate,
		credentialScope,
		hashedCanonicalRequest,
	}, "\n")

	// 6. Türetilmiş İmza Anahtarı (Signing Key) ve İmza Hesaplama
	signingKey := getSignatureKey(user.SecretKey, dateStamp, region, service)
	expectedSignature := hex.EncodeToString(hmacSHA256(signingKey, []byte(stringToSign)))

	if !hmac.Equal([]byte(expectedSignature), []byte(params["Signature"])) {
		return UserCredential{}, fmt.Errorf("imza uyusmazligi (SignatureDoesNotMatch)")
	}

	return user, nil
}

func buildCanonicalQueryString(values url.Values) string {
	keys := make([]string, 0, len(values))
	for k := range values {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	var parts []string
	for _, k := range keys {
		vals := values[k]
		sort.Strings(vals)
		for _, v := range vals {
			parts = append(parts, fmt.Sprintf("%s=%s", awsUriEncode(k), awsUriEncode(v)))
		}
	}
	return strings.Join(parts, "&")
}

func awsUriEncode(s string) string {
	escaped := url.QueryEscape(s)
	escaped = strings.ReplaceAll(escaped, "+", "%20")
	escaped = strings.ReplaceAll(escaped, "*", "%2A")
	escaped = strings.ReplaceAll(escaped, "%7E", "~")
	return escaped
}

func hmacSHA256(key, data []byte) []byte {
	mac := hmac.New(sha256.New, key)
	mac.Write(data)
	return mac.Sum(nil)
}

func sha256Hex(data []byte) string {
	hash := sha256.Sum256(data)
	return hex.EncodeToString(hash[:])
}

func getSignatureKey(secretKey, dateStamp, regionName, serviceName string) []byte {
	kDate := hmacSHA256([]byte("AWS4"+secretKey), []byte(dateStamp))
	kRegion := hmacSHA256(kDate, []byte(regionName))
	kService := hmacSHA256(kRegion, []byte(serviceName))
	return hmacSHA256(kService, []byte("aws4_request"))
}
```

### Standart S3 İstemci Bağlantı Örneği (`rclone` / `aws-cli`)
Bu modül aktif olduğunda kullanıcı bilgisayarından standart komutlarla doğrudan cihaza bağlanabilir:

```bash
# AWS CLI ile dosya listeleme ve yükleme
AWS_ACCESS_KEY_ID=PR2ADMIN2026 \
AWS_SECRET_ACCESS_KEY=SuperSecretAdminKeyForPocketS3Device2026! \
aws --endpoint-url http://s3.local:9000 s3 ls s3://admin-vault/
```

---

## 3. Sunucu Ana Giriş Noktası (`main.go` Güncellemesi)

`main.go` dosyasına hem **SigV4** hem de **PWA tarayıcı oturumu** desteği, ayrıca cihazın donanım durumunu (RAM Sandbox doluluğu, aktif medya akışı sayısı, disk kapasitesi ve Varyant B yuva yazma kilidi durumu) bildiren `/api/system/status` uç noktası eklenir:

```go
// authMiddleware hem standart AWS SigV4 başlığını hem de PWA tarayıcı token'ını destekler
func authMiddleware(next func(http.ResponseWriter, *http.Request, UserCredential)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// 1. Öncelik: Standart AWS SigV4 imzası kontrolü (rclone, aws-cli, SDK)
		if strings.HasPrefix(r.Header.Get("Authorization"), "AWS4-HMAC-SHA256 ") {
			user, err := VerifySigV4(r)
			if err != nil {
				w.Header().Set("Content-Type", "application/xml")
				w.WriteHeader(http.StatusForbidden)
				fmt.Fprintf(w, `<Error><Code>AccessDenied</Code><Message>%s</Message></Error>`, err.Error())
				return
			}
			// Salt okunur misafir kullanıcıların yazma/silme isteklerini engelle
			if user.ReadOnly && (r.Method == http.MethodPut || r.Method == http.MethodDelete || r.Method == http.MethodPost) {
				w.WriteHeader(http.StatusForbidden)
				return
			}
			next(w, r, user)
			return
		}

		// 2. Öncelik: Gömülü PWA Arayüzü Oturum Anahtarı
		key := r.URL.Query().Get("token")
		if key == "" {
			key = r.Header.Get("X-Access-Key")
		}
		user, ok := userStore[key]
		if !ok {
			http.Error(w, "Yetkisiz Erisim", http.StatusForbidden)
			return
		}
		if user.ReadOnly && (r.Method == http.MethodPut || r.Method == http.MethodDelete || r.Method == http.MethodPost) {
			http.Error(w, "Salt Okunur Oturum (Write-Protected)", http.StatusForbidden)
			return
		}
		next(w, r, user)
	}
}
```

---

## 4. Gömülü PWA Dosyaları (`web/`)

Cihaz hiç internete bağlı olmadan (air-gapped) çalışacağı için hiçbir dış CDN (Google Fonts, Bootstrap, Tailwind CDN vb.) kullanılmaz. Tüm stil ve ikonlar saf CSS/SVG olarak gömülür.

### 4.1. `web/manifest.json`
Telefon tarayıcısında "Ana Ekrana Ekle" seçildiğinde cihaz arayüzünün tam ekran yerel bir mobil uygulama gibi açılmasını sağlar:

```json
{
  "name": "Pocket S3 & Sandbox",
  "short_name": "PocketS3",
  "description": "Zero-Trust Taşınabilir S3 Depolama ve İzole Çalışma Alanı",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#090d16",
  "theme_color": "#2563eb",
  "icons": [
    {
      "src": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%232563eb'/%3E%3Cpath d='M20 24h24v16H20z' fill='none' stroke='%23fff' stroke-width='4'/%3E%3C/svg%3E",
      "sizes": "64x64",
      "type": "image/svg+xml"
    }
  ]
}
```

### 4.2. `web/sw.js` (Service Worker)
Arayüz dosyalarını telefonun yerel önbelleğine alarak sayfa geçişlerini milisaniyelere indirir; ancak `/s3/` ve `/api/` isteklerini asla önbelleğe almayarak güvenlik izolasyonunu korur:

```javascript
const CACHE_NAME = 'pocket-s3-ui-v1';
const UI_ASSETS = ['/', '/index.html', '/app.js', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(UI_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // S3 veri akışı ve RAM Sandbox API istekleri kesinlikle önbelleğe alınmaz
  if (url.pathname.startsWith('/s3/') || url.pathname.startsWith('/api/')) {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
```

### 4.3. `web/index.html` (Mobil & Masaüstü Responsive Arayüz)

```html
<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <meta name="theme-color" content="#090d16">
  <link rel="manifest" href="/manifest.json">
  <title>Pocket S3 & Sandbox</title>
  <style>
    :root {
      --bg: #090d16; --surface: #111827; --border: #1f2937;
      --primary: #3b82f6; --success: #10b981; --danger: #ef4444;
      --text: #f3f4f6; --muted: #9ca3af;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; padding-bottom: 40px; }
    header { background: var(--surface); border-bottom: 1px solid var(--border); padding: 14px 20px; display: flex; justify-content: space-between; align-items: center; position: sticky; top: 0; z-index: 10; }
    .badge { font-size: 12px; padding: 3px 8px; border-radius: 99px; background: rgba(16, 185, 129, 0.15); color: var(--success); border: 1px solid rgba(16, 185, 129, 0.3); }
    .container { max-width: 960px; margin: 20px auto; padding: 0 16px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 16px; margin-bottom: 16px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    @media (max-width: 600px) { .grid-2 { grid-template-columns: 1fr; } }
    input, textarea { width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text); font-size: 14px; }
    button { padding: 10px 14px; border-radius: 8px; border: none; background: var(--primary); color: #fff; font-weight: 600; font-size: 13px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
    button.sec { background: #1f2937; color: var(--text); }
    button.ok { background: var(--success); }
    button.del { background: rgba(239, 68, 68, 0.15); color: var(--danger); }
    .dropzone { border: 2px dashed var(--border); border-radius: 10px; padding: 24px; text-align: center; color: var(--muted); cursor: pointer; transition: 0.2s; margin-top: 12px; }
    .dropzone.dragover { border-color: var(--primary); background: rgba(59, 130, 246, 0.08); color: var(--text); }
    .progress-bar { width: 100%; height: 6px; background: var(--bg); border-radius: 99px; overflow: hidden; margin-top: 10px; display: none; }
    .progress-fill { height: 100%; background: var(--primary); width: 0%; transition: width 0.15s; }
    .file-row { display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--border); gap: 10px; flex-wrap: wrap; }
    .file-row:last-child { border-bottom: none; }
    .file-meta { font-size: 12px; color: var(--muted); }
    .actions { display: flex; gap: 6px; flex-wrap: wrap; }
    video, audio { width: 100%; border-radius: 8px; margin-top: 10px; background: #000; }
    .modal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  </style>
</head>
<body>
  <header>
    <div>
      <strong>Pocket S3</strong> <span style="color:var(--muted); font-size:13px;">Zero-Trust Vault</span>
    </div>
    <span class="badge" id="statusBadge">Bağlantı Bekleniyor</span>
  </header>

  <div class="container">
    <!-- 1. Oturum & Kova Seçimi -->
    <div class="card">
      <div class="grid-2">
        <div>
          <label style="font-size:12px; color:var(--muted);">Erişim Anahtarı (Access Key)</label>
          <input id="token" value="PR2ADMIN2026" placeholder="Access Key" />
        </div>
        <div>
          <label style="font-size:12px; color:var(--muted);">Hedef S3 Kovası (Bucket)</label>
          <input id="bucket" value="admin-vault" placeholder="Bucket Adı" />
        </div>
      </div>
      <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;">
        <button onclick="connectVault()">Kasaya Bağlan</button>
        <button class="sec" onclick="switchGuestMode()">Misafir Modu (Salt Okunur)</button>
      </div>

      <!-- Sürükle-Bırak Yükleme Alanı -->
      <div class="dropzone" id="dropzone" onclick="document.getElementById('fileInput').click()">
        Dosyaları buraya sürükleyin veya seçmek için dokunun (Doğrudan S3 PUT)
        <input type="file" id="fileInput" multiple style="display:none" onchange="handleFiles(this.files)" />
      </div>
      <div class="progress-bar" id="progressBar"><div class="progress-fill" id="progressFill"></div></div>
    </div>

    <!-- 2. HTTP Range Medya Oynatıcı (4 Eşzamanlı Akış Destekli) -->
    <div class="card" id="mediaCard" style="display:none;">
      <div class="modal-header">
        <strong id="mediaTitle">Medya Akışı</strong>
        <button class="sec" onclick="closeMedia()">Kapat</button>
      </div>
      <div id="mediaContainer"></div>
    </div>

    <!-- 3. RAM (tmpfs) İzole Belge Düzenleyici -->
    <div class="card" id="sandboxCard" style="display:none;">
      <div class="modal-header">
        <div>
          <strong id="sandboxTitle">RAM İzole Çalışma Alanı</strong>
          <div class="file-meta">Disk kilitli — Değişiklikler yalnızca /dev/shm belleğinde tutuluyor</div>
        </div>
        <button class="sec" onclick="closeSandbox()">İptal (RAM'i Temizle)</button>
      </div>
      <textarea id="sandboxEditor" rows="12" style="font-family:monospace;"></textarea>
      <div style="margin-top:10px; display:flex; gap:8px;">
        <button class="ok" onclick="commitSandbox()">Temiz Kaydet ve RAM Oturumunu İmha Et</button>
      </div>
    </div>

    <!-- 4. Kova İçeriği Listesi -->
    <div class="card">
      <div class="modal-header">
        <strong>Kova Nesneleri</strong>
        <span class="file-meta" id="objectCount">0 dosya</span>
      </div>
      <div id="fileList"><div class="file-meta">İçeriği görüntülemek için "Kasaya Bağlan" butonuna basın.</div></div>
    </div>
  </div>

  <script src="/app.js"></script>
</body>
</html>
```

### 4.4. `web/app.js` (İstemci Kontrolcüsü)

```javascript
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

let activeSandboxSession = null;
const el = (id) => document.getElementById(id);

// Sürükle-bırak olayları
const dz = el('dropzone');
dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
dz.addEventListener('drop', (e) => {
  e.preventDefault();
  dz.classList.remove('dragover');
  handleFiles(e.dataTransfer.files);
});

function switchGuestMode() {
  el('token').value = 'PR2GUEST01';
  el('bucket').value = 'guest-media';
  connectVault();
}

async function connectVault() {
  const token = el('token').value.trim();
  const bucket = el('bucket').value.trim();

  try {
    const res = await fetch(`/s3/${bucket}/?token=${encodeURIComponent(token)}`);
    if (!res.ok) {
      el('statusBadge').innerText = 'Yetki Reddedildi';
      el('statusBadge').style.color = '#ef4444';
      return alert('Erişim anahtarı geçersiz veya bu kovaya yetkiniz yok.');
    }

    el('statusBadge').innerText = `Bağlı: ${bucket}`;
    el('statusBadge').style.color = '#10b981';

    const xmlText = await res.text();
    const xml = new DOMParser().parseFromString(xmlText, 'text/xml');
    const contents = [...xml.querySelectorAll('Contents')];

    el('objectCount').innerText = `${contents.length} dosya`;
    const list = el('fileList');
    list.innerHTML = contents.length ? '' : '<div class="file-meta">Bu kova henüz boş.</div>';

    contents.forEach((node) => {
      const key = node.querySelector('Key').textContent;
      const sizeBytes = parseInt(node.querySelector('Size').textContent, 10);
      const sizeText = formatBytes(sizeBytes);

      const row = document.createElement('div');
      row.className = 'file-row';

      const isMedia = /\.(mp4|webm|mkv|mov|mp3|ogg|wav|m4a)$/i.test(key);
      const isEditable = /\.(txt|md|json|csv|yaml|yml|xml|log|ini|conf|sh|py|js|ts|html|css)$/i.test(key);

      let buttonsHtml = '';
      if (isMedia) {
        buttonsHtml += `<button onclick="streamMedia('${escapeAttr(key)}')">Oynat (Stream)</button>`;
      }
      if (isEditable) {
        buttonsHtml += `<button class="sec" onclick="openInRamSandbox('${escapeAttr(key)}')">RAM'de Düzenle</button>`;
      }
      buttonsHtml += `<button class="sec" onclick="downloadObject('${escapeAttr(key)}')">İndir</button>`;
      buttonsHtml += `<button class="del" onclick="deleteObject('${escapeAttr(key)}')">Sil</button>`;

      row.innerHTML = `
        <div>
          <div style="font-weight:500; word-break:break-all;">${escapeHtml(key)}</div>
          <div class="file-meta">${sizeText}</div>
        </div>
        <div class="actions">${buttonsHtml}</div>
      `;
      list.appendChild(row);
    });
  } catch (err) {
    alert('Sunucuya erişilemedi: ' + err.message);
  }
}

// İlerleme çubuklu (XHR) çoklu dosya yükleme
function handleFiles(files) {
  if (!files || !files.length) return;
  const token = el('token').value.trim();
  const bucket = el('bucket').value.trim();
  const bar = el('progressBar');
  const fill = el('progressFill');

  bar.style.display = 'block';
  let index = 0;

  function uploadNext() {
    if (index >= files.length) {
      setTimeout(() => { bar.style.display = 'none'; fill.style.width = '0%'; }, 600);
      connectVault();
      return;
    }

    const file = files[index];
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `/s3/${bucket}/${encodeURIComponent(file.name)}?token=${encodeURIComponent(token)}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const pct = Math.round((e.loaded / e.total) * 100);
        fill.style.width = pct + '%';
      }
    };

    xhr.onload = () => {
      if (xhr.status === 403) {
        alert('Bu kova salt okunur (Write-Protected) modda!');
        bar.style.display = 'none';
        return;
      }
      index++;
      uploadNext();
    };

    xhr.onerror = () => {
      alert('Yükleme sırasında bağlantı kesildi.');
      bar.style.display = 'none';
    };

    xhr.send(file);
  }

  uploadNext();
}

// HTTP Range başlıklarıyla doğrudan cihazdan medya akışı
function streamMedia(key) {
  const token = el('token').value.trim();
  const bucket = el('bucket').value.trim();
  const streamUrl = `/s3/${bucket}/${encodeURIComponent(key)}?token=${encodeURIComponent(token)}`;
  const isAudio = /\.(mp3|ogg|wav|m4a)$/i.test(key);

  el('mediaTitle').innerText = `Canlı Akış: ${key}`;
  el('mediaContainer').innerHTML = isAudio
    ? `<audio controls autoplay src="${streamUrl}"></audio>`
    : `<video controls playsinline autoplay src="${streamUrl}"></video>`;
  el('mediaCard').style.display = 'block';
  el('mediaCard').scrollIntoView({ behavior: 'smooth' });
}

function closeMedia() {
  el('mediaContainer').innerHTML = '';
  el('mediaCard').style.display = 'none';
}

// RAM (tmpfs) İzole Belge Düzenleme
async function openInRamSandbox(key) {
  const token = el('token').value.trim();
  const res = await fetch(`/api/sandbox/open?key=${encodeURIComponent(key)}&token=${encodeURIComponent(token)}`);
  if (!res.ok) return alert('RAM Sandbox oturumu açılamadı.');

  activeSandboxSession = res.headers.get('X-Sandbox-Session');
  el('sandboxTitle').innerText = `RAM Sandbox: ${key}`;
  el('sandboxEditor').value = await res.text();
  el('sandboxCard').style.display = 'block';
  el('sandboxCard').scrollIntoView({ behavior: 'smooth' });
}

async function commitSandbox() {
  if (!activeSandboxSession) return;
  const token = el('token').value.trim();
  const body = el('sandboxEditor').value;

  const saveRes = await fetch(`/api/sandbox/save?session=${activeSandboxSession}&token=${encodeURIComponent(token)}`, {
    method: 'POST',
    body
  });
  if (!saveRes.ok) return alert('Salt okunur modda veya oturum süresi dolmuş!');

  const commitRes = await fetch(`/api/sandbox/commit?session=${activeSandboxSession}&token=${encodeURIComponent(token)}`, {
    method: 'POST'
  });
  if (commitRes.ok) {
    closeSandbox();
    connectVault();
  }
}

function closeSandbox() {
  activeSandboxSession = null;
  el('sandboxEditor').value = '';
  el('sandboxCard').style.display = 'none';
}

function downloadObject(key) {
  const token = el('token').value.trim();
  const bucket = el('bucket').value.trim();
  window.open(`/s3/${bucket}/${encodeURIComponent(key)}?token=${encodeURIComponent(token)}`, '_blank');
}

async function deleteObject(key) {
  if (!confirm(`"${key}" dosyasını kalıcı olarak silmek istediğinize emin misiniz?`)) return;
  const token = el('token').value.trim();
  const bucket = el('bucket').value.trim();
  const res = await fetch(`/s3/${bucket}/${encodeURIComponent(key)}?token=${encodeURIComponent(token)}`, {
    method: 'DELETE'
  });
  if (res.status === 403) return alert('Salt okunur oturumda silme yapılamaz!');
  connectVault();
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function escapeAttr(str) {
  return str.replace(/'/g, "\\'");
}
```

---

## 5. Tek İkili Dosya (Single Binary) Derleme ve Test Adımları

Tüm arayüz dosyaları (`index.html`, `app.js`, `sw.js`, `manifest.json`) ve `sigv4.go` modülü derleme aşamasında tek bir çalıştırılabilir dosya haline getirilir:

```bash
# 1. Prototip kartınız (Radxa Zero 3W / RPi CM4) için ARM64 statik derleme
CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -ldflags="-s -w" -o pocket-s3-arm64 .

# 2. Çıktı boyutu kontrolü (~7.5 MB, tüm PWA arayüzü dahil)
ls -lh pocket-s3-arm64

# 3. Cihaz üzerinde başlatma ve systemd servisi haline getirme
sudo mv pocket-s3-arm64 /usr/local/bin/pocket-s3
sudo chmod +x /usr/local/bin/pocket-s3
```

### Doğrulama Kontrol Listesi
1. **PWA Kurulumu:** Mobil tarayıcıdan `http://s3.local:9000` adresine girildiğinde "Ana Ekrana Ekle" seçeneğinin aktif olduğunu doğrulayın.
2. **4 Eşzamanlı Akış Testi:** `guest-media` kovasına yüksek bit hızlı bir `.mp4` dosyası yükleyip 4 farklı telefondan aynı anda ileri/geri sararak oynatmayı test edin.
3. **Standart S3 İstemci Testi:** Bilgisayarınızdaki `rclone` veya `aws-cli` ile `PR2ADMIN2026` anahtarını kullanarak SigV4 üzerinden dosya yükleyip listelediğinizi doğrulayın.

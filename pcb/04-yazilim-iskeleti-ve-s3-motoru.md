# Yazılım Mimarisi ve Çekirdek S3 + Sandbox Motoru (Go)

## 1. Teknoloji Seçimi ve Nedenleri
* **Dil:** Go (Golang) — Harici C kütüphanesi gerektirmeden (`CGO_ENABLED=0`) saniyeler içinde ARM64 için statik tek ikili dosya (binary) üretir.
* **Bellek ve Performans:** ~25 MB boşta RAM tüketimi ve `http.ServeContent` ile sıfır kopyalamalı (zero-copy) HTTP Range medya akışı sağlar.
* **Gömülü Arayüz:** Web arayüzü (`web/index.html`) derleme anında `//go:embed` ile binary içine gömülür; harici Nginx/Apache kurulumuna gerek kalmaz.

---

## 2. Proje Dizin Yapısı

```text
pocket-s3-server/
├── go.mod
├── main.go              # Çekirdek S3 + HTTP Range + tmpfs + Harici Yuva Algılayıcı
└── web/
    └── index.html       # Binary içine gömülü (embed) mobil/PC arayüzü
```

---

## 3. Sunucu Çekirdek Kodu (`main.go`)

```go
package main

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/xml"
	"io"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

//go:embed web/*
var embeddedWeb embed.FS

const (
	ListenAddr   = ":9000"
	StorageRoot  = "/mnt/vault_storage"  // LUKS2 şifreli dahili depolama (Varyant A)
	ExternalSlot = "/mnt/external_slot"  // Tak-çıkar NVMe / SD / USB yuvası (Varyant B)
	RamSandbox   = "/dev/shm/s3_sandbox" // RAM (tmpfs) izole çalışma alanı
	SessionTTL   = 15 * time.Minute
)

// Çok Kullanıcılı Erişim ve Kova (Bucket) Eşleşmeleri
var users = map[string]struct {
	Bucket   string
	ReadOnly bool
}{
	"ADMIN_KEY_2026": {Bucket: "admin-vault", ReadOnly: false},
	"GUEST_KEY_01":   {Bucket: "guest-media", ReadOnly: true},
	"SLOT_KEY_01":    {Bucket: "external-slot", ReadOnly: false},
}

type SandboxSession struct {
	UserBucket string
	TargetKey  string
	TempPath   string
	ExpiresAt  time.Time
}

var (
	sessions   = make(map[string]SandboxSession)
	sessionMux sync.RWMutex
)

type ListBucketResult struct {
	XMLName  xml.Name   `xml:"ListBucketResult"`
	Xmlns    string     `xml:"xmlns,attr"`
	Name     string     `xml:"Name"`
	KeyCount int        `xml:"KeyCount"`
	Contents []S3Object `xml:"Contents"`
}

type S3Object struct {
	Key          string `xml:"Key"`
	LastModified string `xml:"LastModified"`
	Size         int64  `xml:"Size"`
}

func main() {
	os.MkdirAll(StorageRoot, 0750)
	os.MkdirAll(ExternalSlot, 0750)
	os.MkdirAll(RamSandbox, 0700)

	go cleanupExpiredSandboxes()

	mux := http.NewServeMux()

	// 1. Gömülü Web Arayüzü (PWA)
	webFS, _ := fs.Sub(embeddedWeb, "web")
	mux.Handle("/", http.FileServer(http.FS(webFS)))

	// 2. RAM (tmpfs) İzole Belge Düzenleme API'leri
	mux.HandleFunc("/api/sandbox/open", authMiddleware(handleSandboxOpen))
	mux.HandleFunc("/api/sandbox/save", authMiddleware(handleSandboxSave))
	mux.HandleFunc("/api/sandbox/commit", authMiddleware(handleSandboxCommit))

	// 3. S3 Uyumlu Depolama ve HTTP Range Medya Akışı
	mux.HandleFunc("/s3/", authMiddleware(handleS3Request))

	log.Printf("Pocket S3 & Sandbox Server aktif: http://0.0.0.0%s", ListenAddr)
	srv := &http.Server{
		Addr:         ListenAddr,
		Handler:      mux,
		ReadTimeout:  0,
		WriteTimeout: 0,
	}
	log.Fatal(srv.ListenAndServe())
}

func authMiddleware(next func(http.ResponseWriter, *http.Request, string, bool)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		key := r.URL.Query().Get("token")
		if key == "" {
			key = r.Header.Get("X-Access-Key")
		}
		if key == "" {
			auth := r.Header.Get("Authorization")
			if strings.Contains(auth, "Credential=") {
				parts := strings.Split(auth, "Credential=")
				if len(parts) > 1 {
					key = strings.Split(parts[1], "/")[0]
				}
			}
		}

		user, ok := users[key]
		if !ok {
			http.Error(w, "Yetkisiz Erisim (Invalid Access Key)", http.StatusForbidden)
			return
		}
		next(w, r, user.Bucket, user.ReadOnly)
	}
}

func resolveBucketPath(bucket string) string {
	if bucket == "external-slot" {
		return ExternalSlot
	}
	return filepath.Join(StorageRoot, bucket)
}

func handleS3Request(w http.ResponseWriter, r *http.Request, userBucket string, isReadOnly bool) {
	relPath := strings.TrimPrefix(r.URL.Path, "/s3/")
	parts := strings.SplitN(relPath, "/", 2)

	if len(parts) == 0 || parts[0] != userBucket {
		http.Error(w, "Bu kovaya erisim yetkiniz yok", http.StatusForbidden)
		return
	}

	bucketDir := resolveBucketPath(userBucket)
	os.MkdirAll(bucketDir, 0750)

	if len(parts) == 1 || parts[1] == "" {
		if r.Method == http.MethodGet {
			listObjects(w, bucketDir, userBucket)
			return
		}
		http.Error(w, "Gecersiz istek", http.StatusBadRequest)
		return
	}

	cleanKey := filepath.Clean("/" + parts[1])
	fullPath := filepath.Join(bucketDir, cleanKey)

	switch r.Method {
	case http.MethodGet, http.MethodHead:
		file, err := os.Open(fullPath)
		if err != nil {
			http.Error(w, "Nesne bulunamadi", http.StatusNotFound)
			return
		}
		defer file.Close()

		stat, _ := file.Stat()
		http.ServeContent(w, r, stat.Name(), stat.ModTime(), file)

	case http.MethodPut:
		if isReadOnly {
			http.Error(w, "Salt-okunur yetki veya donanim kilidi aktif", http.StatusForbidden)
			return
		}
		os.MkdirAll(filepath.Dir(fullPath), 0750)
		tmpFile := fullPath + ".uploading"
		out, err := os.OpenFile(tmpFile, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0640)
		if err != nil {
			http.Error(w, "Yazma hatasi (Donanim salt-okunur olabilir)", http.StatusForbidden)
			return
		}
		_, err = io.Copy(out, r.Body)
		out.Close()
		if err != nil {
			os.Remove(tmpFile)
			http.Error(w, "Aktarim kesildi", http.StatusInternalServerError)
			return
		}
		os.Rename(tmpFile, fullPath)
		w.WriteHeader(http.StatusOK)

	case http.MethodDelete:
		if isReadOnly {
			http.Error(w, "Salt-okunur yetki aktif", http.StatusForbidden)
			return
		}
		if err := os.Remove(fullPath); err != nil {
			http.Error(w, "Silinemedi", http.StatusNotFound)
			return
		}
		w.WriteHeader(http.StatusNoContent)

	default:
		http.Error(w, "Desteklenmeyen HTTP metodu", http.StatusMethodNotAllowed)
	}
}

// --- RAM (TMPFS) İZOLE BELGE DÜZENLEME MOTORU ---

func handleSandboxOpen(w http.ResponseWriter, r *http.Request, userBucket string, _ bool) {
	key := filepath.Clean("/" + r.URL.Query().Get("key"))
	srcPath := filepath.Join(resolveBucketPath(userBucket), key)

	srcFile, err := os.Open(srcPath)
	if err != nil {
		http.Error(w, "Kaynak dosya bulunamadi", http.StatusNotFound)
		return
	}
	defer srcFile.Close()

	sid := generateID()
	ramPath := filepath.Join(RamSandbox, sid+".tmp")
	dstFile, err := os.OpenFile(ramPath, os.O_CREATE|os.O_WRONLY, 0600)
	if err != nil {
		http.Error(w, "RAM Sandbox olusturulamadi", http.StatusInternalServerError)
		return
	}
	io.Copy(dstFile, srcFile)
	dstFile.Close()

	sessionMux.Lock()
	sessions[sid] = SandboxSession{
		UserBucket: userBucket,
		TargetKey:  key,
		TempPath:   ramPath,
		ExpiresAt:  time.Now().Add(SessionTTL),
	}
	sessionMux.Unlock()

	w.Header().Set("X-Sandbox-Session", sid)
	http.ServeFile(w, r, ramPath)
}

func handleSandboxSave(w http.ResponseWriter, r *http.Request, userBucket string, _ bool) {
	sid := r.URL.Query().Get("session")
	sessionMux.RLock()
	sess, ok := sessions[sid]
	sessionMux.RUnlock()

	if !ok || sess.UserBucket != userBucket {
		http.Error(w, "Gecersiz veya suresi dolmus RAM oturumu", http.StatusUnauthorized)
		return
	}

	out, err := os.OpenFile(sess.TempPath, os.O_WRONLY|os.O_TRUNC, 0600)
	if err != nil {
		http.Error(w, "RAM yazma hatasi", http.StatusInternalServerError)
		return
	}
	io.Copy(out, r.Body)
	out.Close()
	w.WriteHeader(http.StatusOK)
}

func handleSandboxCommit(w http.ResponseWriter, r *http.Request, userBucket string, isReadOnly bool) {
	if isReadOnly {
		http.Error(w, "Salt-okunur oturumda kalici kayit yapilamaz", http.StatusForbidden)
		return
	}
	sid := r.URL.Query().Get("session")
	sessionMux.Lock()
	sess, ok := sessions[sid]
	if ok && sess.UserBucket == userBucket {
		delete(sessions, sid)
	}
	sessionMux.Unlock()

	if !ok {
		http.Error(w, "Oturum bulunamadi", http.StatusUnauthorized)
		return
	}
	defer os.Remove(sess.TempPath)

	finalPath := filepath.Join(resolveBucketPath(userBucket), sess.TargetKey)
	in, err := os.Open(sess.TempPath)
	if err != nil {
		http.Error(w, "RAM okuma hatasi", http.StatusInternalServerError)
		return
	}
	defer in.Close()

	out, err := os.OpenFile(finalPath, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0640)
	if err != nil {
		http.Error(w, "Kalici diske yazilamadi", http.StatusInternalServerError)
		return
	}
	io.Copy(out, in)
	out.Close()
	w.WriteHeader(http.StatusOK)
}

func listObjects(w http.ResponseWriter, bucketDir, bucketName string) {
	var objects []S3Object
	filepath.Walk(bucketDir, func(path string, info fs.FileInfo, err error) error {
		if err == nil && !info.IsDir() && !strings.HasSuffix(path, ".uploading") {
			rel, _ := filepath.Rel(bucketDir, path)
			objects = append(objects, S3Object{
				Key:          filepath.ToSlash(rel),
				LastModified: info.ModTime().UTC().Format(time.RFC3339),
				Size:         info.Size(),
			})
		}
		return nil
	})

	res := ListBucketResult{
		Xmlns:    "http://s3.amazonaws.com/doc/2006-03-01/",
		Name:     bucketName,
		KeyCount: len(objects),
		Contents: objects,
	}
	w.Header().Set("Content-Type", "application/xml")
	xml.NewEncoder(w).Encode(res)
}

func cleanupExpiredSandboxes() {
	for range time.Tick(1 * time.Minute) {
		now := time.Now()
		sessionMux.Lock()
		for id, sess := range sessions {
			if now.After(sess.ExpiresAt) {
				os.Remove(sess.TempPath)
				delete(sessions, id)
			}
		}
		sessionMux.Unlock()
	}
}

func generateID() string {
	b := make([]byte, 16)
	rand.Read(b)
	return hex.EncodeToString(b)
}
```

---

## 4. Varyant B İçin Otomatik Yuva Bağlama Kuralı (`udev` + Betik)

Yuvalı/adaptör versiyonunda bir NVMe, SD kart veya USB bellek takıldığında otomatik olarak `/mnt/external_slot` altına izole biçimde bağlanması için Linux sistem yapılandırması:

```bash
# /etc/udev/rules.d/99-pocket-s3-slot.rules
ACTION=="add", SUBSYSTEM=="block", ENV{ID_FS_USAGE}=="filesystem", RUN+="/usr/local/bin/mount-s3-slot.sh add %k"
ACTION=="remove", SUBSYSTEM=="block", RUN+="/usr/local/bin/mount-s3-slot.sh remove %k"
```

```bash
#!/bin/bash
# /usr/local/bin/mount-s3-slot.sh
ACTION=$1
DEV="/dev/$2"
MOUNT_POINT="/mnt/external_slot"

if [ "$ACTION" == "add" ]; then
  mkdir -p "$MOUNT_POINT"
  # Donanim Write-Blocker GPIO pini (orn. GPIO 17) kontrolu
  RO_STATE=$(cat /sys/class/gpio/gpio17/value 2>/dev/null || echo "0")
  if [ "$RO_STATE" == "1" ]; then
    mount -o ro,noexec,nosuid,nodev "$DEV" "$MOUNT_POINT"
  else
    mount -o rw,noexec,nosuid,nodev "$DEV" "$MOUNT_POINT"
  fi
elif [ "$ACTION" == "remove" ]; then
  umount -l "$MOUNT_POINT" 2>/dev/null || true
fi
```

---

## 5. Çapraz Derleme (Cross-Compile) Komutları

```bash
# ARM64 (Radxa Zero 3W / Raspberry Pi CM4/CM5) için tek ikili dosya üretimi
go mod init pocket-s3
CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -ldflags="-s -w" -o pocket-s3-arm64 main.go
```

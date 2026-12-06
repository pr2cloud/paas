---
title: "D. Dağıtım Teknolojileri ve Hedef Ortamlar"
description: "VitePress statik çıktısının yayınlanabileceği Web, Bulut, Konteyner, Masaüstü ve Mobil teknolojilerinin teknik çalışma prensipleri ve karşılaştırması."
outline: [2, 3]
sidebarTitle: "Dağıtım Mimarisi"
index: 10
isContent: true
hidden: false
status: "published"
tags: ["vitepress", "deployment", "architecture", "nginx", "s3", "docker", "electron", "capacitor"]
---

# Dağıtım Teknolojileri ve Hedef Ortamlar

VitePress derleme (`build`) aşamasında sunucu taraflı bir çalışma zamanına (Node.js, PHP vb.) ihtiyaç duymayan **saf statik dosyalar (`HTML`, `CSS`, `JS`)** üretir. Bu mimari esneklik sayesinde tek bir çıktı, hiçbir kod değişikliği yapılmadan farklı altyapı teknolojileriyle yayınlanabilir.

Rehberimizin devamındaki uygulama adımlarında tüm senaryoları görebilmeniz için **6 temel dağıtım yaklaşımının** tamamına yer verdik. Gerçek projelerde ihtiyacınıza göre bunlardan yalnızca birini veya birkaçını seçmeniz yeterlidir.

::: warning Hedef ortamlar için doğru araç seçimi 
Cross-Platform derlemeler için Github - Expo gibi sağlayıcıları kullanmak çok daha pratiktir.
:::

---

## 1. Teknolojilerin Teknik Çalışma Mantığı

### 1.1. Nginx (Doğrudan Statik Sunucu)
* **Nasıl Çalışır?** Derlenen `dist/` klasörü sunucu diskine kopyalanır ve C tabanlı yüksek performanslı bir web sunucusu olan **Nginx** tarafından doğrudan HTTP/HTTPS üzerinden istemcilere sunulur.
* **Teknik Avantajı:** Arada hiçbir uygulama sunucusu olmadığı için milisaniyeler içinde yanıt verir ve yalnızca birkaç megabayt RAM tüketir. Ayrıca Nginx üzerinden **Tailscale VPN IP kısıtlaması** uygulanarak dokümantasyon kolayca şirket dışı erişime kapatılabilir.

### 1.2. S3 / RustFS (Nesne Depolama - Object Storage)
* **Nasıl Çalışır?** Statik dosyalar sunucunun yerel diskine değil, S3 protokolüyle çalışan bir nesne depolama kovasına (Bucket) yüklenir. İstekler doğrudan kova üzerinden veya Nginx ters vekili aracılığıyla karşılanır.
* **Teknik Avantajı:** Uygulama sunucusunun diskini şişirmez; yedekleme, versiyonlama ve CDN entegrasyonu çok kolaydır. Çoklu sunucu (cluster) yapılarında tüm düğümler aynı tek merkezdeki statik dosyaları okur.

### 1.3. GitHub Pages ve Gitea Actions (CI/CD Otomasyonu)
* **Nasıl Çalışır?** Geliştirici yerel makinesinde derleme almaz. Markdown dosyasında değişiklik yapıp `git push` gönderdiğinde **GitHub** veya kendi sunucumuzdaki **Gitea** üzerindeki otomasyon hattı (Pipeline) tetiklenir; sanal ortamda `pnpm build` çalıştırılır ve çıkan `dist/` otomatik olarak yayına alınır.
* **Teknik Avantajı:** Manuel dosya kopyalama hatalarını sıfıra indirir. Dokümantasyon güncellemesi yalnızca bir `git commit` işleminden ibaret hale gelir.

### 1.4. Docker Konteyner & İmaj Transferi (`Export / Import`)
* **Nasıl Çalışır?** **Çok aşamalı (Multi-Stage) Docker** yapısında ilk aşamada Node.js ile site derlenir, ikinci aşamada ise yalnızca çıkan `dist/` klasörü ~25 MB boyutundaki `nginx:alpine` imajının içine kopyalanır.
* **Teknik Avantajı:** Frontend ve backend servislerinin paketlenmesi ve versiyonlanması için idealdir. Taşınabilirlik ve uyumluluk konusunda sorun çıkarmaz, ilgili imaj yüklenir ve çalıştırılır.

### 1.5. Electron (Masaüstü Sarmalayıcı - Desktop Wrapper)
* **Nasıl Çalışır?** Statik web çıktısının yanına gömülü bir **Chromium** tarayıcı motoru ve **Node.js** çalışma zamanı paketlenir. Uygulama çift tıklandığında kendi penceresi içinde yerel bir protokol (`app://`) üzerinden çevrimdışı (offline) olarak açılır.
* **Teknik Avantajı:** İnternet erişimi olmayan kapalı devre ortamlarda veya sunucu kurulumu sırasında sahada çalışan ekipler için kurulum gerektirmeyen tek dosyalık (`.AppImage`, `.exe`, `.dmg`) uygulama sunar.

### 1.6. Capacitor (Mobil Sarmalayıcı - Mobile Wrapper)
* **Nasıl Çalışır?** React Native gibi HTML elemanlarını yerel mobil bileşenlere dönüştürmez; işletim sisteminin kendi yerleşik tarayıcı motorunu (Android'de `Android System WebView`, iOS'ta `WKWebView`) tam ekran başlatarak mevcut DOM yapısını doğrudan işler.
* **Teknik Avantajı:** Chromium motorunu kendi içine gömmediği için uygulama boyutu **5–15 MB** gibi çok küçük seviyelerde kalır. Gerekli durumlarda **Capacitor Bridge** üzerinden telefonun yerel dosya sistemi veya bildirim API'lerine erişebilir.

---

## 2. Hangi Senaryoda Hangisi Seçilmeli?

| Teknoloji | İnternet / Sunucu Gereksinimi | RAM / Kaynak Maliyeti | En Uygun Kullanım Senaryosu |
| :--- | :--- | :--- | :--- |
| **Nginx (Statik)** | Sunucu gerekir | Çok Düşük (~5 MB) | Tek sunuculu (VPS) projeler ve VPN korumalı iç dokümantasyonlar |
| **S3 / RustFS** | Sunucu / Depolama gerekir | Sıfır (Depolama bazlı) | Sunucu diskini temiz tutmak ve statik varlıkları merkezileştirmek |
| **GitHub Pages / Gitea** | Git deposu gerekir | Sıfır (Otomatik CI/CD) | Açık kaynak rehberler ve her `git push` sonrası otomatik yayın |
| **Docker (`Export/Import`)** | Docker kurulu sunucu | Çok Düşük (~15 MB) | İzole mikroservis mimarisi |
| **Electron (Desktop)** | **Çevrimdışı (Offline)** | Yüksek (~100-150 MB) | Sunucusuz çalışan masaüstü el kitabı ve saha kurulum araçları |
| **Capacitor (Mobile)** | **Çevrimdışı (Offline)** | Düşük (~15-30 MB) | Telefon ve tabletten her an erişilebilir mobil cep rehberi (`.apk`) |

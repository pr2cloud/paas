---
title: "B. Dinamik Sidebar Yapısı"
description: "YAML Front Matter meta verileriyle otomatik sol menü ağacı oluşturan sidebar.ts mekanizması."
outline: [2, 3]
sidebarTitle: "Özet"
index: 30
isContent: true
hidden: false
status: "published"
tags: ["vitepress", "sidebar", "frontmatter", "typescript"]
---

# Özet

## Genel Bilgiler
  
  - `./.vitepress` klasörü proje temel yapılandırmasını ve kod dosyalarını barındırır. `cache` klasörü geliştirme sunucusu geçici dosyaları içerir.

  - Uygulama çıktısı(`build`), yayına hazır şekilde `dist` klasörü içine oluşturulur.

  - `config.ts - base` parametresi uygulama adresini tanımlar. Yanlış dizinde yayınlanırsa içerik `404 - Sayfa Bulunamadı` hatası üretir.
  
  - Dökümanlar `src` altındaki klasörler ve markdown dosyalarından oluşur.

  - Uygulama logosu (`/logo.svg`) gibi kaynaklar `src/public` klasöründe aranır. 
  
  - Markdown içinde **html** kodları ve **Vue-React** bileşenleri kullanabilirsiniz.
  
  - Her dosyada sadece bir adet **ana başlık** (`<h1/>`,`#`)olabilir.
  
  - Sağdaki listede (**Table of Contents**) varsayılan olarak sadece **başlık 2** (`<h2/>`,`##`) gösterilir. Frontmatter içine `outline: [2, 3]` satırı eklediğinizde üçüncü başlıkları da gösterir.
  
  - `src/index.md` sitenizin giriş sayfasıdır. Her klasör altındaki `index.md` o klasörün varsayılan sayfasıdır.  
  
  - `[Anasayfa](/)` projenizin giriş sayfasını (`src/index.md`) açar. ( [Anasayfa](/) )
  
  - `[Rehber](/guide)`,  `src/guide` içindeki `index.md` dosyasını açar. ( [Rehber](/rehber/) )
   
  - `[Github](https://github.com/)` ilgli bağlanıtıyı yeni sayfada açar. [Github](https://github.com/)

  ## Front Matter Kontrol Alanları

Projede sol menü ağacı (`sidebar`) elle tanımlanmaz. `apps/docs/.vitepress/sidebar.ts` betiği `src/` altındaki tüm klasör ve `.md` dosyalarını tarayarak üst kısımdaki **YAML Front Matter** alanlarına göre menüyü otomatik oluşturur.


| Alan | Tip | Görevi |
| :--- | :--- | :--- |
| **`sidebarTitle`** | `string` | Menüde görünecek kısa başlık (boşsa `title` kullanılır). |
| **`index`** | `number` | Aynı dizindeki öğelerin sıralama önceliği (`10, 20, 30...`). |
| **`isContent`** | `boolean` | Klasör içindeki `index.md` için `false` ise tıklandığında otomatik ilk alt sayfaya yönlendirir. |
| **`hidden`** | `boolean` | `true` yapıldığında dosyayı veya klasörü menüden gizler. |


## Anasayfa 

Vitepress farklı doküman modelleri (layout) içerir. Varsayılan `doc` şablonudur. Anasayfa için `home` şablonunu kullanabilirsiniz.  

::: details Site ve klasörler için anasayfa örneği.

```markdown
---
layout: home

hero:
  name: "SaaS-VPS"
  text: "Geliştirici Dökümantasyonu"
  tagline: "Almalinux, VPS, Node, Turborepo, Docker, Nginx geliştirme ve yayınlama süreçleri"
  image:
    src: /logo.svg
    alt: Proje Logosu
  actions:
    - theme: brand
      text: Başla
      link: /guide/
    - theme: alt
      text: GitHub Pages
      link: https://github.com
    - theme: alt
      text: GitHub Repository
      link: https://github.com/pr2cloud

features:
  - icon: 📦
    title: Node.js & Monorepo Gücü
    details: Tüm frontend, backend ve paketlerinizi tek bir repoda yönetin. Paylaşımlı kod ve bağımlılık yönetimiyle geliştirme hızınızı katlayın.
  - icon: 🐳
    title: Docker & Konteynerizasyon
    details: Geliştirme (development) ve üretim (production) ortamlarını tamamen izole edin. 'Benim makinede çalışıyordu' sorununa son verin.
  
---

```

:::


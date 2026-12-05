---
title: "A. Proje Kurulumu ve Çalıştırma"
description: "Monorepo apps/docs dizininin oluşturulması, package.json, config.ts ve pnpm ile çalıştırma adımları."
outline: [2, 3]
sidebarTitle: "Kurulum & Çalıştırma"
index: 10
isContent: true
hidden: false
status: "published"
tags: ["vitepress", "pnpm", "monorepo", "setup"]
---

# A. Proje Kurulumu ve Çalıştırma

Monorepo yapımızda dokümantasyon portalı `apps/docs` dizini altında bağımsız bir çalışma alanı paketi olarak konumlanır.

```text
.vitepress/
├── config.ts               # Ana VitePress yapılandırması ve nav/sidebar tanımları
├── sidebar.ts              # Otomatik sidebar fonksiyonu
├── theme/
│   ├── index.ts            # Özel tema ve global bileşen kayıtları
│   └── custom.css
└── components/             # Vue bileşeni ve yardımcı kodlar
    ├── DynamicSnippets.vue             
    └── dynamic-snippet-defaults.ts
src/                        # Markdown klasörü
├── index.md                # Doküman Sitesi ana/kök sayfası
├── public/                 # Genel kaynak/asset klasörü 
│   ├── logo.svg               
│   └── favicon.ico          
├── 02-konu-basligi/        # Örnek klasör
│   ├── index.md            # Her klasörü tanımlayan zorunlu-kök dosya
│   └── 01-detaylar.md      # Örnek doküman sayfası 
└── 03-api-referansi/       # Örnek klasör
    ├── index.md               
    └── 01-endpointler.md
```


## 1. Klasör Hiyerarşisi Oluşturma

Monorepo kök dizinindeyken (`pr2source/`) temel klasörleri ve giriş sayfalarını oluşturun:

```bash
mkdir -p apps/docs/.vitepress/components
mkdir -p apps/docs/src/public
mkdir -p apps/docs/src/konu1
mkdir -p apps/docs/src/konu2

echo -e '# Anasayfa\n\n### Site Giriş Sayfası' > apps/docs/src/index.md
echo -e '# 1. Konu Başlığı\n\n## Konu 1 Giriş Sayfası' > apps/docs/src/konu1/index.md
echo -e '# 2. Konu Başlığı\n\n### Konu 2 Açıklama Sayfası' > apps/docs/src/konu2/index.md
echo -e '# 1. Konu Başlığı\n\n## Konu 1 Giriş Sayfası' > apps/docs/src/konu1/konu1.md
echo -e '# 2. Konu Başlığı\n\n### Konu 2 Açıklama Sayfası' > apps/docs/src/konu2/konu2.md
```

## 2. Paket Manifestosu

::: details `apps/docs/package.json`

```json
{
  "name": "docs",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vitepress dev --host 0.0.0.0 --port 5174",
    "build": "vitepress build",
    "preview": "vitepress preview"
  },
  "devDependencies": {
    "@types/node": "^26.6.6",
    "gray-matter": "^4.0.3",
    "vite": "^8.4.0",
    "vitepress": "^1.6.4",
    "vue": "^3.5.44"
  }
}
```
:::

- name : **docs** projemizin adı
- type : **module** kütüphane bağlama **require** yerine **import** ile yapılır. 
- scripts : projeyi çalıştırmak-derlemek kullanılan komutlar.
  - "dev": "vitepress dev --host 0.0.0.0 --port 5174",
  
    **`"dev":`** Bu, komutun takma adıdır. Terminalde tüm komutu yazmak yerine sadece `npm run dev` yazarak bu işlemi tetiklemenizi sağlar.
    
    **`vitepress dev`** VitePress geliştirme sunucusunu başlatır.
    
    **`--host 0.0.0.0`**  Projemiz *statik site* olmasına rağmen geliştirme ortamında sayfalar **`vitepress dev`** komutunun oluşturduğu *backend* ile soket bağlantısı üzerinden haberleşerek çalışır. Bu parametre ile geliştirme sunucusu **tüm adreslerden gelen talepleri** dinler ve **HMR** (Hot Module Replacement), yaptığınız değişikliklerin anlık olarak uygulanmasını sağlar.
         
    **`--port 5174`** Geliştirme sunucusunun hangi port üzerinden yayın yapacağını belirler. Tarayıcınızda `http://localhost:5174` adresine giderek sitenizi görüntüleyebilirsiniz.
 
 `pnpm --filter docs dev` monorepo içindeki **docs** projesi için `package.json` içindeki `dev` komutunu çalıştırır.


## 3. VitePress Yapılandırması

::: details `apps/docs/.vitepress/config.ts`


```typescript
import { defineConfig } from "vitepress";
import { generateDynamicSidebar } from "./sidebar";
import fs from "node:fs";
import { type HeadConfig } from "vitepress";

const hiddenUrls = new Set<string>();
const siteURL = "https://docs.pr2cloud.duckdns.org/docs/";

export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/docs/",
  srcDir: "./src",
  outDir: "./dist",
  markdown: {
    languageAlias: {
      env: "dotenv",
      gitignore: "ini",
      dockerignore: "ini",
      cron: "bash",
    },
  },

  vite: {
    server: {
      host: true,
            allowedHosts: ['.pr2cloud.duckdns.org'],
      port: 5173,
      watch: {
        usePolling: true, // Docker volume üzerinde yeni dosya olaylarını yakalar
        interval: 300,
      },
    },
    plugins: [
      {
        name: "auto-sidebar-reload",
        configureServer(server) {
          const touchConfig = (file: string) => {
            if (file.endsWith(".md")) {
              const now = new Date();
              // config.ts dosyasına dokunarak VitePress'in sidebar fonksiyonunu yeniden çalıştırmasını sağlar
              fs.utimesSync(__filename, now, now);
            }
          };

          server.watcher.on("add", touchConfig);
          server.watcher.on("unlink", touchConfig);
          //     server.watcher.on("change", touchConfig); // Front matter değişikliklerinde sidebar'ı canlı yeniler
        },
      },
    ],
  },

  title: "πr² Cloud",
  description: "πr² Cloud Döküman Sitesi",

  head: [
    [
      "meta",
      {
        name: "keywords",
        content:
          "vitepress, dökümantasyon, markdown, seo, vue, nodejs, docker, monorepo, nestjs, turborepo, typescript",
      },
    ],
    ["link", { rel: "icon", type: "image/x-icon", href: "docs/favicon.ico" }],
    [
      "link",
      {
        rel: "icon",
        type: "image/png",
        sizes: "32x32",
        href: "/favicon-32x32.png",
      },
    ],
    [
      "link",
      {
        rel: "apple-touch-icon",
        sizes: "180x180",
        href: "/apple-touch-icon.png",
      },
    ],
    ["link", { rel: "manifest", href: "/docs/site.webmanifest" }],
    ["meta", { name: "theme-color", content: "#0f172a" }],
  ],

  lang: "tr-TR",
  cleanUrls: true, // URL sonlarındaki .html uzantılarını kaldırır (SEO için kritik)

  sitemap: {
    hostname: siteURL,
    transformItems: (items) => {
      return items.filter((item) => {
        const cleanItemUrl = item.url.replace(/^\/docs\//, "");
        // Tam eşleşen gizli sayfaları veya gizli klasör altındaki tüm alt sayfaları dışla
        for (const hidden of hiddenUrls) {
          if (
            cleanItemUrl === hidden ||
            (hidden.endsWith("/") && cleanItemUrl.startsWith(hidden))
          ) {
            return false;
          }
        }
        return true;
      });
    },
  },

  // Her sayfanın Front Matter verisinden dinamik SEO ve OpenGraph etiketleri üretir
  transformPageData(pageData) {
    const relativeCleanPath = pageData.relativePath
      .replace(/index\.md$/, "")
      .replace(/\.md$/, "");

    const canonicalUrl = `${siteURL}${relativeCleanPath}`;

    const pageTitle =
      pageData.frontmatter.title || pageData.title || "πr² Cloud";
    const pageDesc =
      pageData.frontmatter.description ||
      "PaaS - SaaS & Yazılım Geliştirme Rehberi";

    pageData.frontmatter.head ??= [];
    pageData.frontmatter.head.push(
      ["link", { rel: "canonical", href: canonicalUrl }],
      ["meta", { property: "og:locale", content: "tr_TR" }],
      ["meta", { property: "og:type", content: "article" }],
      ["meta", { property: "og:title", content: pageTitle }],
      ["meta", { property: "og:description", content: pageDesc }],
      ["meta", { property: "og:url", content: canonicalUrl }],
      ["meta", { name: "twitter:card", content: "summary" }],
      ["meta", { name: "twitter:title", content: pageTitle }],
      ["meta", { name: "twitter:description", content: pageDesc }],
    );

    // Global keywords meta etiketini ezerek sayfa bazlı tags değerlerini atar
    if (Array.isArray(pageData.frontmatter.tags)) {
      const existingKeywordsIndex = pageData.frontmatter.head.findIndex(
        (item: HeadConfig) =>
          item[0] === "meta" &&
          typeof item[1] === "object" &&
          item[1]?.name === "keywords",
      );
      const keywordsMeta: [string, Record<string, string>] = [
        "meta",
        { name: "keywords", content: pageData.frontmatter.tags.join(", ") },
      ];

      if (existingKeywordsIndex !== -1) {
        pageData.frontmatter.head[existingKeywordsIndex] = keywordsMeta;
      } else {
        pageData.frontmatter.head.push(keywordsMeta);
      }
    }

    if (pageData.frontmatter.hidden === true) {
      hiddenUrls.add(relativeCleanPath);
      pageData.frontmatter.head.push([
        "meta",
        { name: "robots", content: "noindex, nofollow" },
      ]);
    }
  },

  themeConfig: {
    logo: {
      light: "/logo-light.svg",
      dark: "/logo-dark.svg",
      alt: "Proje Logosu",
    },
    siteTitle: "πr² Cloud",

    socialLinks: [
      { icon: "github", link: "https://github.com/pr2cloud" },
    ],

    footer: {
      message: "MIT Lisansı ile korunmaktadır.",
      copyright: `Telif Hakkı © ${new Date().getFullYear()} İbrahim YÜCEL`,
    },

    outline: { label: "Bu Sayfada" },
    docFooter: { prev: "Önceki Sayfa", next: "Sonraki Sayfa" },
    lastUpdated: { text: "Son Güncelleme" },
    returnToTopLabel: "Başa Dön",
    sidebarMenuLabel: "Menü",
    darkModeSwitchLabel: "Görünüm",
    lightModeSwitchTitle: "Açık Mod",
    darkModeSwitchTitle: "Karanlık Mod",

    search: {
      provider: "local",
      options: {
        translations: {
          button: { buttonText: "Ara", buttonAriaLabel: "Arama yap" },
          modal: {
            noResultsText: "Sonuç bulunamadı",
            resetButtonTitle: "Aramayı temizle",
            footer: {
              selectText: "Seçmek için",
              navigateText: "Gezinmek için",
              closeText: "Kapatmak için",
            },
          },
        },
      },
    },

    nav: [
      {
        text: "Konu2",
        link: "/konu2/",
        activeMatch: "/konu2/",
      },
      
      { text: "Sözlük", link: "/dict/", activeMatch: "/dict/" },
      { text: "VPS", link: "/a/", activeMatch: "/a/" },
    ],

    sidebar: {
      "/": generateDynamicSidebar("src/", "/"),
      "/konu2/": generateDynamicSidebar("src/konu2", "/konu2/"),
      "/dict/": generateDynamicSidebar("src/dict", "/dict/"),
      "/a/": generateDynamicSidebar("src/a", "/a/"),
    },
  },
});
```

:::

  - `    base: env.VITE_BASE_URL || "/docs/"` tanımlaması uygulamanın kök dizinini belirtir. Kök dizinden çalışacaksa (`http://localhost:5174/`) `/` kullanılır. ` base: "/docs/" `, site `http://localhost:5174/docs"` adresinden yayınlanır. Vitepress tüm site içi bağlantıları bu parametre ile oluşturur. Derleme sırasında esneklik sağlaması için ortam değişkeni ile karşılaştırılır. *Github-pages yayını için burada repo adınız olmalıdır.* 
  
  - `srcDir: "./src"`
  - `outDir: "./dist"` Uygulama derlenirken markdown dosyalarını **apps/docs/src** içinde arar ve derlenmiş uygulama dosyalarını **apps/docs/dist** klasörüne kaydeder. 

  - `vite: {}` Geliştirme ortamı parametreleri. 
  - `head -> meta -> content` **SEO** ( Search Engine Optimization ), arama motorları için anahtar kelimeler.
  
  - `themeConfig -> logo` sol üstte görünecek uygulama ikonlarıdır. Dosyalar `src/public` içinde olmalıdır.
  - `siteTitle` sol üstte görünecek olan site başlığı.
  - `search` gezinti çubuğuna site içi arama yapmanızı sağlayan bir buton (*CTRL K*)ekler.
  - `nav : []`, gezinti çubuğunda görünecek bağlantılar.
  - `sidebar:[]`, sol panel menüsü. Vitepress klasör ağacını otomatik oluşturmaz. **nav** kısmındaki seçime göre **sidebar** dosyamızla oluşturacağız.

### Sidebar 

::: details `apps/docs/.vitepress/sidebar.ts`


```typescript

/**
 * ============================================================================
 * DİNAMİK VITEPRESS SIDEBAR OLUŞTURMA ALGORİTMASI
 * ============================================================================
 *
 * 1. Klasör Taraması — `generateDynamicSidebar()`
 *    - Hedef dizini özyinelemeli (recursive) tarar; `index.md` ve gizli (`.`)
 *      dosyaları atlar.
 *    - Alt klasörler için ilgili klasörün `index.md` dosyasını, tekil sayfalar
 *      için doğrudan `.md` dosyasını analiz eder.
 *    - Front Matter içinde `hidden: true` olan düğümleri ve alt ağaçlarını dışlar.
 *
 * 2. Metadata & İçerik Tespiti — `parseMarkdownMetadata()` & `cleanMenuText()`
 *    - Menü başlığı önceliği: `sidebarTitle` > İlk `# ` (H1) başlığı > Temizlenmiş dosya adı.
 *    - İçerik varlığı (`hasContent`) önceliği:
 *      a) Front Matter'da açıkça `isContent: true | false` belirtilmişse o değer alınır.
 *      b) Belirtilmemişse yalnızca `# ` (H1) ana başlık satırı temizlenir; altında
 *         `##`/`###` alt başlıkları, paragraf veya herhangi bir gövde varsa `true`,
 *         yalnızca tek bir H1 başlığı varsa `false` kabul edilir.
 *
 * 3. Sıralama — `generateDynamicSidebar()`
 *    - Düğümler önce Front Matter `index` numarasına (küçükten büyüğe),
 *      eşitlik halinde Türkçe alfabetik sıraya (`localeCompare("tr")`) göre dizilir.
 *
 * 4. Klasör Link Çözümleme & Temizlik — `resolveFolderLinks()` & `findFirstDeepLink()`
 *    - En dış seviyede (`depth === 1`) tüm ağaç son kez gezilir.
 *    - Açık `link` tanımı olmayan ve içerik barındırmayan (`_hasContent === false`)
 *      klasörlerin linki, altındaki ilk içerikli klasör veya yaprak sayfanın linkiyle
 *      değiştirilir.
 *    - VitePress çıktısını bozmamak için iç yardımcı alanlar (`_index`, `_hasContent`,
 *      `_hasExplicitLink`) temizlenir.
 * ============================================================================
 */

import fs from "fs";
import path from "path";
import matter from "gray-matter";
import type { DefaultTheme } from "vitepress";

interface SidebarFrontMatter {
  index?: number;
  isContent?: boolean;
  link?: string;
  sidebarTitle?: string;
  hidden?: boolean;
  collapsed?: boolean;
}

interface ExtendedSidebarItem extends DefaultTheme.SidebarItem {
  _index: number;
  _hasContent?: boolean;
  _hasExplicitLink?: boolean;
  items?: ExtendedSidebarItem[];
}

/**
 * 1. ANA GİRİŞ NOKTASI: Belirtilen klasörü tarayarak dinamik VitePress sidebar yapısı oluşturur.
 * @param scanPath Taranacak klasör yolu
 * @param basePath URL ön eki
 * @param depth Geçerli derinlik seviyesi (Varsayılan: 1 - En dış seviye)
 */
export function generateDynamicSidebar(
  scanPath: string,
  basePath: string,
  depth: number = 1,
): DefaultTheme.SidebarItem[] {
  const absolutePath = path.resolve(process.cwd(), scanPath);
  if (!fs.existsSync(absolutePath)) return [];

  const items: ExtendedSidebarItem[] = [];
  const files = fs.readdirSync(absolutePath);

  for (const file of files) {
    if (file.toLowerCase() === "index.md" || file.startsWith(".")) continue;

    const fullPath = path.join(absolutePath, file);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      const subIndexFullPath = path.join(fullPath, "index.md");
      const { title: folderTitle, meta, hasContent } = parseMarkdownMetadata(
        subIndexFullPath,
        cleanMenuText(file),
      );

      if (meta.hidden === true) continue;

      const subItems = generateDynamicSidebar(
        path.join(scanPath, file),
        `${basePath}${file}/`,
        depth + 1,
      ) as ExtendedSidebarItem[];

      const hasExplicitLink = Boolean(meta.link);

      if (subItems.length > 0 || hasExplicitLink) {
        const node: ExtendedSidebarItem = {
          text: folderTitle,
          link: meta.link || `${basePath}${file}/`,
          _index: meta.index ?? Number.MAX_SAFE_INTEGER,
          _hasContent: hasContent,
          _hasExplicitLink: hasExplicitLink,
        };

        if (subItems.length > 0) {
          node.collapsed = meta.collapsed ?? depth > 1;
          node.items = subItems;
        }

        items.push(node);
      }
    } else if (file.endsWith(".md")) {
      const nameWithoutExt = path.parse(file).name;
      const { title, meta } = parseMarkdownMetadata(
        fullPath,
        cleanMenuText(nameWithoutExt),
      );

      if (meta.hidden === true) continue;

      items.push({
        text: title,
        link: meta.link || `${basePath}${nameWithoutExt}`,
        _index: meta.index ?? Number.MAX_SAFE_INTEGER,
      });
    }
  }

  // 1. Öncelik: Front Matter 'index' değeri | 2. Öncelik: Türkçe alfabetik sıralama
  items.sort((a, b) => {
    if (a._index !== b._index) {
      return a._index - b._index;
    }
    return (a.text || "").localeCompare(b.text || "", "tr", {
      numeric: true,
      sensitivity: "base",
    });
  });

  return depth === 1 ? resolveFolderLinks(items) : items;
}

/**
 * 2. METADATA & İÇERİK ANALİZİ: Markdown dosyasından başlık, Front Matter ve içerik durumunu çıkarır.
 */
function parseMarkdownMetadata(
  filePath: string,
  fallbackTitle: string,
): { title: string; meta: SidebarFrontMatter; hasContent: boolean } {
  try {
    if (!fs.existsSync(filePath)) {
      return { title: fallbackTitle, meta: {}, hasContent: false };
    }

    const rawFile = fs.readFileSync(filePath, "utf-8");
    const { data, content } = matter(rawFile);
    const meta = data as SidebarFrontMatter;

    // Yalnızca ana başlığı (# H1) temizler; ##/### alt başlıklarını ve metinleri içerik kabul eder
    const bodyWithoutH1 = content.replace(/^#\s+.*$/gm, "").trim();
    const hasBodyContent = bodyWithoutH1.length > 0;

    // Front Matter'da açıkça boolean verilmişse onu kullan, yoksa gövde içeriğine bak
    const hasContent =
      typeof meta.isContent === "boolean" ? meta.isContent : hasBodyContent;

    if (meta.sidebarTitle) {
      return { title: meta.sidebarTitle.trim(), meta, hasContent };
    }

    const match = content.match(/^#\s+(.+)$/m);
    if (!match) {
      return { title: fallbackTitle, meta, hasContent };
    }

    const cleanedTitle = match[1].trim().replace(/^`([^`]+)`/, "$1");
    return { title: cleanedTitle, meta, hasContent };
  } catch {
    return { title: fallbackTitle, meta: {}, hasContent: false };
  }
}

/**
 * 3. METİN TEMİZLİĞİ: "01-kurulum-rehberi" gibi dosya/klasör adlarındaki ön ekleri temizler.
 */
function cleanMenuText(rawText: string): string {
  const clean = rawText.replace(/^\d+[-_]*/, "");
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

/**
 * 4. AĞAÇ SON İŞLEME: İçerik barındırmayan klasör linklerini ilk geçerli alt düğüme yönlendirir.
 */
function resolveFolderLinks(
  menuItems: ExtendedSidebarItem[],
): DefaultTheme.SidebarItem[] {
  return menuItems.map((item) => {
    if (item.items && item.items.length > 0) {
      item.items = resolveFolderLinks(item.items) as ExtendedSidebarItem[];

      if (!item._hasExplicitLink && !item._hasContent) {
        const deepLink = findFirstDeepLink(item.items[0]);
        if (deepLink) {
          item.link = deepLink;
        }
      }
    }

    const { _index, _hasContent, _hasExplicitLink, ...cleanItem } = item;
    return cleanItem;
  });
}

/**
 * 5. DERİN LİNK ARAMA: Bir menü dalındaki ilk içerikli klasör veya yaprak sayfa linkini döndürür.
 */
function findFirstDeepLink(item: ExtendedSidebarItem): string | undefined {
  if (item.link && (!item.items || item.items.length === 0 || item._hasContent)) {
    return item.link;
  }
  if (item.items && item.items.length > 0) {
    return findFirstDeepLink(item.items[0]);
  }
  return item.link;
}
```

:::

## 4. Bağımlılıkları Yükleme ve `pnpm` ile Çalıştırma

```bash
# Bağımlılıkları yükleyin
pnpm install

# Geliştirme sunucusunu başlatın (http://localhost:5174)
pnpm --filter docs dev

# Canlı yayın için statik derleme alın
pnpm --filter docs build

# Derlenen statik çıktıyı önizleyin (http://localhost:4173)
pnpm --filter docs preview
```

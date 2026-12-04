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

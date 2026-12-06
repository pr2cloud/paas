---
title: "C. Özel Vue Bileşeni Ekleme"
description: "Markdown içinde parametrik kod blokları oluşturmak için DynamicSnippet.vue bileşeninin yazılması ve global kaydı."
outline: [2, 3]
sidebarTitle: "Vue Bileşeni"
index: 20
isContent: true
hidden: false
status: "published"
tags: ["vitepress", "vue", "component", "dynamicsnippet"]
---

# Bileşen ve Özellik Ekleme

Satır içi kodların ve ifadelerin kopyalanması ve çok satırlı kodlar içindeki sabitlerin düzenlenmesi için doküman şablonunu geliştiriyoruz. 

index.ts `enhanceApp` ile bileşenimizi tanıtıyoruz. `handleInlineCodeClick` fonksiyonu satır içi kopyalama (**Https gerektirir**) yapar.



## custom.css

:::details `apps/docs/.vitepress/theme/custom.css`

```css
/* Belge içindeki başlık sayılarını (.md içindeki `1.1.A` kısımlarını) şıklaştırır */
.vp-doc :is(h1, h2, h3, h4) code {
  background-color: transparent !important;
  padding: 0 !important;
  color: inherit !important;
  font-family: var(--vp-font-family-mono), monospace !important;
  font-variant-numeric: tabular-nums !important;
  font-size: 0.95em;
  font-weight: 600;
  opacity: 0.85;
}

/* Sayı ile başlık yazısı çok bitişik kalırsa araya hafif boşluk açar */
.vp-doc h1 code, .vp-doc h2 code, .vp-doc h3 code, .vp-doc h4 code {
  margin-right: 0.3em;
 } 
  /* Tek satırlık kod bloklarını tıklanabilir yap */
.vp-doc :not(pre) > code {
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s;
  position: relative;
}

.vp-doc :not(pre) > code:hover {
  background-color: var(--vp-c-brand-soft);
}

/* Kopyalandı efekti */
.vp-doc :not(pre) > code.copied {
  background-color: var(--vp-c-green-soft);
  color: var(--vp-c-green-1);
}

.vp-doc :not(pre) > code.copied::after {
  content: " ✓";
  font-weight: bold;
}
```
:::

## index.ts

:::details `apps/docs/.vitepress/theme/index.ts`

```typescript
// .vitepress/theme/index.ts
import { onMounted, onUnmounted } from 'vue'
import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import DynamicSnippets from "../components/DynamicSnippets.vue";
import { initAndGetSnippetVars } from "../components/dynamic-snippet-defaults.ts";
import "./custom.css"; // CSS dosyanızı burada içe aktarıyoruz

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("DynamicSnippet", DynamicSnippets);

    if (typeof window !== "undefined") {
      initAndGetSnippetVars();
    }
  },
    setup() {
    const handleInlineCodeClick = async (event: MouseEvent) => {
      const target = event.target as HTMLElement
      // Yalnızca <pre> içinde OLMAYAN tek satırlık <code> etiketlerini yakala
      if (target.tagName === 'CODE' && !target.closest('pre')) {
        const text = target.innerText.trim()
        if (!text) return

        try {
          await navigator.clipboard.writeText(text)
          target.classList.add('copied')
          setTimeout(() => target.classList.remove('copied'), 1200)
        } catch (err) {
          console.error('Panoya kopyalanamadı:', err)
        }
      }
    }

    onMounted(() => {
      document.addEventListener('click', handleInlineCodeClick)
    })

    onUnmounted(() => {
      document.removeEventListener('click', handleInlineCodeClick)
    })
  }
} satisfies Theme;
```
:::


## DynamicSnippets.vue

:::details `apps/docs/.vitepress/theme/components/dynamic-snippet-defaults.ts`

```typescript
// --- 🚀 1. CONSTANTS & DEFAULTS ---
export const STORAGE_KEY = "pr2cloud_snippet_vars";

export const DEFAULT_SNIPPET_VARS: Record<string, string> = {
  SOURCE_DIR: "/opt/pr2source",
  DATA_DIR: "/opt/pr2data",
  SSH_PORT: "22",
};

// --- 🛠️ 2. STORAGE OPERATIONS ---

/**
 * localStorage üzerinde kayıtlı değişkenleri getirir; yoksa varsayılanları yazar.
 */
export function initAndGetSnippetVars(): Record<string, string> {
  if (typeof window === "undefined") {
    return { ...DEFAULT_SNIPPET_VARS };
  }

  try {
    const rawData = window.localStorage.getItem(STORAGE_KEY);
    if (!rawData) {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(DEFAULT_SNIPPET_VARS),
      );
      return { ...DEFAULT_SNIPPET_VARS };
    }

    const parsedData = JSON.parse(rawData) as Record<string, string>;
    // Eksik yeni varsayılan anahtarlar varsa mevcut veriyi ezmeden tamamla
    const mergedVars = { ...DEFAULT_SNIPPET_VARS, ...parsedData };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedVars));

    return mergedVars;
  } catch {
    return { ...DEFAULT_SNIPPET_VARS };
  }
}

/**
 * Kullanıcının arayüzden değiştirdiği değişkenleri localStorage'a kaydeder.
 */
export function updateSnippetVar(key: string, value: string): void {
  if (typeof window === "undefined") return;

  const current = initAndGetSnippetVars();
  current[key] = value;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
}


```
:::

VitePress, Markdown dosyaları içinde doğrudan Vue 3 bileşenlerini kullanmaya izin verir. Rehberlerimizdeki `<-DEGISKEN->` yer tutucularını canlı olarak değiştirmek için `DynamicSnippet` nesnesini kullanıyoruz.

:::details `apps/docs/.vitepress/theme/components/DynamicSnippets.vue`

```typescript

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { useId } from "vue";
import { STORAGE_KEY } from "./dynamic-snippet-defaults";

// --- 🚀 1. CONSTANTS & REFS ---
const snippetUid = useId();

interface Props {
  defaults?: Record<string, string>;
  title?: string;
  /** İsteğe bağlı: Panel varsayılan olarak açık gelsin mi? (Varsayılan: false) */
  defaultOpen?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  defaults: () => ({}),
  title: "Yapılandırma Parametreleri",
  defaultOpen: false,
});

const isOpen = ref(props.defaultOpen);

// --- 🚀 1. CONSTANTS & REFS ---
const SYNC_EVENT = "pr2-snippet-sync";
const TOKEN_REGEX = /<-([A-Z0-9_]+)->/g;

interface TextSegment {
  node: Text;
  originalText: string;
}

const slotWrapper = ref<HTMLElement | null>(null);
const placeholders = ref<string[]>([]);
const values = ref<Record<string, string>>({});
let textSegments: TextSegment[] = [];

// --- 🎛️ 2. STORAGE & CROSS-COMPONENT SYNC ---
const readStorage = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const writeStorage = (updated: Record<string, string>) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch (err) {
    console.error("localStorage yazma hatası:", err);
  }
};

const syncFromStorage = () => {
  const stored = readStorage();
  for (const key of placeholders.value) {
    values.value[key] = stored[key] ?? props.defaults[key] ?? "";
  }
  updateCodeOutput();
};

// --- 🛠️ 3. TEXT NODE NORMALIZATION & LIVE UPDATE ---
/**
 * Shiki'nin <span> etiketlerine böldüğü <DOMAIN> parçalarını tek Text düğümünde birleştirir
 */
const collectAndNormalizeTextNodes = (root: HTMLElement) => {
  const lines = root.querySelectorAll(".line");

  lines.forEach((lineEl) => {
    const walker = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT);
    const lineNodes: Text[] = [];
    let current: Node | null;

    while ((current = walker.nextNode())) {
      lineNodes.push(current as Text);
    }

    // Satırın toplam metninde '<-' yoksa bu satıra hiç dokunma (<< veya > bozulmaz)
    const fullLineText = lineNodes.map((n) => n.nodeValue ?? "").join("");
    if (!fullLineText.includes("<-")) {
      for (const node of lineNodes) {
        textSegments.push({ node, originalText: node.nodeValue ?? "" });
      }
      return;
    }

    // Satırda '<-' varsa, yalnızca '<-' ile '->' arasındaki bölünmüş düğümleri birleştir
    let buffer = "";
    let bufferNodes: Text[] = [];
    let isInsideToken = false;

    const flush = () => {
      const firstNode = bufferNodes.at(0);
      if (!firstNode) return;

      if (bufferNodes.length > 1) {
        firstNode.nodeValue = buffer;
        for (let i = 1; i < bufferNodes.length; i++) {
          const extraNode = bufferNodes.at(i);
          if (extraNode) extraNode.nodeValue = "";
        }
      }

      textSegments.push({
        node: firstNode,
        originalText: firstNode.nodeValue ?? "",
      });

      buffer = "";
      bufferNodes = [];
      isInsideToken = false;
    };

    for (const node of lineNodes) {
      const text = node.nodeValue ?? "";

      if (isInsideToken) {
        buffer += text;
        bufferNodes.push(node);
        if (buffer.includes("->")) {
          flush();
        }
      } else if (text.includes("<")) {
        // Sadece '<' sonrası '<-' olabilecek bir parça ise tamponu başlat
        const tail = text.slice(text.lastIndexOf("<"));
        if (tail === "<" || tail.startsWith("<-")) {
          isInsideToken = true;
          buffer = text;
          bufferNodes = [node];
          if (buffer.includes("->")) {
            flush();
          }
        } else {
          textSegments.push({ node, originalText: text });
        }
      } else {
        textSegments.push({ node, originalText: text });
      }
    }
    flush();
  });
};

const updateCodeOutput = () => {
  for (const segment of textSegments) {
    if (!segment.originalText.includes("<-")) continue;
    segment.node.nodeValue = segment.originalText.replace(
      TOKEN_REGEX,
      (fullMatch, key: string) => {
        const val = values.value[key]?.trim();
        return val ? val : fullMatch;
      },
    );
  }
};

const handleInput = (key: string, newValue: string) => {
  values.value[key] = newValue;
  const stored = readStorage();

  if (newValue.trim()) {
    stored[key] = newValue;
  } else {
    delete stored[key];
  }

  writeStorage(stored);
  updateCodeOutput();
};

const clearAllValues = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch (err) {
    console.error("localStorage temizleme hatası:", err);
  }
};

// --- 🔄 4. LIFECYCLE ---
onMounted(() => {
  const codeEl = slotWrapper.value?.querySelector(
    "pre code",
  ) as HTMLElement | null;
  if (!codeEl) return;

  collectAndNormalizeTextNodes(codeEl);

  const foundKeys = new Set<string>();
  for (const segment of textSegments) {
    for (const match of segment.originalText.matchAll(TOKEN_REGEX)) {
      if (match[1]) foundKeys.add(match[1]);
    }
  }

  placeholders.value = Array.from(foundKeys);
  syncFromStorage();

  window.addEventListener(SYNC_EVENT, syncFromStorage);
  window.addEventListener("storage", syncFromStorage);
});

onUnmounted(() => {
  window.removeEventListener(SYNC_EVENT, syncFromStorage);
  window.removeEventListener("storage", syncFromStorage);
});
</script>

<template>
  <div class="pr2-snippet-box">
    <!-- Üst Panel: Açılır-Kapanır İnce Başlık Çubuğu -->
    <div v-if="placeholders.length > 0" class="pr2-snippet-controls">
      <div
        class="pr2-snippet-header"
        role="button"
        tabindex="0"
        :aria-expanded="isOpen"
        @click="isOpen = !isOpen"
        @keydown.enter.prevent="isOpen = !isOpen"
        @keydown.space.prevent="isOpen = !isOpen"
      >
        <div class="pr2-header-left">
          <span class="pr2-chevron" :class="{ 'is-open': isOpen }">▸</span>
          <span class="pr2-snippet-title">{{ title }}</span>
          <span class="pr2-param-count"
            >{{ placeholders.length }} parametre</span
          >
        </div>

        <div class="pr2-header-actions" @click.stop>
          <button
            v-if="isOpen"
            type="button"
            class="pr2-reset-btn"
            title="Kaydedilen tüm parametreleri sıfırla"
            @click="clearAllValues"
          >
            Sıfırla
          </button>
          <span class="pr2-snippet-badge">
            {{ isOpen ? "Gizle" : "Düzenle" }}
          </span>
        </div>
      </div>

      <div v-show="isOpen" class="pr2-input-grid">
        <div v-for="key in placeholders" :key="key" class="pr2-input-row">
          <label :for="`${snippetUid}-${key}`" class="pr2-label"
            >&lt;{{ key }}&gt;</label
          >
          <input
            :id="`${snippetUid}-${key}`"
            :value="values[key]"
            type="text"
            :placeholder="`${key} değerini girin...`"
            class="pr2-input"
            @input="handleInput(key, ($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>
    </div>

    <!-- Alt Panel: VitePress'in Kendi Renkli Kod Bloğu -->
    <div ref="slotWrapper" class="pr2-slot-wrapper">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.pr2-snippet-box {
  margin: 1.25rem 0;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background-color: var(--vp-c-bg-soft);
  overflow: hidden;
}

.pr2-snippet-title {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.pr2-header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.pr2-reset-btn {
  font-size: 0.72rem;
  padding: 2px 8px;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  cursor: pointer;
  transition: all 0.2s;
}

.pr2-reset-btn:hover {
  color: var(--vp-c-danger-1);
  border-color: var(--vp-c-danger-1);
}

.pr2-snippet-badge {
  font-size: 0.72rem;
  padding: 2px 8px;
  border-radius: 999px;
  background-color: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-weight: 500;
}

.pr2-input-row {
  display: grid;
  grid-template-columns: 180px 1fr;
  align-items: center;
  gap: 0.75rem;
}

.pr2-label {
  font-family: var(--vp-font-family-mono);
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--vp-c-brand-1);
}

.pr2-input {
  width: 100%;
  padding: 0.4rem 0.7rem;
  font-size: 0.85rem;
  font-family: var(--vp-font-family-mono);
  color: var(--vp-c-text-1);
  background-color: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  transition: border-color 0.2s;
}

.pr2-input:focus {
  outline: none;
  border-color: var(--vp-c-brand-1);
}

.pr2-slot-wrapper :deep(div[class*="language-"]) {
  margin: 0 !important;
  border-radius: 0 !important;
}

@media (max-width: 640px) {
  .pr2-input-row {
    grid-template-columns: 1fr;
    gap: 0.25rem;
  }
}

.pr2-snippet-controls {
  padding: 0.45rem 0.9rem;
  border-bottom: 1px solid var(--vp-c-divider);
}

.pr2-snippet-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  user-select: none;
  min-height: 28px;
}

.pr2-header-left {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.pr2-chevron {
  display: inline-block;
  font-size: 0.8rem;
  color: var(--vp-c-text-2);
  transition: transform 0.18s ease;
}

.pr2-chevron.is-open {
  transform: rotate(90deg);
}

.pr2-param-count {
  font-size: 0.72rem;
  color: var(--vp-c-text-3);
}

.pr2-input-grid {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.65rem;
  padding-top: 0.65rem;
  border-top: 1px dashed var(--vp-c-divider);
}
</style>

```
:::

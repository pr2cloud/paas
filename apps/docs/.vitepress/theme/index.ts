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

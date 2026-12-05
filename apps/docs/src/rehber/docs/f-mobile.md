---
title: "F. Mobile Wrapper (Capacitor)"
description: "apps/docs dokümantasyonunu bağımsız bir apps/mobile Capacitor projesi ile çevrimdışı Android (APK) ve iOS uygulamasına dönüştürme."
outline: [2, 3]
sidebarTitle: "F. Mobile Wrapper (Capacitor)"
index: 60
isContent: true
hidden: false
status: "published"
tags: ["vitepress", "capacitor", "mobile", "android", "ios", "monorepo", "pnpm"]
---

# F. Mobile Wrapper (`apps/mobile`)

`apps/docs` projesine mobil SDK bağımlılıkları karıştırmamak için **Capacitor** sarmalayıcısını monorepo içinde bağımsız bir çalışma alanı (`apps/mobile`) olarak konumlandırıyoruz. Capacitor, derlenen `apps/docs/dist` klasörünü doğrudan yerel (native) WebView içine gömerek internet bağlantısı olmadan çalışan Android (`.apk` / `.aab`) ve iOS uygulamaları üretir.

---

## 1. Klasör Hiyerarşisi

```text
📁 apps
├── 📁 docs                     # Saf VitePress dokümantasyon projesi
│   └── 📁 dist                 # Üretilen statik HTML/CSS/JS çıktısı
└── 📁 mobile                   # Bağımsız Capacitor mobil sarmalayıcı projesi
    ├── 📁 android              # Android Studio / Gradle yerel projesi
    ├── 📁 ios                  # Xcode yerel projesi (macOS)
    ├── 📄 capacitor.config.ts  # webDir ("../docs/dist") ve uygulama ayarları
    └── 📄 package.json         # Capacitor CLI ve platform bağımlılıkları
```

---

## 2. Projeyi Oluşturma ve Yapılandırma

Monorepo kök dizinindeyken (`pr2source/`) `apps/mobile` klasörünü oluşturun ve paketleri yükleyin:

```bash
mkdir -p apps/mobile
```

### A. Paket Manifestosu (`apps/mobile/package.json`)

:::details `apps/mobile/package.json`
```json
{
  "name": "mobile",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "sync": "VITE_BASE_URL=/ pnpm --filter docs build && cap sync",
    "android:open": "pnpm sync && cap open android",
    "android:apk": "pnpm sync && cd android && ./gradlew assembleDebug",
    "ios:open": "pnpm sync && cap open ios"
  },
  "dependencies": {
    "@capacitor/android": "^7.0.0",
    "@capacitor/core": "^7.0.0",
    "@capacitor/ios": "^7.0.0",
    "docs": "workspace:*"
  },
  "devDependencies": {
    "@capacitor/cli": "^7.0.0"
  }
}
```
:::

### B. Capacitor Yapılandırması (`apps/mobile/capacitor.config.ts`)

`webDir` alanını doğrudan `../docs/dist` klasörüne işaret ederek her `cap sync` komutunda güncel dokümantasyonun mobil paket içine kopyalanmasını sağlayın:

:::details `apps/mobile/capacitor.config.ts`
```typescript
import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.pr2cloud.docs",
  appName: "SaaS-VPS Rehberi",
  webDir: "../docs/dist",
  server: {
    androidScheme: "https",
  },
};

export default config;
```
:::

---

## 3. Yerel Platformları Ekleme ve APK Üretme

1. **Bağımlılıkları yükleyin ve Android/iOS platform klasörlerini oluşturun:**
   ```bash
   pnpm install
   pnpm --filter mobile exec cap add android
   # macOS kullanıyorsanız iOS için:
   # pnpm --filter mobile exec cap add ios
   ```

2. **Dokümantasyonu derleyip Android APK çıktısı alın:**
   ```bash
   # VitePress'i derler, dosyaları Android projesine kopyalar ve APK üretir
   pnpm --filter mobile android:apk
   ```

Üretilen kurulum dosyası şu dizinde hazır olur:
`apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`

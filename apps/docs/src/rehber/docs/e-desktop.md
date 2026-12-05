---
title: "E. Desktop Wrapper (Electron)"
description: "apps/docs dokümantasyonunu bağımsız bir apps/desktop Electron çalışma alanı paketi ile çevrimdışı masaüstü uygulamasına dönüştürme."
outline: [2, 3]
sidebarTitle: "E. Desktop Wrapper (Electron)"
index: 50
isContent: true
hidden: false
status: "published"
tags: ["vitepress", "electron", "desktop", "monorepo", "pnpm"]
---

# E. Desktop Wrapper (`apps/desktop`)

`apps/docs` projesine masaüstü bağımlılıkları karıştırmamak için Electron sarmalayıcısını monorepo içinde bağımsız bir çalışma alanı (`apps/desktop`) olarak konumlandırıyoruz. `apps/desktop`, derlenen `apps/docs/dist` çıktısını tüketerek Windows, Linux ve macOS için çevrimdışı çalışan tek dosyalık uygulamalar üretir.

---

## 1. Klasör Hiyerarşisi

```text
📁 apps
├── 📁 docs                     # Saf VitePress dokümantasyon projesi
│   └── 📁 dist                 # Üretilen statik HTML/CSS/JS çıktısı
└── 📁 desktop                  # Bağımsız Electron sarmalayıcı projesi
    ├── 📁 src
    │   └── 📄 main.mjs         # Özel app:// protokolü ve pencere yöneticisi
    └── 📄 package.json         # Electron ve electron-builder yapılandırması
```

Monorepo kök dizinindeyken (`pr2source/`) klasörü oluşturun:

```bash
mkdir -p apps/desktop/src
```

---

## 2. Paket Manifestosu (`apps/desktop/package.json`)

`docs` paketini workspace bağımlılığı olarak ekleyin ve `electron-builder` hedeflerini tanımlayın:

:::details `apps/desktop/package.json`
```json
{
  "name": "desktop",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "main": "src/main.mjs",
  "scripts": {
    "dev": "pnpm --filter docs build && electron .",
    "build": "pnpm --filter docs build && electron-builder",
    "build:linux": "pnpm --filter docs build && electron-builder --linux",
    "build:win": "pnpm --filter docs build && electron-builder --win"
  },
  "dependencies": {
    "docs": "workspace:*"
  },
  "devDependencies": {
    "electron": "^33.2.0",
    "electron-builder": "^25.1.8"
  },
  "build": {
    "appId": "com.pr2cloud.docs",
    "productName": "SaaS-VPS Rehberi",
    "directories": {
      "output": "release"
    },
    "files": [
      "src/**/*",
      {
        "from": "../docs/dist",
        "to": "dist",
        "filter": ["**/*"]
      }
    ],
    "linux": {
      "target": ["AppImage"]
    },
    "win": {
      "target": ["portable"]
    },
    "mac": {
      "target": ["dmg"]
    }
  }
}
```
:::

---

## 3. Electron Ana Süreci (`apps/desktop/src/main.mjs`)

Geliştirme modunda doğrudan `../docs/dist` klasörünü, paketlenmiş (`.AppImage` / `.exe`) modda ise uygulama kaynakları (`process.resourcesPath/app.asar/dist`) içindeki statik dosyaları `app://` özel protokolüyle sunun:

:::details `apps/desktop/src/main.mjs`
```javascript
import { app, BrowserWindow, protocol, net } from "electron";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Geliştirme ve paketlenmiş ortama göre dist yolunu belirler
const distDir = app.isPackaged
  ? path.resolve(__dirname, "../dist")
  : path.resolve(__dirname, "../../docs/dist");

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    title: "πr² Cloud Rehberi",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadURL("app://docs/index.html");
}

app.whenReady().then(() => {
  protocol.handle("app", (request) => {
    const url = new URL(request.url);
    let relPath = decodeURIComponent(url.pathname);
    if (relPath.endsWith("/")) relPath += "index.html";

    let filePath = path.join(distDir, relPath);
    if (!fs.existsSync(filePath) && fs.existsSync(`${filePath}.html`)) {
      filePath = `${filePath}.html`;
    }
    if (!fs.existsSync(filePath)) {
      filePath = path.join(distDir, "404.html");
    }

    return net.fetch(pathToFileURL(filePath).toString());
  });

  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
```
:::

---

## 4. Çalıştırma ve Masaüstü Paketi Üretme

*(Not: Paketleme öncesinde `apps/docs` derlemesinin `VITE_BASE_URL=/` ile alındığından emin olun.)*

```bash
# 1. Workspace bağımlılıklarını yükleyin
pnpm install

# 2. Docs projesini derleyip masaüstü penceresinde önizleyin
VITE_BASE_URL=/ pnpm --filter desktop dev

# 3. Mevcut işletim sistemi için çalıştırılabilir paket üretin (apps/desktop/release/)
VITE_BASE_URL=/ pnpm --filter desktop build
```

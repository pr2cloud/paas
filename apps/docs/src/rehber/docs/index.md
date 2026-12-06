---
title: "VitePress Dokümantasyon Rehberi"
description: "πr² Cloud monorepo yapısında apps/docs kurulumu, dinamik sidebar otomasyonu, özel Vue bileşenleri ve çoklu platform dağıtım mimarisi."
outline: [2, 3]
sidebarTitle: "VitePress"
index: 40
isContent: false
hidden: false
collapsed: true
status: "published"
tags: ["vitepress", "docs", "monorepo", "architecture", "deployment"]
---

# VitePress Dokümantasyon Rehberi

**πr² Cloud** monorepo ekosisteminde (`apps/docs`) dokümantasyon tek bir Markdown kaynağından beslenir; ancak çekirdek projeyi kirletmeden ayrı sarmalayıcı (`wrapper`) çalışma alanları üzerinden **Web, Servis, Masaüstü ve Mobil** olmak üzere 4 farklı hedef ortama çıktı üretir.

## Mimari Genel Bakış (Concept Matrix)

| Katman / Hedef | Çalışma Alanı (`apps/*`) | Teknoloji Yığını | Üretilen Çıktı | 
| :--- | :--- | :--- | :--- | :--- |
| **Çekirdek & UI** | `apps/docs` | VitePress + Vue 3 + Genel CSS | `dist/` (Statik HTML/CSS/JS) 
| **Statik & Bulut** | `apps/docs` | Nginx / S3 (RustFS) / GitHub Pages | Doğrudan Statik Yayın |
| **Konteyner Servisi** | `apps/docs` | Docker Multi-Stage (`nginx:alpine`) | `pr2-docs-latest.tar.gz` | 
| **Masaüstü (Desktop)** | `apps/desktop` | Electron + `electron-builder` | `.AppImage` / `.exe` / `.dmg` |
| **Mobil (Mobile)** | `apps/mobile` | Capacitor + Android Gradle / Xcode | `.apk` / `.aab` / `.ipa` | 

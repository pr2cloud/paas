---
title: "D. Canlı Ortama Dağıtım (Deployment)"
description: "VitePress statik dist çıktısının Nginx, S3/RustFS, GitHub Pages/Gitea ve Docker imajı (export/import) ile canlı ortama dağıtımı."
outline: [2, 3]
sidebarTitle: "D. Canlı Dağıtım (Deployment)"
index: 40
isContent: true
hidden: false
status: "published"
tags: ["vitepress", "deployment", "nginx", "s3", "github-pages", "gitea", "docker"]
---

# D. Canlı Ortama Dağıtım (Deployment)

VitePress `pnpm --filter docs build` komutuyla tamamen statik HTML, CSS ve JS dosyaları (`apps/docs/dist`) üretir. Bu statik çıktı, sunucu kaynağını yormadan 3 farklı yöntemle canlıya alınabilir.

---

## 1. Statik `dist` Klasörünü Doğrudan Yayınlama

### A. Nginx Ters Vekil Üzerinden Yayınlama

Derlenen `apps/docs/dist` klasörünü sunucudaki statik yayın dizinine (örneğin `/var/www/docs`) kopyalayın ve Nginx sunucu bloğunu yapılandırın:

```bash
# 1. Statik derlemeyi alın ve yayın dizinine aktarın
pnpm --filter docs build
sudo mkdir -p /var/www/docs
sudo cp -r apps/docs/dist/* /var/www/docs/
```

:::details `/etc/nginx/conf.d/docs.conf`
```nginx
server {
    listen 80;
    server_name ://example.com;

    root /var/www/docs;
    index index.html;

    # Sadece Tailscale VPN ağına açmak için (İsteğe bağlı)
    # allow 100.64.0.0/10;
    # deny all;

    # VitePress temiz URL (cleanUrls) ve SPA yönlendirmesi
    location / {
        try_files \$uri uri/ uri.html /index.html;
    }

    # Statik varlıklar için uzun süreli tarayıcı önbelleği
    location ~* \.(js|css|png|jpg|jpeg|gif|svg|ico|woff2?)\$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}
```
:::

### B. S3 / RustFS Nesne Depolama Üzerinden Yayınlama

Statik dosyaları sunucu diskinde tutmak yerine S3 uyumlu bir kovaya (RustFS / MinIO / AWS S3) yükleyip Nginx üzerinden proxy ile sunabilirsiniz:

```bash
# 1. Derleme alın
pnpm --filter docs build

# 2. AWS CLI veya s3cmd ile kovaya senkronize edin
aws --endpoint-url https://example.com s3 sync apps/docs/dist/ s3://pr2-docs/ --delete
```

Nginx tarafında kovaya gelen istekleri yönlendirin:

```nginx
location / {
    proxy_pass http://127.0.0;
    proxy_set_header Host \$host;
    proxy_intercept_errors on;
    error_page 404 =200 /index.html;
}
```

---

## 2. GitHub Pages ve Gitea Üzerinden Yayınlama

### A. GitHub Pages (GitHub Actions)

GitHub Pages alt dizin (`https://github.io`) üzerinden yayın yapıyorsanız, derleme sırasında `VITE_BASE_URL` değişkenine depo adını vermelisiniz.

:::details `.github/workflows/deploy-docs.yml`
```yaml
name: Deploy VitePress Docs

on:
  push:
    branches: [main]
    paths:
      - "apps/docs/**"

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: "pnpm"
      - run: pnpm install --frozen-lockfile
      - name: Build Docs
        env:
          VITE_BASE_URL: /saasguide/
        run: pnpm --filter docs build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: apps/docs/dist

  deploy:
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```
:::

### B. Gitea (Gitea Actions / Webhook)

Kendi sunucunuzdaki **Gitea** deposuna `git push` yaptığınızda dokümantasyonu otomatik güncelleyen iş akışı:

:::details `.gitea/workflows/deploy.yml`
```yaml
name: Build and Deploy Docs to Nginx

on:
  push:
    branches: [main]
    paths:
      - "apps/docs/**"

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: corepack enable && pnpm install --frozen-lockfile
      - name: Build Static Site
        env:
          VITE_BASE_URL: /
        run: pnpm --filter docs build
      - name: Sync to Web Root
        run: |
          rm -rf /var/www/docs/*
          cp -r apps/docs/dist/* /var/www/docs/
```
:::

---

## 3. Docker İmajı Oluşturma, Kaydetme ve Yükleme

Düşük RAM'li (4 GB) canlı VPS sunucusunda Node.js/VitePress derlemesi çalıştırıp belleği zorlamak yerine, imajı yerel makinede derleyip sıkıştırılmış `.tar.gz` arşivi olarak sunucuya aktarabilirsiniz.

### A. Çok Aşamalı Dockerfile (`apps/docs/Dockerfile`)

:::details `apps/docs/Dockerfile`
```dockerfile
# 1. Aşama: Statik derleme (Builder)
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/docs/package.json ./apps/docs/
RUN pnpm install --frozen-lockfile --filter docs...

COPY apps/docs ./apps/docs
ARG VITE_BASE_URL=/
ENV VITE_BASE_URL=\$VITE_BASE_URL
RUN pnpm --filter docs build

# 2. Aşama: Hafif Nginx sunucusu (~25 MB)
FROM nginx:alpine AS runner
COPY --from=builder /app/apps/docs/dist /usr/share/nginx/html
RUN printf 'server {\n  listen 80;\n  root /usr/share/nginx/html;\n  index index.html;\n  location / {\n    try_files \$uri uri/ uri.html /index.html;\n  }\n}\n' > /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```
:::

### B. Production Compose Dosyası (`apps/docs/docker-compose.prod.yml`)

:::details `apps/docs/docker-compose.prod.yml`
```yaml
services:
  docs:
    image: pr2-docs:latest
    build:
      context: ../..
      dockerfile: apps/docs/Dockerfile
      args:
        VITE_BASE_URL: /
    container_name: pr2-docs
    restart: unless-stopped
    ports:
      - "127.0.0.1:8085:80"
```
:::

### C. İmaj Oluşturma, Kaydetme (`export`) ve Sunucuya Yükleme (`import`)

`apps/docs/package.json` dosyanızdaki `docker:prod:*` betikleriyle süreci tek komutla yönetin:

1. **Yerel Makinede İmajı Derleyin ve Arşivleyin (`Export`):**
   ```bash
   # İmajı oluşturur ve gzip ile sıkıştırarak diske kaydeder
   pnpm --filter docs docker:prod:export
   # Çalıştırdığı komut:
   # docker compose -f docker-compose.prod.yml build && docker save pr2-docs:latest | gzip > ../../../pr2-docs-latest.tar.gz
   ```

2. **Arşivi Canlı Sunucuya Aktarın (`SCP`):**
   ```bash
   scp pr2-docs-latest.tar.gz kullanici@sunucu-ip:/opt/pr2/
   ```

3. **Canlı Sunucuda İmajı Yükleyin ve Başlatın (`Import`):**
   ```bash
   # Sunucuda derleme yapmadan hazır imajı yükler ve ayağa kaldırır
   pnpm --filter docs docker:prod:import
   # Çalıştırdığı komut:
   # docker load -i ../../../pr2-docs-latest.tar.gz && docker compose -f docker-compose.prod.yml up -d --no-build
   ```

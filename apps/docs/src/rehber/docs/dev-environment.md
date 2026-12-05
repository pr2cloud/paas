---
title: "Docker Geliştirme Ortamı (Development Environment)"
description: "πr² Cloud ekosisteminde IP ve porttan bağımsız, Wildcard HTTPS üzerinden 7/24 aktif çalışan, canlı yenileme (HMR) destekli konteyner tabanlı geliştirme ortamı rehberi."
outline: [2, 3]
sidebarTitle: "Geliştirme Ortamı (Docker Dev)"
index: 25
isContent: true
hidden: false
status: "published"
tags: ["paas", "saas", "docker", "development", "hmr", "nginx", "monorepo", "vitepress"]
---

### Docker Geliştirme Ortamı (Development Environment)

::: info Canlı Ekosistemle Bütünleşik Geliştirme
**πr² Cloud** mimarisinde geliştirme aşamasındaki uygulamalar; `localhost:port` karmaşasına veya yerel makine bağımlılıklarına takılmadan doğrudan **Docker sanal ağları (`pr2_edge_net` & `pr2_internal_net`)** üzerinde konumlanır. Bu sayede uygulamalar henüz geliştirme sürecindeyken dahi **Wildcard HTTPS**, **Dex SSO (`auth.${DOMAIN}`)**, **MariaDB** ve **SILO S3 (`http://silo:9000`)** servisleriyle gerçek üretim (Prod) koşullarında haberleşir.
:::

#### 1. Mimari Kazanımlar (Neden Docker Development?)

* **IP ve Port Bağımsızlığı:** Geliştiriciler tarayıcıda IP adresi veya port numarası (`:4173`, `:5173`, `:3000`) ezberlemez; her proje kendi alt alan adıyla (`https://docs.${DOMAIN}`, `https://dev.${DOMAIN}`) açılır.
* **7/24 Kesintisiz Çalışma (`unless-stopped`):** Konteynerler `restart: unless-stopped` politikasıyla çalışır; sunucu yeniden başlasa veya terminal kapansa bile geliştirme sunucusu arka planda kesintisiz ayakta kalır.
* **Anlık Canlı Yenileme (HMR & WebSocket):** Monorepo kaynak dizini (`${SOURCE_DIR}`) konteynere `bind mount` ile bağlanır ve Nginx `Upgrade` başlıklarıyla WebSocket tüneli kurulur. Kod kaydedildiği milisaniyede tarayıcı ekranı sayfa yenilenmeden güncellenir.
* **Birebir İç Ağ Paritesi:** Geliştirme konteyneri `pr2_internal_net` ağına dahil olduğu için dış dünyaya kapalı veritabanı (`mariadb:3306`) ve nesne depolama (`http://silo:9000`) servislerine doğrudan erişir.

---

#### 2. Ortam Değişkeni ve `.dockerignore` Kontrolü

1. **Kaynak Dizin Değişkeni (`<-SOURCE_DIR->/infra/.env`):**
   `compose.dev.yml` dosyasının kaynak kod dizinini konteynere bağlayabilmesi için merkezi `.env` dosyasında `SOURCE_DIR` değişkeninin tanımlı olduğundan emin olun:

   <DynamicSnippet title="Ortam Değişkeni Tanımı">

   ```bash
   ENV_FILE="<-SOURCE_DIR->/infra/.env"
   touch "$ENV_FILE"

   if ! grep -q "^SOURCE_DIR=" "$ENV_FILE"; then
     echo "SOURCE_DIR=<-SOURCE_DIR->" >> "$ENV_FILE"
   fi
   ```
   </DynamicSnippet>

2. **`.dockerignore` Güvenlik ve Performans Kontrolü:**
   Monorepo kurulumu sırasında `.dockerignore` dosyasını eklemeyi atladıysanız, geliştirme ve derleme süreçlerinde yerel `node_modules`, `.git` geçmişi ve `infra/.env` sırlarının Docker imaj katmanlarına kopyalanmasını engellemek için kök dizinde `.dockerignore` dosyasının bulunduğunu doğrulayın:

   <DynamicSnippet title="Dockerignore Kontrol ve Oluşturma">

   ```bash
   if [ ! -f "<-SOURCE_DIR->/.dockerignore" ]; then
     cat << 'EOF' > <-SOURCE_DIR->/.dockerignore
   node_modules
   **/node_modules
   .git
   .gitignore
   **/.env
   **/.env.*
   infra/.env
   **/dist
   **/.vitepress/dist
   **/.vitepress/cache
   **/.turbo
   *.log
   EOF
   fi
   ```
   </DynamicSnippet>

::: danger Güvenlik ve Derleme Hızı Uyarısı
`.dockerignore` olmadan başlatılan konteyner derlemelerinde `infra/.env` içindeki tüm veritabanı ve OAuth sırları imaj katmanına gömülür ve yerel `node_modules` dosyaları konteyner içi bağımlılıklarla çakışır.
:::


#### 3. Geliştirme Ortamı Compose Dosyası (`<-SOURCE_DIR->/infra/compose.dev.yml`)

Aşağıdaki yapılandırma; monorepo kök dizinini konteynere bağlarken `node_modules` klasörlerini izole anonim volume olarak ayırır (host ve konteyner arası paket çakışmasını önler) ve servisi **7/24 aktif** tutar:

<DynamicSnippet title="Docker Dev Compose Yapılandırması" default-open>

```bash
cat << 'EOF' > <-SOURCE_DIR->/infra/compose.dev.yml
name: pr2_dev
services:
  docs-dev:
    image: node:22-bookworm-slim
    container_name: pr2-docs-dev
    restart: unless-stopped
    working_dir: /workspace
    env_file:
      - ./.env
    command: >
      sh -c "corepack enable &&
             pnpm install --frozen-lockfile &&
             pnpm --filter docs dev --host 0.0.0.0 --port 4173"
    volumes:
      - ${SOURCE_DIR}:/workspace:z
      - /workspace/node_modules
      - /workspace/apps/docs/node_modules
    networks:
      - pr2_edge_net
      - pr2_internal_net

  # Yeni Geliştirilecek SaaS Uygulaması (API / Web) İçin Hazır Şablon:
  # app-dev:
  #   image: node:22-bookworm-slim
  #   container_name: pr2-app-dev
  #   restart: unless-stopped
  #   working_dir: /workspace
  #   env_file:
  #     - ./.env
  #   command: sh -c "corepack enable && pnpm --filter web dev --host 0.0.0.0 --port 3000"
  #   volumes:
  #     - ${SOURCE_DIR}:/workspace:z
  #     - /workspace/node_modules
  #     - /workspace/apps/web/node_modules
  #   networks:
  #     - pr2_edge_net
  #     - pr2_internal_net

networks:
  pr2_edge_net:
    external: true
  pr2_internal_net:
    external: true
EOF
```
</DynamicSnippet>

::: warning SELinux ve İzin Notu (`:z`)
AlmaLinux 9 üzerinde SELinux `Enforcing` modunda çalıştığı için kaynak dizin bağlantısında `:z` etiketi zorunludur. `node_modules` dizinlerinin anonim volume olarak tanımlanması, konteyner içindeki Linux ikililerinin yerel sistemle çakışmasını engeller.
:::

---

#### 4. Nginx Ters Proxy Şablonu (`<-SOURCE_DIR->/infra/nginx/templates/dev.conf.template`)

Geliştirme servislerini dış port açmadan `docs.${DOMAIN}` (veya `dev.${DOMAIN}`) üzerinden Wildcard HTTPS ile yayınlamak için Nginx şablonunu oluşturun:

<DynamicSnippet title="Nginx Dev Şablonu">

```bash
cat << 'EOF' > <-SOURCE_DIR->/infra/nginx/templates/dev.conf.template
# 1. VitePress Dokümantasyon Geliştirme Ortamı (docs.${DOMAIN})
server {
    listen 443 ssl;
    listen [::]:443 ssl;
    http2 on;
    server_name docs.${DOMAIN};

    ssl_certificate     /etc/letsencrypt/live/${DOMAIN}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${DOMAIN}/privkey.pem;
    include /etc/nginx/snippets/tls-base.conf;

    # İsteğe bağlı: Geliştirme ortamını yalnızca Tailscale VPN ağına sınırlamak için açın:
    # allow 100.64.0.0/10;
    # deny all;

    location / {
        set $upstream http://pr2-docs-dev:4173;
        proxy_pass $upstream;
        include /etc/nginx/snippets/proxy-headers.conf;

        # HMR (Hot Module Replacement) WebSocket zaman aşımı koruması
        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }
}
EOF
```
</DynamicSnippet>

::: tip Ağ Erişim Politikası (Genel Ağ vs. Tailscale VPN)
* Yukarıdaki şablon varsayılan olarak tüm ağa (`HTTPS`) açıktır; cihaz bağımsız (telefon, tablet veya farklı bilgisayar) önizleme yapmanızı sağlar.
* Henüz tamamlanmamış bir projeyi dış dünyadan gizlemek isterseniz `allow 100.64.0.0/10; deny all;` satırlarının yorumunu kaldırmanız yeterlidir.
:::

---

#### 5. Servisleri Başlatma ve Devreye Alma

1. **Geliştirme konteynerini arka planda (`7/24` aktif) başlatın:**
   ```bash
   cd <-SOURCE_DIR->/infra
   docker compose -f compose.dev.yml up -d
   ```

2. **Nginx Gateway şablonunu derleyip yeniden yükleyin:**
   ```bash
   docker compose -f compose.gateway.yml restart
   ```

---

#### 6. Doğrulama Kontrolleri

1. **Konteyner Durumu ve HMR Günlükleri:**
   ```bash
   docker ps --filter "name=pr2-docs-dev"
   docker logs -f pr2-docs-dev --tail 25
   ```
   *(Çıktıda VitePress geliştirme sunucusunun `Network: http://0.0.0` adresinde dinlemeye başladığını görün.)*

2. **Tarayıcı ve Canlı Yenileme Testi:**
   * Tarayıcıdan `https://docs.<-DOMAIN->` adresini açın.
   * Herhangi bir `.md` dosyasında değişiklik yapıp kaydettiğinizde tarayıcı sayfasının **yenilenmeden anında güncellendiğini** doğrulayın.

3. **Üretim (Prod) Geçişi:**
   * Geliştirme tamamlanıp canlı statik yayına geçildiğinde `docker compose -f compose.dev.yml stop docs-dev` komutuyla dev konteynerini durdurup `dev.conf.template` içerisindeki `\$upstream` hedefini üretim konteynerine yönlendirmeniz yeterlidir.

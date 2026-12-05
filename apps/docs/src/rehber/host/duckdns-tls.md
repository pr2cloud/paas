---
title: "DuckDNS ve Wildcard HTTPS Kurulumu"
description: "Tailscale VPN ağı üzerindeki yerel ve hibrit servisler için DuckDNS ve Certbot DNS-01 ile Wildcard SSL sertifikası kurulumu."
outline: [2, 3]
sidebarTitle: "DuckDNS HTTPS Kurulumu"
index: 39
isContent: true
hidden: false
status: "published"
tags: ["paas", "saas", "duckdns", "certbot", "wildcard-ssl", "https"]
---


# DuckDNS ve Certbot ile Wildcard HTTPS Kurulumu

::: info DNS-01 Doğrulama
Bu doküman; **Tailscale** özel VPN ağı (`100.x.y.z`) üzerinde çalışan servislerimize, istemci cihazlara (telefon, tablet, bilgisayar) herhangi bir kök sertifika yüklemeden doğrudan **tarayıcı onaylı (yeşil kilit) HTTPS** erişimi kazandırma adımlarını belgeler.
:::

## 1. Mimari Yaklaşım ve Problem Çözümü

Yerel veya özel VPN IP adresleri dış internete kapalı olduğu için standart HTTP-01 sertifika doğrulaması başarısız olur. `mkcert` gibi yerel araçlar ise her istemci cihaza manuel sertifika tanıtmayı gerektirir.

Bu darboğazı aşmak için **DNS-01 Doğrulama (Challenge)** yöntemi kullanılır:
* **DuckDNS:** Özel Tailscale IP adresimizi (`100.84.12.45`) dış dünyadan çözümlenebilir bir alt alan adına (`pr2cloud.duckdns.org`) eşler ve API üzerinden DNS `TXT` kaydı eklemeye izin verir.
* **Certbot (Docker):** Let's Encrypt sunucularıyla konuşarak DNS `TXT` kaydını doğrular ve `*.pr2cloud.duckdns.org` için geçerli bir **Wildcard SSL** sertifikası üretir.
* **Nginx:** Üretilen sertifikaları kullanarak tüm alt alan adlarını (`docs`, `git`, `dashboard`) güvenli HTTPS üzerinden sunar, kök alan adını (`pr2cloud.duckdns.org`) ise karşılama ve yönlendirme sayfası olarak açık tutar.

---

## 2. DuckDNS Yapılandırması

1. DuckDNS platformuna [duckdns.org](https://duckdns.org) giriş yapın.
2. **Domains** bölümünden projenize özel alt alan adını oluşturun (`pr2cloud.duckdns.org`).
3. **Current IP** kutusuna sunucunuzun kalıcı Tailscale IP adresini yazın ve **update ip** butonuna tıklayın.
4. Sayfanın üst kısmında yer alan **Token** değerini kopyalayın.

---

## 3. Sertifika Dizinleri ve Güvenlik Ayarları

> "Yerel geliştirme (source) ortamında sertifikalar geliştirme deposu altındaki infra/certbot/ dizininde izole tutulur." 

Sertifika özel anahtarlarının (`privkey.pem`) ve DuckDNS token dosyasının Git deposuna gönderilmemesi için kök `.gitignore` dosyanıza şu satırları ekleyin:


```gitignore
# SSL Sertifikaları ve DNS Gizli Anahtarları
infra/certbot/conf/
infra/certbot/secrets/
```

Proje kök dizininde sertifikaların ve API anahtarının saklanacağı klasör yapısını oluşturun. *(Not: Certbot'un isim çakışması yaşayıp `-0001` uzantılı klasör açmaması için `live/<domain>` alt klasörü önceden oluşturulmamalıdır.)*

```bash
mkdir -p infra/certbot/conf infra/certbot/secrets
```

DuckDNS token bilginizi `infra/certbot/secrets/duckdns.ini` dosyasına kaydedin:

```ini
dns_duckdns_token = SIZIN_DUCKDNS_TOKEN_DEGERINIZ
```

Dosya okuma izinlerini yalnızca sahibiyle sınırlandırın:

```bash
chmod 600 infra/certbot/secrets/duckdns.ini
```

---

## 4. Wildcard SSL Sertifikası Üretimi (Docker & AlmaLinux)

Sisteme ekstra paket kurmadan, izole bir Docker konteyneri aracılığıyla tek seferlik sertifika üretimini başlatın:

> **⚠️ AlmaLinux / RHEL SELinux Notu:** AlmaLinux sistemlerde SELinux varsayılan olarak aktif (`Enforcing`) olduğu için Docker konteynerinin host dizinine domain klasörü açabilmesi adına volume yollarının sonuna `:z` (paylaşımlı konteyner etiketi) eklenmelidir.

<DynamicSnippet title="DuckDNS Alan Adınız" >

```bash
sudo mkdir -p /opt/pr2data/certs/secrets

sudo tee <-DATA_DIR->/certs/secrets/duckdns.ini > /dev/null << 'EOF'
dns_duckdns_token = <-DUCKDNS_TOKEN->
EOF
sudo chmod 600 <-DATA_DIR->/certs/secrets/duckdns.ini

# 3. Docker üzerinden Wildcard TLS sertifikasını üretin
docker run --rm \
  -v "<-DATA_DIR->/certs:/etc/letsencrypt:z" \
  -v "<-DATA_DIR->/certs/secrets:/secrets:ro,z" \
  -v "<-DATA_DIR->/certs/logs:/var/log/letsencrypt:z" \
  infinityofspace/certbot_dns_duckdns:latest \
  certonly \
  --non-interactive \
  --agree-tos \
  --cert-name "<-DOMAIN->" \
  --authenticator dns-duckdns \
  --dns-duckdns-credentials /secrets/duckdns.ini \
  --dns-duckdns-propagation-seconds 120 \
  --force-renewal \
  -d "*.<-DOMAIN->"

# 4. Stalwart ve Nginx uyumlu standart izinleri tanımlayın
sudo chown -R root:2000 "<-DATA_DIR->/certs/live" "<-DATA_DIR->/certs/archive"
sudo chmod -R 750 "<-DATA_DIR->/certs/live" "<-DATA_DIR->/certs/archive"

```

</DynamicSnippet>

İşlem tamamlandığında sertifikalarınız `infra/certbot/conf/live/<-DOMAIN->/` dizini altında oluşturulur.


## 5. Otomatik Sertifika Yenileme ve Test (Cron & İzole Betik)

Arka planda sürekli çalışan bir Certbot konteyneri tutmak yerine, sistem kaynaklarını temiz tutmak için tek seferlik (`--rm`) çalışan bir yenileme betiği ve zamanlanmış görev (Cron) kullanılır.

### A. Yenileme Betiği (`infra/scripts/renew-ssl.sh`)

<DynamicSnippet title="Sertifika oluştur." >

```bash
mkdir -p <-SOURCE_DIR->/infra/scripts

cat << 'EOF' > <-SOURCE_DIR->/infra/scripts/renew-ssl.sh
#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${SCRIPT_DIR}/../.env"

if [ -f "$ENV_FILE" ]; then
  set -a
  source "$ENV_FILE"
  set +a
fi

DATA_DIR="${DATA_DIR:-<-DATA_DIR->}"

DRY_RUN_FLAG=""
if [ "$1" == "--dry-run" ]; then
  DRY_RUN_FLAG="--dry-run"
fi

docker run --rm \
  -v "${DATA_DIR}/certs:/etc/letsencrypt:z" \
  -v "${DATA_DIR}/certs/secrets:/secrets:ro,z" \
  -v "${DATA_DIR}/certs/logs:/var/log/letsencrypt:z" \
  infinityofspace/certbot_dns_duckdns:latest \
  renew --quiet ${DRY_RUN_FLAG}

if [ -z "$DRY_RUN_FLAG" ]; then
  chown -R root:2000 "${DATA_DIR}/certs/live" "${DATA_DIR}/certs/archive"
  chmod -R 750 "${DATA_DIR}/certs/live" "${DATA_DIR}/certs/archive"
  docker exec pr2-gateway nginx -s reload 2>/dev/null || true
  docker restart pr2-stalwart 2>/dev/null || true
fi
EOF

chmod 750 <-SOURCE_DIR->/infra/scripts/renew-ssl.sh

```

</DynamicSnippet>


### B. Test Doğrulaması (`--dry-run`)

Cron görevini aktif etmeden önce mevcut canlı sertifikalarınıza dokunmadan Let's Encrypt test (staging) sunucuları üzerinden uçtan uca yenileme simülasyonu yapın *(DNS yayılması için 300 saniye bekler)*:

<DynamicSnippet title="Test" >

```bash
sudo <-SOURCE_DIR->/infra/scripts/renew-ssl.sh --dry-run
```

</DynamicSnippet>

### C. Zamanlanmış Görev (Cron) Tanımlama

Aşağıdaki görevi sisteme ekleyerek her ayın 1'i ve 15'inde gece 03:00'te otomatik kontrol yapılmasını sağlayın:

<DynamicSnippet title="Yenileme" >

```bash
(sudo crontab -l 2>/dev/null | grep -v "renew-ssl.sh"; echo "0 3 1,15 * * $(realpath <-SOURCE_DIR->/infra/scripts/renew-ssl.sh) >> /var/log/pr2-ssl-renew.log 2>&1") | sudo crontab -
sudo crontab -l
```
</DynamicSnippet>


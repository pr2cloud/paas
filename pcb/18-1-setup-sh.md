---
title: "DNS ve Wildcard TLS Kurulumu"
description: "DuckDNS veya Cloudflare DNS-01 doğrulaması ile tüm alt alan adlarını kapsayan otomatik yenilenen Wildcard SSL/TLS sertifikası kurulumu."
outline:
sidebarTitle: "DNS ve Wildcard TLS"
index: 50
isContent: true
hidden: false
status: "published"
tags: ["paas", "saas", "tls", "ssl", "certbot", "duckdns", "cloudflare", "dns-01"]
---

# deneme sh


```bash

#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Pocket S3 — Tek Tıkla Düğüm Kurulum Betiği (setup-node.sh)
# Hedef: Raspberry Pi 5 / CM4 (Raspberry Pi OS Lite 64-bit - Bookworm/Trixie)
# ==============================================================================

NVME_DEV="${1:-/dev/nvme0n1}"
VAULT_NAME="pocket_vault"
MOUNT_DIR="/mnt/vault_storage"
PR2_DATA="/opt/pr2data"
PR2_USER="pr2runner"

if [[ $EUID -ne 0 ]]; then
   echo "[HATA] Bu betik root yetkisiyle çalıştırılmalıdır: sudo bash setup-node.sh"
   exit 1
fi

echo "================================================================="
echo " Pocket S3 Kurulum Başlıyor | Hedef Disk: ${NVME_DEV}"
echo "================================================================="

# 1. Sistem Güncelleme ve Temel Paketler
echo "[1/7] Gerekli sistem paketleri kuruluyor..."
apt-get update -y
apt-get install -y --no-install-recommends \
    cryptsetup hostapd dnsmasq uidmap dbus-user-session \
    passt fuse-overlayfs i2c-tools zstd jq curl ca-certificates

# 2. Donanım Güç Tasarrufu ve I2C/PCIe Optimizasyonu (/boot/firmware/config.txt)
echo "[2/7] Güç tasarrufu ve donanım profili uygulanıyor..."
CONFIG_FILE="/boot/firmware/config.txt"
if ! grep -q "Pocket S3 Guc Profili" "$CONFIG_FILE"; then
    cat << 'EOF' >> "$CONFIG_FILE"

# --- Pocket S3 Guc Profili ---
usb_max_current_enable=1
dtoverlay=disable-bt
gpu_mem=16
hdmi_blanking=2
dtparam=i2c_arm=on
dtparam=pwr_led_trigger=none
dtparam=act_led_trigger=none
EOF
fi
systemctl disable --now bluetooth.service hciuart.service 2>/dev/null || true

# 3. 2 TB NVMe SSD LUKS2 Şifreleme ve Bağlama
echo "[3/7] NVMe SSD (${NVME_DEV}) LUKS2 ile şifreleniyor..."
if [[ ! -b "$NVME_DEV" ]]; then
    echo "[HATA] ${NVME_DEV} diski bulunamadı! Lütfen 'lsblk' ile disk adını kontrol edin."
    exit 1
fi

read -rp "DİKKAT: ${NVME_DEV} üzerindeki TÜM VERİLER SİLİNECEK. Devam edilsin mi? (evet/hayir): " CONFIRM
if [[ "$CONFIRM" != "evet" ]]; then
    echo "İşlem kullanıcı tarafından iptal edildi."
    exit 1
fi

cryptsetup luksFormat --type luks2 --cipher aes-xts-plain64 --key-size 512 --hash sha256 "$NVME_DEV"
cryptsetup luksOpen "$NVME_DEV" "$VAULT_NAME"
mkfs.ext4 -F -L POCKET_VAULT "/dev/mapper/${VAULT_NAME}"

mkdir -p "$MOUNT_DIR"
mount -o noexec,nosuid,nodev "/dev/mapper/${VAULT_NAME}" "$MOUNT_DIR"
ln -sfn "$MOUNT_DIR" "$PR2_DATA"

# 4. Standart /opt/pr2data ve Add-On Klasör Hiyerarşisi
echo "[4/7] /opt/pr2data ve Add-On veri bloğu dizinleri oluşturuluyor..."
mkdir -p \
    "${PR2_DATA}/buckets" \
    "${PR2_DATA}/static" \
    "${PR2_DATA}/docker-rootless" \
    "${PR2_DATA}/stack" \
    "${PR2_DATA}/addons/_mariadb/data" \
    "${PR2_DATA}/addons/_mariadb/conf" \
    "${PR2_DATA}/addons/_mariadb/backups"

# Düşük RAM (256MB) & NVMe Optimize MariaDB Yapılandırması
cat << 'EOF' > "${PR2_DATA}/addons/_mariadb/conf/my.cnf"
[mysqld]
innodb_buffer_pool_size        = 256M
innodb_log_buffer_size         = 16M
max_connections                = 50
performance_schema             = OFF
innodb_flush_log_at_trx_commit = 2
innodb_flush_method            = O_DIRECT
skip-name-resolve
bind-address                   = 0.0.0.0
EOF

# 5. Yetkisiz Servis Kullanıcısı (pr2runner) ve Port 80/443 İzni
echo "[5/7] Yetkisiz kullanıcı (${PR2_USER}) ve Rootless port izni ayarlanıyor..."
if ! id "$PR2_USER" &>/dev/null; then
    useradd -m -s /bin/bash "$PR2_USER"
fi
loginctl enable-linger "$PR2_USER"
chown -R "${PR2_USER}:${PR2_USER}" "$MOUNT_DIR"

echo "net.ipv4.ip_unprivileged_port_start=80" > /etc/sysctl.d/99-pocket-rootless.conf
sysctl --system >/dev/null

# 6. Rootless Docker Kurulumu ve NVMe SSD'ye Yönlendirme
echo "[6/7] Rootless Docker kuruluyor ve NVMe SSD'ye bağlanıyor..."
sudo -iu "$PR2_USER" bash << 'EOF'
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
curl -fsSL https://docker.com | sh

mkdir -p ~/.config/docker
cat << 'INNER_EOF' > ~/.config/docker/daemon.json
{
  "data-root": "/opt/pr2data/docker-rootless",
  "storage-driver": "fuse-overlayfs",
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  },
  "default-address-pools": [
    { "base": "172.30.0.0/16", "size": 24 }
  ]
}
INNER_EOF

systemctl --user daemon-reload
systemctl --user enable --now docker
EOF

# 7. sys-mariadb Sistem Paketini Ön Belleğe Alma (Kapalı / 0W Bekleme)
echo "[7/7] sys-mariadb imajı SSD'ye ön yükleniyor (Konteyner kapalı kalacak)..."
sudo -iu "$PR2_USER" bash << 'EOF'
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
export PATH="$HOME/bin:$PATH"
docker pull --platform linux/arm64 mariadb:11-lts
EOF

echo "================================================================="
echo " KURULUM TAMAMLANDI!"
echo " - Veri Dizini     : /opt/pr2data -> ${MOUNT_DIR} (LUKS2 Şifreli)"
echo " - Rootless Docker : ${PR2_USER} kullanıcısı altında aktif"
echo " - sys-mariadb     : İmaj önbellekte hazır (0W uyku modunda)"
echo ""
echo " SON ADIM (Güvenlik Kilidi):"
echo " Go ikili dosyasını (/usr/local/bin/pocket-s3) yerleştirdikten sonra"
echo " 'sudo raspi-config' -> Performance Options -> Overlay File System"
echo " seçeneği ile microSD kartı Salt-Okunur (Read-Only) kilidine alın."
echo "================================================================="
```

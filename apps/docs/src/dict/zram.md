---
title: "Zram ve Sanal Bellek Optimizasyonu"
description: "AlmaLinux 9 VPS sunucularda disk I/O yükü oluşturmadan RAM kapasitesini artırmak için zstd sıkıştırmalı Zram ve çekirdek bellek (sysctl) yapılandırması."
outline: [2, 3]
sidebarTitle: "Zram ve Bellek"
index: 25
isContent: true
hidden: false
status: "published"
tags: ["paas", "saas", "almalinux", "zram", "swap", "memory", "performance", "linux-admin"]
---

### Zram ve Sanal Bellek Optimizasyonu

::: info Sıfır Disk Yüküyle Bellek Genişletme
**πr² Cloud** sunucularında (AlmaLinux 9), SSD/NVMe disk ömrünü korumak ve yüksek I/O gecikmelerini önlemek için geleneksel disk takası (`/swapfile` veya LVM swap) devre dışı bırakılır. Bunun yerine fiziksel RAM üzerinde **`zstd`** algoritmasıyla sıkıştırma yapan **Zram** kullanılır.
:::

---

#### 1. Mevcut Disk Swap Alanını Devre Dışı Bırakma

Sunucu kurulumunda otomatik oluşturulan LVM veya disk tabanlı takas alanı varsa kapatıp `/etc/fstab` içinde yorum satırına alın:

```bash
# 1. Aktif disk swap alanlarını kapat
sudo swapoff -a

# 2. /etc/fstab içindeki disk swap satırını yorum satırına (#) al
sudo sed -i '/\sswap\s/s/^/##/' /etc/fstab
```

---

#### 2. Zram (`zram-generator`) Kurulumu ve Yapılandırması

AlmaLinux 9 üzerinde `zram-generator` aracını kurarak toplam fiziksel RAM'in yarısı (`ram / 2`) boyutunda ve yüksek sıkıştırma oranlı **`zstd`** tabanlı sanal takas cihazı oluşturun:

<DynamicSnippet title="Zram Kurulum ve Yapılandırma" default-open>

```bash
# 1. zram-generator paketini kur
sudo dnf install -y zram-generator

# 2. zram0 yapılandırma dosyasını oluştur
sudo tee /etc/systemd/zram-generator.conf > /dev/null << 'EOF'
[zram0]
zram-size = ram / 2
compression-algorithm = zstd
swap-priority = 100
fs-type = swap
EOF

# 3. Systemd birimlerini yenile ve zram0 cihazını başlat
sudo systemctl daemon-reload
sudo systemctl start systemd-zram-setup@zram0.service
```
</DynamicSnippet>

---

#### 3. Çekirdek Bellek ve Zram Parametreleri (`sysctl`)

Zram aktifken çekirdeğin soğuk bellek sayfalarını verimli biçimde sıkıştırması (`vm.swappiness=50`) ve disk okuma kümelenmesini kapatarak (`vm.page-cluster=0`) sayfa erişim gecikmesini sıfırlaması için çekirdek ayarlarını tanımlayın:

<DynamicSnippet title="Çekirdek Zram Parametreleri" default-open>

```bash
sudo tee /etc/sysctl.d/99-zram.conf > /dev/null << 'EOF'
vm.swappiness=50
vm.page-cluster=0
EOF

sudo sysctl -p /etc/sysctl.d/99-zram.conf
```
</DynamicSnippet>

---

#### 4. Doğrulama Kontrolleri

Yapılandırmanın aktif olduğunu, sıkıştırma algoritmasının `zstd` olarak çalıştığını ve çekirdek parametrelerinin uygulandığını doğrulayın:

```bash
# 1. Aktif takas cihazını ve önceliğini (PRIO 100) kontrol et
swapon --show

# 2. Zram sıkıştırma oranını ve gerçek bellek kazancını görüntüle
zramctl

# 3. Genel RAM ve Swap kapasitesini doğrula
free -h

# 4. Çekirdek parametrelerini kontrol et
sysctl vm.swappiness vm.page-cluster
```


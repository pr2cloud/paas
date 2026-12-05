---
title: Sistem Bellek ve Harici Disk Optimizasyonu (AlmaLinux 9)
description: ZRAM (zstd), Swap yönetimi, noatime ve harici USB SSD güç tasarrufu yapılandırma rehberi.
---

# Sistem Bellek ve Harici Disk Optimizasyonu (AlmaLinux 9)

Bu rehber; harici USB SSD üzerinden çalışan yerel sistemlerde disk ısınmasını ve gereksiz I/O yükünü azaltmak, düşük RAM'li VPS sunucularda ise bellek taşmalarını (`OOM`) önlemek için gerekli **ZRAM, Swap, `noatime` ve USB Güç Yönetimi** yapılandırmalarını içerir.

## 1. Hızlı Durum Kontrol Komutları

Sistemdeki bellek, sıkıştırma ve disk yazma durumunu anlık izlemek için:

```bash
# Fiziksel RAM ve toplam Swap özeti
free -h

# Aktif swap alanları ve öncelik (PRIO) sıralaması
swapon --show

# ZRAM sıkıştırma oranı, algoritması ve gerçek fiziksel RAM tüketimi
zramctl

# Mevcut swappiness eşik değeri (0-200 arası)
cat /proc/sys/vm/swappiness

# Desteklenen ve aktif ZRAM sıkıştırma algoritması
cat /sys/block/zram0/comp_algorithm

# Disk okuma/yazma hareketini 2 saniyede bir canlı izleme (Çıkmak için Ctrl+C)
vmstat -d 2
```

## 2. ZRAM Yapılandırması (`zstd` ve Boyut Ayarı)

ZRAM, fiziksel RAM içinde sıkıştırılmış sanal bellek alanı oluşturur. **Dinamiktir (peşin yer kaplamaz)**; içine veri yazılmadığı sürece 0 MB fiziksel RAM tüketir.

### Kurulum (Yüklü değilse)

```bash
sudo dnf install -y zram-generator-defaults
```

### Boyut ve `zstd` Algoritma Yapılandırması

`/etc/systemd/zram-generator.conf.d/99-zstd.conf` dosyası üzerinden RAM oranını ve sıkıştırma algoritmasını belirleyin:

```bash
sudo mkdir -p /etc/systemd/zram-generator.conf.d
sudo tee /etc/systemd/zram-generator.conf.d/99-zstd.conf > /dev/null << 'EOF'
[zram0]
zram-size = ram * 0.6
compression-algorithm = zstd
EOF

# Değişiklikleri anında aktif et
sudo systemctl daemon-reload
sudo systemctl restart systemd-zram-setup@zram0.service
```

::: tip Kapasite Oranı Notu
`zram-size = ram * 0.6` fiziksel RAM'in %60'ı kadar tavan kapasite tanımlar (örneğin 3.4 GiB RAM için `2G`). İhtiyaca göre `ram / 2` (%50) veya `ram * 0.4` (%40) olarak ayarlanabilir.
:::

## 3. `vm.swappiness` Ayarı (Ne Zaman Sıkıştırmaya Başlasın?)

Çekirdeğin fiziksel RAM dolmaya başladığında ne kadar erken ZRAM/Swap kullanacağını belirler:

* **`vm.swappiness = 40`:** Fiziksel RAM doluluğu %60'ı aştığında ZRAM devreye girer. Yerel masaüstü ve geliştirme ortamları için idealdir.
* **`vm.swappiness = 60` veya `80`:** 2 GB gibi düşük RAM'li VPS sunucularda ani bellek sıçramalarında kilitlenmeyi önlemek için tercih edilir.

```bash
# 1. Anında aktif et
sudo sysctl vm.swappiness=40

# 2. Yeniden başlatmalarda kalıcı yap
echo 'vm.swappiness=40' | sudo tee /etc/sysctl.d/99-zram-swappiness.conf
```

## 4. Disk Swap Yönetimi (Kapatma veya VPS İçin Ekleme)

### A. Harici Disk / LVM Swap Bölümünü Kalıcı İptal Etme

Harici SSD üzerinden çalışan sistemlerde disk ısınmasını ve yıpranmasını önlemek için disk üzerindeki swap alanını tamamen kapatmak:

```bash
# 1. Aktif disk swap bölümünü anında kapat (ZRAM'e dokunmaz)
sudo swapoff /dev/dm-1

# 2. /etc/fstab içindeki swap satırını pasifleştir
sudo sed -i '/swap/s/^/#/' /etc/fstab

# 3. GRUB çekirdek parametrelerinde LVM swap ve resume varsa kaldır
sudo grubby --update-kernel=ALL --remove-args="rd.lvm.lv=almalinux00/swap resume=/dev/mapper/almalinux00-swap"
```

### B. Düşük RAM'li VPS İçin Emniyet Swap Dosyası (`/swapfile`) Ekleme

2 GB RAM'li VPS sunucularda ZRAM (`PRIO 100`) dolduğunda sunucunun çökmesini (`OOM`) önlemek için ikinci sırada (`PRIO 10`) devreye girecek 2 GB disk swap alanı:

```bash
# 1. 2 GB swap dosyası oluştur ve izinleri kilitle
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile

# 2. ZRAM'den (100) daha düşük öncelikle (pri=10) aktif et
sudo swapon --priority 10 /swapfile

# 3. Kalıcı hale getir
echo '/swapfile none swap defaults,pri=10 0 0' | sudo tee -a /etc/fstab
```

## 5. Harici USB SSD Isınma ve I/O Optimizasyonu

Harici SSD'lerin kontrolcü çipleri boşta dahi tam güçte kaldığında veya gereksiz metadata yazmaları yapıldığında ısınır.

### A. Dosya Erişim Zamanı Yazmasını Kapatma (`noatime`)

Linux varsayılan olarak her dosya okunduğunda diske "son okunma zamanı" yazar. `/` (root) bölümüne `noatime` ekleyerek bu gizli yazmaları durdurun:

```bash
# 1. Güvenlik için fstab yedeği al
sudo cp /etc/fstab /etc/fstab.bak

# 2. Root ( / ) satırına noatime ekle ve yeniden bağla
sudo sed -i '/[[:space:]]\/[[:space:]]/s/defaults/defaults,noatime/' /etc/fstab
sudo mount -o remount /

# 3. Doğrula (çıktıda 'noatime' görünmeli)
findmnt -no OPTIONS /
```

### B. USB Güç Tasarrufunu (`autosuspend`) Aktifleştirme

USB depolama aygıtları varsayılan olarak `power/control:on` modunda gelir ve boşta bile tam güç çeker. Cihazın kimlik bilgilerini bulup boşta dinlenmeye (`auto`) alın:

```bash
# 1. Bağlı USB cihazlarının güç durumunu ve kimliklerini (Vendor:Product) listele
for d in /sys/bus/usb/devices/*/product; do
  dir=$(dirname "$d")
  echo "$(basename "$dir"): $(cat "$d") [$(cat "$dir/idVendor"):$(cat "$dir/idProduct")] -> control=$(cat "$dir/power/control")"
done
```

::: warning Giriş Aygıtları İçin Uyarı
Kablosuz klavye ve fare alıcılarını tıklama/tuş gecikmesi olmaması için `on` modunda bırakın; yalnızca harici SSD/disk cihazı için `udev` kuralı tanımlayın.
:::

```bash
# 2. Harici SSD için kalıcı udev güç tasarrufu kuralı (Örnek: Verbatim Pocket SSD 18a5:0481)
sudo tee /etc/udev/rules.d/50-usb-ssd-power.rules > /dev/null << 'EOF'
ACTION=="add", SUBSYSTEM=="usb", ATTR{idVendor}=="18a5", ATTR{idProduct}=="0481", TEST=="power/control", ATTR{power/control}="auto", ATTR{power/autosuspend}="2"
EOF

sudo udevadm control --reload-rules
sudo udevadm trigger
```

### C. Sistem Loglarını RAM'e Alma (`journald` - İsteğe Bağlı)

Diske giden arka plan log yazımlarını sıfırlamak için günlükleri RAM içinde sınırlandırabilirsiniz:

```bash
sudo mkdir -p /etc/systemd/journald.conf.d
sudo tee /etc/systemd/journald.conf.d/99-ram-logs.conf > /dev/null << 'EOF'
[Journal]
Storage=volatile
RuntimeMaxUse=64M
EOF

sudo systemctl restart systemd-journald
```

## 6. Özet Karar Tablosu

| Senaryo | ZRAM (`zstd`) | Disk Swap | `swappiness` | Ek Disk Ayarları | Amaç |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Harici USB SSD ile Yerel Sistem** | `ram * 0.6` (`PRIO 100`) | **Kapalı** | `40` | `noatime` + `USB auto` | Disk I/O ve ısınmayı minimuma indirmek, saf RAM hızı |
| **2 GB RAM'li Bulut VPS** | `ram * 0.5` (`PRIO 100`) | `2 GB` (`PRIO 10`) | `60` | Varsayılan | İlk yükü RAM'de eritmek, taşmada kilitlenmeyi (`OOM`) önlemek |

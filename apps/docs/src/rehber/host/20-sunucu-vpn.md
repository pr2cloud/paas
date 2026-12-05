---
title: "AlmaLinux 9 VPS Kurulum ve Güvenlik Sıkılaştırma"
description: "Sıfır AlmaLinux 9 VPS üzerinde yönetici kullanıcı, Ed25519 SSH anahtarı, Tailscale VPN, firewalld, Fail2ban ve Swap yapılandırması."
outline: [2, 3]
sidebarTitle: "Bağlantı ve Güvenlik"
index: 20
isContent: true
hidden: false
status: "published"
tags: ["paas", "saas", "almalinux", "security", "tailscale", "firewalld", "fail2ban"]
---


# AlmaLinux 9 VPS Kurulum ve Güvenlik Sıkılaştırma Rehberi

::: info Giriş ve Güvenlik
Bu rehber, yeni bir AlmaLinux 9 VPS üzerinde canlı altyapı kurulumuna geçmeden önce tamamlanması gereken işletim sistemi, erişim, güvenlik ve bellek hazırlığı adımlarını sırasıyla içerir.
:::


## 1. İlk `root` Bağlantısı ve Yönetici Hesabı Oluşturma

VPS sağlayıcınızın teslim ettiği `root` bilgileriyle sunucuya bağlanın, saat dilimini ayarlayın, sistemi güncelleyin ve `sudo` yetkili standart yönetici kullanıcısını oluşturun:

<DynamicSnippet  title="SSH Bağlantısı Temizleme" >

```bash
# Eski sunucu kaydını temizleme (gerekirse)
ssh-keygen -R "<-VPS_PUBLIC_IP->:<-SSH_PORT->"
```
</DynamicSnippet >

<DynamicSnippet  title="SSH Bağlantısı"  default-open>

```bash
# 1. Sunucuya ilk bağlantı (Yerel terminalden)
ssh -p <-SSH_PORT-> root@<-VPS_PUBLIC_IP->
```

</DynamicSnippet >

```bash
# 2. Saat dilimi ve temel güvenlik paketlerinin kurulumu
timedatectl set-timezone Europe/Istanbul
dnf update -y
dnf install -y epel-release
dnf install -y fail2ban fail2ban-firewalld curl git tar policycoreutils-python-utils
```


#### 5. SELinux Zorunlu Erişim Denetimi (Enforcing)
AlmaLinux 9 üzerinde **SELinux** varsayılan olarak aktif gelir ve konteyner/servis izolasyonu için kesinlikle kapatılmaz. Eğer VPS sağlayıcınız veya güvenlik politikası gereği SSH servisini varsayılan `22` portu dışında özel bir portta çalıştırıyorsanız, `sshd` servisinin bağlanabilmesi için bu portu SELinux politikasına tanımlamalısınız :

<DynamicSnippet title="SELinux SSH Port Tanımı">

```bash
# 1. SELinux'un Enforcing modunda olduğunu doğrula
getenforce

# 2. Özel SSH portu kullanılıyorsa (22 dışında) ssh_port_t bağlamına ekle
sudo semanage port -a -t ssh_port_t -p tcp <-SSH_PORT-> 2>/dev/null || \
sudo semanage port -m -t ssh_port_t -p tcp <-SSH_PORT->

# 3. Tanımlı SSH portlarını kontrol et
sudo semanage port -l | grep ssh_port_t
```
</DynamicSnippet>


#### 2. SELinux Çalışma Modu ve Güvenlik Stratejisi
**SELinux**, AlmaLinux 9 çekirdeğinde hangi servisin (örneğin Docker veya Nginx) hangi dosya ve dizine erişebileceğini denetleyen Zorunlu Erişim Denetimi (MAC) katmanıdır.

* **Enforcing (Zorlayıcı):** Kurallara uymayan erişimleri engeller. **πr² Cloud canlı (Prod) standart modudur** ve sistem sağlık kontrolü betiği bu modu bekler.
* **Permissive (İzin Verici):** Kural ihlallerini engellemez, yalnızca denetim günlüğüne (`audit.log`) kaydeder. Bazı VPS sağlayıcılarının hazır imajları varsayılan olarak bu modda gelir.
* **Disabled (Kapalı):** Tamamen devre dışıdır *(kesinlikle önerilmez)*.

##### Kalıcı `Enforcing` Yapılandırması
Sunucu yeniden başlatıldığında SELinux'un otomatik olarak zorlayıcı modda açılması için `/etc/selinux/config` dosyasını standartlaştırın:

```bash
# 1. SELinux'u hem kalıcı olarak hem de anında Enforcing moduna al
sudo sed -i 's/^SELINUX=.*/SELINUX=enforcing/' /etc/selinux/config
sudo setenforce 1

# 2. Enforcing modunda olduğunu doğrula
getenforce
```

::: tip Kurulum Sırasında Geçiş Stratejisi
* Sunucunuz başlangıçta **`Permissive`** ise kurulum ve Docker bind-mount testleri tamamlanana kadar bu modda devam edebilirsiniz; bu durum servislerin çalışmasını engellemez.
* Ancak **πr² Cloud** mimarisindeki tüm Compose dosyaları `:z` etiketi ve `container_file_t` kurallarıyla tam uyumlu tasarlandığı için, kurulum sonunda **`sudo setenforce 1`** komutuyla anında **`Enforcing`** moduna geçebilirsiniz.
:::

#### SELinux Dosya Sistemi Bağlamlarını Kalıcı Hale Getirme
AlmaLinux 9'da `/home` veya `/opt` altında oluşturulan dizinler varsayılan olarak konteyner erişimine kapalıdır. Yedek geri yüklemelerinde veya sistem güncellemelerinde izin hatası (**Permission Denied**) yaşamamak için veri ve altyapı dizinlerine kalıcı `container_file_t` etiketi tanımlanır:

<DynamicSnippet title="SELinux Kalıcı Dizin Etiketleme">

```bash
# 1. Kalıcı veri ve altyapı dizinleri için SELinux politika kuralı ekle
sudo semanage fcontext -a -t container_file_t "<-DATA_DIR->(/.*)?"
sudo semanage fcontext -a -t container_file_t "<-SOURCE_DIR->/infra(/.*)?"

# 2. Tanımlanan kuralları mevcut dosya sistemine uygula
sudo restorecon -Rv "<-DATA_DIR->" "<-SOURCE_DIR->/infra"

# 3. Etiketlerin container_file_t olarak atandığını doğrula
ls -Zd "<-DATA_DIR->" "<-SOURCE_DIR->/infra"
```
</DynamicSnippet>

*(Not: Mevcut bir kuralı güncellemek veya silmek gerekirse `semanage fcontext -d "<-DATA_DIR->(/.*)?"` komutu kullanılır.)*




<DynamicSnippet  title="Kullanıcı oluşturma" default-open >

```bash
# 3. Standart yönetici kullanıcısı oluşturma ve parola belirleme
useradd -m -s /bin/bash -G wheel <-USERNAME->
passwd <-USERNAME->
```

</DynamicSnippet >


## 2. SSH Anahtar Kurulumu ve Parolasız Doğrulama

Sunucu üzerinde parola ile SSH girişini kapatmadan önce yerel bilgisayarınızdan oluşturduğunuz Ed25519 genel anahtarını oluşturduğunuz kullanıcıya aktarın:

<DynamicSnippet  title="SSH Anahtarı"  >

```bash
# 1. Yerel bilgisayarınızda yeni bir Ed25519 anahtar çifti oluşturun (mevcutsa atlayın)
ssh-keygen -t ed25519 -C "<-USERNAME->@pr2cloud"
```

</DynamicSnippet>

<DynamicSnippet  title="SSH Anahtarını Taşıma"  >

```bash
# 2. Genel anahtarı sunucuya kopyalayın (parolanızı bir kez girin)
ssh-copy-id -i ~/.ssh/id_ed25519.pub -p <-SSH_PORT-> <-USERNAME->@<-VPS_PUBLIC_IP->
```

</DynamicSnippet >

<DynamicSnippet  title="Parolasız Giriş"  >

```bash
# 3. Parola sormadan giriş yapabildiğinizi yeni bir terminalde doğrulayın
ssh -p <-SSH_PORT-> <-USERNAME->@<-VPS_PUBLIC_IP->
```

</DynamicSnippet>

*(Bu aşamadan sonra tüm işlemler oluşturduğunuz kullanıcı üzerinden yürütülür; `root` oturumunu kapatabilirsiniz.)*


## 3. Tailscale Özel VPN Ağı (`tailscale0`) Kurulumu

Yönetim arayüzlerini (SSH, phpMyAdmin, SILO Web Konsol, Stalwart Admin) genel internetten tamamen gizlemek için AlmaLinux 9 üzerinde Tailscale kurun:

 - Uygulama yüklenirken repo tanımında sorun çıkarsa sorunlu tanımlamayı silmek için.

```bash
sudo rm -f /etc/yum.repos.d/*tailscale*.repo
sudo dnf clean all
```

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo systemctl enable --now tailscaled
sudo tailscale up --ssh

# 2. Atanan özel 100.x.y.z VPN IP adresini görüntüle
tailscale ip -4
```

::: danger Bağlantı Testi
Terminalde çıkan doğrulama URL'sini tarayıcıda açarak sunucuyu Tailscale ağınıza onaylayın ve yerel makinenizden ssh bağlantısını test edin.

<DynamicSnippet  title="Tailscale Parolasız Giriş"  >

```bash
ssh -p <-SSH_PORT-> <-USERNAME->@<-TAILSCALE_100_IP->
```

</DynamicSnippet>
:::


## 4. SSH Sertleştirme (`sshd_config`)

Tailscale VPN ve SSH anahtar doğrulaması test edildikten sonra doğrudan `root` girişini ve parola tabanlı SSH oturumlarını kapatın:

```bash
sudo tee /etc/ssh/sshd_config.d/99-pr2-hardening.conf > /dev/null << 'EOF'
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
ChallengeResponseAuthentication no
UsePAM yes
X11Forwarding no
MaxAuthTries 3
LoginGraceTime 30
EOF

sudo sshd -t && sudo systemctl reload sshd
```

## 5. `firewalld` Arayüz İzolasyonu ve `Fail2ban` Koruması

Dış ağ (`public`) üzerinde yalnızca Web (`80, 443`) ve Kurumsal E-Posta (`25, 465, 587, 993`) portlarını açık bırakıp genel ağdaki SSH portunu kapatın; yönetim erişimini yalnızca `tailscale0` arayüzüne tanıyın:

<DynamicSnippet  title="Tailscale Parolasız Giriş"  >

```bash
# 1. firewalld bölgelerini ve izin verilen portları yapılandır
sudo systemctl enable --now firewalld
sudo firewall-cmd --permanent --zone=trusted --add-interface=tailscale0

sudo firewall-cmd --permanent --zone=public --remove-service=cockpit 2>/dev/null || true
sudo firewall-cmd --permanent --zone=public --remove-service=dhcpv6-client 2>/dev/null || true
# Hem varsayılan 22 (ssh servisi) hem de sağlayıcının açtığı özel SSH portunu genel ağa kapat yorumunu ekleyebilirsiniz.
sudo firewall-cmd --permanent --zone=public --remove-service=ssh 2>/dev/null || true
sudo firewall-cmd --permanent --zone=public --remove-port=<-SSH_PORT->/tcp 2>/dev/null || true

sudo firewall-cmd --permanent --zone=public --add-service=http
sudo firewall-cmd --permanent --zone=public --add-service=https
sudo firewall-cmd --permanent --zone=public --add-port=25/tcp
sudo firewall-cmd --permanent --zone=public --add-port=465/tcp
sudo firewall-cmd --permanent --zone=public --add-port=587/tcp
sudo firewall-cmd --permanent --zone=public --add-port=993/tcp
sudo firewall-cmd --reload
```
</DynamicSnippet  >


Aktif SSH portlarını öğrenme, çıktıda **22** dışında portlar varsa `port = ssh` ifadesinde **ssh** yerine port veya portları virgülle ayırarak (`port = 221,222`) yazabilirsiniz.  
```bash
sudo sshd -T | grep -i "^port "
```

<DynamicSnippet  title="fail2ban" :defaults='{ "SSH_PORTS": "ssh" }' >

```bash
# 2. Fail2ban brute-force korumasını VPS SSH portuna göre aktifleştir
sudo tee /etc/fail2ban/jail.local > /dev/null << 'EOF'
[DEFAULT]
bantime = 1h
findtime = 10m
maxretry = 5
banaction = firewallcmd-rich-rules[actiontype=<multiport>]

[sshd]
enabled = true
port = <-SSH_PORTS->
logpath = %(sshd_log)s
backend = systemd
EOF

sudo systemctl enable --now fail2ban
```

</DynamicSnippet>

## 6. Kalıcı Swap (Sanal Bellek) Oluşturma

Düşük RAM'li VPS sunucularda veritabanı ve mail indeksleme sıçramalarında çekirdeğin (`kswapd`) kilitlenmesini önlemek için **2 GB** kalıcı Swap alanı tanımlayın:

```bash
# 1. 2 GB swap dosyası oluştur ve izinleri sıkılaştır
sudo dd if=/dev/zero of=/swapfile bs=1M count=2048 status=progress
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# 2. Yeniden başlatmalarda kalıcı olması için /etc/fstab'a ekle
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# 3. Swap kullanım eşiğini optimize et (yalnızca RAM dolmaya yaklaştığında kullan)
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swap.conf
sudo sysctl -p /etc/sysctl.d/99-swap.conf
```


## Doğrulama Kontrolleri

Kurulumun bir sonraki aşamasına (Docker Engine ve servis orkestrasyonu) geçmeden önce aşağıdaki 4 kontrolü onaylayın:

1. **VPN Erişimi:** `ssh -p <-SSH_PORT-> <-USERNAME->@<-TAILSCALE_100_IP->` ile sunucuya parolasız bağlanabildiğinizi doğrulayın.
2. **Genel Ağ Koruması:** `sudo firewall-cmd --zone=public --list-all` çıktısında yalnızca `http`, `https` ve `25, 465, 587, 993/tcp` portlarının açık olduğunu; SSH portunun genel ağda kapalı olduğunu teyit edin.
3. **Fail2ban Durumu:** `sudo fail2ban-client status sshd` çıktısında servisin aktif çalıştığını kontrol edin.
4. **Bellek & Swap:** `free -h` çıktısında `Swap: 2.0Gi` alanının aktif göründüğünü onaylayın.


---
title: "SELinux Güvenlik ve Konteyner İzolasyonu"
description: "AlmaLinux 9 üzerinde SELinux Enforcing modu, Docker volume etiketleme (:z vs :Z) standartları ve sorun giderme komutları."
outline: [2, 3]
sidebarTitle: "SELinux"
index: 25
isContent: true
hidden: false
status: "published"
tags: ["paas", "saas", "almalinux", "selinux", "security", "docker", "mandatory-access-control"]
---

### SELinux (Security-Enhanced Linux)

* **Üretici / Bakım:** NSA & Red Hat / Linux Kernel Community
* **Resmi Web Sitesi:** [Red Hat SELinux Docs](https://redhat.com)

::: info CONCEPT MATRICES
* **Access Control Model:** Mandatory Access Control (MAC) — Kernel-level process and file confinement
* **Default Enforcement Mode:** `Enforcing` (Never disabled in πr² Cloud production hosts)
* **Container Storage Isolation:** MCS (Multi-Category Security) via Docker `:z` (shared) and `:Z` (private) volume labels
* **Policy & Audit Tooling:** `policycoreutils-python-utils` (`semanage`, `restorecon`, `ausearch`, `audit2why`)
:::

#### Resmi Tanım
**SELinux (Security-Enhanced Linux)**, Linux çekirdeğine entegre çalışan ve klasik dosya izinlerinin (`chmod`/`chown`) ötesinde **Zorunlu Erişim Denetimi (MAC)** sağlayan güvenlik mimarisidir. **πr² Cloud** altyapısında bir konteyner veya servis ele geçirilse dahi saldırganın ana işletim sistemine (host) veya diğer konteynerlerin veri dizinlerine sıçramasını engellemek için SELinux kesinlikle kapatılmaz ve varsayılan **`Enforcing`** modunda çalıştırılır.

#### Sözlük Veritabanı (Lexical Database)

| Terim | Açıklama |
| :--- | :--- |
| **MAC (Mandatory Access Control)** | Kullanıcı veya `root` yetkisinden bağımsız olarak, çekirdek politikalarının hangi sürecin hangi dosyaya veya porta erişebileceğini kesin kurallarla belirlediği güvenlik modeli. |
| **Security Context (Bağlam)** | Her dosya, süreç ve porta atanan `kullanıcı:rol:tip:seviye` (ör. `system_u:object_r:container_file_t:s0`) formatındaki güvenlik etiketi. |
| **`:z` Etiketi (Paylaşımlı Konteyner)** | Host üzerindeki bir dizini birden fazla konteynerin (`container_file_t`) ortaklaşa okuyup yazabilmesi için yeniden etiketleyen Docker volume parametresi. |
| **`:Z` Etiketi (Özel Konteyner)** | Host dizinini yalnızca tek bir konteynere özel MCS kategorisiyle kilitleyen Docker parametresi *(başka konteynerlerin erişimini engeller)*. |
| **AVC Denial** | SELinux politikası tarafından engellenen yetkisiz erişim girişimlerinin `/var/log/audit/audit.log` dosyasına düşen ihlal kaydı. |

---

#### Cheatsheet: Temel SELinux Komutları

| İşlem | Komut | Açıklama |
| :--- | :--- | :--- |
| **Aktif Mod Kontrolü** | `getenforce` | Sistemin `Enforcing`, `Permissive` veya `Disabled` modunda olduğunu doğrular |
| **Detaylı Durum** | `sestatus` | Yüklü politika türünü (`targeted`) ve çekirdek güvenlik durumunu özetler |
| **Dosya Etiketi Görme** | `ls -Z ${DATA_DIR}` | Dizin ve dosyaların üzerinde tanımlı SELinux güvenlik bağlamlarını listeler |
| **Etiketleri Onarma** | `sudo restorecon -Rv /etc/ssh` | Manuel taşınan veya bozulan sistem dosyalarının varsayılan etiketlerini geri yükler |
| **Son Engellemeleri Gör** | `sudo ausearch -m avc -ts recent` | Son dakikalarda SELinux tarafından reddedilen erişim denemelerini listeler |
| **Engel Nedenini Çözümle** | `sudo ausearch -m avc -ts recent \| audit2why` | Reddedilen işlemin neden engellendiğini ve hangi kuralın gerektiğini açıklar |

---

#### πr² Cloud Mimari Kuralları ve Uygulama

##### 1. Docker Volume Bağlantılarında `:z` Kuralı (Kritik)
AlmaLinux 9 üzerinde Docker konteynerleri `container_t` bağlamında çalışır. Host üzerindeki `${DATA_DIR}` alt dizinleri varsayılan olarak `user_home_t` veya `default_t` etiketine sahip olduğu için, volume tanımlarında etiket belirtilmezse konteynerler **Permission Denied** hatası alır.

* **Neden `:z` (Küçük Harf) Kullanıyoruz?**
  Sistemimizde `${DATA_DIR}/certs` dizini hem **Nginx (`pr2-gateway`)** hem de **Stalwart (`pr2-stalwart`)** tarafından ortak okunur. Eğer `:Z` (büyük harf) kullanılırsa ilk başlayan konteyner dizini kendi özel MCS kimliğiyle kilitler ve ikinci konteynerin sertifikaları okumasını engeller. Bu nedenle tüm Compose dosyalarında paylaşımlı `:z` etiketi standarttır:
  ```yaml
  volumes:
    - \${DATA_DIR}/certs:/etc/letsencrypt:ro,z
    - \${DATA_DIR}/mariadb:/var/lib/mysql:z
  ```

##### 2. Özel SSH Portu Tanımlama
VPS sağlayıcısı veya güvenlik sıkılaştırma gereği SSH portu `22` dışında özel bir porta (ör. `2222`) taşındığında, `sshd` servisinin yeniden başlatılabilmesi için yeni portun SELinux'a bildirilmesi zorunludur:
```bash
# Özel portu ssh_port_t bağlamına ekle
sudo semanage port -a -t ssh_port_t -p tcp <-SSH_PORT->

# Tanımlı SSH portlarını doğrula
sudo semanage port -l | grep ssh_port_t
```

##### 3. Sorun Giderme Protokolü (Kapatmadan Çözüm)
Bir servis beklenmedik şekilde yazma veya bağlanma hatası verdiğinde SELinux'u `setenforce 0` ile kalıcı olarak kapatmak yerine şu adımı izleyin:
1. `sudo ausearch -m avc -ts recent` komutuyla engellenen süreci tespit edin.
2. Sorun Docker volume kaynaklıysa ilgili dizine `sudo chcon -Rt container_file_t <DİZİN>` uygulayın veya Compose dosyasındaki `:z` etiketini kontrol edin.

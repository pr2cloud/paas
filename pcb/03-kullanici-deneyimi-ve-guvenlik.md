# Kullanıcı Deneyimi (UX), İş Akışı ve Güvenlik Mimarisi

## 1. Sıfır Konfigürasyonlu Başlangıç (Zero-Config Onboarding)

Kullanıcının terminal, IP adresi, port numarası veya DNS ayarıyla hiç uğraşmaması esas alınmıştır.

1. **Güç ve Açılış:** Güç butonuna 2 saniye basıldığında cihaz ~12 saniye içinde başlatılır, Wi-Fi 6 erişim noktasını (`PocketS3-XXXX`) açar ve E-Ink ekranda güncel bağlantı QR kodunu gösterir.
2. **Otomatik Karşılama (Captive Portal):** Telefon kamerası ile QR kod okutulduğunda cihaz Wi-Fi ağına bağlanır. İşletim sisteminin Captive Portal mekanizması tetiklenerek doğrudan `https://s3.local` arayüzü açılır.
3. **Rol Bazlı Oturum Açma:**
   * **Yönetici (Admin):** Cihaz sahibinin telefonundaki biyometrik doğrulama (**WebAuthn / Passkey**) ile tek dokunuşta tam yetkili oturum açılır.
   * **Misafir / Ekip Üyesi:** Admin'in arayüzden oluşturduğu **süreli ve kova kısıtlı QR kod** okutularak yalnızca ilgili klasöre/kovaya erişim sağlanır.

---

## 2. Günlük Kullanım ve İzole İş Akışları

### A. Medya Akışı (4 Eşzamanlı Kullanıcı)
* Kullanıcı arayüzden bir video veya ses dosyasına tıkladığında dosya istemci cihaza indirilmez.
* Sunucu çekirdeği **HTTP Range (`bytes=start-end`)** başlıklarını işleyerek medyayı parça parça tarayıcıya akıtır.
* Aynı anda 4 farklı kullanıcı 1080p/4K videoları ileri/geri sararak kesintisiz izleyebilir.

### B. İzole Belge Düzenleme (Ephemeral RAM Sandbox)
Güvensiz bir istemciden veya ortak çalışma ortamından açılan belgelerin kalıcı depolamaya zarar vermesini önlemek için şu akış izlenir:

```text
[Kalıcı Depolama (LUKS2)] ──(1. Kopyala)──► [RAM Disk (/dev/shm/sandbox_id)]
                                                      │
[Yeni Sürüm Olarak Yaz]  ◄──(3. Commit)─── [Tarayıcı Wasm / Hafif Editör]
          │                                           │
          └──► [S3 Versioning Korunur]    (2. Oturum Kapanınca RAM Sıfırlanır)
```

1. **İzole Açılış:** Kullanıcı bir belgeye (`.md`, `.txt`, `.json`, `.csv`, `.pdf`) "Düzenle" dediğinde dosya kalıcı diskten kopyalanıp cihazın **RAM'indeki (`tmpfs`)** geçici oturum dizinine alınır.
2. **Bellek İçi Düzenleme:** Tüm değişiklikler yalnızca RAM üzerinde tutulur.
3. **Temiz Kayıt ve İmha:** Kullanıcı "Kaydet" butonuna bastığında içerik doğrulanarak S3 kovasına yeni sürüm olarak yazılır; sekme kapatıldığında veya 15 dakika işlem yapılmadığında RAM'deki geçici alan kalıcı olarak silinir.

### C. Varyant B (Adaptör & Yuvalı Versiyon) İş Akışı
1. Harici bir **M.2 NVMe SSD**, **microSD kart** veya **USB bellek** cihazın yuvasına takılır.
2. Donanım olay dinleyicisi (`udev` kuralı) yeni diski algılar ve cihaz üzerindeki fiziksel **RO (Write-Blocker)** anahtarının konumunu kontrol eder.
3. Disk otomatik olarak `noexec,nosuid,nodev` parametreleriyle (RO anahtarı aktifse `ro` olarak) bağlanır ve S3 arayüzünde `/s3/external-slot/` kovası altında anında erişime açılır.

---

## 3. Güvenlik Mimarisi (Zero-Trust)

| Güvenlik Katmanı | Teknik Uygulama | Sağladığı Koruma |
| :--- | :--- | :--- |
| **Fiziksel Çalınma Koruması** | **LUKS2 Tam Disk Şifreleme** | Cihaz çalındığında dahili NVMe sökülse dahi veriler okunamaz. İlk açılışta mobil arayüzden girilen PIN/Passkey ile kilit açılır. |
| **Zararlı Yazılım İzolasyonu** | **Salt Okunur (Read-Only) OS + `noexec`** | İşletim sistemi kök dizini kilitlidir. Yüklenen hiçbir dosya çalıştırılamaz; cihaza virüs bulaşamaz. |
| **Donanımsal Yazma Koruması** | **Fiziksel Write-Blocker (Varyant B)** | Harici bir SD/NVMe diski virüslü bilgisayara bağlamak yerine bu cihaza takıp anahtarı `LOCK` konumuna aldığınızda diske tek bir bayt bile yazılamaz. |
| **Ağ ve İletişim Güvenliği** | **WPA3 + Yerel CA TLS** | Wi-Fi trafiği WPA3 ile korunur; yerel web ve S3 API trafiği cihazın ürettiği TLS sertifikasıyla şifrelenir. |
| **Çok Kullanıcılı Yetkilendirme** | **Kova Bazlı IAM & Süreli Token** | Kullanıcılar birbirlerinin kovalarını göremez veya listeleyemez. |

---

## 4. Atomik (A/B) Sistem Güncelleme Mekanizması

Yarıda kesilen güncellemelerin cihazı bozmasını (brick) önlemek için çift sistem bölümü kullanılır:
1. **RootFS A ve RootFS B:** Cihaz **Bölüm A**'dan çalışırken, imzalı (Ed25519) yeni yazılım paketi arka planda **Bölüm B**'ye yazılır.
2. **Watchdog Geri Dönüşü:** Cihaz yeniden başlatıldığında 60 saniye içinde S3 servisi ve ağ katmanı sağlıklı (`healthy`) yanıtı vermezse donanım bekçisi (Watchdog) sistemi otomatik olarak çalışan **Bölüm A**'ya geri döndürür.
3. **Çevrimdışı Güncelleme:** İnternetsiz ortamlarda kullanıcı telefonuna indirdiği imzalı `.bin` paketini tarayıcı arayüzünden yükleyerek güncellemeyi tamamlayabilir.

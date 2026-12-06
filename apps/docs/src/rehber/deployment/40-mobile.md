---
title: "F. Mobile Wrapper (Capacitor)"
description: "apps/docs dokümantasyonunu bağımsız bir apps/mobile Capacitor projesi ile çevrimdışı Android (APK) ve iOS uygulamasına dönüştürme."
outline: [2, 3]
sidebarTitle: "Mobile Wrapper (Capacitor)"
index: 40
isContent: true
hidden: false
status: "published"
tags: ["vitepress", "capacitor", "mobile", "android", "ios", "monorepo", "pnpm"]
---

# Mobile Wrapper (`apps/mobile`)

`apps/docs` projesine mobil SDK bağımlılıkları karıştırmamak için **Capacitor** sarmalayıcısını monorepo içinde bağımsız bir çalışma alanı (`apps/mobile`) olarak konumlandırıyoruz. Capacitor, derlenen `apps/docs/dist` klasörünü doğrudan yerel (native) WebView içine gömerek internet bağlantısı olmadan çalışan Android (`.apk` / `.aab`) ve iOS uygulamaları üretir.

---

## 1. Klasör Hiyerarşisi

```text
📁 apps
├── 📁 docs                     # Saf VitePress dokümantasyon projesi
│   └── 📁 dist                 # Üretilen statik HTML/CSS/JS çıktısı
└── 📁 mobile                   # Bağımsız Capacitor mobil sarmalayıcı projesi
    ├── 📁 android              # Android Studio / Gradle yerel projesi
    ├── 📁 ios                  # Xcode yerel projesi (macOS)
    ├── 📄 capacitor.config.ts  # webDir ("../docs/dist") ve uygulama ayarları
    └── 📄 package.json         # Capacitor CLI ve platform bağımlılıkları
```

---

## 2. Projeyi Oluşturma ve Yapılandırma

Monorepo kök dizinindeyken (`pr2source/`) `apps/mobile` klasörünü oluşturun ve paketleri yükleyin:

```bash
mkdir -p apps/mobile
```

### A. Paket Manifestosu (`apps/mobile/package.json`)

:::details `apps/mobile/package.json`
```json
{
  "name": "mobile",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "sync": "VITE_BASE_PATH=/ pnpm --filter docs build && cap sync",
    "android:open": "pnpm sync && cap open android",
    "android:apk": "pnpm sync && cd android && ./gradlew assembleDebug",
    "ios:open": "pnpm sync && cap open ios"
  },
  "dependencies": {
    "@capacitor/android": "^7.0.0",
    "@capacitor/core": "^7.0.0",
    "@capacitor/ios": "^7.0.0",
    "docs": "workspace:*"
  },
  "devDependencies": {
    "@capacitor/cli": "^7.0.0"
  }
}
```
:::

### B. Capacitor Yapılandırması (`apps/mobile/capacitor.config.ts`)

`webDir` alanını doğrudan `../docs/dist` klasörüne işaret ederek her `cap sync` komutunda güncel dokümantasyonun mobil paket içine kopyalanmasını sağlayın:

:::details `apps/mobile/capacitor.config.ts`
```typescript
import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.pr2cloud.docs",
  appName: "SaaS-VPS Rehberi",
  webDir: "../docs/dist",
  server: {
    androidScheme: "https",
  },
};

export default config;
```
:::


## Ön Gereksinimler: Java (JDK 21) ve Android SDK Kurulumu

Android Studio kurmadan yalnızca komut satırı araçlarıyla (headless) `.apk` derlemesi alabilmek için sisteminizde **JDK 21** ve **Android SDK Command-Line Tools** kurulu olmalıdır.

### 1. Java (JDK 21) Kurulumu

İşletim sisteminize uygun paket yöneticisiyle OpenJDK 21 geliştirici paketini yükleyin:

:::code-group
```bash [Fedora / RHEL]
sudo dnf install -y java-21-openjdk-devel
```
```bash [Ubuntu / Debian]
sudo apt update && sudo apt install -y openjdk-21-jdk
```
:::

`JAVA_HOME` ortam değişkenini kalıcı olarak tanımlayın:

```bash
echo 'export JAVA_HOME=(dirname (dirname (readlink -f (which javac))))' >> ~/.bashrc
source ~/.bashrc

# Doğrulama
java -version
javac -version
```

---

### 2. Android SDK (Command-Line Tools) Kurulumu

Google'ın resmi [Android Studio İndirme Sayfası](https://developer.android.com/studio#command-tools "Android Studio Command Line Tools") üzerinden güncel Linux komut satırı araçları bağlantısını otomatik çekerek kurulumu yapın:

```bash
mkdir -p ~/Android/Sdk/cmdline-tools
cd ~/Android/Sdk/cmdline-tools

curl -L "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip" -o cmdlinetools.zip
unzip -q cmdlinetools.zip
mv cmdline-tools latest
rm -f cmdlinetools.zip
```

*(Alternatif olarak Google'ın yeni resmi [Android CLI Aracı](https://developer.android.com/tools/agents/android-cli/download "Android CLI Download") `curl -fsSL https://dl.google.com/android/cli/latest/linux_x86_64/install.sh | bash` komutuyla da kurulabilir).*

---

### 3. Ortam Değişkenleri ve SDK Paketleri

`ANDROID_HOME` ve `PATH` değişkenlerini `~/.bashrc` dosyanıza ekleyin:

```bash
cat << 'EOF' >> ~/.bashrc
export JAVA_HOME=$(dirname $(dirname $(readlink -f $(which javac))))
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools
EOF

source ~/.bashrc

echo "JAVA_HOME: $JAVA_HOME"
echo "ANDROID_HOME: $ANDROID_HOME"
which sdkmanager
JAVA_HOME: /usr/lib/jvm/java-21-openjdk-21.0.13.1.2-1.2.el9.alma.1.x86_64
ANDROID_HOME: /home/ibrahim/Android/Sdk
~/Android/Sdk/cmdline-tools/latest/bin/sdkmanager


sed -i '1s|sh$|bash|' "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"

yes | sdkmanager --licenses
sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0"

```


## 3. Yerel Platformları Ekleme ve APK Üretme

1. **Bağımlılıkları yükleyin ve Android/iOS platform klasörlerini oluşturun:**
   ```bash
   pnpm install
   pnpm --filter mobile exec cap add android
   # macOS kullanıyorsanız iOS için:
   # pnpm --filter mobile exec cap add ios
   ```

2. **Dokümantasyonu derleyip Android APK çıktısı alın:**
   ```bash
   # VitePress'i derler, dosyaları Android projesine kopyalar ve APK üretir
   pnpm --filter mobile android:apk
   ```

Üretilen kurulum dosyası şu dizinde hazır olur:
`apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`

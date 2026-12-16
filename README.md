# NDS Emulator - Android (Kotlin + WebView)

Este é um app Android nativo em **Kotlin** que carrega o emulador NDS/GBA/GBC em HTML5 dentro de um `WebView`.

## ✨ Funcionalidades

- **Emulador Nintendo DS** com menu estilo firmware original
- **Suporte a NDS, GBA e GBC**
- **Tela principal com lista de ROMs e capas** (roms/ + roms.json)
- **Gamepad Bluetooth** (D-pad, A/B/X/Y, L/R, START/SELECT)
- **Update checker integrado** (verifica atualizações automaticamente via GitHub)
- **Controles touch** para mobile
- **Funciona offline** (arquivos em assets)

## 📦 Releases

Baixe o APK mais recente em:
https://github.com/angelsivafenix-ai/nd-emulator/releases

## 🎮 Como usar

1. Instale o APK no Android
2. Adicione ROMs (.nds, .gba, .gbc, .gb) na pasta `roms/` do celular
3. Abra o app → selecione o jogo na lista com capa
4. Use gamepad Bluetooth ou controles touch na tela

O app verifica atualizações automaticamente ao abrir.

## 📁 Estrutura do projeto

```
nds-emulator-android/
├── app/
│   ├── src/main/
│   │   ├── AndroidManifest.xml
│   │   ├── java/com/example/ndsemu/MainActivity.kt
│   │   ├── res/layout/activity_main.xml
│   │   ├── res/values/strings.xml
│   │   ├── res/drawable/ic_launcher.xml
│   │   ├── res/mipmap-*/ic_launcher.xml
│   │   └── assets/www/
│   │       ├── index.html
│   │       ├── css/style.css
│   │       ├── js/core.js
│   │       ├── js/main.js
│   │       ├── js/rom-loader.js
│   │       ├── js/systems/ds.js
│   │       ├── js/systems/gba.js
│   │       ├── js/systems/gbc.js
│   │       ├── js/ui/menu.js
│   │       ├── js/ui/controls.js
│   │       ├── manifest.json
│   │       ├── service-worker.js
│   │       └── roms/roms.json
│   └── build.gradle
├── build.gradle
├── settings.gradle
├── gradle.properties
├── .gitignore
└── README.md
```

## ⚠️ ROMs

Não forneço arquivos de jogos (ROMs) porque são protegidos por direitos autorais. Obtenha seus próprios arquivos legalmente.

## 🔧 Desenvolvimento

Requisitos: Android SDK, Gradle 8.2+, JDK 17

Compile com:
```bash
./gradlew assembleDebug
```
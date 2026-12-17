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

## 🔧 Núcleos de Emulação (Futuro - WASM)

O app inclui uma **camada de abstração** pronta para integrar núcleos de emulação reais via WebAssembly (WASM) no futuro.

### Estrutura preparada:

```
app/src/main/assets/
├── wasm/          <- Coloque .wasm aqui (melonds.wasm, mgba.wasm)
├── bios/          <- Coloque BIOS aqui (biosnds.rom, gba_bios.bin)
└── www/           <- Emulador HTML5 (atual - modo demo)
```

### Como ativar o núcleo WASM (quando disponível):

1. Compile melonDS ou mGBA para WebAssembly
2. Coloque o `.wasm` em `app/src/main/assets/wasm/`
3. Coloque BIOS em `app/src/main/assets/bios/`
4. Reinicie o app → Menu → Núcleo de Emulação → WASM

### Arquivos de BIOS necessários:

| Sistema | Arquivo | Descrição |
|---------|---------|-----------|
| NDS | `biosnds.rom` | BIOS ARM9 do Nintendo DS |
| NDS | `biosnds9.rom` | BIOS ARM9 alternativo |
| NDS | `biosnds7.rom` | BIOS ARM7 do Nintendo DS |
| GBA | `gba_bios.bin` | BIOS do Game Boy Advance |

**Importante:** ROMs e BIOS são protegidos por direitos autorais. Use apenas arquivos que você possui legalmente.

---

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
│   │       ├── js/systems/core-emulator.js  <- Camada WASM
│   │       ├── js/systems/ds.js
│   │       ├── js/systems/gba.js
│   │       ├── js/systems/gbc.js
│   │       ├── js/ui/menu.js
│   │       ├── js/ui/controls.js
│   │       ├── manifest.json
│   │       ├── service-worker.js
│   │       └── roms/roms.json
│   ├── wasm/              <- Coloque .wasm aqui (melonds.wasm, mgba.wasm)
│   ├── bios/              <- Coloque BIOS aqui (biosnds.rom, gba_bios.bin)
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

## 🧪 Testes Automatizados

Os testes unitários estão em `app/src/main/assets/www/tests/` e usam Jest.

```bash
cd app/src/main/assets/www/tests
npm install
npm test
```

Os testes são executados automaticamente no GitHub Actions a cada push (`.github/workflows/test.yml`).

## 📖 Guia de Integração WASM

Para instruções detalhadas sobre como compilar melonDS/mGBA para WebAssembly e integrar com este projeto, consulte:

**WASM_INTEGRATION_GUIDE.md** (na raiz do projeto)

Passos resumidos:
1. Instale Emscripten SDK
2. Compile melonDS/mGBA para .wasm
3. Coloque .wasm em `app/src/main/assets/wasm/`
4. Coloque BIOS em `app/src/main/assets/bios/`
5. Reinicie o app → Menu → Núcleo de Emulação → WASM

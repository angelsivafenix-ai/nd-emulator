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

## 🔧 Núcleos de Emulação (WASM — inclusos)

Os núcleos reais **já vêm embutidos** no app (compilados para WebAssembly):

| Sistema | Núcleo | BIOS |
|---------|--------|------|
| Nintendo DS | melonDS DS v1.4.0 (`lib/melonds/`) | **Não precisa** (FreeBIOS embutido) |
| GBA / GBC / GB | mGBA (`lib/mgba/`) | Opcional (substituto de alta precisão) |
| SNES / Super Famicom | Snes9x (`lib/snes9x/`) | **Não precisa** (chips de realce embutidos: Super FX, SA-1, DSP, MSU-1...) |

ROMs SNES: `.smc`, `.sfc`, `.fig`, `.swc` (headers de copier de 512 bytes são ignorados automaticamente).

O app é servido por um **servidor HTTP local** (127.0.0.1, porta fixa 8765) com
headers COOP/COEP — necessário para SharedArrayBuffer (pthreads do melonDS),
AudioWorklet e OPFS/IndexedDB (saves persistentes entre sessões).

### Estrutura:

```
app/src/main/assets/
├── www/
│   ├── lib/melonds/   <- melonds.js + melonds.wasm + API JS (melonDS DS v1.4.0)
│   ├── lib/mgba/      <- mgba.js + mgba.wasm + SDK (mGBA)
│   ├── js/wasm-integration.js  <- liga os núcleos reais à UI do app
│   └── ...            <- UI (menu, touch controls, fallback demo)
├── wasm/              <- scripts de rebuild dos núcleos (build-all-wasm.sh)
└── bios/              <- BIOS opcionais (GBA: gba_bios.bin)
```

### Para rebuildar os núcleos:

```bash
source ~/emsdk/emsdk_env.sh
cd app/src/main/assets/wasm
./build-all-wasm.sh        # ou: ./build-all-wasm.sh melonds | mgba
```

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
2. Abra o app → **Carregar Jogo** → escolha a ROM (.nds, .gba, .gbc, .gb, .zip)
3. Use gamepad Bluetooth ou controles touch na tela
4. **ESC** (ou botão back duplo) pausa o jogo e abre o menu: save states reais,
   cheats, configurações, continuar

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

# Guia de Integração WASM - NDS Emulator Android

Este guia explica como compilar melonDS/mGBA para WebAssembly e integrar com este projeto.

## Repositórios Locais (já clonados)

| Repositório | Caminho | Sistema |
|-------------|---------|---------|
| **melonDS** | `/home/terrinhavilson01/melonds` | Nintendo DS |
| **mGBA** | `/home/terrinhavilson01/mgba` | GBA / GBC / GB |

## Visão Geral

O app já possui uma **camada de abstração** (`js/systems/core-emulator.js`) que permite alternar entre:
- **demo** (modo atual - telas de teste)
- **wasm** (emulação real via WebAssembly - futuro)
- **jni** (nativo Android - futuro)

## Passo 1: Instalar Emscripten SDK

```bash
# Clone o emsdk
git clone https://github.com/emscripten-core/emsdk.git ~/emsdk
cd ~/emsdk

# Instale a versão mais recente
./emsdk install latest
./emsdk activate latest

# Configure as variáveis de ambiente
source ./emsdk_env.sh
```

Verifique a instalação:
```bash
emcc --version
emcmake --version
```

## Passo 2: Compilar melonDS para WASM (NDS)

```bash
# Usar o script de build já preparado
cd /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm
chmod +x build-melonds.sh
./build-melonds.sh
```

Ou manualmente:
```bash
cd /home/terrinhavilson01/melonds
mkdir -p build-wasm && cd build-wasm
emcmake cmake .. \
  -DENABLE_OPENGL=OFF \
  -DENABLE_SDL=OFF \
  -DENABLE_QT=OFF \
  -DENABLE_JIT=OFF \
  -DENABLE_CRASH_HANDLER=OFF \
  -DENABLE_LIBFUSION=OFF \
  -DCMAKE_BUILD_TYPE=Release
emmake make -j$(nproc)

# Copiar para o projeto
cp /home/terrinhavilson01/melonds/build-wasm/src/melonds.wasm \
   /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm/melonds.wasm
```

## Passo 3: Compilar mGBA para WASM (GBA/GBC)

```bash
# Usar o script de build já preparado
cd /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm
chmod +x build-mgba.sh
./build-mgba.sh
```

Ou manualmente:
```bash
cd /home/terrinhavilson01/mgba
mkdir -p build-wasm && cd build-wasm
emcmake cmake .. \
  -DENABLE_OPENGL=OFF \
  -DENABLE_SDL=OFF \
  -DENABLE_QT=OFF \
  -DENABLE_JIT=OFF \
  -DBUILD_TESTS=OFF \
  -DCMAKE_BUILD_TYPE=Release
emmake make -j$(nproc)

# Copiar para o projeto
cp /home/terrinhavilson01/mgba/build-wasm/src/mgba.wasm \
   /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm/mgba.wasm
```

## Passo 4: Obter Arquivos de BIOS (Legal)

### NDS (extraia do seu próprio console)

Use ferramentas como `nds-bios-dump` ou homebrew no console NDS real.

### GBA (extraia via mGBA no PC)

Baixe o mGBA para PC: https://mgba-emu.github.io/
Vá em: Configurações → BIOS → Extrair BIOS do GBA
Salve como: `gba_bios.bin`

### Copie para o projeto:

```bash
cp biosnds.rom biosnds9.rom biosnds7.rom \
   /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/bios/

cp gba_bios.bin \
   /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/bios/
```

## Passo 5: Ativar o Núcleo WASM no App

1. Reinicie o app no Android
2. Vá em: **Menu → Núcleo de Emulação**
3. Selecione **WASM melonDS/mGBA**
4. Carregue uma ROM (.nds, .gba, .gbc, .gb)

## Estrutura de Pastas do Projeto

```
app/src/main/assets/
├── wasm/
│   ├── melonds.wasm    <- Compile do melonDS (Passo 2)
│   ├── mgba.wasm       <- Compile do mGBA (Passo 3)
│   ├── build-melonds.sh
│   ├── build-mgba.sh
│   └── README.txt
├── bios/
│   ├── biosnds.rom     <- Extraia do seu NDS
│   ├── biosnds9.rom    <- Extraia do seu NDS
│   ├── biosnds7.rom    <- Extraia do seu NDS
│   ├── gba_bios.bin    <- Extraia do seu GBA
│   ├── extract-bios.sh
│   └── README.txt
└── www/
    ├── index.html
    ├── js/
    │   ├── core.js
    │   ├── core-emulator.js  <- Camada de abstração WASM
    │   ├── systems/
    │   └── ui/
    └── css/
```

## Solução de Problemas

| Problema | Solução |
|----------|---------|
| WASM não carrega | Verifique se o WebView do Android suporta WASM (Android 5.0+) |
| Tela preta com WASM | Verifique os offsets de memória no core-emulator.js |
| BIOS não encontrada | Coloque os arquivos em assets/bios/ |
| ROM não executa | Verifique se o .wasm foi compilado corretamente |

## AVISO LEGAL

- **ROMs**: Protegidas por direitos autorais. Use apenas as suas.
- **BIOS**: Protegidas por direitos autorais da Nintendo. Extraia do seu próprio console.
- **melonDS/mGBA**: Código aberto, siga suas licenças respectivas (GPLv3/MPLv2).

## Suporte

Se tiver problemas na compilação, consulte:
- https://github.com/emscripten-core/emsdk
- https://github.com/Arisotura/melonds (repositório local: /home/terrinhavilson01/melonds)
- https://github.com/mgba-emu/mgba (repositório local: /home/terrinhavilson01/mgba)

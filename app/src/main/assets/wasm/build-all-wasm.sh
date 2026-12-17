#!/bin/bash
===============================================================================
  Script Master: Compilar melonDS + mGBA para WebAssembly (WASM)
  Repositórios locais já clonados:
    /home/terrinhavilson01/melonds  (Nintendo DS)
    /home/terrinhavilson01/mgba     (GBA / GBC / GB)
===============================================================================

Pré-requisitos:
  - Emscripten SDK (emsdk) instalado e ativado
  - CMake, Ninja, Git
  - Pelo menos 5 GB de espaço livre em disco
  - Cerca de 15-30 minutos de tempo de compilação

===============================================================================

set -e

MELONDS_DIR="/home/terrinhavilson01/melonds"
MGBA_DIR="/home/terrinhavilson01/mgba"
PROJECT_DIR="/home/terrinhavilson01/nds-emulator-android"
WASM_DIR="$PROJECT_DIR/app/src/main/assets/wasm"
BIOS_DIR="$PROJECT_DIR/app/src/main/assets/bios"

echo "=============================================="
echo "  NDS Emulator - Build Master WASM"
echo "=============================================="
echo ""

# Verificar Emscripten
if ! command -v emcc &> /dev/null; then
    echo "❌ ERRO: Emscripten SDK (emcc) não encontrado!"
    echo ""
    echo "  Instale com:"
    echo "    git clone https://github.com/emscripten-core/emsdk.git ~/emsdk"
    echo "    cd ~/emsdk && ./emsdk install latest && ./emsdk activate latest"
    echo "    source ./emsdk_env.sh"
    echo ""
    exit 1
fi

echo "✅ Emscripten encontrado: $(emcc --version | head -1)"
echo ""

# Verificar espaço em disco
AVAILABLE=$(df -h /home/ | awk 'NR==2 {print $4}')
echo "💾 Espaço disponível em /home/: $AVAILABLE"
echo ""

# Compilar melonDS (NDS)
echo "=============================================="
echo "  Compilando melonDS para WASM..."
echo "=============================================="
cd "$MELONDS_DIR"
rm -rf build-wasm
mkdir build-wasm && cd build-wasm

emcmake cmake .. \
  -DENABLE_OPENGL=OFF \
  -DENABLE_SDL=OFF \
  -DENABLE_QT=OFF \
  -DENABLE_JIT=OFF \
  -DENABLE_CRASH_HANDLER=OFF \
  -DENABLE_LIBFUSION=OFF \
  -DCMAKE_BUILD_TYPE=Release \
  -G Ninja

emmake ninja -j$(nproc)

if [ -f "src/melonds.wasm" ]; then
    cp src/melonds.wasm "$WASM_DIR/melonds.wasm"
    echo "✅ melonds.wasm copiado para $WASM_DIR/"
else
    echo "❌ ERRO: melonds.wasm não foi gerado!"
    exit 1
fi

echo ""

# Compilar mGBA (GBA/GBC)
echo "=============================================="
echo "  Compilando mGBA para WASM..."
echo "=============================================="
cd "$MGBA_DIR"
rm -rf build-wasm
mkdir build-wasm && cd build-wasm

emcmake cmake .. \
  -DENABLE_OPENGL=OFF \
  -DENABLE_SDL=OFF \
  -DENABLE_QT=OFF \
  -DENABLE_JIT=OFF \
  -DBUILD_TESTS=OFF \
  -DCMAKE_BUILD_TYPE=Release \
  -G Ninja

emmake ninja -j$(nproc)

if [ -f "src/mgba.wasm" ]; then
    cp src/mgba.wasm "$WASM_DIR/mgba.wasm"
    echo "✅ mgba.wasm copiado para $WASM_DIR/"
else
    echo "❌ ERRO: mgba.wasm não foi gerado!"
    exit 1
fi

echo ""
echo "=============================================="
echo "  ✅ Compilação concluída com sucesso!"
echo "=============================================="
echo ""
echo "  Arquivos gerados:"
  ls -lh "$WASM_DIR/melonds.wasm" "$WASM_DIR/mgba.wasm" 2>/dev/null || true
echo ""
echo "  Próximos passos:"
echo "  1. Coloque arquivos de BIOS em: $BIOS_DIR/"
echo "     (biosnds.rom, biosnds9.rom, biosnds7.rom, gba_bios.bin)"
echo "  2. Reinicie o app no Android"
echo "  3. Menu → Núcleo de Emulação → WASM melonDS/mGBA"
echo "  4. Carregue uma ROM (.nds, .gba, .gbc, .gb)"
echo ""

#!/usr/bin/env bash
# =============================================================================
#  Build master: melonDS (NDS) + mGBA (GBA/GBC/GB) para WebAssembly
#
#  Compila os dois núcleos com Emscripten e instala os artefatos em
#  assets/www/lib/melonds/ e assets/www/lib/mgba/ (usados pelo app).
#
#  Pré-requisitos:
#    - emsdk ativado (emcc/emcmake no PATH)  — testado com Emscripten 7.0.5
#    - cmake, ninja, git, node/npm (SDK do mGBA)
#
#  Uso:
#    ./build-all-wasm.sh            # compila os três
#    ./build-all-wasm.sh melonds    # só o núcleo NDS
#    ./build-all-wasm.sh mgba       # só o núcleo GBA/GBC/GB
#    ./build-all-wasm.sh snes9x     # só o núcleo SNES
# =============================================================================
set -euo pipefail

ASSETS_WASM="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WWW_DIR="$(cd "$ASSETS_WASM/.." && pwd)"          # .../assets/www
WORK="${WORK_DIR:-$HOME/wasm-build}"              # área de build (fora do repo)
TARGET="${1:-all}"
JOBS="$(nproc 2>/dev/null || echo 2)"

mkdir -p "$WORK"

command -v emcc >/dev/null 2>&1 || { echo "ERRO: emcc não encontrado — ative o emsdk (source emsdk_env.sh)"; exit 1; }
command -v cmake >/dev/null 2>&1 || { echo "ERRO: cmake não encontrado"; exit 1; }
echo "✅ Emscripten: $(emcc --version | head -1)"

# =============================================================================
#  melonDS (Nintendo DS) — port: https://github.com/soyangelromero/melonds-wasm
# =============================================================================
build_melonds() {
  echo ""
  echo "=============================================="
  echo "  melonDS DS v1.4.0 -> WASM"
  echo "=============================================="
  local SRC="$WORK/melonds-wasm"
  if [ ! -d "$SRC/.git" ]; then
    git clone --recurse-submodules https://github.com/soyangelromero/melonds-wasm.git "$SRC"
  fi
  cd "$SRC"

  # 1) Configura o CMake (baixa as fontes do melonDS via FetchContent)
  emcmake cmake -S third_party/melonds-ds -B build/melonds \
    -DCMAKE_BUILD_TYPE=Release \
    -UHAVE_MMAP -UHAVE_MMAN \
    -DCMAKE_C_FLAGS="-pthread -msimd128 -matomics -mbulk-memory -fwasm-exceptions" \
    -DCMAKE_CXX_FLAGS="-pthread -msimd128 -matomics -mbulk-memory -fwasm-exceptions" \
    -DMELONDSDS_STATIC=ON \
    -DENABLE_JIT=OFF -DENABLE_OPENGL=OFF -DENABLE_COMPUTE_RENDERER=OFF \
    -DENABLE_NETWORKING=OFF -DENABLE_DYNAMIC=OFF -DENABLE_EGL=OFF \
    -DENABLE_THREADED_RENDERER=ON \
    -DTRACY_ENABLE=OFF -DBUILD_AS_SHARED_LIBRARY=OFF -DBUILD_TESTING=OFF \
    -DENABLE_LTO=OFF -DENABLE_LTO_RELEASE=OFF

  # 2) Patches de compatibilidade com libc++ novo (emsdk >= 7 não inclui
  #    <algorithm>/<cstdlib> transitivamente). Idempotente.
  local MSRC="build/melonds/_deps/melonds-src/src"
  local SUB="third_party/melonds-ds"
  for f in FreeBIOS CP15 DSi DSi_SD GBACart GPU GPU_OpenGL NDSCart NDS SPI_Firmware Utils Wifi; do
    grep -q '#include <algorithm>' "$MSRC/$f.cpp" 2>/dev/null || \
      sed -i '0,/#include/s;//#include <algorithm>\n#include/' "$MSRC/$f.cpp"
  done
  for f in Savestate SPU; do
    grep -q '#include <cstdlib>' "$MSRC/$f.cpp" 2>/dev/null || \
      sed -i '0,/#include/s;//#include <cstdlib>\n#include/' "$MSRC/$f.cpp"
  done
  for f in src/libretro/retro/task_queue.cpp src/libretro/retro/resampler.cpp src/libretro/tracy/memory.cpp; do
    grep -q '#include <cstdlib>' "$SUB/$f" 2>/dev/null || \
      sed -i '0,/#include/s;//#include <cstdlib>\n#include/' "$SUB/$f"
  done
  grep -q '#include <stdlib.h>' "$SUB/src/glib-stub/glib.c" 2>/dev/null || \
    sed -i '0,/#include/s;//#include <stdlib.h>\n#include/' "$SUB/src/glib-stub/glib.c"
  for f in config/console core/core input/cursor libretro net/net platform/file platform/semaphore render/render render/software screenlayout sram; do
    grep -q '#include <algorithm>' "$SUB/src/libretro/$f.cpp" 2>/dev/null || \
      sed -i '0,/#include/s;//#include <algorithm>\n#include/' "$SUB/src/libretro/$f.cpp"
  done
  echo "✅ patches de include aplicados"

  # 3) Compila o núcleo (scripts/build-core.sh do port: patches + cmake + make)
  bash scripts/build-core.sh

  # 4) Linka o host -> dist/melonds.js + dist/melonds.wasm
  mkdir -p dist
  bash scripts/build-host.sh

  # 5) Instala no app
  rm -rf "$WWW_DIR/lib/melonds"
  mkdir -p "$WWW_DIR/lib/melonds"
  cp -r js "$WWW_DIR/lib/melonds/js"
  cp dist/melonds.js dist/melonds.wasm "$WWW_DIR/lib/melonds/"
  echo "✅ melonDS instalado em assets/www/lib/melonds/"
  ls -lh "$WWW_DIR/lib/melonds/melonds.wasm"
}

# =============================================================================
#  mGBA (GBA/GBC/GB) — port: https://github.com/wasm-gaming/mGBA-wasm
# =============================================================================
build_mgba() {
  echo ""
  echo "=============================================="
  echo "  mGBA -> WASM + SDK"
  echo "=============================================="
  command -v node >/dev/null 2>&1 || { echo "ERRO: node não encontrado (necessário para o SDK)"; exit 1; }
  local SRC="$WORK/mgba-wasm"
  if [ ! -d "$SRC/.git" ]; then
    git clone https://github.com/wasm-gaming/mGBA-wasm.git "$SRC"
  fi
  cd "$SRC"

  # 1) Núcleo WASM (clona o mGBA pinado e compila com emcmake + shim)
  bash scripts/build-mgba.sh

  # 2) SDK TypeScript (mgba.sdk.js etc.) + runtime do contrato
  npm install
  make build-sdk

  # 3) Instala no app
  rm -rf "$WWW_DIR/lib/mgba"
  mkdir -p "$WWW_DIR/lib/mgba"
  cp -r dist/mgba/. "$WWW_DIR/lib/mgba/"
  echo "✅ mGBA instalado em assets/www/lib/mgba/"
  ls -lh "$WWW_DIR/lib/mgba/mgba.wasm"
}

# =============================================================================
#  Snes9x (SNES / Super Famicom) — port: https://github.com/wasm-gaming/snes9x-wasm
# =============================================================================
build_snes9x() {
  echo ""
  echo "=============================================="
  echo "  Snes9x -> WASM + SDK"
  echo "=============================================="
  command -v node >/dev/null 2>&1 || { echo "ERRO: node não encontrado (necessário para o SDK)"; exit 1; }
  local SRC="$WORK/snes9x-wasm"
  if [ ! -d "$SRC/.git" ]; then
    git clone https://github.com/wasm-gaming/snes9x-wasm.git "$SRC"
  fi
  cd "$SRC"

  # 1) Núcleo WASM (clona o Snes9x pinado e compila com em++ + shim)
  bash scripts/build-snes9x.sh

  # 2) SDK TypeScript + runtime do contrato
  npm install
  make build-sdk

  # 3) Instala no app
  rm -rf "$WWW_DIR/lib/snes9x"
  mkdir -p "$WWW_DIR/lib/snes9x"
  cp -r dist/snes9x/. "$WWW_DIR/lib/snes9x/"
  echo "✅ Snes9x instalado em assets/www/lib/snes9x/"
  ls -lh "$WWW_DIR/lib/snes9x/snes9x.wasm"
}

case "$TARGET" in
  melonds) build_melonds ;;
  mgba)    build_mgba ;;
  snes9x)  build_snes9x ;;
  all)     build_melonds; build_mgba; build_snes9x ;;
  *) echo "Alvo desconhecido: $TARGET (use: melonds | mgba | snes9x | all)"; exit 2 ;;
esac

echo ""
echo "=============================================="
echo "  ✅ Concluído. Rebuilde o app: ./gradlew assembleRelease"
echo "=============================================="
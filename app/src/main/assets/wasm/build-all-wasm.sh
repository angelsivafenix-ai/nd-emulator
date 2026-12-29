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
#  melonDS SEM THREADS (NDS para WebViews sem SharedArrayBuffer — o Android
#  WebView não expõe SAB). Mesmo núcleo, build sem pthreads + driver JS na
#  thread principal (js/nds-simple.js), sem Worker/SAB. Instala em
#  assets/www/lib/melonds-nt/.
# =============================================================================
build_melonds_nt() {
  echo ""
  echo "=============================================="
  echo "  melonDS DS (sem threads) -> WASM"
  echo "=============================================="
  local SRC="$WORK/melonds-wasm"
  if [ ! -d "$SRC/.git" ]; then
    git clone --recurse-submodules https://github.com/soyangelromero/melonds-wasm.git "$SRC"
  fi
  cd "$SRC"

  # Stub de __cxa_throw p/ o link em wasm baseline (sem -fwasm-exceptions,
  # que exigiria WebView Chrome 95+). Ver comentário em patches/eh_stub.cpp.
  cp "$ASSETS_WASM/patches/eh_stub.cpp" core/host/eh_stub.cpp

  # Configura build sem pthreads (renderer sem threads também).
  #
  # DUAL-BUILD: o app embarca DOIS melonDS sem threads:
  #   lib/melonds-nt/       ← baseline (este build, para WebViews antigos)
  #   lib/melonds-nt-simd/  ← mesmo código COM -msimd128 -matomics
  #     -fwasm-exceptions (rápido, Chrome 92+). js/wasm-integration.js decide
  #     via WebAssembly.validate() de um probe SIMD (+ fallback try/catch).
  #     Para regerar o SIMD: mesmo source/flags de antes deste comment,
  #     instalando em lib/melonds-nt-simd/.
  #
  # COMPAT: sem -msimd128/-matomics/-fwasm-exceptions de propósito. Essas
  # extensões de wasm exigem WebView Chrome 92+/95+; WebViews Android sem
  # atualização (comuns em aparelhos antigos) falham ao instanciar o módulo
  # e o app cai silenciosamente no modo demo. mGBA e Snes9x são compilados
  # só com wasm baseline e rodam em qualquer lugar — o melonDS precisa do
  # mesmo baseline. (Verificado 2026-12: aparelho do usuário rodava GB/SNES
  # mas NDS caía em demo; melonds.wasm tinha 5281 instruções v128 + 114
  # atômicas, mgba.wasm zero.)
  emcmake cmake -S third_party/melonds-ds -B build/melonds-nt \
    -DCMAKE_BUILD_TYPE=Release -UHAVE_MMAP -UHAVE_MMAN \
    -DMELONDSDS_STATIC=ON \
    -DENABLE_JIT=OFF -DENABLE_OPENGL=OFF -DENABLE_COMPUTE_RENDERER=OFF \
    -DENABLE_NETWORKING=OFF -DENABLE_DYNAMIC=OFF -DENABLE_EGL=OFF \
    -DENABLE_THREADED_RENDERER=OFF \
    -DTRACY_ENABLE=OFF -DBUILD_AS_SHARED_LIBRARY=OFF -DBUILD_TESTING=OFF \
    -DENABLE_LTO=OFF -DENABLE_LTO_RELEASE=OFF

  # Patches de include p/ libc++ novo (emsdk >= 7) — mesma lista do build threaded
  local MSRC="build/melonds-nt/_deps/melonds-src/src"
  for f in FreeBIOS CP15 DSi DSi_SD GBACart GPU GPU_OpenGL NDSCart NDS SPI_Firmware Utils Wifi; do
    grep -q '#include <algorithm>' "$MSRC/$f.cpp" 2>/dev/null || \
      sed -i '0,/#include/s;//#include <algorithm>\n#include/' "$MSRC/$f.cpp"
  done
  for f in Savestate SPU; do
    grep -q '#include <cstdlib>' "$MSRC/$f.cpp" 2>/dev/null || \
      sed -i '0,/#include/s;//#include <cstdlib>\n#include/' "$MSRC/$f.cpp"
  done
  echo "✅ patches de include aplicados"

  cmake --build build/melonds-nt --target melondsds_libretro -j"$(nproc)"

  # Linka o host sem pthreads -> dist/melonds-nt/melonds.js + .wasm
  local EXTRA_ARCHIVES
  EXTRA_ARCHIVES="$(find build/melonds-nt -name '*.a' ! -name 'melondsds_libretro.a' ! -path '*_CMakeLTOTest*' -print | tr '\n' ' ')"
  local EXPORTS="_mds_create,_mds_destroy,_mds_set_option,_mds_write_system_file,_mds_load_rom,_mds_run_frame,_mds_get_frame,_mds_copy_frame,_mds_get_frame_serial,_mds_get_frame_rotation,_mds_get_geometry_serial,_mds_get_geometry,_mds_get_fps,_mds_get_sample_rate,_mds_get_frame_count,_mds_get_duplicated_frames,_mds_get_audio,_mds_get_audio_available,_mds_flush_audio,_mds_get_audio_frames_total,_mds_get_audio_overruns,_mds_get_audio_underruns,_mds_get_audio_batches,_mds_get_audio_singles,_mds_set_key_mask,_mds_set_pointer,_mds_get_input_queries,_mds_get_core_abi,_mds_get_save_status,_mds_get_save,_mds_set_save,_mds_poll_save,_mds_save_state,_mds_load_state,_mds_cheat_set,_mds_cheat_clear,_mds_cheat_count,_mds_cheat_slot,_mds_cheat_enabled,_mds_ram_data,_mds_ram_size,_mds_heap_used,_malloc,_free"
  mkdir -p dist/melonds-nt
  em++ core/host/host.cpp core/host/saves.cpp core/host/cheats.cpp core/host/eh_stub.cpp \
    -Ibuild/melonds-nt/_deps/libretro-common-src/include \
    -O2 \
    "-sMODULARIZE=1" "-sEXPORT_ES6=1" "-sENVIRONMENT=node,web,worker" \
    "-sALLOW_MEMORY_GROWTH=1" "-sINITIAL_MEMORY=268435456" "-sMAXIMUM_MEMORY=2147483648" \
    "-sSTACK_SIZE=1048576" \
    "-sEXPORTED_FUNCTIONS=$EXPORTS" \
    "-sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAP16,HEAPU32,HEAPF32" \
    -o dist/melonds-nt/melonds.js \
    -Wl,--start-group build/melonds-nt/src/libretro/melondsds_libretro.a $EXTRA_ARCHIVES -Wl,--end-group

  # Instala no app
  rm -rf "$WWW_DIR/lib/melonds-nt"
  mkdir -p "$WWW_DIR/lib/melonds-nt"
  cp dist/melonds-nt/melonds.js dist/melonds-nt/melonds.wasm "$WWW_DIR/lib/melonds-nt/"
  echo "✅ melonDS (sem threads) instalado em assets/www/lib/melonds-nt/"
  ls -lh "$WWW_DIR/lib/melonds-nt/melonds.wasm"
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
  melonds)    build_melonds ;;
  melonds-nt) build_melonds_nt ;;
  mgba)       build_mgba ;;
  snes9x)     build_snes9x ;;
  all)        build_melonds; build_melonds_nt; build_mgba; build_snes9x ;;
  *) echo "Alvo desconhecido: $TARGET (use: melonds | melonds-nt | mgba | snes9x | all)"; exit 2 ;;
esac

echo ""
echo "=============================================="
echo "  ✅ Concluído. Rebuilde o app: ./gradlew assembleRelease"
echo "=============================================="
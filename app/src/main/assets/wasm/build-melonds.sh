#!/bin/bash
===============================================================================
  Script de Compilação: melonDS para WebAssembly (WASM)
  Repositório local: /home/terrinhavilson01/melonds
===============================================================================

Pré-requisitos:
  - Emscripten SDK (emsdk) instalado e configurado
  - CMake 3.16+
  - ~5 GB de espaço em disco
  - Repositório clonado em: /home/terrinhavilson01/melonds

===============================================================================
  PASSO 1: Instalar Emscripten SDK
===============================================================================

   git clone https://github.com/emscripten-core/emsdk.git ~/emsdk
   cd ~/emsdk
   ./emsdk install latest
   ./emsdk activate latest
   source ./emsdk_env.sh

   Verifique: emcc --version

===============================================================================
  PASSO 2: Compilar melonDS para WASM
===============================================================================

   # Entrar no diretório do melonDS clonado
   cd /home/terrinhavilson01/melonds

   # Criar diretório de build
   mkdir -p build-wasm && cd build-wasm

   # Configurar com Emscripten (sem dependências de GUI)
   emcmake cmake .. \
     -DENABLE_OPENGL=OFF \
     -DENABLE_SDL=OFF \
     -DENABLE_QT=OFF \
     -DENABLE_JIT=OFF \
     -DENABLE_CRASH_HANDLER=OFF \
     -DENABLE_LIBFUSION=OFF \
     -DCMAKE_BUILD_TYPE=Release

   # Compilar
   emmake make -j$(nproc)

===============================================================================
  PASSO 3: Copiar arquivo .wasm para o projeto
===============================================================================

   # O arquivo .wasm será gerado aqui:
   ls -la /home/terrinhavilson01/melonds/build-wasm/src/melonds.wasm

   # Copie para o projeto:
   cp /home/terrinhavilson01/melonds/build-wasm/src/melonds.wasm \
      /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm/melonds.wasm

   # Verifique:
   ls -la /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm/melonds.wasm

===============================================================================
  PASSO 4: Ativar no app
===============================================================================

   1. Reinicie o app no Android
   2. Menu → Núcleo de Emulação → WASM melonDS/mGBA
   3. Carregue uma ROM .nds

===============================================================================

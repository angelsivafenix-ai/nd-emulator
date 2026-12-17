#!/bin/bash
===============================================================================
  Script de Compilação: mGBA para WebAssembly (WASM)
  Repositório local: /home/terrinhavilson01/mgba
===============================================================================

Pré-requisitos:
  - Emscripten SDK (emsdk) instalado e configurado
  - CMake 3.16+
  - ~3 GB de espaço em disco
  - Repositório clonado em: /home/terrinhavilson01/mgba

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
  PASSO 2: Compilar mGBA para WASM
===============================================================================

   # Entrar no diretório do mGBA clonado
   cd /home/terrinhavilson01/mgba

   # Criar diretório de build
   mkdir -p build-wasm && cd build-wasm

   # Configurar com Emscripten (sem dependências de GUI)
   emcmake cmake .. \
     -DENABLE_OPENGL=OFF \
     -DENABLE_SDL=OFF \
     -DENABLE_QT=OFF \
     -DENABLE_JIT=OFF \
     -DBUILD_TESTS=OFF \
     -DCMAKE_BUILD_TYPE=Release

   # Compilar
   emmake make -j$(nproc)

===============================================================================
  PASSO 3: Copiar arquivo .wasm para o projeto
===============================================================================

   # O arquivo .wasm será gerado aqui:
   ls -la /home/terrinhavilson01/mgba/build-wasm/src/mgba.wasm

   # Copie para o projeto:
   cp /home/terrinhavilson01/mgba/build-wasm/src/mgba.wasm \
      /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm/mgba.wasm

   # Verifique:
   ls -la /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm/mgba.wasm

===============================================================================
  PASSO 4: Ativar no app
===============================================================================

   1. Reinicie o app no Android
   2. Menu → Núcleo de Emulação → WASM melonDS/mGBA
   3. Carregue uma ROM .gba ou .gbc

===============================================================================

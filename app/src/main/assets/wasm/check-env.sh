#!/bin/bash
===============================================================================
  Verificação de Ambiente para Compilação WASM
===============================================================================

Verificando pré-requisitos...
===============================================

# Emscripten
if command -v emcc &> /dev/null; then
    echo "✅ Emscripten SDK: $(emcc --version | head -1)"
else
    echo "❌ Emscripten SDK: NÃO INSTALADO"
    echo "   Instale com: git clone https://github.com/emscripten-core/emsdk.git ~/emsdk"
fi

# CMake
if command -v cmake &> /dev/null; then
    echo "✅ CMake: $(cmake --version | head -1)"
else
    echo "❌ CMake: NÃO INSTALADO"
fi

# Ninja
if command -v ninja &> /dev/null; then
    echo "✅ Ninja: $(ninja --version)"
else
    echo "❌ Ninja: NÃO INSTALADO"
fi

# Git
if command -v git &> /dev/null; then
    echo "✅ Git: $(git --version | head -1)"
else
    echo "❌ Git: NÃO INSTALADO"
fi

# Espaço em disco
AVAILABLE=$(df -h /home/ | awk 'NR==2 {print $4}')
echo "💾 Espaço em disco: $AVAILABLE disponível"
if [ "$(echo $AVAILABLE | tr -d 'GMK')" -lt 3 ] 2>/dev/null; then
    echo "   ⚠️  AVISO: Espaço insuficiente (recomendado: 5+ GB)"
fi

# Repositórios locais
echo ""
echo "📦 Repositórios locais:"
if [ -d "/home/terrinhavilson01/melonds" ]; then
    echo "✅ melonDS: /home/terrinhavilson01/melonds ($(ls /home/terrinhavilson01/melonds/CMakeLists.txt 2>/dev/null && echo 'encontrado' || echo 'erro'))"
else
    echo "❌ melonDS: NÃO ENCONTRADO"
fi

if [ -d "/home/terrinhavilson01/mgba" ]; then
    echo "✅ mGBA: /home/terrinhavilson01/mgba ($(ls /home/terrinhavilson01/mgba/CMakeLists.txt 2>/dev/null && echo 'encontrado' || echo 'erro'))"
else
    echo "❌ mGBA: NÃO ENCONTRADO"
fi

# Arquivos de saída
echo ""
echo "📦 Arquivos WASM (se já compilados):"
if [ -f "/home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm/melonds.wasm" ]; then
    echo "✅ melonds.wasm: $(ls -lh /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm/melonds.wasm | awk '{print $5}')"
else
    echo "⏳ melonds.wasm: não gerado ainda"
fi

if [ -f "/home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm/mgba.wasm" ]; then
    echo "✅ mgba.wasm: $(ls -lh /home/terrinhavilson01/nds-emulator-android/app/src/main/assets/wasm/mgba.wasm | awk '{print $5}')"
else
    echo "⏳ mgba.wasm: não gerado ainda"
fi

# Arquivos de BIOS
echo ""
echo "📦 Arquivos de BIOS:"
for bios in biosnds.rom biosnds9.rom biosnds7.rom gba_bios.bin; do
    if [ -f "/home/terrinhavilson01/nds-emulator-android/app/src/main/assets/bios/$bios" ]; then
        echo "✅ $bios: presente"
    else
        echo "⏳ $bios: não encontrado (opcional)"
    fi
done

echo ""
echo "================================================"
echo "  Pronto para compilar! Rode:"
echo "    cd app/src/main/assets/wasm"
echo "    chmod +x build-all-wasm.sh"
echo "    ./build-all-wasm.sh"
echo "================================================"

#!/usr/bin/env bash
# Verifica o ambiente necessário para rebuildar os núcleos WASM.
set -uo pipefail
ok=1
for cmd in emcc emcmake cmake ninja git node npm; do
  if command -v "$cmd" >/dev/null 2>&1; then
    echo "✅ $cmd: $($cmd --version 2>/dev/null | head -1)"
  else
    echo "❌ $cmd: NÃO encontrado"; ok=0
  fi
done
[ $ok -eq 1 ] && echo "" && echo "Ambiente OK — rode ./build-all-wasm.sh" || echo "" && echo "Instale as ferramentas faltantes antes de buildar."
exit $((1-ok))

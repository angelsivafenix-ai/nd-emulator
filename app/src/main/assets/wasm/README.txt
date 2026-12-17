===============================================================================
  NDS Emulator - Núcleos WASM (WebAssembly)
===============================================================================

Esta pasta é para os arquivos .wasm dos núcleos de emulação reais.

Para usar emulação real (melonDS para NDS, mGBA para GBA/GBC):

1. Compile o emulador desejado para WebAssembly:
   - melonDS: https://github.com/merrymel/melonds
   - mGBA:    https://github.com/mgba-emu/mgba

2. Coloque os arquivos .wasm compilados nesta pasta:
   - assets/wasm/melonds.wasm
   - assets/wasm/mgba.wasm

3. Os caminhos estão configurados em:
   js/systems/core-emulator.js (const WASM_PATHS)

4. Reinicie o app e selecione "WASM" no menu:
   Menu -> Núcleo de Emulação -> WASM melonDS/mGBA

===============================================================================
  IMPORTANTE: BIOS
===============================================================================

Alguns emuladores requerem arquivos de BIOS para funcionar:

  - NDS: biosnds.rom, biosnds9.rom, biosnds7.rom
  - GBA: gba_bios.bin

Coloque-os em: assets/bios/

Obtenha esses arquivos legalmente (extraia do seu próprio console).

===============================================================================
  AVISO LEGAL
===============================================================================

ROMs e BIOS são protegidos por direitos autorais.
Use apenas arquivos que você possui legalmente.
===============================================================================

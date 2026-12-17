===============================================================================
  NDS Emulator - Arquivos de BIOS
===============================================================================

Esta pasta é para os arquivos de BIOS necessários por alguns emuladores.

Arquivos esperados:

  NDS:
    - biosnds.rom   (BIOS ARM9 do Nintendo DS)
    - biosnds9.rom  (BIOS ARM9 alternativo)
    - biosnds7.rom  (BIOS ARM7 do Nintendo DS)

  GBA:
    - gba_bios.bin  (BIOS do Game Boy Advance)

===============================================================================
  OBTENÇÃO LEGAL
===============================================================================

Estes arquivos são protegidos por direitos autorais da Nintendo.
Para obtê-los legalmente, extraia-os do seu próprio console:

  - NDS: Use ferramentas como nds-bios-dump
  - GBA: Use ferramentas como gba-bios-dump

Não distribuímos arquivos de BIOS por questões legais.

===============================================================================
  CAMINHOS CONFIGURADOS
===============================================================================

js/systems/core-emulator.js (const WASM_PATHS):

  biosNDS:  assets/bios/biosnds.rom
  biosNDS9: assets/bios/biosnds9.rom
  biosNDS7: assets/bios/biosnds7.rom
  biosGBA:  assets/bios/gba_bios.bin

===============================================================================

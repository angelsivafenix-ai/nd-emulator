#!/bin/bash
===============================================================================
  Script de Extração de BIOS (Legal - do seu próprio console)
===============================================================================

AVISO: Estes scripts são para extrair BIOS do SEU PRÓPRIO console.
       Distribuir arquivos de BIOS é ilegal.

===============================================================================
  NDS - Extrair via PC (requer cartucho + adaptador)
===============================================================================

1. Instale ferramentas:
   sudo apt-get install nds-bios-dump  (ou compile do fonte)

2. Insira o cartucho NDS no adaptador

3. Execute:
   nds-bios-dump --bios9 biosnds9.rom
   nds-bios-dump --bios7 biosnds7.rom

4. Copie para o projeto:
   cp biosnds.rom biosnds9.rom biosnds7.rom \
     /caminho/do/projeto/app/src/main/assets/bios/

===============================================================================
  GBA - Extrair via emulador (mGBA no PC)
===============================================================================

1. Baixe o mGBA para PC:
   https://mgba-emu.github.io/

2. Vá em: Configurações → BIOS → Extrair BIOS do GBA

3. Salve como: gba_bios.bin

4. Copie para o projeto:
   cp gba_bios.bin \
     /caminho/do/projeto/app/src/main/assets/bios/

===============================================================================
  Arquivos esperados em assets/bios/:
    biosnds.rom   - BIOS ARM9 do Nintendo DS
    biosnds9.rom  - BIOS ARM9 alternativo
    biosnds7.rom  - BIOS ARM7 do Nintendo DS
    gba_bios.bin  - BIOS do Game Boy Advance

===============================================================================

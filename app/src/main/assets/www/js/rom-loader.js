/* =====================================================================
   NDS Emulator - RomLoader
   Lê arquivos de ROM, detecta o sistema (NDS/GBA/GBC) e extrai
   informações básicas do cabeçalho para exibição.
   ===================================================================== */

const RomLoader = (() => {
  'use strict';

  // Lê um arquivo File e retorna um objeto ROM
  RomLoader.read = function (file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const buffer = new Uint8Array(e.target.result);
        const rom = parseRom(file.name, buffer);
        resolve(rom);
      };
      reader.onerror = () => reject(new Error('Não foi possível ler o arquivo'));
      reader.readAsArrayBuffer(file);
    });
  };

  // Detecta tipo pela extensão e pelos magic bytes do cabeçalho
  function parseRom(name, buffer) {
    const ext = name.split('.').pop().toLowerCase();
    let type = null;
    let info = { name, size: buffer.size, region: '???', title: 'Desconhecido', code: '----' };

    // --- Nintendo DS ---
    // Magic bytes "SCDS" ou "SCCL" no offset 0x00 de alguns headers;
    // mais confiável: offset 0x0C geralmente contém "Nintendo" em ROMs comerciais
    if (ext === 'nds' || buffer.length > 0x150) {
      const titleBytes = buffer.slice(0x0C, 0x10);
      const title = decodeTitle(titleBytes);
      const codeBytes = buffer.slice(0x10, 0x14);
      const code = decodeTitle(codeBytes);
      if (title || code || ext === 'nds') {
        type = 'nds';
        info.title = title || 'NDS Game';
        info.code = code || '----';
        info.region = detectRegion(code);
        info.type = 'nds';
        return { name, buffer, type, info };
      }
    }

    // --- Game Boy Advance ---
    // Magic: offset 0x00C0 tem "Nintendo" (logo Nintendo) na maioria das ROMs GBA
    if (ext === 'gba' || buffer.length >= 0x100) {
      const nintendoLogo = buffer.slice(0xC0, 0xC0 + 12);
      const logoStr = decodeTitle(nintendoLogo);
      if (logoStr.includes('Nintendo') || ext === 'gba') {
        type = 'gba';
        const titleBytes = buffer.slice(0xA0, 0xA0 + 12);
        info.title = decodeTitle(titleBytes) || 'GBA Game';
        info.code = decodeTitle(buffer.slice(0xAC, 0xB0)) || '----';
        info.region = detectRegion(info.code);
        info.type = 'gba';
        return { name, buffer, type, info };
      }
    }

    // --- Game Boy Color / Game Boy ---
    // GBC: offset 0x143 = 0x80 (flag CGB) ou 0xC0; GB: 0x80 ou 0x00
    if (ext === 'gbc' || ext === 'gb' || buffer.length >= 0x150) {
      const cgbFlag = buffer[0x143] !== undefined ? buffer[0x143] : 0;
      const titleBytes = buffer.slice(0x134, 0x134 + 16);
      const title = decodeTitle(titleBytes).trim() || 'GB/GBC Game';
      type = (cgbFlag === 0x80 || cgbFlag === 0xC0 || ext === 'gbc') ? 'gbc' : 'gb';
      info.title = title;
      info.code = decodeTitle(buffer.slice(0x13E, 0x13E + 4)) || '----';
      info.region = detectRegion(info.code);
      info.type = type;
      info.isColor = cgbFlag === 0x80 || cgbFlag === 0xC0;
      return { name, buffer, type, info };
    }

    // Fallback por extensão
    if (ext === 'nds') type = 'nds';
    else if (ext === 'gba') type = 'gba';
    else if (ext === 'gbc' || ext === 'gb') type = 'gbc';

    if (!type) {
      throw new Error('Tipo de ROM não reconhecido. Use .nds, .gba, .gbc ou .gb');
    }

    info.type = type;
    return { name, buffer, type, info };
  }

  // Decodifica bytes para string ASCII (remove nulos)
  function decodeTitle(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) {
      const c = bytes[i];
      if (c === 0) break;
      if (c >= 32 && c < 127) s += String.fromCharCode(c);
    }
    return s.trim();
  }

  // Detecta região pelo código (ex: USA, EUR, JPN, etc.)
  function detectRegion(code) {
    if (!code) return '???';
    const c = code.toUpperCase();
    if (c.includes('USA') || c.includes('US')) return 'USA';
    if (c.includes('EUR') || c.includes('E')) return 'EUR';
    if (c.includes('JPN') || c.includes('J')) return 'JPN';
    if (c.includes('AUS')) return 'AUS';
    if (c.includes('BRA')) return 'BRA';
    return '???';
  }

  return RomLoader;
})();
/* =====================================================================
   NDS Emulator - RomLoader
   Lê arquivos de ROM, detecta o sistema (NDS/GBA/GBC) e extrai
   informações básicas do cabeçalho para exibição.
   ===================================================================== */

const RomLoader = {};

(() => {
  'use strict';

  // Detecta se o arquivo é um ZIP (magic bytes "PK")
  function isZipBuffer(buffer) {
    return buffer.length >= 4 &&
      buffer[0] === 0x50 && buffer[1] === 0x4B &&
      buffer[2] === 0x03 && buffer[3] === 0x04;
  }

  // Lê um arquivo File e retorna um objeto ROM ou lista de ROMs (se ZIP)
  RomLoader.read = function (file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        // try/catch: parseRom lança em formatos não suportados — sem isso o
        // throw morre dentro do onload e a Promise NUNCA settle (o loader
        // trava em "Carregando ROM..." em vez de mostrar o erro).
        try {
          const buffer = new Uint8Array(e.target.result);

          // Se for um ZIP, lista os ROMs dentro
          if (isZipBuffer(buffer)) {
            resolveZip(buffer, file.name).then(resolve).catch(reject);
            return;
          }

          const rom = parseRom(file.name, buffer);
          resolve(rom);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Não foi possível ler o arquivo'));
      reader.readAsArrayBuffer(file);
    });
  };

  // Extrai ROMs de um arquivo ZIP usando JSZip
  function resolveZip(buffer, zipName) {
    return new Promise((resolve, reject) => {
      if (typeof JSZip === 'undefined') {
        reject(new Error('Biblioteca JSZip não carregada'));
        return;
      }

      JSZip.loadAsync(buffer).then((zip) => {
        const romFiles = [];
        zip.forEach((relativePath, zipEntry) => {
          if (zipEntry.dir) return;
          const ext = relativePath.split('.').pop().toLowerCase();
          if (ext === 'nds' || ext === 'gba' || ext === 'gbc' || ext === 'gb' ||
              ext === 'sfc' || ext === 'smc' || ext === 'fig' || ext === 'swc' ||
              ext === 'n64' || ext === 'z64' || ext === 'v64') {
            romFiles.push({ name: relativePath, entry: zipEntry });
          }
        });

        if (romFiles.length === 0) {
          reject(new Error('Nenhuma ROM (.nds, .gba, .gbc, .gb, .sfc, .smc, .n64) encontrada no ZIP'));
          return;
        }

        if (romFiles.length === 1) {
          // Só uma ROM, extrai diretamente
          romFiles[0].entry.async('uint8array').then((data) => {
            const rom = parseRom(romFiles[0].name, data);
            rom.isFromZip = true;
            rom.zipName = zipName;
            resolve(rom);
          }).catch(reject);
        } else {
          // Múltiplas ROMs, retorna lista para o usuário escolher
          resolve({
            isZipList: true,
            zipName: zipName,
            roms: romFiles.map((r) => ({
              name: r.name,
              ext: r.name.split('.').pop().toUpperCase(),
              entry: r.entry
            }))
          });
        }
      }).catch((err) => reject(new Error('Erro ao abrir ZIP: ' + err.message)));
    });
  }

  // Extrai uma ROM específica de um ZIP já carregado
  RomLoader.extractFromZip = function (zipEntry) {
    return new Promise((resolve, reject) => {
      if (!zipEntry) {
        reject(new Error('Entrada do ZIP inválida'));
        return;
      }
      zipEntry.async('uint8array').then((data) => {
        const name = zipEntry.name;
        const rom = parseRom(name, data);
        rom.isFromZip = true;
        resolve(rom);
      }).catch(reject);
    });
  }

  // Detecta tipo pela extensão e pelos magic bytes do cabeçalho
  function parseRom(name, buffer) {
    const ext = name.split('.').pop().toLowerCase();
    let type = null;
    let info = { name, size: buffer.size, region: '???', title: 'Desconhecido', code: '----' };

    // --- Super Nintendo (SNES) ---
    // Detectado PRIMEIRO pelas extensões (o sniff por magic bytes do NDS
    // capturaria qualquer arquivo > 0x150 bytes, incluindo .smc/.sfc)
    if (ext === 'sfc' || ext === 'smc' || ext === 'fig' || ext === 'swc') {
      type = 'snes';
      info.title = name.replace(/\.[^/.]+$/, '');
      info.code = '----';
      info.region = '???';
      info.type = 'snes';
      return { name, buffer, type, info };
    }

    // --- Nintendo 64 ---
    if (ext === 'n64' || ext === 'z64' || ext === 'v64') {
      type = 'n64';
      info.title = name.replace(/\.[^/.]+$/, '');
      info.code = '----';
      info.region = '???';
      info.type = 'n64';
      return { name, buffer, type, info };
    }

    // --- Formatos NÃO suportados: falha clara em vez de o sniff de magic
    // bytes classificar errado (ex: .nes virava "GB" e o mGBA tentava
    // dar boot na imagem NES como se fosse lixo) ---
    const UNSUPPORTED_EXTS = {
      nes: 'Nintendo NES', fds: 'Famicom Disk System', unf: 'NES (Universal)',
      md: 'Mega Drive/Genesis', gen: 'Mega Drive/Genesis', sms: 'Master System',
      gg: 'Game Gear', cue: 'CD (Cue Sheet)', iso: 'CD/ISO', pbp: 'PSP',
    };
    if (UNSUPPORTED_EXTS[ext]) {
      throw new Error(
        ext.toUpperCase() + ' não é suportado (' + UNSUPPORTED_EXTS[ext] + ').\n\n' +
        'Suportado: NDS (.nds), GBA/GBC/GB (.gba/.gbc/.gb), SNES (.sfc/.smc/.fig/.swc) e N64 (.n64/.z64/.v64). ZIP também funciona.'
      );
    }

    // --- Extensões diretas (.nds/.gba/.gbc/.gb) ---
    // Antes de qualquer sniff por magic bytes: o sniff do NDS (bytes 0x0C-0x14)
    // podia capturar .gb/.gbc cujos bytes contivessem ASCII ali → ROM de Game Boy
    // classificado como NDS → rejeitada com rc=-3 pelo melonDS.
    if (ext === 'nds') {
      type = 'nds';
      info.title = decodeTitle(buffer.slice(0x0C, 0x10)) || 'NDS Game';
      info.code = decodeTitle(buffer.slice(0x10, 0x14)) || '----';
      info.region = detectRegion(info.code);
      info.type = 'nds';
      return { name, buffer, type, info };
    }
    if (ext === 'gba') {
      type = 'gba';
      info.title = decodeTitle(buffer.slice(0xA0, 0xAC)) || 'GBA Game';
      info.code = decodeTitle(buffer.slice(0xAC, 0xB0)) || '----';
      info.region = detectRegion(info.code);
      info.type = 'gba';
      return { name, buffer, type, info };
    }
    if (ext === 'gbc' || ext === 'gb') {
      const cgbFlag = buffer[0x143] !== undefined ? buffer[0x143] : 0;
      type = (cgbFlag === 0x80 || cgbFlag === 0xC0 || ext === 'gbc') ? 'gbc' : 'gb';
      info.title = decodeTitle(buffer.slice(0x134, 0x144)).trim() || 'GB/GBC Game';
      info.code = decodeTitle(buffer.slice(0x13E, 0x142)) || '----';
      info.region = detectRegion(info.code);
      info.type = type;
      info.isColor = cgbFlag === 0x80 || cgbFlag === 0xC0;
      return { name, buffer, type, info };
    }

    // --- Magic bytes (fallback só p/ arquivos sem extensão confiável) ---
    // --- Nintendo 64 (antes do NDS: o header do N64 casaria com o sniff NDS) ---
    // z64 (big-endian): 80 37 12 40 · v64/n64 (little-endian): 37 80 40 12
    if (buffer.length >= 4) {
      const m0 = buffer[0], m1 = buffer[1], m2 = buffer[2], m3 = buffer[3];
      if ((m0 === 0x80 && m1 === 0x37 && m2 === 0x12 && m3 === 0x40) ||
          (m0 === 0x37 && m1 === 0x80 && m2 === 0x40 && m3 === 0x12)) {
        type = 'n64';
        info.title = name.replace(/\.[^/.]+$/, '') || 'N64 Game';
        info.code = '----';
        info.region = '???';
        info.type = 'n64';
        return { name, buffer, type, info };
      }
    }

    // --- Nintendo DS ---
    if (buffer.length > 0x150) {
      const titleBytes = buffer.slice(0x0C, 0x10);
      const title = decodeTitle(titleBytes);
      const codeBytes = buffer.slice(0x10, 0x14);
      const code = decodeTitle(codeBytes);
      if (title || code) {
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
    if (buffer.length >= 0x100) {
      const nintendoLogo = buffer.slice(0xC0, 0xC0 + 12);
      const logoStr = decodeTitle(nintendoLogo);
      if (logoStr.includes('Nintendo')) {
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
    if (buffer.length >= 0x150) {
      const cgbFlag = buffer[0x143] !== undefined ? buffer[0x143] : 0;
      const titleBytes = buffer.slice(0x134, 0x134 + 16);
      const title = decodeTitle(titleBytes).trim() || 'GB/GBC Game';
      type = (cgbFlag === 0x80 || cgbFlag === 0xC0) ? 'gbc' : 'gb';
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
      throw new Error('Tipo de ROM não reconhecido. Use .nds, .gba, .gbc, .gb, .sfc ou .smc');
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
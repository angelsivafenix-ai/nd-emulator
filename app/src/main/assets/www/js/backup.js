/* =====================================================================
   NDS Emulator — Backup completo
   Exporta/importa um arquivo único (.json) com:
   - localStorage: cheats, configurações, travas de slot, histórico, último jogo
   - Saves da bateria NDS e N64 (IndexedDB 'ndsemu_saves')
   - SRAM da bateria GBA/SNES (OPFS mgba/ndsemu/sram.bin, snes9x/ndsemu/sram.bin)
   Save states NÃO vão no backup (são regeneráveis e grandes) — continuam
   no aparelho.
   O arquivo viaja em base64 pelo bridge Kotlin (exportSaveB64/importSave,
   os mesmos do save individual) e é gravado/lido via SAF.
   ===================================================================== */

const Backup = (() => {
  'use strict';

  const FORMAT = 'ndsemu-backup';
  const VERSION = 1;

  /* --- base64 <-> bytes --------------------------------------------- */
  const b64ToBytes = (b64) => {
    const bin = atob(b64);
    const b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return b;
  };
  const bytesToB64 = (bytes) => {
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(s);
  };
  const textToB64 = (str) => {
    const bytes = new TextEncoder().encode(str);
    return bytesToB64(bytes);
  };
  const b64ToText = (b64) => new TextDecoder().decode(b64ToBytes(b64));

  /* --- coleta -------------------------------------------------------- */
  async function collect() {
    const W = window.WasmIntegration;
    // 1) localStorage — todas as chaves 'nds_*' (cheats, settings, travas,
    //    recentes, último jogo, mapa de controle…)
    const ls = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('nds_')) ls[k] = localStorage.getItem(k);
      }
    } catch (e) { console.warn('backup: localStorage:', e); }

    // 2) Saves da bateria NDS (IndexedDB)
    let ndsSaves = {};
    try {
      if (W && W.dumpNdsSaves) {
        const dump = await W.dumpNdsSaves();
        for (const [k, v] of Object.entries(dump)) ndsSaves[k] = bytesToB64(v);
      }
    } catch (e) { console.warn('backup: saves NDS:', e); }

    // 3) SRAM da bateria GBA/SNES (OPFS)
    const sram = { gba: null, snes: null };
    try {
      if (W && W.readSramFile) {
        const g = await W.readSramFile('mgba/ndsemu');
        const s = await W.readSramFile('snes9x/ndsemu');
        if (g) sram.gba = bytesToB64(g);
        if (s) sram.snes = bytesToB64(s);
      }
    } catch (e) { console.warn('backup: SRAM:', e); }

    return {
      format: FORMAT,
      version: VERSION,
      app: 'NDS Emulator',
      createdAt: new Date().toISOString(),
      localStorage: ls,
      ndsSaves,
      sram,
    };
  }

  /* --- aplicação ------------------------------------------------------ */
  async function apply(data) {
    if (!data || data.format !== FORMAT) {
      throw new Error('arquivo não é um backup do NDS Emulator');
    }
    const W = window.WasmIntegration;
    // 1) localStorage
    let lsCount = 0;
    for (const [k, v] of Object.entries(data.localStorage || {})) {
      try { localStorage.setItem(k, v); lsCount++; } catch (e) { /* quota */ }
    }
    // 2) Saves NDS
    let ndsCount = 0;
    if (W && W.restoreNdsSaves && data.ndsSaves) {
      const bytes = {};
      for (const [k, b64] of Object.entries(data.ndsSaves)) bytes[k] = b64ToBytes(b64);
      await W.restoreNdsSaves(bytes);
      ndsCount = Object.keys(data.ndsSaves).length;
    }
    // 3) SRAM GBA/SNES
    let sramCount = 0;
    if (W && W.writeSramFile) {
      if (data.sram && data.sram.gba) {
        await W.writeSramFile('mgba/ndsemu', b64ToBytes(data.sram.gba));
        sramCount++;
      }
      if (data.sram && data.sram.snes) {
        await W.writeSramFile('snes9x/ndsemu', b64ToBytes(data.sram.snes));
        sramCount++;
      }
    }
    return { lsCount, ndsCount, sramCount };
  }

  /* --- UI (menu de configurações) ------------------------------------- */
  function showMenu() {
    if (!window.Menu || !Menu.renderSystemIcons) return;
    // Reaproveita o container de ícones do menu
    Menu.showBackupMenu();
  }

  return { collect, apply, showMenu };
})();

window.Backup = Backup;

/* --- callbacks do bridge Kotlin (exportSaveB64/importSave) ----------- */
window.BackupTools = {
  onExport: function (res) {
    if (res && res.ok) Core.toast('Backup exportado ✓');
    else Core.toast('Exportação falhou/cancelada' + (res && res.error ? ': ' + res.error : ''));
  },
  onImport: async function (res) {
    try {
      if (!res || !res.ok) { Core.toast('Importação cancelada'); return; }
      const text = new TextDecoder().decode(
        (function (b64) {
          const bin = atob(b64);
          const b = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
          return b;
        })(res.b64)
      );
      const data = JSON.parse(text);
      const r = await Backup.apply(data);
      Core.toast(`Backup restaurado ✓ (${r.lsCount} configs, ${r.ndsCount} saves NDS, ${r.sramCount} SRAM) — reinicie o jogo/app para aplicar tudo`);
    } catch (e) {
      Core.toast('Erro ao importar backup: ' + (e.message || e));
    }
  },
};

/* --- painel de backup (submenu de Configurações) ---------------------- */
Menu.showBackupMenu = function () {
  const $icons = document.getElementById('menu-icons');
  if (!$icons) return;
  $icons.innerHTML = '';
  const hasBridge = !!window.Android && !!window.Android.exportSaveB64;

  $icons.innerHTML = `
    <div style="grid-column: 1 / -1; text-align:center; padding: 10px 16px 4px; font-size: 14px; font-weight: bold; color: #333;">
      💾 Backup completo
    </div>
    <div style="grid-column: 1 / -1; text-align:center; font-size:9px; color:#666; padding:0 12px 8px;">
      Inclui: cheats, configurações, travas de slot, histórico e saves da
      bateria (NDS/GBA/SNES). Save states ficam no aparelho (não vão no backup).
    </div>
  `;

  const mkBtn = (label, emoji, fn, enabled) => {
    const b = document.createElement('div');
    b.className = 'menu-icon';
    b.style.gridColumn = '1 / -1';
    b.style.textAlign = 'center';
    b.style.padding = '14px';
    b.innerHTML = `<div style="font-size:12px; color:${enabled ? '#2196f3' : '#999'}; cursor:${enabled ? 'pointer' : 'default'};">${emoji} ${label}</div>`;
    if (enabled) b.addEventListener('click', fn);
    $icons.appendChild(b);
  };

  mkBtn('Exportar backup', '⬇️', async () => {
    try {
      Core.toast('Coletando dados…');
      const data = await Backup.collect();
      const json = JSON.stringify(data);
      const d = new Date();
      const stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
      Core.toast('Escolha onde salvar o backup…');
      window.Android.exportSaveB64(
        (function (bytes) {
          let s = '';
          const CH = 0x8000;
          for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
          return btoa(s);
        })(new TextEncoder().encode(json)),
        'ndsemu-backup-' + stamp + '.json',
        'window.BackupTools.onExport'
      );
    } catch (e) {
      Core.toast('Erro ao exportar: ' + (e.message || e));
    }
  }, hasBridge);

  mkBtn('Importar backup', '⬆️', () => {
    Core.toast('Escolha o arquivo de backup…');
    window.Android.importSave('window.BackupTools.onImport');
  }, hasBridge);

  const back = document.createElement('div');
  back.className = 'menu-icon';
  back.style.gridColumn = '1 / -1';
  back.style.textAlign = 'center';
  back.style.padding = '12px';
  back.innerHTML = '<div style="font-size:11px; color:#d00;">❌ Voltar</div>';
  back.addEventListener('click', () => {
    Menu.showSettingsMenu();
    Menu.focusFirst();
  });
  $icons.appendChild(back);
};
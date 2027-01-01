/* =====================================================================
   NDS Emulator - Menu do Sistema com lista de ROMs e capas
   ===================================================================== */

const Menu = {};

(() => {
  'use strict';

  const $icons = document.getElementById('menu-icons');
  const $clock = document.getElementById('menu-clock');
  const $date = document.getElementById('menu-date');

  const systemIcons = [
    { id: 'pictochat', label: 'menu.pictochat', emoji: '💬', action: () => alert('PictoChat (demo)') },
    { id: 'download',  label: 'menu.download', emoji: '📥', action: () => alert('Download Play (demo)') },
    { id: 'load',      label: 'menu.load', emoji: '📂', action: () => Core.openRomLoader() },
    { id: 'mygames',   label: 'menu.mygames', emoji: '📚', action: () => Menu.showMyGamesMenu() },
    { id: 'recent',    label: 'menu.recent', emoji: '🕒', action: () => Menu.showRecentRomsMenu() },
    { id: 'controller', label: 'menu.controller', emoji: '🎮', action: () => Menu.showControllerConfig() },
    { id: 'savestate', label: 'menu.savestate', emoji: '💾', action: () => Menu.showSaveStateMenu() },
    { id: 'cheats',    label: 'menu.cheats', emoji: '🎯', action: () => Menu.showCheatMenu() },
    { id: 'theme',     label: 'menu.theme', emoji: '🌙', action: () => Menu.toggleTheme() },
    { id: 'settings',  label: 'menu.settings', emoji: '⚙️', action: () => Menu.showSettingsMenu() },
    { id: 'filemgr',   label: 'menu.filemgr', emoji: '📁', action: () => Menu.showFileManager() },
    { id: 'core',      label: 'menu.core', emoji: '🔧', action: () => Menu.showCoreMenu() },
    { id: 'diag',      label: 'menu.diag', emoji: '🩺', action: () => Menu.showDiagnostics() },
    { id: 'layout',    label: 'Controles Touch', emoji: '🎮', action: () => Menu.showTouchLayoutMenu() },
    { id: 'testnds',   label: 'menu.testnds', emoji: '🧪', action: () => {
        document.getElementById('system-menu').classList.add('hidden');
        Core.toast('ROM de teste CC0: normalmappingds (rmn20)');
        Core.loadRomFromName('teste-nds.nds');
      } },
    { id: 'alarm',     label: 'menu.alarm', emoji: '⏰', action: () => alert('Alarme (demo)') },
    { id: 'user',      label: 'menu.user', emoji: '👤', action: () => alert('Perfil (demo)') },
  ];

  Menu.init = function () {
    // Inicializa i18n
    if (typeof I18N !== 'undefined') I18N.init();
    // Inicializa controles touch personalizáveis
    if (typeof TouchLayout !== 'undefined') TouchLayout.init();
    // Carrega mapa de controle salvo
    Menu.loadControllerMap();
    // Carrega favoritos
    Menu.favorites = [];
    Menu.loadFavorites();
    // Carrega cheats
    Core.loadCheats();
    // Carrega histórico de ROMs recentes
    Core.loadRecentRoms();
    // Carrega configurações
    Menu.loadSettings();
    Menu.currentRomList = [];
    // Relógio e data
    setInterval(() => {
      const now = new Date();
      if ($clock) $clock.textContent = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      if ($date) $date.textContent = now.toLocaleDateString('pt-BR');
    }, 1000);
  };

  // Renderiza ícones do sistema (firmware original)
  Menu.renderSystemIcons = function () {
    if (!$icons) return;
    $icons.innerHTML = '';

    // Jogo pausado (ESC): ícone "Continuar" primeiro
    // NB: Core é um const de topo (não fica em window) — usar typeof
    if (typeof Core !== 'undefined' && Core.pausedForMenu) {
      const cont = document.createElement('div');
      cont.className = 'menu-icon';
      cont.innerHTML = `
        <div class="icon-img" style="background: linear-gradient(135deg, #c8e6c9, #a5d6a7);">▶️</div>
        <div>Continuar</div>
      `;
      cont.addEventListener('click', () => Core.resumeFromMenu());
      $icons.appendChild(cont);

      // 💾 Saves: exportar/importar o battery save (backup SAF)
      const sv = document.createElement('div');
      sv.className = 'menu-icon';
      sv.innerHTML = `
        <div class="icon-img" style="background: linear-gradient(135deg, #ffe0b2, #ffcc80);">💾</div>
        <div>Saves</div>
      `;
      sv.addEventListener('click', () => Menu.showSaveToolsMenu());
      $icons.appendChild(sv);

      // 🚪 Sair do jogo (volta ao menu principal)
      const ex = document.createElement('div');
      ex.className = 'menu-icon';
      ex.innerHTML = `
        <div class="icon-img" style="background: linear-gradient(135deg, #ffcdd2, #ef9a9a);">🚪</div>
        <div>Sair</div>
      `;
      ex.addEventListener('click', () => Core.returnToMenu());
      $icons.appendChild(ex);
    }

    // "▶ Último jogo": a ROM que rodou por último (quando não há jogo pausado)
    if (!(typeof Core !== 'undefined' && Core.pausedForMenu)) {
      let last = null;
      try { last = JSON.parse(localStorage.getItem('nds_last_rom') || 'null'); } catch (e) { /* ignore */ }
      if (last && last.name) {
        const item = document.createElement('div');
        item.className = 'menu-icon';
        const shortName = last.name.length > 18 ? last.name.slice(0, 17) + '…' : last.name;
        const safeName = shortName.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        item.innerHTML = `
          <div class="icon-img" style="background: linear-gradient(135deg, #bbdefb, #90caf9);">▶️</div>
          <div style="max-width:96px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${safeName}</div>
        `;
        item.addEventListener('click', () => {
          // Lista da pasta "Meus Jogos" (cache local ou bridge, se disponível)
          let roms = (window.MyGames && Array.isArray(window.MyGames.roms) && window.MyGames.roms.length)
            ? window.MyGames.roms : null;
          if (!roms && window.Android && window.Android.romsJson) {
            try {
              roms = JSON.parse(window.Android.romsJson());
              if (window.MyGames && Array.isArray(roms)) window.MyGames.roms = roms;
            } catch (e) { roms = null; }
          }
          if (roms && roms.length) {
            const idx = roms.findIndex((r) => r.name === last.name);
            if (idx >= 0) {
              document.getElementById('system-menu').classList.add('hidden');
              Core.loadRomFromFolder(idx).catch((err) => {
                alert('Erro ao carregar: ' + (err.message || err));
                document.getElementById('system-menu').classList.remove('hidden');
              });
              return;
            }
          }
          Core.toast('Jogo não está na pasta Meus Jogos — selecione o arquivo');
          Core.openRomLoader();
        });
        $icons.appendChild(item);
      }
    }

    systemIcons.forEach((icon) => {
      const el = document.createElement('div');
      el.className = 'menu-icon';
      el.dataset.id = icon.id;
      const label = (typeof I18N !== 'undefined' && icon.label.includes('.')) ? I18N.t(icon.label) : icon.label;
      el.innerHTML = `
        <div class="icon-img" style="background: linear-gradient(135deg, #eee, #ddd);">${icon.emoji}</div>
        <div>${label}</div>
      `;
      el.addEventListener('click', () => {
        document.querySelectorAll('.menu-icon').forEach((i) => i.classList.remove('active'));
        el.classList.add('active');
        icon.action();
      });
      $icons.appendChild(el);
    });
  };

  // Renderiza lista de ROMs com capas (tela principal de jogos)
  Menu.renderRomList = function (roms) {
    if (!$icons) return;
    Menu.currentRomList = roms || [];
    $icons.innerHTML = '';

    if (!Menu.currentRomList.length) {
      $icons.innerHTML = `
        <div style="grid-column: 1 / -1; text-align:center; color:#666; font-size:14px;">
          Nenhum jogo encontrado. Adicione ROMs (.nds, .gba, .gbc, .gb) na pasta roms/
        </div>
      `;
      return;
    }

    Menu.currentRomList.forEach((rom) => {
      const ext = rom.name.split('.').pop().toLowerCase();
      const cover = `assets/covers/${rom.name.replace(/\.[^/.]+$/, '')}.png`;
      const systemLabel = ext === 'nds' ? 'NDS' : ext === 'gba' ? 'GBA' : ext === 'gbc' || ext === 'gb' ? 'GB/GBC' :
        ext === 'sfc' || ext === 'smc' || ext === 'fig' || ext === 'swc' ? 'SNES' : '???';
      const isFav = Menu.favorites.includes(rom.name);
      const star = isFav ? '★' : '☆';

      const el = document.createElement('div');
      el.className = 'rom-card';
      el.innerHTML = `
        <div class="rom-cover" style="background-image:url('${cover}'), linear-gradient(180deg,#222,#111);"></div>
        <div class="rom-info">
          <div class="rom-header">
            <div class="rom-name">${rom.name}</div>
            <div class="rom-star" data-rom="${rom.name}" style="cursor:pointer;">${star}</div>
          </div>
          <div class="rom-system">${systemLabel}</div>
        </div>
      `;

      el.addEventListener('click', (e) => {
        if (e.target.classList.contains('rom-star')) return;
        Core.loadRomFromName(rom.name);
      });

      el.querySelector('.rom-star').addEventListener('click', (e) => {
        e.stopPropagation();
        Menu.toggleFavorite(rom.name);
      });

      $icons.appendChild(el);
    });
  };

  // ===== Configuração de Controle Bluetooth =====
  Menu.controllerMap = {
    'ArrowUp': 'ArrowUp',
    'ArrowDown': 'ArrowDown',
    'ArrowLeft': 'ArrowLeft',
    'ArrowRight': 'ArrowRight',
    'Enter': 'Enter',
    'z': 'z',
    'x': 'x',
    's': 's',
    'a': 'a',
    'l': 'l',
    'r': 'r',
    'Shift': 'Shift'
  };

  Menu.loadControllerMap = function () {
    try {
      const saved = localStorage.getItem('nds_controller_map');
      if (saved) {
        Menu.controllerMap = JSON.parse(saved);
      }
    } catch (e) {
      console.log('Não foi carregar mapa de controle:', e);
    }
  };

  Menu.loadFavorites = function () {
    try {
      const saved = localStorage.getItem('nds_favorites');
      if (saved) {
        Menu.favorites = JSON.parse(saved);
      }
    } catch (e) {
      Menu.favorites = [];
    }
  };

  Menu.saveFavorites = function () {
    try {
      localStorage.setItem('nds_favorites', JSON.stringify(Menu.favorites));
    } catch (e) {
      console.log('Não foi salvar favoritos:', e);
    }
  };

  Menu.toggleFavorite = function (romName) {
    const idx = Menu.favorites.indexOf(romName);
    if (idx >= 0) {
      Menu.favorites.splice(idx, 1);
    } else {
      Menu.favorites.push(romName);
    }
    Menu.saveFavorites();
    Menu.renderRomList(Menu.currentRomList);
  };

  Menu.saveControllerMap = function () {
    try {
      localStorage.setItem('nds_controller_map', JSON.stringify(Menu.controllerMap));
    } catch (e) {
      console.log('Não foi salvar mapa de controle:', e);
    }
  };

  // Listener de remapeamento compartilhado (evita acumular um por render)
  let _ctrlKeyListener = null;

  Menu.showControllerConfig = function () {
    if (!$icons) return;
    $icons.innerHTML = '';

    // Remove listener de remapeamento de uma renderização anterior
    if (_ctrlKeyListener) {
      window.removeEventListener('keydown', _ctrlKeyListener);
      _ctrlKeyListener = null;
    }

    // Título
    $icons.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 10px 16px; font-size: 14px; font-weight: bold; color: #333;">
        🎮 Controle Bluetooth
      </div>
      <div style="grid-column: 1 / -1; text-align:center; font-size:10px; color:#666; padding:0 16px 8px;">
        Gamepads Bluetooth padrão funcionam automaticamente (empareie nas configurações do Android primeiro).
        Para personalizar: toque em um item abaixo e pressione o botão do controle.
      </div>
    `;

    const mappings = [
      { gamepad: 'D-Pad Cima',   jsKey: 'ArrowUp',   emoji: '⬆️' },
      { gamepad: 'D-Pad Baixo',  jsKey: 'ArrowDown', emoji: '⬇️' },
      { gamepad: 'D-Pad Esquerda', jsKey: 'ArrowLeft', emoji: '⬅️' },
      { gamepad: 'D-Pad Direita',  jsKey: 'ArrowRight', emoji: '➡️' },
      { gamepad: 'Botão A',      jsKey: 'z',         emoji: '🔴' },
      { gamepad: 'Botão B',      jsKey: 'x',         emoji: '🔵' },
      { gamepad: 'Botão X',      jsKey: 's',         emoji: '🟢' },
      { gamepad: 'Botão Y',      jsKey: 'a',         emoji: '🟡' },
      { gamepad: 'L',            jsKey: 'l',         emoji: '🎯' },
      { gamepad: 'R',            jsKey: 'r',         emoji: '🎯' },
      { gamepad: 'START',        jsKey: 'Enter',     emoji: '▶️' },
      { gamepad: 'SELECT',       jsKey: 'Shift',     emoji: '⏹️' },
    ];

    let editingKey = null;

    mappings.forEach((m) => {
      const el = document.createElement('div');
      el.className = 'menu-icon config-item';
      el.style.width = '160px';
      el.style.height = '72px';
      el.style.flexDirection = 'row';
      el.style.justifyContent = 'space-between';
      el.style.padding = '8px';

      const currentJsKey = Menu.controllerMap[m.jsKey] || m.jsKey;

      el.innerHTML = `
        <div style="display:flex; align-items:center; gap:8px; flex:1;">
          <span style="font-size:20px;">${m.emoji}</span>
          <span style="font-size:11px; color:#333;">${m.gamepad}</span>
        </div>
        <div style="font-size:10px; font-weight:bold; color:#0078d7; background:#f0f0f0; padding:4px 8px; border-radius:4px; border:1px solid #ccc;" data-jskey="${m.jsKey}">
          ${currentJsKey.toUpperCase()}
        </div>
      `;

      el.addEventListener('click', (e) => {
        const btn = e.currentTarget.querySelector('[data-jskey]');
        if (!btn) return;
        const jsKey = btn.dataset.jskey;
        editingKey = jsKey;
        btn.textContent = 'Pressione tecla...';
        btn.style.background = '#fff3cd';
        btn.style.color = '#856404';
      });

      $icons.appendChild(el);
    });

    // Botão voltar
    const back = document.createElement('div');
    back.className = 'menu-icon';
    back.style.gridColumn = '1 / -1';
    back.style.textAlign = 'center';
    back.style.padding = '12px';
    back.innerHTML = '<div style="font-size:11px; color:#d00;">❌ Voltar</div>';
    back.addEventListener('click', () => {
      if (_ctrlKeyListener) {
        window.removeEventListener('keydown', _ctrlKeyListener);
        _ctrlKeyListener = null;
      }
      Menu.renderSystemIcons();
    });
    $icons.appendChild(back);

    // Escutar tecla pressionada para mapear (listener único de módulo)
    const keyListener = (e) => {
      if (!editingKey) return;
      e.preventDefault();
      const newKey = e.key;
      Menu.controllerMap[editingKey] = newKey;
      Menu.saveControllerMap();
      editingKey = null;
      window.removeEventListener('keydown', keyListener);
      _ctrlKeyListener = null;
      Menu.showControllerConfig(); // recarrega tela
    };
    _ctrlKeyListener = keyListener;
    window.addEventListener('keydown', keyListener);

    // Aplicar mapeamento global para o Core (wrapper instalado uma única vez)
    if (!Core._isKeyWrapped) {
      const originalIsKey = Core.isKey;
      Core.isKey = function (key) {
        // Verifica se a tecla pressionada está mapeada para alguma tecla do emulador
        for (const [emulatorKey, mappedKey] of Object.entries(Menu.controllerMap)) {
          if (mappedKey === key) {
            return originalIsKey.call(Core, emulatorKey);
          }
        }
        return originalIsKey.call(Core, key);
      };
      Core._isKeyWrapped = true;
    }
  };

  // ===== Save States UI =====
  // Com o núcleo real ativo (WASM), lista/salva/carrega estados de verdade.
  // No modo demo, usa os metadados do localStorage.
  Menu.showSaveStateMenu = async function () {
    if (!$icons) return;
    $icons.innerHTML = '';

    const wasmActive = !!(window.WasmIntegration && WasmIntegration.isActive());
    const gameRunning = wasmActive; // núcleo ativo = jogo carregado

    // Título
    $icons.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 16px; font-size: 14px; font-weight: bold; color: #333;">
        Save States ${wasmActive ? '(reais)' : '(demo)'}
      </div>
    `;

    // Coleta infos dos slots
    let infos = [];
    if (wasmActive) {
      try { infos = await WasmIntegration.listStates(); } catch { infos = []; }
    } else {
      for (let slot = 1; slot <= Core.getSaveSlots(); slot++) {
        const info = Core.getSaveInfo(slot);
        if (info) infos.push({ slot, ...info });
      }
    }

    for (let slot = 1; slot <= Core.getSaveSlots(); slot++) {
      const info = infos.find((i) => i.slot === slot);
      const el = document.createElement('div');
      el.className = 'menu-icon save-slot';
      el.style.width = '160px';
      el.style.height = info && info.thumb ? '132px' : '100px';
      el.style.flexDirection = 'column';
      el.style.justifyContent = 'center';
      el.style.padding = '8px';

      const btnStyle = (bg) => `flex:1; font-size:9px; padding:4px; background:${bg}; color:white; border:none; border-radius:3px; cursor:pointer;`;
      let detail = '';
      if (info) {
        const date = new Date(info.timestamp).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        const size = info.size ? ` • ${(info.size / 1024).toFixed(0)} KB` : '';
        detail = `
          ${info.thumb ? `<img src="${info.thumb}" alt="" style="width:100%; height:52px; object-fit:contain; background:#000; border-radius:3px; margin-bottom:4px; image-rendering:pixelated;">` : ''}
          <div style="font-size: 10px; color: #333; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${info.romName || '?'}</div>
          <div style="font-size: 9px; color: #666; margin-top: 2px;">${date}${size}</div>
        `;
      } else {
        detail = `<div style="font-size: 10px; color: #999;">Vazio</div>`;
      }

      let buttons = '';
      if (gameRunning) {
        buttons = `
          <button data-act="save" data-slot="${slot}" style="${btnStyle('#2196f3')}">Salvar</button>
          <button data-act="load" data-slot="${slot}" style="${btnStyle('#4caf50')}">Carregar</button>
          ${info ? `<button data-act="del" data-slot="${slot}" style="${btnStyle('#f44336')}">Excluir</button>` : ''}
          ${info && wasmActive ? `<button data-act="lock" data-slot="${slot}" title="${info.locked ? 'Desbloquear slot' : 'Bloquear slot'}" style="flex:0 0 34px; font-size:12px; padding:4px; background:${info.locked ? '#ff9800' : '#607d8b'}; color:white; border:none; border-radius:3px; cursor:pointer;">${info.locked ? '🔓' : '🔒'}</button>` : ''}
        `;
      } else if (info) {
        buttons = `
          <button data-act="load" data-slot="${slot}" style="${btnStyle('#4caf50')}">Carregar</button>
          <button data-act="del" data-slot="${slot}" style="${btnStyle('#f44336')}">Excluir</button>
        `;
      } else {
        buttons = `<button data-act="save" data-slot="${slot}" style="${btnStyle('#9e9e9e')}; opacity:0.5">Salvar</button>`;
      }

      el.innerHTML = `
        <div style="font-size: 12px; font-weight: bold; color: #0078d7; margin-bottom: 4px;">Slot ${slot}</div>
        ${detail}
        <div style="display:flex; gap: 4px; margin-top: 6px;">${buttons}</div>
      `;

      $icons.appendChild(el);
    }

    if (!gameRunning) {
      const hint = document.createElement('div');
      hint.style.cssText = 'grid-column: 1 / -1; text-align:center; font-size:10px; color:#888; padding:4px;';
      hint.textContent = 'Carregue um jogo para salvar estados';
      $icons.appendChild(hint);
    }

    // Botão voltar
    const back = document.createElement('div');
    back.className = 'menu-icon';
    back.style.gridColumn = '1 / -1';
    back.style.textAlign = 'center';
    back.style.padding = '12px';
    back.innerHTML = '<div style="font-size:11px; color:#d00;">❌ Voltar</div>';
    back.addEventListener('click', () => {
      Menu.renderSystemIcons();
    });
    $icons.appendChild(back);

    // Event listeners
    $icons.querySelectorAll('[data-act="save"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        const ok = await Core.saveState(parseInt(btn.dataset.slot));
        btn.disabled = false;
        if (ok) Menu.showSaveStateMenu();
      });
    });
    $icons.querySelectorAll('[data-act="load"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        const ok = await Core.loadState(parseInt(btn.dataset.slot));
        btn.disabled = false;
        if (ok) Core.resumeFromMenu(); // fecha o menu e retoma o jogo
      });
    });
    $icons.querySelectorAll('[data-act="del"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const slot = parseInt(btn.dataset.slot);
        if (wasmActive) {
          try {
            await WasmIntegration.deleteState(slot);
          } catch (e) {
            Core.toast(e.message || e);
            return;
          }
        } else {
          Core.clearState(slot);
        }
        Menu.showSaveStateMenu();
      });
    });
    $icons.querySelectorAll('[data-act="lock"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = parseInt(btn.dataset.slot);
        try {
          const locked = WasmIntegration.toggleStateLock(slot);
          Core.toast(locked ? 'Slot ' + slot + ' bloqueado 🔒' : 'Slot ' + slot + ' desbloqueado 🔓');
          Menu.showSaveStateMenu();
        } catch (e) {
          Core.toast('Erro: ' + (e.message || e));
        }
      });
    });
  };

  // ===== Exportar/importar save da bateria (SAF) =====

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

  // Callbacks do bridge Kotlin (exportSaveB64/importSave)
  window.SaveTools = {
    onExport: function (res) {
      if (res && res.ok) Core.toast('Backup do save exportado ✓');
      else Core.toast('Exportação falhou/cancelada' + (res && res.error ? ': ' + res.error : ''));
    },
    onImport: async function (res) {
      try {
        if (!res || !res.ok) { Core.toast('Importação cancelada'); return; }
        const bytes = b64ToBytes(res.b64);
        const r = await WasmIntegration.importBatterySave(bytes);
        if (r === 'live') Core.toast('Save importado e aplicado na hora ✓');
        else if (r === 'restart') Core.toast('Save importado — reinicie o jogo para aplicar');
        else Core.toast('Save importado — recarregue o jogo para aplicar');
      } catch (e) {
        Core.toast('Erro ao importar: ' + (e.message || e));
      }
    },
  };

  Menu.showSaveToolsMenu = function () {
    if (!$icons) return;
    $icons.innerHTML = '';
    const active = !!(window.WasmIntegration && WasmIntegration.isActive && WasmIntegration.isActive());
    const hasBridge = !!window.Android;
    $icons.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 10px 16px 4px; font-size: 14px; font-weight: bold; color: #333;">
        💾 Saves da bateria
      </div>
      <div style="grid-column: 1 / -1; text-align:center; font-size:9px; color:#666; padding:0 12px 8px;">
        ${active
          ? 'Backup do progresso salvo DENTRO do jogo (battery save).<br>GBA/SNES: o arquivo é persistido a cada ~15s de jogo.'
          : 'Carregue um jogo primeiro (pause com ⏸ MENU durante o jogo).'}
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
    mkBtn('Exportar save (backup)', '⬇️', async () => {
      try {
        const bytes = await WasmIntegration.getBatterySave();
        if (!bytes || !bytes.length) {
          Core.toast('Nenhum save encontrado — salve dentro do jogo primeiro');
          return;
        }
        const rom = WasmIntegration.currentRom();
        const name = (rom ? String(rom.name).replace(/\.[^.]+$/, '') : 'save') + '.sav';
        Core.toast('Escolha onde salvar o backup…');
        window.Android.exportSaveB64(bytesToB64(bytes), name, 'window.SaveTools.onExport');
      } catch (e) {
        Core.toast('Erro: ' + (e.message || e));
      }
    }, active && hasBridge);
    mkBtn('Importar save (backup)', '⬆️', () => {
      Core.toast('Escolha o arquivo de backup…');
      window.Android.importSave('window.SaveTools.onImport');
    }, active && hasBridge);

    const back = document.createElement('div');
    back.className = 'menu-icon';
    back.style.gridColumn = '1 / -1';
    back.style.textAlign = 'center';
    back.style.padding = '12px';
    back.innerHTML = '<div style="font-size:11px; color:#d00;">❌ Voltar</div>';
    back.addEventListener('click', () => {
      Menu.renderSystemIcons();
      Menu.focusFirst();
    });
    $icons.appendChild(back);
  };

  // ===== Cheats Menu =====

  /** Rótulo + formato de código do sistema ativo (ou genérico sem jogo). */
  // Toggle do menu de cheats: false = só do jogo/sistema atual; true = todos
  let cheatShowAll = false;

  const cheatSystemInfo = () => {
    const sys = (window.WasmIntegration && WasmIntegration.system && WasmIntegration.system()) || null;
    if (sys === 'nds') return { label: '(NDS)', type: 'Action Replay', hint: 'Palavras hex de 8 dígitos (quantidade par), ex: 02000100 12345678', placeholder: '02000100 12345678' };
    if (sys === 'gba') return { label: '(GBA)', type: 'GameShark', hint: 'GameShark/VBA — ex: 0202641E 0047  ou  7E0000:09 (VBA)', placeholder: '0202641E 0047' };
    if (sys === 'snes') return { label: '(SNES)', type: 'Snes9x', hint: 'Endereço=valor em hex, vários com + — ex: 7e0000=09+7e0001=f0', placeholder: '7e0000=09' };
    return { label: '', type: 'Action Replay', hint: 'NDS: 02000100 12345678 · GBA: 0202641E 0047 · SNES: 7e0000=09 (carregue o jogo para gravar o sistema certo)', placeholder: '02000100 12345678' };
  };

  Menu.showCheatMenu = function () {
    if (!$icons) return;
    $icons.innerHTML = '';

    const sysInfo = cheatSystemInfo();

    // Título
    $icons.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 10px 16px 4px; font-size: 14px; font-weight: bold; color: #333;">
        🎯 Cheats / Códigos ${sysInfo.label}
      </div>
      <div style="grid-column: 1 / -1; text-align:center; font-size:9px; color:#666; padding:0 12px 8px;">
        Cheats reais: <b>NDS</b> (Action Replay) · <b>GBA</b> (GameShark/VBA) · <b>SNES</b> (endereço=valor).<br>
        Cada cheat vale para o sistema em que foi criado.
      </div>
    `;

    // Filtragem por jogo: com um jogo carregado, mostra só os cheats do
    // sistema atual (ou sem marcação) e os marcados para a ROM atual.
    // "Ver todos" alterna a lista completa.
    const W = window.WasmIntegration;
    const sys = (W && W.system && W.system()) || null;
    const curRom = (W && W.currentRom && W.currentRom()) || null;
    const all = Core.getCheats();
    const cheats = (cheatShowAll || !sys) ? all : all.filter((c) => {
      if (c.system && c.system !== 'any' && c.system !== sys) return false;
      if (c.rom && curRom && c.rom !== curRom.name) return false;
      return true;
    });

    // Linha de ações: exportar/importar/copiar + toggle "ver todos"
    const actions = document.createElement('div');
    actions.style.cssText = 'grid-column: 1 / -1; display:flex; gap:6px; justify-content:center; padding:0 8px 8px; flex-wrap:wrap;';
    const mkAct = (label, fn) => {
      const b = document.createElement('div');
      b.style.cssText = 'font-size:9px; color:#2196f3; border:1px solid #90caf9; border-radius:10px; padding:4px 10px; cursor:pointer; background:#fff;';
      b.textContent = label;
      b.addEventListener('click', fn);
      actions.appendChild(b);
    };
    mkAct('⬇️ Exportar', () => Menu.exportCheats());
    mkAct('⬆️ Importar', () => { Core.toast('Escolha o arquivo de cheats…'); window.Android.importSave('window.CheatTools.onImport'); });
    mkAct('📋 Copiar', () => Menu.copyCheats());
    if (sys && all.length !== cheats.length) {
      mkAct(cheatShowAll ? '🔍 Só do jogo atual' : `📋 Ver todos (${all.length})`, () => { cheatShowAll = !cheatShowAll; Menu.showCheatMenu(); });
    }
    $icons.appendChild(actions);

    if (!all.length) {
      $icons.innerHTML += `
        <div style="grid-column: 1 / -1; text-align:center; color:#666; font-size:12px; padding: 20px;">
          Nenhum codigo cadastrado<br>
          Toque em "Adicionar" para criar um novo cheat
        </div>
      `;
    } else if (!cheats.length) {
      $icons.innerHTML += `
        <div style="grid-column: 1 / -1; text-align:center; color:#666; font-size:12px; padding: 20px;">
          Nenhum cheat para este jogo/sistema<br>
          (há ${all.length} cadastrados — use "Ver todos")
        </div>
      `;
    } else {
      cheats.forEach((cheat) => {
        const el = document.createElement('div');
        el.className = 'menu-icon cheat-item';
        el.style.width = '160px';
        el.style.height = '100px';
        el.style.flexDirection = 'column';
        el.style.justifyContent = 'center';
        el.style.padding = '8px';
        el.style.background = cheat.enabled ? '#e8f5e9' : '#fff';

        const statusColor = cheat.enabled ? '#4caf50' : '#9e9e9e';
        const statusText = cheat.enabled ? 'ATIVO' : 'INATIVO';

        el.innerHTML = `
          <div style="font-size: 11px; font-weight: bold; color: #333; margin-bottom: 2px;">${cheat.name}${cheat.system && cheat.system !== 'any' ? ` <span style="font-size:8px;color:#1976d2;">[${String(cheat.system).toUpperCase()}]</span>` : ''}${cheat.rom ? ` <span style="font-size:8px;color:#7b1fa2;" title="${String(cheat.rom).replace(/"/g, '&quot;')}">🎮${String(cheat.rom).replace(/</g, '&lt;').slice(0, 14)}</span>` : ''}</div>
          <div style="font-size: 9px; color: #666; font-family: monospace; margin-bottom: 4px;">${cheat.code}</div>
          <div style="font-size: 8px; color: ${statusColor}; font-weight: bold; margin-bottom: 6px;">${statusText}</div>
          <div style="display:flex; gap: 4px;">
            <button class="cheat-toggle" data-id="${cheat.id}" style="flex:1; font-size:8px; padding:3px; background:${cheat.enabled ? '#f44336' : '#4caf50'}; color:white; border:none; border-radius:3px; cursor:pointer;">${cheat.enabled ? 'Desativar' : 'Ativar'}</button>
            <button class="cheat-del" data-id="${cheat.id}" style="flex:1; font-size:8px; padding:3px; background:#ff9800; color:white; border:none; border-radius:3px; cursor:pointer;">Excluir</button>
          </div>
        `;

        $icons.appendChild(el);
      });
    }

    // Botão adicionar
    const addBtn = document.createElement('div');
    addBtn.className = 'menu-icon';
    addBtn.style.gridColumn = '1 / -1';
    addBtn.style.textAlign = 'center';
    addBtn.style.padding = '12px';
    addBtn.innerHTML = '<div style="font-size:11px; color:#2196f3; cursor:pointer;">➕ Adicionar Novo Cheat</div>';
    addBtn.addEventListener('click', () => {
      Menu.addCheatDialog();
    });
    $icons.appendChild(addBtn);

    // Botão voltar
    const back = document.createElement('div');
    back.className = 'menu-icon';
    back.style.gridColumn = '1 / -1';
    back.style.textAlign = 'center';
    back.style.padding = '12px';
    back.innerHTML = '<div style="font-size:11px; color:#d00;">❌ Voltar</div>';
    back.addEventListener('click', () => {
      Menu.renderSystemIcons();
    });
    $icons.appendChild(back);

    // Event listeners
    setTimeout(() => {
      document.querySelectorAll('.cheat-toggle').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          const id = parseInt(btn.dataset.id);
          const enabled = Core.toggleCheat(id);
          Core.syncCheats(); // aplica ao núcleo real (NDS)
          Menu.showCheatMenu(); // recarrega
        });
      });
      document.querySelectorAll('.cheat-del').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          const id = parseInt(btn.dataset.id);
          Core.removeCheat(id);
          Core.syncCheats();
          Menu.showCheatMenu(); // recarrega
        });
      });
    }, 50);
  };

  // ===== Cheats: exportar / copiar / importar =====

  /** Texto legível da lista (um cheat por linha) — p/ copiar/compartilhar. */
  const cheatsToText = () => {
    const lines = ['# Cheats do NDS Emulator (nome | sistema | jogo | código)'];
    for (const c of Core.getCheats()) {
      lines.push(`${c.name} | ${c.system || 'any'}${c.rom ? ' | ' + c.rom : ''} | ${c.code}${c.enabled ? ' (ativo)' : ''}`);
    }
    return lines.join('\n');
  };

  Menu.copyCheats = function () {
    const text = cheatsToText();
    if (window.Android && window.Android.copyText) {
      window.Android.copyText(text);
      Core.toast('Lista de cheats copiada ✓');
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => Core.toast('Lista de cheats copiada ✓'),
        () => Core.toast('Não foi possível copiar')
      );
    } else {
      Core.toast('Não foi possível copiar');
    }
  };

  Menu.exportCheats = function () {
    if (!window.Android || !window.Android.exportSaveB64) {
      Core.toast('Exportar requer o app nativo (use 📋 Copiar)');
      return;
    }
    try {
      const json = JSON.stringify(Core.getCheats(), null, 1);
      Core.toast('Escolha onde salvar a lista de cheats…');
      window.Android.exportSaveB64(bytesToB64(new TextEncoder().encode(json)), 'cheats.ndsemu.json', 'window.CheatTools.onExport');
    } catch (e) {
      Core.toast('Erro ao exportar: ' + (e.message || e));
    }
  };

  window.CheatTools = {
    onExport: function (res) {
      if (res && res.ok) Core.toast('Cheats exportados ✓');
      else Core.toast('Exportação falhou/cancelada' + (res && res.error ? ': ' + res.error : ''));
    },
    onImport: async function (res) {
      try {
        if (!res || !res.ok) { Core.toast('Importação cancelada'); return; }
        const list = JSON.parse(new TextDecoder().decode(b64ToBytes(res.b64)));
        if (!Array.isArray(list)) throw new Error('formato inválido');
        // Merge: adiciona os que não existem (mesmo nome+código), sem
        // duplicar nem mexer nos já cadastrados.
        const have = new Set(Core.getCheats().map((c) => c.name + '|' + c.code));
        let added = 0;
        for (const c of list) {
          if (!c || typeof c.code !== 'string' || !c.code) continue;
          const key = (c.name || 'Cheat') + '|' + c.code;
          if (have.has(key)) continue;
          have.add(key);
          Core.cheats.push({
            id: Date.now() + added,
            name: c.name || 'Cheat sem nome',
            code: c.code,
            description: c.description || '',
            type: c.type || 'Action Replay',
            system: c.system || null,
            rom: c.rom || null,
            enabled: false, // importado vem desativado (segurança)
            created: Date.now(),
          });
          added++;
        }
        Core.saveCheats();
        Core.toast(added ? `${added} cheat(s) importado(s) ✓` : 'Nenhum cheat novo (todos já existiam)');
        Menu.showCheatMenu();
      } catch (e) {
        Core.toast('Erro ao importar: ' + (e.message || e));
      }
    },
  };

  // Formulário HTML de novo cheat (prompt() nativo não funciona no WebView
  // sem onJsPrompt — e o fluxo de 4 prompts sequenciais era péssimo anyway)
  Menu.addCheatDialog = function () {
    Menu.showCheatForm();
  };

  Menu.showCheatForm = function () {
    const sysInfo = cheatSystemInfo();
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:400;display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
      <div style="background:#e0e0e0;color:#222;padding:16px;border-radius:8px;width:min(440px,92%);font-family:'Courier New',monospace;max-height:88vh;overflow-y:auto;">
        <h3 style="margin:0 0 12px;color:#d00;font-size:15px;">➕ Novo Cheat ${sysInfo.label}</h3>
        <label style="display:block;font-size:11px;margin-bottom:2px;">Nome</label>
        <input id="cheat-f-name" type="text" placeholder="Vida Infinita" autocomplete="off"
          style="width:100%;box-sizing:border-box;padding:7px;margin-bottom:10px;font-family:inherit;border:1px solid #999;border-radius:4px;">
        <label style="display:block;font-size:11px;margin-bottom:2px;">Código ${sysInfo.type}</label>
        <div style="font-size:9px;color:#666;margin-bottom:2px;">${sysInfo.hint}</div>
        <textarea id="cheat-f-code" rows="3" placeholder="${sysInfo.placeholder}" autocomplete="off"
          style="width:100%;box-sizing:border-box;padding:7px;margin-bottom:10px;font-family:inherit;border:1px solid #999;border-radius:4px;"></textarea>
        <label style="display:block;font-size:11px;margin-bottom:2px;">Descrição (opcional)</label>
        <input id="cheat-f-desc" type="text" autocomplete="off"
          style="width:100%;box-sizing:border-box;padding:7px;margin-bottom:12px;font-family:inherit;border:1px solid #999;border-radius:4px;">
        <div style="display:flex;gap:8px;">
          <button id="cheat-f-save" style="flex:1;padding:9px;background:#4caf50;color:#fff;border:none;border-radius:4px;font-family:inherit;font-weight:bold;cursor:pointer;">Adicionar</button>
          <button id="cheat-f-cancel" style="flex:1;padding:9px;background:#9e9e9e;color:#fff;border:none;border-radius:4px;font-family:inherit;cursor:pointer;">Cancelar</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    overlay.querySelector('#cheat-f-cancel').addEventListener('click', close);
    overlay.querySelector('#cheat-f-save').addEventListener('click', () => {
      const name = overlay.querySelector('#cheat-f-name').value.trim();
      const code = overlay.querySelector('#cheat-f-code').value.trim();
      const desc = overlay.querySelector('#cheat-f-desc').value.trim();
      if (!name || !code) {
        Core.toast('Preencha o nome e o código do cheat');
        return;
      }
      const sys = (window.WasmIntegration && WasmIntegration.system && WasmIntegration.system()) || 'any';
      // Cheat "por jogo": marca com a ROM atual (se um jogo estiver carregado)
      const curRom = (window.WasmIntegration && WasmIntegration.currentRom && WasmIntegration.currentRom()) || null;
      Core.addCheat(name, code, desc, sysInfo.type, sys, curRom ? curRom.name : null);
      Core.toast(`Cheat "${name}" adicionado — ative no menu`);
      close();
      Menu.showCheatMenu();
    });
  };

  // ===== Jogos Recentes Menu =====
  Menu.showRecentRomsMenu = function () {
    if (!$icons) return;
    $icons.innerHTML = '';

    // Título
    $icons.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 16px; font-size: 14px; font-weight: bold; color: #333;">
        Jogos Recentes
      </div>
    `;

    const recents = Core.getRecentRoms();

    if (!recents.length) {
      $icons.innerHTML += `
        <div style="grid-column: 1 / -1; text-align:center; color:#666; font-size:12px; padding: 20px;">
          Nenhum jogo recente<br>
          Carregue um ROM para aparecer aqui
        </div>
      `;
    } else {
      recents.forEach((rom) => {
        const date = new Date(rom.timestamp).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        const systemLabel = rom.type === 'nds' ? 'NDS' : rom.type === 'gba' ? 'GBA' : rom.type === 'snes' ? 'SNES' : rom.type === 'gbc' || rom.type === 'gb' ? 'GB/GBC' : '???';

        const el = document.createElement('div');
        el.className = 'menu-icon recent-item';
        el.style.width = '160px';
        el.style.height = '90px';
        el.style.flexDirection = 'column';
        el.style.justifyContent = 'center';
        el.style.padding = '8px';

        el.innerHTML = `
          <div style="font-size: 11px; font-weight: bold; color: #333; margin-bottom: 2px;">${rom.name}</div>
          <div style="font-size: 9px; color: #666; text-transform: uppercase; margin-bottom: 6px;">${systemLabel}</div>
          <div style="font-size: 9px; color: #999;">${date}</div>
          <div style="margin-top: 6px;">
            <button class="recent-load" data-name="${rom.name}" style="font-size:9px; padding:4px 8px; background:#2196f3; color:white; border:none; border-radius:3px; cursor:pointer;">Carregar</button>
          </div>
        `;

        $icons.appendChild(el);
      });
    }

    // Botão limpar histórico
    const clearBtn = document.createElement('div');
    clearBtn.className = 'menu-icon';
    clearBtn.style.gridColumn = '1 / -1';
    clearBtn.style.textAlign = 'center';
    clearBtn.style.padding = '12px';
    clearBtn.innerHTML = '<div style="font-size:11px; color:#ff9800; cursor:pointer;">🗑️ Limpar histórico</div>';
    clearBtn.addEventListener('click', () => {
      Core.recentRoms = [];
      Core.saveRecentRoms();
      Menu.showRecentRomsMenu();
    });
    $icons.appendChild(clearBtn);

    // Botão voltar
    const back = document.createElement('div');
    back.className = 'menu-icon';
    back.style.gridColumn = '1 / -1';
    back.style.textAlign = 'center';
    back.style.padding = '12px';
    back.innerHTML = '<div style="font-size:11px; color:#d00;">❌ Voltar</div>';
    back.addEventListener('click', () => {
      Menu.renderSystemIcons();
    });
    $icons.appendChild(back);

    // Event listeners
    setTimeout(() => {
      document.querySelectorAll('.recent-load').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          const name = btn.dataset.name;
          Core.loadRomFromName(name);
          document.getElementById('system-menu').classList.add('hidden');
        });
      });
    }, 50);
  };

  Menu.toggleTheme = function () {
    const newTheme = Core.toggleTheme();
    const emoji = newTheme === 'light' ? '☀️' : '🌙';
    // Atualiza o emoji do ícone de tema se estiver renderizado
    const themeIcon = document.querySelector('[data-id="theme"] .icon-img');
    if (themeIcon) {
      themeIcon.textContent = emoji;
    }
    Core.updateMenuStatus(`Tema: ${newTheme === 'light' ? 'Claro' : 'Escuro'}`);
    // Re-renderiza o menu para aplicar o tema
    Menu.renderSystemIcons();
  };

  // ===== Configurações =====
  Menu.settings = {
    audio: true,
    volume: 100,
    brightness: 100,
    touchSensitivity: 100,
    language: 'pt-BR'
  };

  // Aplica o áudio salvo ao núcleo real ativo (se houver)
  Menu.applyAudioSettings = function () {
    try {
      const w = window.WasmIntegration;
      if (w && typeof w.isActive === 'function' && w.isActive()) {
        if (typeof w.setMuted === 'function') w.setMuted(!Menu.settings.audio);
        if (Menu.settings.audio && typeof w.setVolume === 'function') {
          const vol = typeof Menu.settings.volume === 'number' ? Menu.settings.volume : 100;
          w.setVolume(vol / 100);
        }
      }
    } catch (e) { /* silencioso */ }
  };

  Menu.loadSettings = function () {
    try {
      const saved = localStorage.getItem('nds_settings');
      if (saved) {
        Menu.settings = JSON.parse(saved);
      }
    } catch (e) {
      console.log('Não foi carregar configurações:', e);
    }
  };

  Menu.saveSettings = function () {
    try {
      localStorage.setItem('nds_settings', JSON.stringify(Menu.settings));
    } catch (e) {
      console.log('Não foi salvar configurações:', e);
    }
  };

  Menu.showSettingsMenu = function () {
    if (!$icons) return;
    $icons.innerHTML = '';

    // Título
    $icons.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 16px; font-size: 14px; font-weight: bold; color: #333;">
        Configuracoes
      </div>
    `;

    // Áudio
    const audioStatus = Menu.settings.audio ? 'LIGADO' : 'DESLIGADO';
    const audioColor = Menu.settings.audio ? '#4caf50' : '#9e9e9e';

    $icons.innerHTML += `
      <div class="menu-icon setting-item" style="width:100%; height:70px; flex-direction:row; justify-content:space-between; align-items:center; padding:0 16px;">
        <div style="flex:1; font-size:12px; color:#333;">
          <div style="font-weight:bold;">Audio</div>
          <div style="font-size:10px; color:#666;">Som do emulador</div>
        </div>
        <button class="setting-toggle" id="setting-audio" style="font-size:11px; padding:6px 12px; background:${audioColor}; color:white; border:none; border-radius:20px; cursor:pointer;">
          ${audioStatus}
        </button>
      </div>
    `;

    // Volume
    const vol = typeof Menu.settings.volume === 'number' ? Menu.settings.volume : 100;
    $icons.innerHTML += `
      <div class="menu-icon setting-item" style="width:100%; height:80px; flex-direction:column; justify-content:center; align-items:center; padding:0 16px;">
        <div style="font-size:12px; font-weight:bold; color:#333; margin-bottom:8px;">
          Volume: <span id="setting-volume-out" style="color:#0078d7;">${vol}</span>%
        </div>
        <input type="range" id="setting-volume" min="0" max="100" value="${vol}" style="width:70%;" />
      </div>
    `;

    // Brilho
    $icons.innerHTML += `
      <div class="menu-icon setting-item" style="width:100%; height:90px; flex-direction:column; justify-content:center; align-items:center; padding:0 16px;">
        <div style="font-size:12px; font-weight:bold; color:#333; margin-bottom:8px;">Brilho</div>
        <div style="font-size:10px; color:#666; margin-bottom:4px;">${Menu.settings.brightness}%</div>
        <input type="range" id="setting-brightness" min="30" max="100" value="${Menu.settings.brightness}" style="width:70%;" />
      </div>
    `;

    // Sensibilidade touch
    $icons.innerHTML += `
      <div class="menu-icon setting-item" style="width:100%; height:90px; flex-direction:column; justify-content:center; align-items:center; padding:0 16px;">
        <div style="font-size:12px; font-weight:bold; color:#333; margin-bottom:8px;">Sensibilidade Touch</div>
        <div style="font-size:10px; color:#666; margin-bottom:4px;">${Menu.settings.touchSensitivity}%</div>
        <input type="range" id="setting-touch" min="50" max="200" value="${Menu.settings.touchSensitivity}" style="width:70%;" />
      </div>
    `;

    // Idioma
    const currentLang = (typeof I18N !== 'undefined') ? I18N.getLang() : 'pt-BR';
    const langs = (typeof I18N !== 'undefined') ? I18N.getLanguages() : {};
    $icons.innerHTML += `
      <div class="menu-icon setting-item" style="width:100%; height:70px; flex-direction:row; justify-content:space-between; align-items:center; padding:0 16px;">
        <div style="flex:1; font-size:12px; color:#333;">
          <div style="font-weight:bold;">🌍 Idioma / Language</div>
          <div style="font-size:10px; color:#666;">Selecionar idioma do app</div>
        </div>
        <select id="setting-language" style="font-size:11px; padding:6px 10px; border-radius:4px; border:1px solid #ccc; background:#fff;">
          ${Object.entries(langs).map(([code, info]) => 
            `<option value="${code}" ${code === currentLang ? 'selected' : ''}>${info.flag} ${info.name}</option>`
          ).join('')}
        </select>
      </div>
    `;

    // Backup completo (cheats/config/saves da bateria)
    $icons.innerHTML += `
      <div class="menu-icon setting-item" id="setting-backup" style="width:100%; height:70px; flex-direction:row; justify-content:space-between; align-items:center; padding:0 16px; cursor:pointer;">
        <div style="flex:1; font-size:12px; color:#333;">
          <div style="font-weight:bold;">💾 Backup completo</div>
          <div style="font-size:10px; color:#666;">Exportar/importar cheats, configs e saves</div>
        </div>
        <div style="font-size:16px; color:#999;">›</div>
      </div>
    `;

    // Botão voltar
    const back = document.createElement('div');
    back.className = 'menu-icon';
    back.style.gridColumn = '1 / -1';
    back.style.textAlign = 'center';
    back.style.padding = '12px';
    back.innerHTML = '<div style="font-size:11px; color:#d00;">❌ Voltar</div>';
    back.addEventListener('click', () => {
      Menu.renderSystemIcons();
    });
    $icons.appendChild(back);

    // Event listeners
    setTimeout(() => {
      const backupBtn = document.getElementById('setting-backup');
      if (backupBtn) {
        backupBtn.addEventListener('click', () => Menu.showBackupMenu());
      }

      const audioBtn = document.getElementById('setting-audio');
      if (audioBtn) {
        audioBtn.addEventListener('click', () => {
          Menu.settings.audio = !Menu.settings.audio;
          Menu.saveSettings();
          Menu.applyAudioSettings(); // aplica ao núcleo real na hora
          Menu.showSettingsMenu();
        });
      }

      const volInput = document.getElementById('setting-volume');
      if (volInput) {
        volInput.addEventListener('input', (e) => {
          Menu.settings.volume = parseInt(e.target.value, 10);
          const out = document.getElementById('setting-volume-out');
          if (out) out.textContent = e.target.value;
          Menu.saveSettings();
          Menu.applyAudioSettings();
        });
      }

      const brightnessInput = document.getElementById('setting-brightness');
      if (brightnessInput) {
        brightnessInput.addEventListener('input', (e) => {
          Menu.settings.brightness = parseInt(e.target.value);
          Menu.saveSettings();
          // Aplicar brilho via filtro CSS no body
          document.body.style.filter = `brightness(${Menu.settings.brightness}%)`;
          // Atualizar texto do brilho na próxima renderização
        });
      }

      const touchInput = document.getElementById('setting-touch');
      if (touchInput) {
        touchInput.addEventListener('input', (e) => {
          Menu.settings.touchSensitivity = parseInt(e.target.value);
          Menu.saveSettings();
        });
      }

      const langSelect = document.getElementById('setting-language');
      if (langSelect) {
        langSelect.addEventListener('change', (e) => {
          const lang = e.target.value;
          if (typeof I18N !== 'undefined') {
            I18N.setLang(lang);
            Menu.settings.language = lang;
            Menu.saveSettings();
            Core.toast('Idioma alterado para: ' + I18N.getLangName());
            Menu.renderSystemIcons();
          }
        });
      }
    }, 50);
  };

  // ===== Gerenciador de Arquivos =====
  Menu.fileManagerPath = 'roms/';

  Menu.showFileManager = function () {
    if (!$icons) return;
    $icons.innerHTML = '';

    // Título com caminho atual
    $icons.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 12px; font-size: 13px; font-weight: bold; color: #333; background:#e0e0e0; border-bottom:2px solid #bbb;">
        Gerenciador de Arquivos<br><span style="font-size:11px; color:#666; font-weight:normal;">${Menu.fileManagerPath}</span>
      </div>
    `;

    // Botão voltar pasta
    const upBtn = document.createElement('div');
    upBtn.className = 'menu-icon';
    upBtn.style.gridColumn = '1 / -1';
    upBtn.style.textAlign = 'center';
    upBtn.style.padding = '8px';
    upBtn.innerHTML = '<div style="font-size:11px; color:#2196f3; cursor:pointer;">⬆️ Voltar pasta anterior</div>';
    upBtn.addEventListener('click', () => {
      const parts = Menu.fileManagerPath.split('/').filter(Boolean);
      parts.pop();
      Menu.fileManagerPath = parts.length > 0 ? parts.join('/') + '/' : 'roms/';
      Menu.showFileManager();
    });
    $icons.appendChild(upBtn);

    // Simula listagem de arquivos da pasta roms/
    // Como o WebView não tem acesso direto ao FS, usamos a lista de ROMs do roms.json
    const recents = Core.getRecentRoms();
    const allRoms = recents.map((r) => ({ name: r.name, type: r.type }));

    // Adiciona ROMs do roms.json que não estão nos recentes
    // Como não podemos ler o diretório, mostramos a lista conhecida
    if (allRoms.length === 0) {
      $icons.innerHTML += `
        <div style="grid-column: 1 / -1; text-align:center; color:#666; font-size:12px; padding: 20px;">
          Nenhum arquivo encontrado<br>
          Adicione ROMs na pasta roms/
        </div>
      `;
    } else {
      allRoms.forEach((file) => {
        const ext = file.name.split('.').pop().toLowerCase();
        const systemLabel = ext === 'nds' ? 'NDS' : ext === 'gba' ? 'GBA' : ext === 'sfc' || ext === 'smc' || ext === 'fig' || ext === 'swc' ? 'SNES' : ext === 'gbc' || ext === 'gb' ? 'GB/GBC' : '???';
        const emoji = ext === 'nds' ? '🎮' : ext === 'gba' ? '🕹️' : ext === 'sfc' || ext === 'smc' || ext === 'fig' || ext === 'swc' ? '🆓' : ext === 'gbc' || ext === 'gb' ? '📱' : '📄';

        const el = document.createElement('div');
        el.className = 'menu-icon file-item';
        el.style.width = '100%';
        el.style.height = '64px';
        el.style.flexDirection = 'row';
        el.style.justifyContent = 'space-between';
        el.style.alignItems = 'center';
        el.style.padding = '0 16px';
        el.style.borderBottom = '1px solid #ddd';

        el.innerHTML = `
          <div style="display:flex; align-items:center; gap:10px; flex:1;">
            <span style="font-size:20px;">${emoji}</span>
            <div style="font-size:11px; color:#333; font-weight:bold;">${file.name}</div>
          </div>
          <div style="font-size:9px; color:#666;">${systemLabel}</div>
        `;

        el.addEventListener('click', () => {
          Core.loadRomFromName(file.name);
          document.getElementById('system-menu').classList.add('hidden');
        });

        $icons.appendChild(el);
      });
    }

    // Botão carregar ROM (seletor de arquivo do Android)
    const loadBtn = document.createElement('div');
    loadBtn.className = 'menu-icon';
    loadBtn.style.gridColumn = '1 / -1';
    loadBtn.style.textAlign = 'center';
    loadBtn.style.padding = '12px';
    loadBtn.innerHTML = '<div style="font-size:11px; color:#2196f3; cursor:pointer;">📂 Selecionar ROM do Android</div>';
    loadBtn.addEventListener('click', () => {
      Core.openRomLoader();
    });
    $icons.appendChild(loadBtn);

    // Botão voltar
    const back2 = document.createElement('div');
    back2.className = 'menu-icon';
    back2.style.gridColumn = '1 / -1';
    back2.style.textAlign = 'center';
    back2.style.padding = '12px';
    back2.innerHTML = '<div style="font-size:11px; color:#d00;">❌ Voltar</div>';
    back2.addEventListener('click', () => {
      Menu.renderSystemIcons();
    });
    $icons.appendChild(back2);
  };

  // ===== Núcleo de Emulação (Demo / WASM / JNI) =====
  Menu.showCoreMenu = function () {
    if (!$icons) return;
    $icons.innerHTML = '';

    // Título
    $icons.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 16px; font-size: 14px; font-weight: bold; color: #333;">
        Núcleo de Emulação
      </div>
    `;

    const forceDemo = localStorage.getItem('nds_force_demo') === '1';
    const modeNames = { demo: 'Demo (Telas de Teste)', wasm: 'WASM (melonDS/mGBA)', jni: 'JNI (Nativo)' };

    // Lista de núcleos disponíveis
    const cores = [
      { id: 'wasm', name: 'WASM melonDS/mGBA', emoji: '⚡', desc: 'Emulação real via WebAssembly — INCLUÍDA e ativa por padrão', active: true },
      { id: 'demo', name: 'Demo (Telas de Teste)', emoji: '🎮', desc: 'Fallback automático se o núcleo real falhar' },
      { id: 'jni',  name: 'JNI Nativo (Android)', emoji: '📱', desc: 'Emulação nativa via Android NDK (em desenvolvimento)' }
    ];

    cores.forEach((core) => {
      const isActive = (core.id === 'wasm' && !forceDemo) || (core.id === 'demo' && forceDemo);
      const emoji = isActive ? '✅' : core.emoji;
      const bgColor = isActive ? '#e8f5e9' : '#fff';

      const el = document.createElement('div');
      el.className = 'menu-icon core-item';
      el.style.width = '100%';
      el.style.height = '90px';
      el.style.flexDirection = 'row';
      el.style.justifyContent = 'space-between';
      el.style.alignItems = 'center';
      el.style.padding = '0 16px';
      el.style.background = bgColor;
      el.style.border = isActive ? '2px solid #4caf50' : '2px solid #aaa';
      el.style.borderRadius = '8px';

      el.innerHTML = `
        <div style="flex:1; display:flex; align-items:center; gap:10px;">
          <span style="font-size:24px;">${emoji}</span>
          <div>
            <div style="font-size:12px; font-weight:bold; color:#333;">${core.name}</div>
            <div style="font-size:9px; color:#666;">${core.desc}</div>
          </div>
        </div>
        <div style="font-size:11px; font-weight:bold; color:${isActive ? '#4caf50' : '#999'};">
          ${isActive ? 'ATIVO' : 'Selecionar'}
        </div>
      `;

      el.addEventListener('click', () => {
        if (core.id === 'wasm') {
          localStorage.setItem('nds_force_demo', '0');
          Core.toast('Núcleo WASM (melonDS/mGBA) ativado — usado ao carregar ROMs.');
          Menu.showCoreMenu();
        } else if (core.id === 'jni') {
          Core.toast('O núcleo JNI nativo requer Android NDK (futuro).');
        } else if (core.id === 'demo') {
          localStorage.setItem('nds_force_demo', '1');
          Core.toast('Modo demo forçado (telas de teste). ROMs não serão emuladas.');
          Menu.showCoreMenu();
        }
      });

      $icons.appendChild(el);
    });

    // Informações sobre WASM
    $icons.innerHTML += `
      <div style="grid-column: 1 / -1; padding: 12px; font-size: 10px; color: #666; background: #f5f5f5; border-top: 1px solid #ddd;">
        <b>Núcleos embutidos:</b><br>
        • NDS: melonDS DS v1.4.0 (WASM + pthreads, sem BIOS — FreeBIOS)<br>
        • GBA/GBC/GB: mGBA (WASM, BIOS opcional)<br>
        • Saves: NDS em IndexedDB, mGBA em OPFS — persistem entre sessões<br>
        • Para recompilar os .wasm: <b>scripts/build-all-wasm.sh</b>
      </div>
    `;

    // Botão voltar
    const back = document.createElement('div');
    back.className = 'menu-icon';
    back.style.gridColumn = '1 / -1';
    back.style.textAlign = 'center';
    back.style.padding = '12px';
    back.innerHTML = '<div style="font-size:11px; color:#d00;">❌ Voltar</div>';
    back.addEventListener('click', () => {
      Menu.renderSystemIcons();
    });
    $icons.appendChild(back);
  };

  Menu.onKeyDown = function (e) {
    if (e.key === 'Enter') Core.openRomLoader();
  };

  // ===== Configuração de Controles Touch =====
  Menu.showTouchLayoutMenu = function () {
    if (!$icons) return;
    $icons.innerHTML = '';

    const t = (key) => (typeof I18N !== 'undefined' ? I18N.t(key) : key);

    $icons.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 16px; font-size: 14px; font-weight: bold; color: #333;">
        🎮 Controles Touch
      </div>
      <div style="grid-column: 1 / -1; text-align:center; font-size:10px; color:#666; padding:0 16px 12px;">
        Personalize a posição dos botões na tela
      </div>
    `;

    const items = [
      { id: 'edit', label: 'Modo de Edição', desc: 'Arraste os botões para reposicionar', emoji: '✏️', action: () => {
          if (typeof TouchLayout !== 'undefined') {
            TouchLayout.toggleEdit();
            Core.toast(TouchLayout.isEditing() ? 'Arraste os botões para posicionar' : 'Layout salvo');
          }
        } },
      { id: 'reset', label: 'Restaurar Padrão', desc: 'Volta à posição original dos botões', emoji: '🔄', action: () => {
          if (typeof TouchLayout !== 'undefined') TouchLayout.reset();
        } },
    ];

    items.forEach((item) => {
      const el = document.createElement('div');
      el.className = 'menu-icon';
      el.style.width = '100%';
      el.style.height = '70px';
      el.style.flexDirection = 'row';
      el.style.justifyContent = 'space-between';
      el.style.alignItems = 'center';
      el.style.padding = '0 16px';

      el.innerHTML = `
        <div style="display:flex; align-items:center; gap:10px; flex:1;">
          <span style="font-size:24px;">${item.emoji}</span>
          <div>
            <div style="font-size:12px; font-weight:bold; color:#333;">${item.label}</div>
            <div style="font-size:9px; color:#666;">${item.desc}</div>
          </div>
        </div>
      `;

      el.addEventListener('click', item.action);
      $icons.appendChild(el);
    });

    // Botão voltar
    const back = document.createElement('div');
    back.className = 'menu-icon';
    back.style.gridColumn = '1 / -1';
    back.style.textAlign = 'center';
    back.style.padding = '12px';
    back.innerHTML = `<div style="font-size:11px; color:#d00;">❌ ${t('btn.back')}</div>`;
    back.addEventListener('click', () => {
      Menu.renderSystemIcons();
    });
    $icons.appendChild(back);
  };

  // ===== Diagnóstico: mostra o ambiente para depuração =====
  Menu.showDiagnostics = function () {
    if (!$icons) return;
    $icons.innerHTML = '';

    const w = window.WasmIntegration;
    const core = (typeof Core !== 'undefined') ? Core : null;
    const running = core && core.state && core.state.running;
    const wasmOn = !!(w && w.isActive && w.isActive());
    const coi = (typeof crossOriginIsolated !== 'undefined') ? crossOriginIsolated : null;

    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const lines = [
      ['Núcleos WASM', w ? (w.ready ? '✅ carregados' : '❌ ' + esc(w.loadError || 'erro desconhecido')) : '❌ módulo não carregou'],
      ['crossOriginIsolated', coi === null ? '❓ API ausente' : (coi ? '✅ sim' : '❌ NÃO (melonDS/NDS não roda)')],
      ['SharedArrayBuffer', (typeof SharedArrayBuffer !== 'undefined') ? '✅ sim' : '❌ não'],
      ['WebAssembly', (typeof WebAssembly !== 'undefined') ? '✅ sim' : '❌ não'],
      ['Núcleo real ativo', wasmOn ? '✅ ' + esc(core.state.system) : '— nenhum'],
      ['Jogo em execução', running ? esc(core.state.rom ? core.state.rom.name : '?') : '—'],
      ['⚠️ MODO DEMO', (running && !wasmOn) ? '🔴 SIM — telas de teste (botões limitados, MENU sai do jogo)' : 'não'],
      ['Forçar demo', (() => { try { return localStorage.getItem('nds_force_demo') === '1' ? '🔴 LIGADO (menu Núcleo de Emulação)' : 'desligado'; } catch { return '?'; } })()],
      ['Último erro de núcleo', core && core.lastCoreError ? '❌ ' + esc(core.lastCoreError) : '—'],
      ['Gamepads conectados', navigator.getGamepads ? String(navigator.getGamepads().filter(Boolean).length) : 'API indisponível'],
      ['Tela', screen.width + 'x' + screen.height + ' @' + (window.devicePixelRatio || 1).toFixed(1) + 'x'],
      ['App nativo', (window.Android && window.Android.webViewInfo) ? esc(window.Android.webViewInfo()) : '— (web)'],
      ['User-Agent', esc(navigator.userAgent)],
    ];

    $icons.innerHTML += `
      <div style="grid-column: 1 / -1; text-align:center; padding: 10px 16px 6px; font-size: 14px; font-weight: bold; color: #333;">
        🩺 Diagnóstico
      </div>
    `;
    const box = document.createElement('div');
    box.style.cssText = 'grid-column: 1 / -1; background:#fff; border:1px solid #aaa; border-radius:6px; padding:10px 12px; max-height:44vh; overflow-y:auto; width:100%;';
    box.innerHTML = lines.map(([k, v]) =>
      `<div style="font-size:10px; margin-bottom:6px;"><b style="color:#0078d7;">${k}:</b> <span style="color:#333; word-break:break-all;">${v}</span></div>`
    ).join('');
    $icons.appendChild(box);

    // Copiar diagnóstico (bridge Android → clipboard; fallback: navigator.clipboard)
    const copyBtn = document.createElement('div');
    copyBtn.className = 'menu-icon';
    copyBtn.style.gridColumn = '1 / -1';
    copyBtn.style.textAlign = 'center';
    copyBtn.style.padding = '10px';
    copyBtn.innerHTML = '<div style="font-size:11px; color:#2196f3; cursor:pointer;">📋 Copiar diagnóstico</div>';
    copyBtn.addEventListener('click', () => {
      const plain = lines.map(([k, v]) =>
        k + ': ' + String(v).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
      ).join('\n');
      const header = 'NDS Emulator — diagnóstico (' + new Date().toLocaleString('pt-BR') + ')\n' + plain;
      try {
        if (window.Android && window.Android.copyText) {
          window.Android.copyText(header);
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(header);
          Core.toast('Diagnóstico copiado');
        } else {
          Core.toast('Não foi possível copiar');
        }
      } catch (e) {
        Core.toast('Erro ao copiar: ' + (e.message || e));
      }
    });
    $icons.appendChild(copyBtn);

    const back = document.createElement('div');
    back.className = 'menu-icon';
    back.style.gridColumn = '1 / -1';
    back.style.textAlign = 'center';
    back.style.padding = '12px';
    back.innerHTML = '<div style="font-size:11px; color:#d00;">❌ Voltar</div>';
    back.addEventListener('click', () => {
      Menu.renderSystemIcons();
      Menu.focusFirst();
    });
    $icons.appendChild(back);
  };

  // ===== Meus Jogos: pasta de ROMs (bridge Android + SAF) =====

  // Escapa HTML (nomes de arquivo vêm do filesystem)
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Estado global do scanner (preenchido pela bridge / callback do picker)
  window.MyGames = {
    roms: [],
    onPicked: function (json) {
      try { window.MyGames.roms = JSON.parse(json); } catch (e) { window.MyGames.roms = []; }
      Menu.showMyGamesMenu();
    },
  };

  const sysInfo = (name) => {
    const ext = name.split('.').pop().toLowerCase();
    if (ext === 'nds') return { label: 'NDS', emoji: '🎮' };
    if (ext === 'gba') return { label: 'GBA', emoji: '🕹️' };
    if (ext === 'sfc' || ext === 'smc' || ext === 'fig' || ext === 'swc') return { label: 'SNES', emoji: '🆓' };
    if (ext === 'gb' || ext === 'gbc') return { label: 'GB/GBC', emoji: '📱' };
    if (ext === 'zip') return { label: 'ZIP', emoji: '📦' };
    return { label: '???', emoji: '📄' };
  };

  Menu.showMyGamesMenu = function () {
    if (!$icons) return;
    $icons.innerHTML = '';

    const hasAndroid = !!(window.Android && window.Android.pickFolder);
    const hasFolder = hasAndroid && window.Android.hasFolder();

    $icons.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 10px 16px 4px; font-size: 14px; font-weight: bold; color: #333;">
        📚 Meus Jogos
      </div>
    `;

    if (!hasAndroid) {
      $icons.innerHTML += `
        <div style="grid-column: 1 / -1; text-align:center; color:#666; font-size:12px; padding: 20px;">
          Disponível no app Android.<br>
          Use "📂 Carregar Jogo" para ROMs avulsas.
        </div>
      `;
    } else if (!hasFolder) {
      const pickBtn = document.createElement('div');
      pickBtn.className = 'menu-icon';
      pickBtn.style.gridColumn = '1 / -1';
      pickBtn.style.textAlign = 'center';
      pickBtn.style.padding = '20px';
      pickBtn.innerHTML = `
        <div style="font-size:13px; color:#2196f3; cursor:pointer;">📁 Escolher pasta de ROMs</div>
        <div style="font-size:9px; color:#888; margin-top:6px;">
          A pasta fica salva: os jogos aparecem aqui sem re-selecionar arquivo.
          Capa: um "NomeDaRom.png" (ou .jpg/.webp) na mesma pasta vira a capa do jogo
        </div>`;
      pickBtn.addEventListener('click', () => {
        window.Android.pickFolder('window.MyGames.onPicked');
      });
      $icons.appendChild(pickBtn);
    } else {
      let roms = [];
      try { roms = JSON.parse(window.Android.romsJson()); } catch (e) { roms = []; }
      window.MyGames.roms = roms;

      if (!roms.length) {
        $icons.innerHTML += `
          <div style="grid-column: 1 / -1; text-align:center; color:#666; font-size:12px; padding: 20px;">
            Nenhuma ROM encontrada na pasta<br>
            (.nds, .gba, .gbc, .gb, .sfc, .smc, .zip)
          </div>
        `;
      } else {
        roms.forEach((r) => {
          const info = sysInfo(r.name);
          const el = document.createElement('div');
          el.className = 'menu-icon';
          el.style.width = '100%';
          el.style.height = '56px';
          el.style.flexDirection = 'row';
          el.style.alignItems = 'center';
          el.style.gap = '10px';
          el.style.padding = '0 16px';
          el.innerHTML = `
            ${r.cover
              ? `<img src="/romstream/cover?i=${r.i}" alt="" style="width:34px; height:46px; object-fit:cover; border-radius:4px; background:#000; border:1px solid #ccc;">`
              : `<span style="font-size:20px;">${info.emoji}</span>`}
            <div style="flex:1; text-align:left; overflow:hidden;">
              <div style="font-size:11px; font-weight:bold; color:#333; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(r.name)}</div>
              <div style="font-size:9px; color:#666;">${info.label}</div>
            </div>
          `;
          if (r.cover) {
            // Sem a imagem (ou erro de decode) → volta pro emoji do sistema
            const img = el.querySelector('img');
            img.addEventListener('error', () => {
              img.outerHTML = `<span style="font-size:20px;">${info.emoji}</span>`;
            });
          }
          el.addEventListener('click', () => {
            document.getElementById('system-menu').classList.add('hidden');
            Core.loadRomFromFolder(r.i).catch((err) => {
              alert('Erro ao carregar: ' + (err.message || err));
              document.getElementById('system-menu').classList.remove('hidden');
              Menu.showMyGamesMenu();
            });
          });
          $icons.appendChild(el);
        });
      }

      const refresh = document.createElement('div');
      refresh.className = 'menu-icon';
      refresh.style.gridColumn = '1 / -1';
      refresh.style.textAlign = 'center';
      refresh.style.padding = '10px';
      refresh.innerHTML = '<div style="font-size:11px; color:#2196f3; cursor:pointer;">🔄 Atualizar lista</div>';
      refresh.addEventListener('click', () => Menu.showMyGamesMenu());
      $icons.appendChild(refresh);

      const change = document.createElement('div');
      change.className = 'menu-icon';
      change.style.gridColumn = '1 / -1';
      change.style.textAlign = 'center';
      change.style.padding = '10px';
      change.innerHTML = '<div style="font-size:11px; color:#ff9800; cursor:pointer;">📁 Trocar pasta</div>';
      change.addEventListener('click', () => {
        window.Android.pickFolder('window.MyGames.onPicked');
      });
      $icons.appendChild(change);
    }

    // Botão voltar
    const back = document.createElement('div');
    back.className = 'menu-icon';
    back.style.gridColumn = '1 / -1';
    back.style.textAlign = 'center';
    back.style.padding = '12px';
    back.innerHTML = '<div style="font-size:11px; color:#d00;">❌ Voltar</div>';
    back.addEventListener('click', () => {
      Menu.renderSystemIcons();
      Menu.focusFirst();
    });
    $icons.appendChild(back);
  };

  // ===== Navegação do menu por D-pad/botões =====
  // Foca o primeiro ícone ao renderizar o menu principal
  Menu.focusFirst = function () {
    const icons = Array.from($icons.querySelectorAll('.menu-icon'));
    icons.forEach((i) => i.classList.remove('focused'));
    if (icons.length) {
      icons[0].classList.add('focused');
      if (icons[0].scrollIntoView) icons[0].scrollIntoView({ block: 'nearest' });
    }
  };

  Menu.moveFocus = function (dir) {
    const icons = Array.from($icons.querySelectorAll('.menu-icon'));
    if (!icons.length) return;
    const cols = 4;
    let idx = icons.findIndex((i) => i.classList.contains('focused'));
    if (idx < 0) {
      idx = 0;
    } else {
      if (dir === 'up') idx -= cols;
      else if (dir === 'down') idx += cols;
      else if (dir === 'left') idx -= 1;
      else if (dir === 'right') idx += 1;
      idx = Math.max(0, Math.min(icons.length - 1, idx));
    }
    icons.forEach((i) => i.classList.remove('focused'));
    icons[idx].classList.add('focused');
    if (icons[idx].scrollIntoView) icons[idx].scrollIntoView({ block: 'nearest' });
  };

  Menu.activateFocused = function () {
    const f = $icons.querySelector('.menu-icon.focused');
    if (!f) return;
    const btn = f.querySelector('button');
    (btn || f).click();
  };

  return Menu;
})();

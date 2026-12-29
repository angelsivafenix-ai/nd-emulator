/* =====================================================================
   NDS Emulator - Core (núcleo)
   Gerencia estado, loop principal, renderização nas duas telas e input.
   ===================================================================== */

const Core = {};

(() => {
  'use strict';

  const state = {
    system: null,        // 'nds' | 'gba' | 'gbc' | null
    rom: null,           // { name, buffer, type, info }
    running: false,
    bootMenu: true,      // inicia no menu do sistema
    fps: 60,
    lastTime: 0,
    frameCount: 0,
    scale: 1,            // escala de renderização (1:1 = 256x192)
  };

  // Elementos DOM - buscados com verificação
  function $id(id) {
    return document.getElementById(id);
  }

  const $top = $id('top-content');
  const $bottom = $id('bottom-content');
  const $romLoader = $id('rom-loader');
  const $systemMenu = $id('system-menu');
  const $menuIcons = $id('menu-icons');

  // Os holders (#top-content/#bottom-content) são <div>: cria um <canvas>
  // real dentro de cada um. Sem isso, getContext() falhava com TypeError e
  // TODO o core.js morria (tela preta, sem menu).
  function ensureCanvas(holder) {
    if (!holder) return null;
    let canvas = holder.querySelector('canvas');
    if (!canvas) {
      holder.innerHTML = '';
      canvas = document.createElement('canvas');
      canvas.className = 'emu-screen';
      canvas.style.cssText = 'width:100%;height:100%;display:block;background:#000;image-rendering:pixelated;object-fit:contain;';
      holder.appendChild(canvas);
    }
    canvas.width = 256;
    canvas.height = 192;
    return canvas;
  }

  const $topCanvas = ensureCanvas($top);
  const $bottomCanvas = ensureCanvas($bottom);

  const ctxTop = $topCanvas ? $topCanvas.getContext('2d', { alpha: false }) : null;
  const ctxBot = $bottomCanvas ? $bottomCanvas.getContext('2d', { alpha: false }) : null;

  // Desenha um quadro em uma tela (pixel-perfect, sem suavizar)
  function drawScreen(ctx, fn) {
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 256, 192);
    fn(ctx);
    ctx.restore();
  }

  // Limpa telas com cor preta
  function clearScreens() {
    if (ctxTop) drawScreen(ctxTop, () => {});
    if (ctxBot) drawScreen(ctxBot, () => {});
  }

  // Preenche tela com cor
  function fillScreen(ctx, color) {
    if (!ctx) return;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 192);
  }

  // Desenha texto centralizado com estilo pixel
  function drawText(ctx, text, x, y, { color = '#0f0', size = 10, font = 'monospace', align = 'center' } = {}) {
    if (!ctx) return;
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // Desenha borda estilo NDS
  function drawBorder(ctx, color = '#333') {
    if (!ctx) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 252, 188);
  }

  // Desenha tela de boas-vindas quando não há ROM
  function drawWelcomeScreen(ctx) {
    if (!ctx) return;
    fillScreen(ctx, '#0a0a2a');
    drawBorder(ctx, '#333');

    // Título
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NINTENDO DS', 128, 60);

    ctx.font = '12px monospace';
    ctx.fillStyle = '#0f0';
    ctx.fillText('EMULADOR NDS', 128, 90);

    ctx.fillStyle = '#fff';
    ctx.fillText('Carregue uma ROM para jogar', 128, 110);

    ctx.fillStyle = '#888';
    ctx.font = '10px monospace';
    ctx.fillText('Menu: Configurar Controle -> Carregar Jogo', 128, 140);
    ctx.fillText('Ou use o botão de arquivo no Android', 128, 155);

    // Instruções de controles
    ctx.fillStyle = '#666';
    ctx.fillText('A=Z  B=X  START=Enter', 128, 175);
    ctx.fillText('SELECT=Shift  L=L  R=R', 128, 185);
  }

  // ===== Input =====
  const keys = new Set();

  // Mapeia identificadores de gamepad para teclas do emulador (configurável pelo usuário)
  function resolveGamepadKey(rawKey) {
    if (!rawKey || !rawKey.startsWith('GAMEPAD_')) return rawKey;
    // NB: Menu é um const de topo (não fica em window) — usar typeof
    if (typeof Menu !== 'undefined' && Menu.controllerMap) {
      const mapped = Menu.controllerMap[rawKey];
      if (mapped) return mapped;
    }
    return rawKey;
  }

  function onKeyDown(e) {
    const key = resolveGamepadKey(e.key);
    keys.add(key);
    // Atalhos de sistema
    if (e.key === 'o' || e.key === 'O') Core.openRomLoader();
    if (e.key === 'Escape') {
      // Tecla/botão MENU:
      //  - jogo rodando no núcleo real: pausa e abre o menu (save states)
      //  - jogo rodando no demo: volta ao menu
      //  - sem jogo: abre o carregador de ROM (o botão MENU sempre faz algo)
      if (state.running && window.WasmIntegration && window.WasmIntegration.isActive()) {
        Core.togglePauseMenu();
      } else if (state.running) {
        Core.returnToMenu();
      } else {
        Core.openRomLoader();
      }
    }
    // Obs.: atalhos S/L/R de save/reset foram REMOVIDOS — conflitam com os
    // botões touch do jogo (s=Y, l=L, r=R). Save states agora ficam no menu de pausa.
  }
  function onKeyUp(e) {
    const key = resolveGamepadKey(e.key);
    keys.delete(key);
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  Core.isKey = (key) => keys.has(key);

  // Obs.: os controles touch ficam SEMPRE visíveis (visível no menu também).
  // Para não bloquearem os ícones do menu, o .menu-body tem padding inferior
  // que mantém os ícones acima da zona dos botões (ver css/style.css).

  // ===== API pública =====

  Core.state = state;

  // Flag: jogo pausado com o menu aberto (ESC)
  Core.pausedForMenu = false;

  // Badge "MODO DEMO": visível quando o jogo roda sem núcleo real
  // (falha do WASM ou força-demo ligado) — evita a confusão de achar
  // que o jogo está rodando de verdade quando botões não respondem.
  Core.setDemoBadge = function (on) {
    const b = document.getElementById('demo-badge');
    if (b) b.style.display = on ? '' : 'none';
  };
  // Última falha do núcleo real (para o painel Diagnóstico)
  Core.lastCoreError = null;

  // Toast de feedback rápido
  Core.toast = function (msg, ms = 2200) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.style.opacity = '1';
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.style.opacity = '0'; }, ms);
  };

  // Overlay de carregamento do núcleo
  Core.showLoading = function (msg) {
    const o = document.getElementById('loading-overlay');
    const t = document.getElementById('loading-text');
    if (t && msg) t.textContent = msg;
    if (o) o.style.display = 'flex';
  };

  Core.hideLoading = function () {
    const o = document.getElementById('loading-overlay');
    if (o) o.style.display = 'none';
  };

  // Menu de pausa: pausa o núcleo real e mostra o menu (ESC de novo = continua)
  Core.togglePauseMenu = function () {
    const menu = document.getElementById('system-menu');
    if (!menu) return;
    if (menu.classList.contains('hidden')) {
      if (window.WasmIntegration) window.WasmIntegration.pause();
      Core.pausedForMenu = true;
      Core.updateMenuStatus('Jogo pausado');
      menu.classList.remove('hidden');
      // NB: Menu é um const de topo (não fica em window) — usar typeof.
      // Sem isto o menu de pausa mostrava os ícones do menu principal
      // (parecia que o jogo tinha saído — bug do v3.15.x).
      if (typeof Menu !== 'undefined' && Menu.renderSystemIcons) Menu.renderSystemIcons();
      if (typeof Menu !== 'undefined' && Menu.focusFirst) Menu.focusFirst();
    } else {
      Core.resumeFromMenu();
    }
  };

  Core.resumeFromMenu = function () {
    const menu = document.getElementById('system-menu');
    if (menu) menu.classList.add('hidden');
    Core.pausedForMenu = false;
    if (window.WasmIntegration) window.WasmIntegration.resume();
  };

  Core.init = function () {
    try {
      Core.loadTheme();
      clearScreens();
      Menu.init();
      Controls.init();
      Core.showSystemMenu();
      // Desenhar tela de boas-vindas nas telas do emulador
      if (ctxTop) drawWelcomeScreen(ctxTop);
      if (ctxBot) drawWelcomeScreen(ctxBot);
      Core.loop(0);
    } catch (e) {
      console.error('Erro ao iniciar Core:', e);
      // Tentar mostrar menu mesmo com erro
      if ($systemMenu) $systemMenu.classList.remove('hidden');
    }
  };

  // FPS real (a fórmula antiga, 1000/lastTime, sempre dava 0)
  let _lastDt = 16.7;

  Core.loop = function (timestamp) {
    try {
      if (!state.lastTime) state.lastTime = timestamp;
      const dt = timestamp - state.lastTime;
      state.lastTime = timestamp;
      if (dt > 0 && dt < 1000) _lastDt = dt;

      // Quando o núcleo real (WASM) está ativo, ELE desenha nas telas
      // (via eventos de frame) — o loop demo não deve pintar por cima.
      const wasmActive = !!(window.WasmIntegration && window.WasmIntegration.isActive());

      if (state.running) {
        if (!wasmActive) {
          if (EmulatorCore.isDemo()) {
            // Modo demo: usa os sistemas ds.js, gba.js, gbc.js
            const sysName = state.system + 'System';
            if (window[sysName]) {
              if (window[sysName].update) window[sysName].update(dt);
              if (window[sysName].render) window[sysName].render(ctxTop, ctxBot);
            }
          } else {
            // Modo WASM/JNI antigo: usa o EmulatorCore
            EmulatorCore.update(dt);
            EmulatorCore.render(ctxTop, ctxBot);
          }
        }
      } else {
        // Quando não está executando um jogo, desenhar tela de boas-vindas
        if (ctxTop) drawWelcomeScreen(ctxTop);
        if (ctxBot) drawWelcomeScreen(ctxBot);
      }

      // OSD e overlay de save states só no modo demo (o núcleo real
      // preenche as telas inteiras; o menu de pausa cuida dos estados)
      if (!wasmActive) {
        drawOSD();
        drawSaveStateOverlay();
      }

      state.frameCount++;
    } catch (e) {
      // Um frame com erro NÃO pode matar o loop (telas congelariam)
      console.error('Erro no loop:', e);
    }
    requestAnimationFrame(Core.loop);
  };

  function drawOSD() {
    if (!state.running || !ctxTop) return;
    const info = state.rom ? state.rom.info : {};
    const sysName = state.system ? state.system.toUpperCase() : '---';
    const fps = Math.round(1000 / _lastDt);
    drawScreen(ctxTop, (ctx) => {
      // Overlay discreto no canto da tela superior (apenas info, não afeta a emulação visual)
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, 0, 256, 20);
      ctx.fillStyle = '#0f0';
      ctx.font = '10px monospace';
      ctx.fillText(`${sysName} | ${info.name || 'DEMO'} | ${fps} FPS`, 4, 10);
    });
  }

  // Overlay de Save States na tela inferior durante o jogo
  function drawSaveStateOverlay() {
    if (!state.running || !ctxBot) return;

    drawScreen(ctxBot, (ctx) => {
      // Fundo semitransparente
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(0, 0, 256, 192);

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SAVE STATES', 128, 25);

      ctx.font = '10px monospace';
      ctx.fillStyle = '#0f0';
      ctx.fillText('Pressione S = Salvar Slot 1', 128, 50);
      ctx.fillStyle = '#ff0';
      ctx.fillText('Pressione L = Carregar Slot 1', 128, 65);

      // Mostra slots disponíveis
      for (let i = 1; i <= Core.getSaveSlots(); i++) {
        const info = Core.getSaveInfo(i);
        if (info) {
          const date = new Date(info.timestamp).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
          ctx.fillStyle = '#0f0';
          ctx.fillText(`Slot ${i}: ${info.romName} (${date})`, 128, 85 + i * 15);
        } else {
          ctx.fillStyle = '#666';
          ctx.fillText(`Slot ${i}: Vazio`, 128, 85 + i * 15);
        }
      }

      ctx.fillStyle = '#aaa';
      ctx.font = '9px monospace';
      ctx.fillText('Menu: Configurar slots', 128, 185);

      // Mostra cheats ativos
      const activeCheats = Core.getActiveCheats();
      if (activeCheats.length) {
        ctx.fillStyle = '#ff0';
        ctx.font = 'bold 10px monospace';
        ctx.fillText('CHEATS ATIVOS:', 128, 170);
        activeCheats.forEach((c, i) => {
          ctx.fillStyle = '#0f0';
          ctx.font = '9px monospace';
          ctx.fillText(`${c.name} (${c.code})`, 128, 182 + i * 10);
        });
      }
    });
  }

  // Carrega uma ROM (arquivo) e escolhe o sistema
  Core.loadRom = function (file) {
    return RomLoader.read(file).then((result) => {
      // Se for uma lista de ROMs de ZIP, mostra para o usuário escolher
      if (result && result.isZipList) {
        return Core.showZipRomList(result).then((chosenRom) => {
          if (!chosenRom) throw new Error('Nenhuma ROM selecionada');
          return Core.finalizeRomLoad(chosenRom);
        });
      }
      return Core.finalizeRomLoad(result);
    }).catch((err) => {
      console.error(err);
      alert('Erro ao carregar ROM: ' + err.message);
    });
  };

  // Finaliza o carregamento de ROM (comum para ZIP e arquivo direto)
  Core.finalizeRomLoad = function (rom) {
    state.rom = rom;
    state.system = rom.type;
    state.running = true;
    state.bootMenu = false;

    if ($romLoader) $romLoader.classList.add('hidden');
    if ($systemMenu) $systemMenu.classList.add('hidden');
    Core.updateMenuStatus(`Jogo carregado: ${rom.name}`);
    Core.addRecentRom(rom.name, rom.type);

    // Núcleo real (WASM: melonDS/mGBA) quando disponível; senão, demo.
    // O usuário pode forçar o modo demo no menu "Núcleo de Emulação".
    const forceDemo = (() => { try { return localStorage.getItem('nds_force_demo') === '1'; } catch { return false; } })();
    if (!forceDemo && window.WasmIntegration && window.WasmIntegration.canHandle(rom.type)) {
      Core.updateMenuStatus(`Carregando núcleo real (${rom.type.toUpperCase()})...`);
      Core.showLoading(`Carregando núcleo ${rom.type.toUpperCase()}...`);
      window.WasmIntegration.start(rom)
        .then(() => {
          Core.hideLoading();
          Core.setDemoBadge(false);
          Core.lastCoreError = null;
          // "▶ Último jogo": memoriza a ROM que rodou (item no menu)
          try {
            localStorage.setItem('nds_last_rom', JSON.stringify({ name: rom.name, type: rom.type }));
          } catch (e) { /* localStorage indisponível */ }
        })
        .catch((err) => {
          Core.hideLoading();
          console.error('Falha no núcleo WASM:', err);
          Core.lastCoreError = (rom.type || '?').toUpperCase() + ': ' + (err.message || err);
          const sysName = state.system + 'System';
          const detalhe = 'Erro ao carregar (' + (rom.type || '').toUpperCase() + '):\n' +
            (err.message || err) +
            '\n\nAbra 🩺 Diagnóstico no menu para ver o que pode ser.';
          if (window[sysName] && window[sysName].init) {
            // Fallback demo (só existe para NDS/GBA/GBC) — com aviso visível
            Core.updateMenuStatus('Erro no núcleo real (modo demo): ' + err.message);
            window[sysName].init(rom);
            Core.setDemoBadge(true);
            alert(detalhe + '\n\nRodando em MODO DEMO (telas de teste).\nO badge ⚠️ no topo indica o modo demo.');
          } else {
            // Sem demo para este sistema (ex: SNES): mostra o erro e volta ao menu
            alert(detalhe);
            Core.returnToMenu();
          }
        });
    } else if (EmulatorCore.isDemo()) {
      const sysName = state.system + 'System';
      if (window[sysName] && window[sysName].init) {
        window[sysName].init(rom);
        Core.setDemoBadge(true); // força-demo ou sem núcleo: sempre visível
      }
    } else {
      // Modo WASM/JNI antigo: carrega ROM no núcleo real
      const romBuffer = rom.buffer instanceof ArrayBuffer ? rom.buffer : rom.buffer.buffer;
      EmulatorCore.initWithRom({ name: rom.name, type: rom.type, buffer: romBuffer });
    }

    return rom;
  };

  // Carrega ROM da pasta "Meus Jogos" (bridge Android: seleciona no Kotlin
  // e busca os bytes via /romstream/current interceptado no WebViewClient)
  Core.loadRomFromFolder = async function (index) {
    if (!window.Android || !window.Android.selectRom) {
      throw new Error('Bridge Android indisponível');
    }
    Core.showLoading('Carregando ROM...');
    try {
      window.Android.selectRom(index);
      const resp = await fetch('/romstream/current');
      const ct = resp.headers.get('content-type') || '';
      if (!ct.includes('octet-stream')) {
        const errText = await resp.text();
        throw new Error(errText || ('Falha ao ler a ROM (HTTP ' + resp.status + ')'));
      }
      const buf = await resp.arrayBuffer();
      const mg = window.MyGames || { roms: [] };
      const name = (mg.roms[index] && mg.roms[index].name) || ('rom_' + index);
      Core.hideLoading(); // o finalizeRomLoad assume o overlay do núcleo
      await Core.loadRom(new File([buf], name));
    } catch (e) {
      Core.hideLoading();
      throw e;
    }
  };

  // Carrega uma ROM pelo nome: tenta a pasta "Meus Jogos" primeiro,
  // depois a pasta roms/ dos assets
  Core.loadRomFromName = function (name) {
    const mg = window.MyGames;
    if (window.Android && mg && Array.isArray(mg.roms)) {
      const idx = mg.roms.findIndex((r) => r.name === name);
      if (idx >= 0) return Core.loadRomFromFolder(idx);
    }
    return fetch(`roms/${name}`)
      .then((r) => {
        if (!r.ok) throw new Error('ROM não encontrada: ' + name);
        return r.arrayBuffer();
      })
      .then((buffer) => {
        // Cria um File a partir do buffer para reutilizar o RomLoader
        const ext = name.split('.').pop().toLowerCase();
        const mime = ext === 'nds' ? 'application/x-nintendo-ds-rom' :
                     ext === 'gba' ? 'application/x-gameboy-advance-rom' :
                     ext === 'gbc' ? 'application/x-gameboy-color-rom' :
                     ext === 'gb' ? 'application/x-gameboy-rom' : 'application/octet-stream';
        const file = new File([new Uint8Array(buffer)], name, { type: mime });
        return Core.loadRom(file);
      })
      .catch((err) => {
        console.error(err);
        alert('Erro ao carregar ROM: ' + err.message);
      });
  };

  // Reinicia o jogo atual
  Core.resetGame = function () {
    if (!state.rom) return;
    const currentRom = state.rom;
    state.running = false;
    state.system = null;
    state.rom = null;
    clearScreens();

    // Recarrega a mesma ROM
    setTimeout(() => {
      Core.loadRomFromName(currentRom.name);
    }, 100);
  };

  // ===== Save States =====
  const SAVE_SLOTS = 4;
  // NDS e N64 usam IndexedDB (slots ilimitados) → 8 slots; GBA/SNES usam
  // o array de 4 slots do SDK → mantém 4 para não estourar o índice.
  Core.getSaveSlots = function () {
    const sys = state.system;
    return (sys === 'nds' || sys === 'n64') ? 8 : SAVE_SLOTS;
  };

  Core.saveState = async function (slot) {
    // Núcleo real (WASM): save state de verdade
    if (window.WasmIntegration && window.WasmIntegration.isActive()) {
      try {
        const ok = await window.WasmIntegration.saveState(slot);
        Core.toast(ok ? `Estado salvo no slot ${slot}` : 'Falha ao salvar estado');
        return ok;
      } catch (e) {
        console.error('Erro ao salvar estado:', e);
        Core.toast('Erro ao salvar: ' + (e.message || e));
        return false;
      }
    }
    // Modo demo: metadados no localStorage (comportamento antigo)
    if (!state.rom) {
      Core.toast('Nenhum jogo carregado!');
      return false;
    }
    try {
      const saveData = {
        rom: { name: state.rom.name, type: state.rom.type },
        system: state.system,
        frame: state.frameCount,
        timestamp: Date.now()
      };
      localStorage.setItem(`nds_save_${slot}`, JSON.stringify(saveData));
      Core.toast(`Estado salvo no slot ${slot}`);
      return true;
    } catch (e) {
      console.error('Erro ao salvar estado:', e);
      Core.toast('Erro ao salvar estado!');
      return false;
    }
  };

  Core.loadState = async function (slot) {
    // Núcleo real (WASM): load state de verdade
    if (window.WasmIntegration && window.WasmIntegration.isActive()) {
      try {
        const ok = await window.WasmIntegration.loadState(slot);
        Core.toast(ok ? `Estado carregado do slot ${slot}` : `Slot ${slot} vazio ou incompatível`);
        return ok;
      } catch (e) {
        console.error('Erro ao carregar estado:', e);
        Core.toast('Erro ao carregar: ' + (e.message || e));
        return false;
      }
    }
    // Modo demo
    try {
      const saved = localStorage.getItem(`nds_save_${slot}`);
      if (!saved) {
        Core.toast(`Slot ${slot} vazio!`);
        return false;
      }
      const saveData = JSON.parse(saved);
      state.system = saveData.system;
      state.frameCount = saveData.frame || 0;
      state.running = true;
      state.bootMenu = false;

      if ($romLoader) $romLoader.classList.add('hidden');
      if ($systemMenu) $systemMenu.classList.add('hidden');

      Core.toast(`Estado carregado do slot ${slot}`);
      return true;
    } catch (e) {
      console.error('Erro ao carregar estado:', e);
      Core.toast('Erro ao carregar estado!');
      return false;
    }
  };

  Core.getSaveInfo = function (slot) {
    try {
      const saved = localStorage.getItem(`nds_save_${slot}`);
      if (!saved) return null;
      const data = JSON.parse(saved);
      return {
        slot: slot,
        romName: data.rom ? data.rom.name : 'Desconhecido',
        timestamp: data.timestamp || 0,
        frame: data.frame || 0
      };
    } catch (e) {
      return null;
    }
  };

  Core.clearState = function (slot) {
    localStorage.removeItem(`nds_save_${slot}`);
  };

  // ===== Cheats / Códigos =====
  Core.cheats = [];

  Core.loadCheats = function () {
    try {
      const saved = localStorage.getItem('nds_cheats');
      if (saved) {
        Core.cheats = JSON.parse(saved);
      }
    } catch (e) {
      Core.cheats = [];
      console.log('Não foi possível carregar cheats:', e);
    }
  };

  Core.saveCheats = function () {
    try {
      localStorage.setItem('nds_cheats', JSON.stringify(Core.cheats));
    } catch (e) {
      console.log('Não foi possível salvar cheats:', e);
    }
  };

  Core.addCheat = function (name, code, description, type = 'Action Replay', system = null, rom = null) {
    const cheat = {
      id: Date.now(),
      name: name || 'Cheat sem nome',
      code: code || '----',
      description: description || '',
      type: type,
      // Sistema para o qual o código foi criado ('nds'|'gba'|'snes'|'any');
      // null = vale para todos (cheats antigos).
      system: system,
      // ROM específica (nome do arquivo) — cheat "por jogo"; null = vale
      // para qualquer jogo do sistema.
      rom: rom,
      enabled: false,
      created: Date.now()
    };
    Core.cheats.push(cheat);
    Core.saveCheats();
    return cheat;
  };

  Core.removeCheat = function (id) {
    Core.cheats = Core.cheats.filter((c) => c.id !== id);
    Core.saveCheats();
  };

  Core.toggleCheat = function (id) {
    const cheat = Core.cheats.find((c) => c.id === id);
    if (cheat) {
      cheat.enabled = !cheat.enabled;
      Core.saveCheats();
      return cheat.enabled;
    }
    return false;
  };

  Core.getCheats = function () {
    return Core.cheats;
  };

  Core.getActiveCheats = function () {
    return Core.cheats.filter((c) => c.enabled);
  };

  // Repassa os cheats ativos ao núcleo real (NDS: melonDS AR; GBA: mGBA
  // GameShark/VBA; SNES: Snes9x address=value).
  Core.syncCheats = async function () {
    if (!window.WasmIntegration || !window.WasmIntegration.isActive()) return;
    if (!window.WasmIntegration.cheatsSupported || !window.WasmIntegration.cheatsSupported()) {
      const sys = window.WasmIntegration.system ? window.WasmIntegration.system() : null;
      Core.toast(sys === 'n64' ? 'Cheats ainda não suportados para N64' : 'Carregue um jogo para aplicar cheats');
      return;
    }
    try {
      await window.WasmIntegration.syncCheats(Core.getCheats());
      Core.toast('Cheats aplicados ao jogo');
    } catch (e) {
      console.error('syncCheats:', e);
      Core.toast('Erro nos cheats: ' + (e.message || e));
    }
  };

  // ===== Histórico de ROMs recentes =====
  Core.recentRoms = [];
  const MAX_RECENT = 5;

  Core.loadRecentRoms = function () {
    try {
      const saved = localStorage.getItem('nds_recent_roms');
      if (saved) {
        Core.recentRoms = JSON.parse(saved);
      }
    } catch (e) {
      Core.recentRoms = [];
      console.log('Não foi carregar histórico:', e);
    }
  };

  Core.saveRecentRoms = function () {
    try {
      localStorage.setItem('nds_recent_roms', JSON.stringify(Core.recentRoms));
    } catch (e) {
      console.log('Não foi salvar histórico:', e);
    }
  };

  Core.addRecentRom = function (romName, romType) {
    // Remove se já existe
    Core.recentRoms = Core.recentRoms.filter((r) => r.name !== romName);
    // Adiciona no início
    Core.recentRoms.unshift({
      name: romName,
      type: romType,
      timestamp: Date.now()
    });
    // Mantém apenas os MAX_RECENT
    Core.recentRoms = Core.recentRoms.slice(0, MAX_RECENT);
    Core.saveRecentRoms();
  };

  Core.getRecentRoms = function () {
    return Core.recentRoms;
  };

  // ===== Tema Escuro/Claro =====
  Core.theme = 'dark'; // 'dark' ou 'light'

  Core.loadTheme = function () {
    try {
      const saved = localStorage.getItem('nds_theme');
      if (saved) {
        Core.theme = saved;
      }
      Core.applyTheme();
    } catch (e) {
      Core.theme = 'dark';
      Core.applyTheme();
    }
  };

  Core.saveTheme = function () {
    try {
      localStorage.setItem('nds_theme', Core.theme);
    } catch (e) {
      console.log('Não foi salvar tema:', e);
    }
  };

  Core.toggleTheme = function () {
    Core.theme = Core.theme === 'dark' ? 'light' : 'dark';
    Core.saveTheme();
    Core.applyTheme();
    return Core.theme;
  };

  Core.applyTheme = function () {
    const root = document.documentElement;
    if (Core.theme === 'light') {
      root.setAttribute('data-theme', 'light');
      document.body.style.background = '#f0f0f0';
    } else {
      root.removeAttribute('data-theme');
      document.body.style.background = '#1a1a1a';
    }
  };

  // Mostra lista de ROMs de um ZIP para o usuário escolher qual carregar
  Core.showZipRomList = function (zipInfo) {
    return new Promise((resolve) => {
      // Cria overlay de seleção
      const overlay = document.createElement('div');
      overlay.style.position = 'fixed';
      overlay.style.inset = '0';
      overlay.style.background = 'rgba(0,0,0,0.8)';
      overlay.style.zIndex = '300';
      overlay.style.display = 'flex';
      overlay.style.flexDirection = 'column';
      overlay.style.alignItems = 'center';
      overlay.style.justifyContent = 'center';
      overlay.style.fontFamily = 'Courier New, monospace';
      overlay.style.color = '#fff';

      let html = `
        <div style="background:#e0e0e0; color:#000; padding:20px; border-radius:8px; max-width:90%; max-height:90%; overflow-y:auto;">
          <h2 style="margin-top:0; color:#d00;">ZIP: ${zipInfo.zipName}</h2>
          <p>Selecione uma ROM para carregar:</p>
          <div style="max-height:300px; overflow-y:auto; border:1px solid #ccc; padding:10px;">
      `;

      zipInfo.roms.forEach((r, i) => {
        html += `
          <div style="padding:8px; border-bottom:1px solid #ccc; cursor:pointer;" onclick="selectZipRom(${i})">
            <strong>${r.name}</strong> <span style="color:#666; font-size:11px;">(${r.ext})</span>
          </div>
        `;
      });

      html += `
          </div>
          <div style="margin-top:15px; text-align:center;">
            <button onclick="closeZipRomList()" style="padding:8px 16px; background:#d00; color:#fff; border:none; border-radius:4px; cursor:pointer;">Cancelar</button>
          </div>
        </div>
      `;

      overlay.innerHTML = html;
      document.body.appendChild(overlay);

      // Funções globais temporárias
      window.selectZipRom = (index) => {
        const chosen = zipInfo.roms[index];
        RomLoader.extractFromZip(chosen.entry).then((rom) => {
          document.body.removeChild(overlay);
          window.selectZipRom = null;
          window.closeZipRomList = null;
          resolve(rom);
        }).catch((err) => {
          alert('Erro ao extrair ROM: ' + err.message);
        });
      };

      window.closeZipRomList = () => {
        document.body.removeChild(overlay);
        window.selectZipRom = null;
        window.closeZipRomList = null;
        resolve(null);
      };
    });
  };

  Core.openRomLoader = function () {
    if ($romLoader) $romLoader.classList.remove('hidden');
    if ($systemMenu) $systemMenu.classList.add('hidden');
  };

  Core.returnToMenu = function () {
    state.running = false;
    state.system = null;
    state.rom = null;
    Core.pausedForMenu = false;
    Core.setDemoBadge(false);
    clearScreens();

    // Desliga o núcleo real (WASM) se estiver ativo
    if (window.WasmIntegration) {
      window.WasmIntegration.stop();
    }

    // Desliga o núcleo WASM/JNI se estiver ativo
    if (!EmulatorCore.isDemo()) {
      EmulatorCore.shutdown();
    }

    if ($systemMenu) $systemMenu.classList.remove('hidden');
    if ($romLoader) $romLoader.classList.add('hidden');
    Core.updateMenuStatus('Menu do sistema');
  };

  Core.updateMenuStatus = function (msg) {
    const el = $id('menu-status');
    if (el) el.textContent = msg;
  };

  Core.showSystemMenu = function () {
    if ($systemMenu) $systemMenu.classList.remove('hidden');
    if ($romLoader) $romLoader.classList.add('hidden');
    if (Menu.renderSystemIcons) Menu.renderSystemIcons();
    if (Menu.focusFirst) Menu.focusFirst();
    Core.loadRomList();
  };

  Core.loadRomList = function () {
    return fetch('roms/roms.json')
      .then((r) => {
        if (!r.ok) return [];
        return r.json();
      })
      .then((roms) => {
        if (Menu.renderRomList) Menu.renderRomList(roms);
        return roms;
      })
      .catch((err) => {
        console.log('Não foi possível carregar lista de ROMs:', err.message);
        if (Menu.renderRomList) Menu.renderRomList([]);
      });
  };

  // Combo SELECT+START (teclado ou gamepad BT) = pausar/retomar,
  // padrão clássico de emuladores portáteis.
  let _lastStart = 0, _lastSelect = 0;
  function comboPause() {
    _lastStart = 0; _lastSelect = 0;
    if (state.running && window.WasmIntegration && window.WasmIntegration.isActive()) {
      Core.togglePauseMenu();
    } else if (state.running) {
      Core.returnToMenu();
    } else {
      Core.openRomLoader();
    }
  }
  window.addEventListener('keydown', (e) => {
    const isStart = e.key === 'Enter' || e.key === 'GAMEPAD_START';
    const isSelect = e.key === 'Shift' || e.key === 'GAMEPAD_SELECT';
    if (!isStart && !isSelect) return;
    const now = Date.now();
    if (isStart) {
      if (_lastSelect && now - _lastSelect < 450) comboPause();
      _lastStart = now;
    } else {
      if (_lastStart && now - _lastStart < 450) comboPause();
      _lastSelect = now;
    }
  });

  // Navegação do menu por D-pad/setas + ativação com A/Enter.
  // Funciona no menu principal E no menu de pausa (jogo pausado).
  // Cobre também os GAMEPAD_* que a MainActivity injeta do controle BT.
  const NAV_ALIAS = {
    GAMEPAD_DPAD_UP: 'ArrowUp', GAMEPAD_DPAD_DOWN: 'ArrowDown',
    GAMEPAD_DPAD_LEFT: 'ArrowLeft', GAMEPAD_DPAD_RIGHT: 'ArrowRight',
    GAMEPAD_A: 'z', GAMEPAD_START: 'Enter',
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      if (!$systemMenu || $systemMenu.classList.contains('hidden')) return;
      const k = NAV_ALIAS[e.key] || e.key;
      if (k === 'ArrowUp') { Menu.moveFocus('up'); e.preventDefault(); }
      else if (k === 'ArrowDown') { Menu.moveFocus('down'); e.preventDefault(); }
      else if (k === 'ArrowLeft') { Menu.moveFocus('left'); e.preventDefault(); }
      else if (k === 'ArrowRight') { Menu.moveFocus('right'); e.preventDefault(); }
      else if (k === 'z' || k === 'Enter') { Menu.activateFocused(); e.preventDefault(); }
    });
  }

  return Core;
})();

// Inicia quando o DOM estiver pronto
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => Core.init());
} else {
  Core.init();
}
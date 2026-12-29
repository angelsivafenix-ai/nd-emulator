/* =====================================================================
   NDS Emulator — driver N64 (N64Wasm: núcleo ParaLLEl N64 em WASM)

   Base: N64Wasm (c) 2021 Neil Barkhina, MIT — wrapper; núcleo ParaLLEl
   N64 é GPL (fonte: https://github.com/libretro/parallel-n64).

   Como funciona (padrão do N64Wasm, adaptado ao app):
   - O glue do emscripten é NÃO-modularizado: configura window.Module
     ANTES de injetar <script> (canvas, callbacks). O id do canvas é
     'canvas' (hardcoded no glue gerado).
   - Boot: FS.writeFile(assets.zip, config.txt, game.sra, custom.v64)
     → Module.callMain(['custom.v64']).
   - Loop: a emulação roda DENTRO do callback de áudio
     (_runMainLoop a cada quantum) — pacing mais preciso que rAF.
   - Input: o núcleo lê SDL2 (scancodes do config.txt). Os controles
     touch do app disparam teclas na window; este driver REENVIa pro
     canvas (bubbles) com guarda anti-recursão. Gamepad BT: o SDL2 do
     emscripten converte a Gamepad API sozinho (Joy_Mapping_* do config).
   - Saves: SRAM/EEP/FLA em game.sra/game.eep/game.fla (o núcleo auto-
     salva e avisa via myApp.ExportSraEvent). Save states: savestate.gz
     (_neil_serialize/_neil_unserialize).
   ===================================================================== */

const AUDIOBUFFSIZE = 1024;
const RING_SIZE = 64000; // Int16 (L,R entrelaçados) — fixo no núcleo

/* --- config.txt: mapeamento de teclas (35 linhas, \r\n) ---------------
 * O núcleo lê: linhas 0-10 = códigos SDL do gamepad (padrão N64Wasm,
 * funciona com gamepad BT via Gamepad API do emscripten); 11-29 =
 * teclas do teclado (mapeadas pros controles touch do app);
 * 30-32 = carregar eep/sra/fla; 33 = FPS; 34 = swap sticks.
 * Teclas touch: setas=direcional+stick, z=A, x=B, s=Z, a=Cima,
 * l=L, r=R, Enter=Start. SELECT (Shift) e MENU (Escape) não são
 * mapeados (o app os usa; Menu N64 fica na crase, sem botão).
 * -------------------------------------------------------------------- */
function buildN64Config(hasSra) {
  const lines = [
    '12', '13', '14', '15',            // Joy: Up, Down, Left, Right (SDL codes)
    '0', '2', '9', '4', '6', '5', '11', // Joy: A, B, Start, Z, L, R, Menu
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', // D-pad
    'Enter',                            // Start
    'a', 'v', 'g', 'b',                 // C-up, C-down, C-left, C-right
    's', 'l', 'r', 'x', 'z',            // Z, L, R, B, A
    '`',                                // Menu (sem botão touch — evita Escape)
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', // stick analógico
    '0', hasSra ? '1' : '0', '0',       // load eep, sra, fla
    '0',                                // showFPS
    '0',                                // swapSticks
  ];
  if (lines.length !== 35) throw new Error('n64: config incompleto');
  return lines.join('\r\n') + '\r\n';
}

function loadScript(url) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Falha ao carregar n64wasm.js'));
    document.head.appendChild(s);
  });
}

export async function createN64(opts) {
  const { canvas, romBytes, saveBytes = null, onStatus = () => {}, onSramReady = null } = opts;
  const recordLog = (lvl, t) => onStatus({ level: lvl, text: t });

  if (!canvas || canvas.id !== 'canvas') {
    throw new Error('n64: o canvas precisa ter id="canvas" (hardcoded no glue do N64Wasm)');
  }

  /* --- callbacks C→JS (EM_ASM myApp.*) ------------------------------- */
  const getFS = () => Module.FS || window.FS;

  window.myApp = {
    SaveStateEvent: () => { /* saveState() lê o arquivo diretamente */ },
    ExportSraEvent: () => {
      // O núcleo auto-salvou a SRAM (save point do jogo) → repassa ao app
      try {
        if (onSramReady) onSramReady(getFS().readFile('game.sra'));
      } catch (e) { /* arquivo pode não existir ainda */ }
    },
    ExportEepEvent: () => {},
    ExportFlaEvent: () => {},
    loadCloud: () => {},
    saveCloud: () => {},
    fullscreen: () => {},
  };

  /* --- Module + carregamento do glue ---------------------------------- */
  const Module = {
    canvas,
    noExitRuntime: true,
    print: (t) => recordLog('info', String(t)),
    printErr: (t) => recordLog('err', String(t)),
  };
  window.Module = Module;

  const runtimeReady = new Promise((resolve) => {
    Module.onRuntimeInitialized = () => resolve();
  });
  // O glue NÃO-modularizado declara `var Module = typeof Module !== "undefined"
  // ? Module : {}` — se o objeto antigo ficar em window.Module, reutiliza
  // canvas/callbacks da partida anterior ao trocar de jogo.
  delete window.Module;
  window.Module = Module;
  await loadScript(new URL('../lib/n64/n64wasm.js', import.meta.url).href);

  // Sempre espera onRuntimeInitialized: é ali que o emscripten roda FS.init()
  // (antes disso FS.root é null). _runMainLoop já existe antes do wasm
  // terminar de instanciar, por isso NÃO basta checar a export.
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('N64: runtime não inicializou (20s)')), 20000);
    runtimeReady.then(() => { clearTimeout(t); resolve(); }, (e) => { clearTimeout(t); reject(e); });
  });

  /* --- filesystem: assets, config, SRAM, ROM --------------------------
   * ATENÇÃO: este build do emscripten NÃO faz Module["FS"]=FS — o FS é
   * a variável global `var FS` do glue (window.FS), como no script.js
   * original do N64Wasm. Usar Module.FS dava "Cannot read properties of
   * undefined (reading 'writeFile')". */
  const FS = getFS();
  if (!FS || typeof FS.writeFile !== 'function') {
    throw new Error('N64: filesystem do emscripten indisponível');
  }
  const assetsResp = await fetch(new URL('../lib/n64/assets.zip', import.meta.url).href);
  if (!assetsResp.ok) throw new Error('N64: assets.zip não encontrado (' + assetsResp.status + ')');
  FS.writeFile('assets.zip', new Uint8Array(await assetsResp.arrayBuffer()));
  FS.writeFile('config.txt', buildN64Config(!!(saveBytes && saveBytes.length)));
  if (saveBytes && saveBytes.length) {
    FS.writeFile('game.sra', saveBytes);
    recordLog('info', 'SRAM restaurada (' + saveBytes.length + ' bytes)');
  }
  FS.writeFile('custom.v64', romBytes);

  // Força preserveDrawingBuffer no contexto WebGL criado pelo SDL2 do glue,
  // para snapshot() dos save states poder ler o frame do canvas.
  if (typeof Module.createContext === 'function') {
    const origCreateContext = Module.createContext;
    Module.createContext = (c, useWebGL, setInModule, attrs) =>
      origCreateContext(c, useWebGL, setInModule,
        Object.assign({}, attrs || {}, { preserveDrawingBuffer: true }));
  }

  Module.callMain(['custom.v64']);
  recordLog('info', 'N64 main() rodando');

  /* --- áudio (loop da emulação dentro do callback) --------------------- */
  let audioCtx = null, gainNode = null, pcm = null;
  let audioReadPos = 0, audioLock = false, paused = false;
  let volume = 1, speed = 1;

  const ringView = () =>
    new Int16Array(Module.HEAP16.buffer, Module._neilGetSoundBufferResampledAddress(), RING_SIZE);

  const hasEnoughSamples = (writePos) => {
    let rp = audioReadPos;
    for (let s = 0; s < AUDIOBUFFSIZE; s++) {
      if (writePos !== rp) {
        rp += 2;
        if (rp >= RING_SIZE) rp = 0;
      } else {
        return false;
      }
    }
    return true;
  };

  const onAudioProcess = (ev) => {
    if (audioLock) return;
    audioLock = true;
    try {
      const out1 = ev.outputBuffer.getChannelData(0);
      const out2 = ev.outputBuffer.getChannelData(1);
      const loops = speed > 1 ? 2 : 1;
      let writePos = 0;
      if (!paused) {
        for (let i = 0; i < loops; i++) Module._runMainLoop();
        writePos = Module._neilGetAudioWritePosition();
        if (!hasEnoughSamples(writePos)) {
          Module._runMainLoop();
          writePos = Module._neilGetAudioWritePosition();
        }
      }
      const buf = ringView();
      for (let s = 0; s < AUDIOBUFFSIZE; s++) {
        // No FF (2x) o áudio fica mudo (mesma política do NDS) e o ring
        // é drenado 2x para acompanhar os 2 frames de emulação por quantum.
        if (!paused && speed === 1 && writePos !== audioReadPos) {
          out1[s] = buf[audioReadPos] / 32768;
          out2[s] = buf[(audioReadPos + 1) % RING_SIZE] / 32768;
        } else {
          out1[s] = 0;
          out2[s] = 0;
        }
        if (!paused) {
          audioReadPos += 2;
          if (audioReadPos >= RING_SIZE) audioReadPos = 0;
          if (speed > 1) {
            audioReadPos += 2;
            if (audioReadPos >= RING_SIZE) audioReadPos = 0;
          }
        }
      }
    } catch (e) {
      recordLog('err', 'audio: ' + ((e && e.message) || e));
    }
    audioLock = false;
  };

  const initAudio = () => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) throw new Error('N64: Web Audio indisponível');
    audioCtx = new Ctx({ latencyHint: 'interactive', sampleRate: 44100 });
    gainNode = audioCtx.createGain();
    gainNode.gain.value = volume;
    gainNode.connect(audioCtx.destination);
    pcm = audioCtx.createScriptProcessor(AUDIOBUFFSIZE, 2, 2);
    pcm.onaudioprocess = onAudioProcess;
    pcm.connect(gainNode);
  };

  /* --- input: reenvio window → canvas (com guarda anti-recursão) ------ */
  let relaying = false;
  const makeRelay = (type) => (e) => {
    if (relaying) return;
    relaying = true;
    try {
      canvas.dispatchEvent(new KeyboardEvent(type, { key: e.key, bubbles: true }));
    } catch (err) { /* ignore */ }
    relaying = false;
  };
  const onWinKeyDown = makeRelay('keydown');
  const onWinKeyUp = makeRelay('keyup');
  window.addEventListener('keydown', onWinKeyDown);
  window.addEventListener('keyup', onWinKeyUp);

  /* --- API do player ---------------------------------------------------- */
  const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));

  const player = {
    start() {
      initAudio();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    },
    pause() {
      paused = true;
      if (audioCtx) audioCtx.suspend().catch(() => {});
    },
    resume() {
      paused = false;
      if (audioCtx) audioCtx.resume().catch(() => {});
    },
    setVolume(v) {
      volume = clamp01(v);
      if (gainNode) gainNode.gain.value = volume;
    },
    setMuted(m) {
      if (gainNode) gainNode.gain.value = m ? 0 : volume;
    },
    /** Fast-forward 2x (áudio mudo durante o FF). */
    setSpeed(mult) {
      speed = Number(mult) > 1 ? 2 : 1;
    },
    /** Miniatura do frame atual (JPEG dataURL 128x96) p/ save states. */
    snapshot() {
      try {
        const small = document.createElement('canvas');
        small.width = 128; small.height = 96;
        const ctx = small.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(canvas, 0, 0, small.width, small.height);
        return small.toDataURL('image/jpeg', 0.6);
      } catch (e) { return null; }
    },
    /** Save state (gz). O jogo precisa ter carregado. */
    saveState() {
      Module._neil_serialize();
      try {
        return getFS().readFile('savestate.gz');
      } catch (e) {
        throw new Error('N64: falha ao salvar estado');
      }
    },
    loadState(bytes) {
      try {
        getFS().writeFile('savestate.gz', bytes);
        Module._neil_unserialize();
        return true;
      } catch (e) {
        recordLog('err', 'loadState: ' + ((e && e.message) || e));
        return false;
      }
    },
    /** SRAM atual (para backup/auto-save fora do ciclo do núcleo). */
    exportSram() {
      try {
        Module._neil_export_sra();
        return getFS().readFile('game.sra');
      } catch (e) {
        return null;
      }
    },
    dispose() {
      // Save final da SRAM (dispara ExportSraEvent → app persiste)
      try { Module._neil_export_sra(); } catch (e) { /* núcleo pode não estar ativo */ }
      paused = false;
      try { if (pcm) { pcm.onaudioprocess = null; pcm.disconnect(); } } catch (e) {}
      try { if (audioCtx) audioCtx.close(); } catch (e) {}
      window.removeEventListener('keydown', onWinKeyDown);
      window.removeEventListener('keyup', onWinKeyUp);
      window.myApp = {};
    },
  };

  return player;
}
/* =====================================================================
    NDS Emulator - Integração com núcleos reais (WebAssembly)
    - Nintendo DS  -> melonDS (melonDS DS v1.4.0, lib/melonds/)
    - GBA/GBC/GB   -> mGBA    (lib/mgba/)

    Carregado como <script type="module"> pelo index.html.
    Expõe window.WasmIntegration para o core.js clássico usar.
    ===================================================================== */

const W = window.WasmIntegration = { ready: false, loadError: null };

let VideoPlayer = null;    // player.js (melonDS) — importado dinamicamente
let MgbaSDK = null;        // mgba.sdk.js
let Snes9xSDK = null;      // snes9x.sdk.js
let ndsPlayer = null;      // VideoPlayer (melonDS, threads — exige SAB)
let ndsSimple = null;      // driver sem threads (melonds-nt) — WebViews sem SAB
let gbaPlay = null;        // MgbaPlay (mGBA)
let snesPlay = null;       // Snes9xPlay (Snes9x)
let n64Player = null;      // N64Wasm (ParaLLEl N64)
let activeSystem = null;   // 'nds' | 'gba' | 'snes'
let detachers = [];        // funções de limpeza de input/listeners

// Imports dinâmicos com diagnóstico visível: se um SDK falhar (arquivo
// faltando, WebView antigo, etc.), o usuário vê o motivo em vez do app
// cair no modo demo em silêncio.
(async () => {
  try {
    // ATENÇÃO: este módulo vive em js/ — o lib/ fica um nível ACIMA (../lib/)
    ({ VideoPlayer } = await import('../lib/melonds/js/player.js'));
    ({ default: MgbaSDK } = await import('../lib/mgba/mgba.sdk.js'));
    ({ default: Snes9xSDK } = await import('../lib/snes9x/snes9x.sdk.js'));
    W.ready = true;
    console.log('[WasmIntegration] núcleos carregados: melonDS (NDS) + mGBA (GBA/GBC/GB) + Snes9x (SNES)');
  } catch (e) {
    W.loadError = (e && e.message) || String(e);
    console.error('[WasmIntegration] FALHA ao carregar os núcleos WASM:', e);
    try {
      const t = document.getElementById('toast');
      if (t) {
        t.textContent = '⚠ Núcleos WASM não carregaram: ' + W.loadError + ' (veja 🩺 Diagnóstico no menu)';
        t.style.opacity = '1';
        setTimeout(() => { t.style.opacity = '0'; }, 10000);
      }
    } catch (e2) { /* toast opcional */ }
  }
})();

/* ------------------------------------------------------------------ */
/* Canvases das telas do app                                          */
/* ------------------------------------------------------------------ */

function ensureScreenCanvas(side) {
  const holder = document.getElementById(side === 'top' ? 'top-content' : 'bottom-content');
  if (!holder) return null;
  // Reutiliza o canvas que o core.js já criou (nunca recria: os contexts
  // do core.js apontam para ele)
  let canvas = holder.querySelector('canvas');
  if (!canvas) {
    holder.innerHTML = '';
    canvas = document.createElement('canvas');
    canvas.className = 'emu-screen';
    canvas.style.cssText = 'width:100%;height:100%;display:block;background:#000;image-rendering:pixelated;object-fit:contain;';
    holder.appendChild(canvas);
  }
  if (canvas.width !== 256) canvas.width = 256;
  if (canvas.height !== 192) canvas.height = 192;
  return canvas;
}

// Palco overlay para os SDKs (mGBA/Snes9x) montarem seu próprio canvas,
// sem destruir o canvas das telas do app
function mountStage(side) {
  const holder = document.getElementById(side === 'top' ? 'top-content' : 'bottom-content');
  if (!holder) return null;
  const canvas = ensureScreenCanvas(side);
  if (canvas) canvas.style.display = 'none';
  let stage = holder.querySelector('.wasm-stage');
  if (!stage) {
    stage = document.createElement('div');
    stage.className = 'wasm-stage';
    stage.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#000;';
    holder.appendChild(stage);
  }
  stage.style.display = 'flex';
  return stage;
}

function unmountStage(side) {
  const holder = document.getElementById(side === 'top' ? 'top-content' : 'bottom-content');
  if (!holder) return;
  holder.querySelectorAll('.wasm-stage').forEach((el) => el.remove());
  const canvas = ensureScreenCanvas(side);
  if (canvas) canvas.style.display = 'block';
}

// GBA/SNES usam uma tela só: no landscape a tela de baixo some e o jogo
// ocupa a largura toda
function setBottomScreenVisible(visible) {
  const el = document.getElementById('bottom-screen');
  if (el) el.style.display = visible ? '' : 'none';
}

function clearScreenCanvas(side) {
  const holder = document.getElementById(side === 'top' ? 'top-content' : 'bottom-content');
  if (!holder) return;
  const canvas = holder.querySelector('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

function drawScreenMessage(side, text) {
  const canvas = ensureScreenCanvas(side);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = '#0f0';
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = text.split('\n');
  lines.forEach((ln, i) => ctx.fillText(ln, 128, 96 + (i - (lines.length - 1) / 2) * 16));
}

/* ------------------------------------------------------------------ */
/* Persistência de saves (.sav) em IndexedDB                           */
/* ------------------------------------------------------------------ */

function openSaveDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('ndsemu_saves', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('saves');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveGet(key) {
  try {
    const db = await openSaveDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readonly');
      const req = tx.objectStore('saves').get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch { return null; }
}

async function savePut(key, bytes) {
  try {
    const db = await openSaveDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(bytes, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch { /* não bloqueia o jogo */ }
}

/* ------------------------------------------------------------------ */
/* melonDS: detecção de SIMD                                           */
/* ------------------------------------------------------------------ */

// Módulo wasm mínimo com v128.const: WebAssembly.validate() só retorna true
// com suporte a WASM SIMD (Chrome 92+). WebViews antigos → false → o
// startNdsSimple usa o build baseline (roda em qualquer WebView com WASM).
const SIMD_PROBE_B64 = 'AGFzbQEAAAABBQFgAAF7AwIBAAcFAQFmAAAKFgEUAP0MAAAAAAAAAAAAAAAAAAAAAAs=';
let _simdSupported = null;
function simdSupported() {
  if (_simdSupported !== null) return _simdSupported;
  try {
    const bin = atob(SIMD_PROBE_B64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    _simdSupported = typeof WebAssembly !== 'undefined' && WebAssembly.validate(bytes);
  } catch (e) {
    _simdSupported = false;
  }
  return _simdSupported;
}

/* ------------------------------------------------------------------ */
/* Nintendo DS — melonDS WASM                                          */
/* ------------------------------------------------------------------ */

// Teclas do app (touch controls + gamepad via MainActivity) -> botões do melonDS
const NDS_KEYMAP = {
  ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT',
  z: 'A', x: 'B', a: 'X', s: 'Y', l: 'L', r: 'R',
  Enter: 'START', Shift: 'SELECT',
  GAMEPAD_DPAD_UP: 'UP', GAMEPAD_DPAD_DOWN: 'DOWN',
  GAMEPAD_DPAD_LEFT: 'LEFT', GAMEPAD_DPAD_RIGHT: 'RIGHT',
  GAMEPAD_A: 'A', GAMEPAD_B: 'B', GAMEPAD_X: 'X', GAMEPAD_Y: 'Y',
  GAMEPAD_L: 'L', GAMEPAD_R: 'R',
  GAMEPAD_START: 'START', GAMEPAD_SELECT: 'SELECT',
};

// Frames XRGB8888 (bytes B,G,R,X) -> dois ImageData 256x192 (tela sup./inf.)
let topImageData = null, botImageData = null;

function blitNdsFrame() {
  if (!ndsPlayer) return;
  const f = ndsPlayer.getFrame();
  if (!f) return;
  blitNdsFrameData(f);
}

function blitNdsFrameData(f) {
  const topCanvas = ensureScreenCanvas('top');
  const botCanvas = ensureScreenCanvas('bottom');
  if (!topCanvas || !botCanvas) return;
  const topCtx = topCanvas.getContext('2d');
  const botCtx = botCanvas.getContext('2d');

  if (f.rotation !== 0 || f.width !== 256 || f.height !== 384) {
    // Raro (jogos que giram a tela): desenha o frame inteiro numa tela só
    const tmp = document.createElement('canvas');
    tmp.width = f.width; tmp.height = f.height;
    const tmpCtx = tmp.getContext('2d');
    const img = tmpCtx.createImageData(f.width, f.height);
    const src = new Uint32Array(f.data.buffer, f.data.byteOffset, f.data.byteLength >> 2);
    const dst = new Uint32Array(img.data.buffer);
    const strideWords = f.stride >> 2;
    for (let y = 0; y < f.height; y++) {
      for (let x = 0; x < f.width; x++) {
        dst[y * f.width + x] = (src[y * strideWords + x] & 0x00ffffff) | 0xff000000;
      }
    }
    tmpCtx.putImageData(img, 0, 0);
    topCtx.imageSmoothingEnabled = false;
    topCtx.fillStyle = '#000';
    topCtx.fillRect(0, 0, 256, 192);
    topCtx.drawImage(tmp, 0, 0, 256, 192);
    return;
  }

  if (!topImageData) topImageData = topCtx.createImageData(256, 192);
  if (!botImageData) botImageData = botCtx.createImageData(256, 192);
  const top32 = new Uint32Array(topImageData.data.buffer);
  const bot32 = new Uint32Array(botImageData.data.buffer);
  const src = new Uint32Array(f.data.buffer, f.data.byteOffset, f.data.byteLength >> 2);
  const strideWords = f.stride >> 2;
  for (let y = 0; y < 192; y++) {
    const rowTop = y * strideWords;
    const rowBot = (y + 192) * strideWords;
    const out = y * 256;
    for (let x = 0; x < 256; x++) {
      top32[out + x] = (src[rowTop + x] & 0x00ffffff) | 0xff000000;
      bot32[out + x] = (src[rowBot + x] & 0x00ffffff) | 0xff000000;
    }
  }
  topCtx.putImageData(topImageData, 0, 0);
  botCtx.putImageData(botImageData, 0, 0);
}

/* ------------------------------------------------------------------ */
/* NDS sem threads: driver simples (main thread, sem SAB)              */
/* ------------------------------------------------------------------ */

async function startNdsSimple(romBytes, saveKey) {
  const { createSimpleNds } = await import('./nds-simple.js');
  const saved = await saveGet(saveKey);
  const mkOpts = (moduleUrl) => ({
    moduleUrl: new URL(moduleUrl, import.meta.url).href,
    romBytes,
    saveBytes: saved,
    onFrame: (f) => { try { blitNdsFrameData(f); } catch { /* frame inválido */ } },
    onSave: (bytes) => { savePut(saveKey, bytes); },
    onStatus: (m) => { if (m.level === 'err') console.warn('[melonDS-nt]', m.text); },
  });
  // melonDS sem threads: SIMD (rápido) quando o WebView suporta (probe);
  // senão (ou se o SIMD falhar por qualquer motivo), o baseline em qualquer
  // WebView com WASM. A falha é limpa: o módulo é importado no início do
  // createSimpleNds, antes de áudio/loop — nada foi iniciado quando cai aqui.
  const urls = simdSupported()
    ? ['../lib/melonds-nt-simd/melonds.js', '../lib/melonds-nt/melonds.js']
    : ['../lib/melonds-nt/melonds.js', '../lib/melonds-nt-simd/melonds.js'];
  let simple = null;
  let lastErr = null;
  for (const u of urls) {
    try {
      simple = await createSimpleNds(mkOpts(u));
      break;
    } catch (e) {
      lastErr = e;
      console.warn('[melonDS] módulo falhou (' + u + '):', (e && e.message) || e);
    }
  }
  if (!simple) throw lastErr || new Error('melonDS: nenhum módulo carregou');
  ndsSimple = simple;
  activeSystem = 'nds';

  // Input: teclas do app (touch + gamepad BT via MainActivity)
  const pressed = new Set();
  const sendButton = (name, down) => {
    if (!ndsSimple) return;
    if (down && !pressed.has(name)) { pressed.add(name); ndsSimple.setButton(name, true); }
    if (!down && pressed.has(name)) { pressed.delete(name); ndsSimple.setButton(name, false); }
  };
  const onKeyDown = (e) => {
    const b = NDS_KEYMAP[e.key];
    if (b) { sendButton(b, true); if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); }
  };
  const onKeyUp = (e) => {
    const b = NDS_KEYMAP[e.key];
    if (b) sendButton(b, false);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  detachers.push(() => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  });

  detachers.push(simple.attachGamepad());
  const botCanvas = ensureScreenCanvas('bottom');
  if (botCanvas) detachers.push(simple.attachPointer(botCanvas));

  simple.start();
  simple.unlockAudio();
  W.applyAudioSettings();
  updateFfwdButton();

  // Reaplica cheats ativos do app
  try {
    // NB: Core é um const de topo (não fica em window) — usar typeof
    const cheats = (typeof Core !== 'undefined' && Core.getCheats) ? Core.getCheats() : [];
    if (cheats.some((c) => c.enabled)) {
      await W.syncCheats(cheats);
    }
  } catch (e) {
    console.warn('[WasmIntegration] falha ao reaplicar cheats:', e.message);
  }
}

async function startNds(rom) {
  const buffer = rom.buffer instanceof ArrayBuffer ? rom.buffer : rom.buffer.buffer;
  const romBytes = new Uint8Array(buffer);
  const saveKey = 'nds:' + rom.name;

  // WebView sem SharedArrayBuffer (o Android WebView não expõe, mesmo
  // atualizado): usa o driver SEM threads (build melonds-nt, thread
  // principal, sem Worker/SAB). O caminho com threads continua abaixo.
  if (typeof SharedArrayBuffer === 'undefined') {
    await startNdsSimple(romBytes, saveKey);
    return;
  }

  // Canvas oculto onde o player renderiza (nós fatiamos o frame nas 2 telas)
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-9999px;top:0;width:256px;height:384px;overflow:hidden;';
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 384;
  host.appendChild(canvas);
  document.body.appendChild(host);

  const saved = await saveGet(saveKey);

  ndsPlayer = await VideoPlayer.create({
    canvas,
    container: host,
    moduleUrl: new URL('./lib/melonds/melonds.js', location.href).href,
    backend: 'auto',
    threadedRenderer: true,
    audio: true,
    onStatus: (m) => { if (m.level === 'err') console.warn('[melonDS]', m.text); },
  });

  ndsPlayer.on('error', (e) => console.error('[melonDS]', e.code, e.message));
  ndsPlayer.on('frame', blitNdsFrame);

  await ndsPlayer.loadRom(romBytes, { save: saved });
  ndsPlayer.saves.onSave((bytes) => { savePut(saveKey, bytes); }, 500);

  // Input: teclado físico/toque do app (mapeia key -> botão diretamente)
  const pressed = new Set();
  const sendButton = (name, down) => {
    if (!ndsPlayer) return;
    if (down && !pressed.has(name)) { pressed.add(name); ndsPlayer.button(name, true); }
    if (!down && pressed.has(name)) { pressed.delete(name); ndsPlayer.button(name, false); }
  };
  const onKeyDown = (e) => {
    const b = NDS_KEYMAP[e.key];
    if (b) { sendButton(b, true); if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); }
  };
  const onKeyUp = (e) => {
    const b = NDS_KEYMAP[e.key];
    if (b) sendButton(b, false);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  detachers.push(() => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  });

  // Gamepad Bluetooth (API Gamepad nativa)
  detachers.push(ndsPlayer.attachGamepad());
  // Touch na tela inferior (pantalla touch do DS)
  const botCanvas = ensureScreenCanvas('bottom');
  if (botCanvas) detachers.push(ndsPlayer.attachPointer(botCanvas));

  ndsPlayer.start();
  ndsPlayer.unlockAudio();
  activeSystem = 'nds';
  W.applyAudioSettings();
  updateFfwdButton();

  // Reaplica cheats ativos do app (não derruba o jogo se um código falhar)
  try {
    // NB: Core é um const de topo (não fica em window) — usar typeof
    const cheats = (typeof Core !== 'undefined' && Core.getCheats) ? Core.getCheats() : [];
    if (cheats.some((c) => c.enabled)) {
      await W.syncCheats(cheats);
      console.log('[WasmIntegration] cheats ativos reaplicados');
    }
  } catch (e) {
    console.warn('[WasmIntegration] falha ao reaplicar cheats:', e.message);
  }
}

/* ------------------------------------------------------------------ */
/* SNES — Snes9x WASM                                                  */
/* ------------------------------------------------------------------ */

// Teclas do app -> KeyboardEvent.code do Snes9x (DEFAULT_KEYMAP dele:
// A=KeyS, B=KeyX, X=KeyA, Y=KeyZ, L=KeyQ, R=KeyW, START=Enter, SELECT=ShiftRight)
const SNES_KEYMAP = {
  ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight',
  z: 'KeyS',   // A
  x: 'KeyX',   // B
  a: 'KeyA',   // X
  s: 'KeyZ',   // Y
  l: 'KeyQ',   // L
  r: 'KeyW',   // R
  Enter: 'Enter',
  Shift: 'ShiftRight',
  GAMEPAD_DPAD_UP: 'ArrowUp', GAMEPAD_DPAD_DOWN: 'ArrowDown',
  GAMEPAD_DPAD_LEFT: 'ArrowLeft', GAMEPAD_DPAD_RIGHT: 'ArrowRight',
  GAMEPAD_A: 'KeyS', GAMEPAD_B: 'KeyX', GAMEPAD_X: 'KeyA', GAMEPAD_Y: 'KeyZ',
  GAMEPAD_L: 'KeyQ', GAMEPAD_R: 'KeyW',
  GAMEPAD_START: 'Enter', GAMEPAD_SELECT: 'ShiftRight',
};

async function startSnes(rom) {
  const buffer = rom.buffer instanceof ArrayBuffer ? rom.buffer : rom.buffer.buffer;

  // O SDK monta o próprio canvas dentro do palco overlay
  const mountDiv = mountStage('top');
  if (!mountDiv) throw new Error('Tela superior não encontrada');
  setBottomScreenVisible(false);

  const sdk = new Snes9xSDK();
  snesPlay = await sdk
    .options({ region: 'auto', aspect: '4:3', cropOverscan: true, gamepads: true, escMenu: false })
    .assets({ rom: () => buffer })
    .storage({ namespace: 'ndsemu' })
    .mount(mountDiv)
    .start();

  // Teclas do app (touch + gamepad virtual da MainActivity) -> codes do Snes9x
  const synth = (type, key) => {
    const code = SNES_KEYMAP[key];
    if (!code) return;
    mountDiv.dispatchEvent(new KeyboardEvent(type, { code, key: '', bubbles: true }));
  };
  const onKeyDown = (e) => synth('keydown', e.key);
  const onKeyUp = (e) => synth('keyup', e.key);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  detachers.push(() => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  });

  activeSystem = 'snes';
  W.applyAudioSettings();
  updateFfwdButton();
  // Reaplica cheats ativos do app (Snes9x address=value)
  try {
    const cheats = (typeof Core !== 'undefined' && Core.getCheats) ? Core.getCheats() : [];
    if (cheats.some((c) => c.enabled)) await W.syncCheats(cheats);
  } catch (e) {
    console.warn('[WasmIntegration] falha ao reaplicar cheats SNES:', e.message);
  }
}

/* ------------------------------------------------------------------ */
/* GBA / GBC / GB — mGBA WASM                                          */
/* ------------------------------------------------------------------ */

// Teclas do app -> KeyboardEvent.code que o mGBA entende (DEFAULT_KEYMAP dele)
const GBA_KEYMAP = {
  ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight',
  z: 'KeyX',   // A no mapa do mGBA
  x: 'KeyZ',   // B no mapa do mGBA
  l: 'KeyA',   // L
  r: 'KeyS',   // R
  Enter: 'Enter',
  Shift: 'ShiftRight',
  GAMEPAD_DPAD_UP: 'ArrowUp', GAMEPAD_DPAD_DOWN: 'ArrowDown',
  GAMEPAD_DPAD_LEFT: 'ArrowLeft', GAMEPAD_DPAD_RIGHT: 'ArrowRight',
  GAMEPAD_A: 'KeyX', GAMEPAD_B: 'KeyZ',
  GAMEPAD_L: 'KeyA', GAMEPAD_R: 'KeyS',
  GAMEPAD_START: 'Enter', GAMEPAD_SELECT: 'ShiftRight',
};

/* ------------------------------------------------------------------ */
/* N64 — N64Wasm (ParaLLEl N64 em WASM)                               */
/* ------------------------------------------------------------------ */

async function startN64(rom) {
  const buffer = rom.buffer instanceof ArrayBuffer ? rom.buffer : rom.buffer.buffer;
  const romBytes = new Uint8Array(buffer);

  // O glue do N64Wasm usa o canvas de id 'canvas' (hardcoded)
  const mountDiv = mountStage('top');
  if (!mountDiv) throw new Error('Tela superior não encontrada');
  setBottomScreenVisible(false);

  const canvas = document.createElement('canvas');
  canvas.id = 'canvas';
  canvas.width = 640;
  canvas.height = 480;
  canvas.style.cssText = 'width:100%;height:100%;object-fit:contain;background:#000;display:block;';
  mountDiv.innerHTML = '';
  mountDiv.appendChild(canvas);

  const saved = await saveGet('n64:' + rom.name);
  const { createN64 } = await import('./n64.js');
  const player = await createN64({
    canvas,
    romBytes,
    saveBytes: saved,
    onStatus: (m) => { if (m && m.level === 'err') console.warn('[N64]', m.text); },
    // O núcleo auto-salva a SRAM nos save points → persiste no IndexedDB
    onSramReady: (bytes) => {
      try { savePut('n64:' + rom.name, bytes); } catch (e) { /* não bloqueia */ }
    },
  });
  n64Player = player;
  activeSystem = 'n64';

  player.start();
  W.applyAudioSettings();
  updateFfwdButton(); // FF 2x disponível também no N64
}

async function startGba(rom) {
  const buffer = rom.buffer instanceof ArrayBuffer ? rom.buffer : rom.buffer.buffer;

  // O SDK monta o próprio canvas dentro do palco overlay
  const mountDiv = mountStage('top');
  if (!mountDiv) throw new Error('Tela superior não encontrada');
  setBottomScreenVisible(false);

  const sdk = new MgbaSDK();
  gbaPlay = await sdk
    .options({ system: 'auto', aspect: 'native', gamepads: true })
    .assets({ rom: () => buffer })
    .storage({ namespace: 'ndsemu' })
    .mount(mountDiv)
    .start();

  // Teclas do app (touch + gamepad virtual da MainActivity) -> codes do mGBA
  const synth = (type, key, down) => {
    const code = GBA_KEYMAP[key];
    if (!code) return;
    mountDiv.dispatchEvent(new KeyboardEvent(type, { code, key: '', bubbles: true }));
  };
  const onKeyDown = (e) => synth('keydown', e.key, true);
  const onKeyUp = (e) => synth('keyup', e.key, false);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  detachers.push(() => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  });

  activeSystem = 'gba';
  W.applyAudioSettings();
  updateFfwdButton();
  // Reaplica cheats ativos do app (mGBA GameShark/VBA)
  try {
    const cheats = (typeof Core !== 'undefined' && Core.getCheats) ? Core.getCheats() : [];
    if (cheats.some((c) => c.enabled)) await W.syncCheats(cheats);
  } catch (e) {
    console.warn('[WasmIntegration] falha ao reaplicar cheats GBA:', e.message);
  }
}

/* ------------------------------------------------------------------ */
/* Save States reais                                                    */
/* melonDS: bytes via player.saves + IndexedDB (slots 1-4)             */
/* mGBA: slots 0-3 gerenciados pelo próprio SDK (OPFS)                 */
/* ------------------------------------------------------------------ */

let currentRom = null; // { name, type } do jogo em execução

function openStatesDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('ndsemu_states', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('states');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function stateGet(slot) {
  try {
    const db = await openStatesDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('states', 'readonly');
      const req = tx.objectStore('states').get(slot);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch { return null; }
}

async function statePut(slot, bytes, meta) {
  const db = await openStatesDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('states', 'readwrite');
    tx.objectStore('states').put({ bytes, ...meta }, slot);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function blobToDataURL(blob) {
  return new Promise((resolve) => {
    try {
      const r = new FileReader();
      r.onload = () => resolve(typeof r.result === 'string' ? r.result : null);
      r.onerror = () => resolve(null);
      r.readAsDataURL(blob);
    } catch { resolve(null); }
  });
}

/** Miniatura do frame atual do melonDS (JPEG pequeno, dataURL) — sem API no SDK. */
function captureNdsThumbnail() {
  try {
    // threaded: getFrame(); driver simples (WebView sem SAB): peekFrame
    const f = (ndsPlayer && ndsPlayer.getFrame && ndsPlayer.getFrame()) ||
              (ndsSimple && ndsSimple.peekFrame && ndsSimple.peekFrame());
    if (!f || !f.width || !f.height) return null;
    const img = new ImageData(f.width, f.height);
    const src = new Uint32Array(f.data.buffer, f.data.byteOffset, f.data.byteLength >> 2);
    const dst = new Uint32Array(img.data.buffer);
    const strideWords = f.stride >> 2;
    for (let y = 0; y < f.height; y++) {
      const rowIn = y * strideWords, rowOut = y * f.width;
      for (let x = 0; x < f.width; x++) {
        dst[rowOut + x] = (src[rowIn + x] & 0x00ffffff) | 0xff000000;
      }
    }
    const big = document.createElement('canvas');
    big.width = f.width; big.height = f.height;
    big.getContext('2d').putImageData(img, 0, 0);
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = Math.max(1, Math.round(128 * f.height / f.width));
    const cx = c.getContext('2d');
    cx.imageSmoothingEnabled = true;
    cx.drawImage(big, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.6);
  } catch (e) {
    return null;
  }
}

async function stateDel(slot) {
  const db = await openStatesDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('states', 'readwrite');
    tx.objectStore('states').delete(slot);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function stateListAll() {
  try {
    const db = await openStatesDb();
    return await new Promise((resolve, reject) => {
      const out = [];
      const tx = db.transaction('states', 'readonly');
      const store = tx.objectStore('states');
      store.openCursor().onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
          const rec = cursor.value;
          out.push({
            slot: cursor.key,
            romName: rec.romName || '?',
            timestamp: rec.timestamp || 0,
            size: rec.bytes ? rec.bytes.byteLength : 0,
            thumb: rec.thumb || null,
          });
          cursor.continue();
        } else resolve(out);
      };
      tx.onerror = () => reject(tx.error);
    });
  } catch { return []; }
}

// (stateListAll retorna { slot, romName, timestamp, size, thumb } — o thumb
//  é o dataURL salvo junto com o estado pelo saveState)

/* ------------------------------------------------------------------ */
/* API pública                                                         */
/* ------------------------------------------------------------------ */

W.ready = true;

W.canHandle = (type) => W.ready && (type === 'nds' || type === 'gba' || type === 'gbc' || type === 'gb' || type === 'snes' || type === 'n64');

W.pause = () => {
  try { if (ndsPlayer) ndsPlayer.pause(); } catch {}
  try { if (ndsSimple) ndsSimple.pause(); } catch {}
  try { if (gbaPlay) gbaPlay.pause('menu'); } catch {}
  try { if (snesPlay) snesPlay.pause('menu'); } catch {}
  try { if (n64Player) n64Player.pause(); } catch {}
};

W.resume = () => {
  try { if (ndsPlayer) ndsPlayer.resume(); } catch {}
  try { if (ndsSimple) ndsSimple.resume(); } catch {}
  try { if (gbaPlay) gbaPlay.resume('menu'); } catch {}
  try { if (snesPlay) snesPlay.resume('menu'); } catch {}
  try { if (n64Player) n64Player.resume(); } catch {}
};

/** Salva o estado no slot (1-4), com miniatura. Retorna true em sucesso. */
W.saveState = async (slot) => {
  if (isStateLocked(slot)) throw new Error('Slot ' + slot + ' bloqueado (🔒) — desbloqueie para salvar');
  const nds = ndsPlayer || ndsSimple;
  if (activeSystem === 'nds' && nds) {
    const thumb = captureNdsThumbnail();
    const bytes = await nds.saves.saveState();
    if (!bytes || !bytes.length) throw new Error('Nada para salvar (jogo sem estado?)');
    await statePut(slot, bytes, {
      romName: currentRom ? currentRom.name : '?',
      timestamp: Date.now(),
      thumb,
    });
    return true;
  }
  if (activeSystem === 'gba' && gbaPlay) {
    let thumb = null;
    try { thumb = await gbaPlay.snapshot(); } catch (e) { /* sem miniatura */ }
    await gbaPlay.states.save(slot - 1, thumb ? { thumbnail: thumb } : undefined);
    return true;
  }
  if (activeSystem === 'snes' && snesPlay) {
    let thumb = null;
    try { thumb = await snesPlay.snapshot(); } catch (e) { /* sem miniatura */ }
    await snesPlay.states.save(slot - 1, thumb ? { thumbnail: thumb } : undefined);
    return true;
  }
  if (activeSystem === 'n64' && n64Player) {
    const bytes = n64Player.saveState();
    let thumb = null;
    try { thumb = n64Player.snapshot(); } catch (e) { /* sem miniatura */ }
    await statePut(slot, bytes, {
      romName: currentRom ? currentRom.name : '?',
      timestamp: Date.now(),
      thumb,
    });
    return true;
  }
  return false;
};

/** Carrega o estado do slot (1-4). Retorna true se carregou. */
W.loadState = async (slot) => {
  const nds = ndsPlayer || ndsSimple;
  if (activeSystem === 'nds' && nds) {
    const rec = await stateGet(slot);
    if (!rec) return false;
    await nds.saves.loadState(rec.bytes);
    return true;
  }
  if (activeSystem === 'gba' && gbaPlay) {
    return !!(await gbaPlay.states.load(slot - 1));
  }
  if (activeSystem === 'snes' && snesPlay) {
    return !!(await snesPlay.states.load(slot - 1));
  }
  if (activeSystem === 'n64' && n64Player) {
    const rec = await stateGet(slot);
    if (!rec) return false;
    return n64Player.loadState(rec.bytes);
  }
  return false;
};

W.deleteState = async (slot) => {
  if (isStateLocked(slot)) throw new Error('Slot ' + slot + ' bloqueado (🔒) — desbloqueie para excluir');
  if (activeSystem === 'nds' || activeSystem === 'n64') { await stateDel(slot); return; }
  if (activeSystem === 'gba' && gbaPlay) { await gbaPlay.states.remove(slot - 1); }
  if (activeSystem === 'snes' && snesPlay) { await snesPlay.states.remove(slot - 1); }
};

/* ------------------------------------------------------------------ */
/* Cheats — NDS (melonDS AR), GBA (mGBA GameShark/VBA), SNES (Snes9x) */
/* ------------------------------------------------------------------ */

/** Sistema do jogo ativo: 'nds' | 'gba' | 'snes' | null. */
W.system = () => activeSystem;

W.cheatsSupported = () =>
  activeSystem === 'nds' ||
  (activeSystem === 'gba' && !!gbaPlay) ||
  (activeSystem === 'snes' && !!snesPlay);

/* ------------------------------------------------------------------ */
/* Áudio e velocidade (aplicados ao núcleo ativo)                     */
/* ------------------------------------------------------------------ */

W._volume = 1;

W.setVolume = function (v) {
  W._volume = Math.max(0, Math.min(1, v));
  try { if (ndsPlayer) ndsPlayer.setVolume(W._volume); } catch (e) {}
  try { if (ndsSimple) ndsSimple.setVolume(W._volume); } catch (e) {}
  try { if (gbaPlay) gbaPlay.settings.write('volume', W._volume); } catch (e) {}
  try { if (snesPlay) snesPlay.settings.write('volume', W._volume); } catch (e) {}
  try { if (n64Player) n64Player.setVolume(W._volume); } catch (e) {}
};

W.setMuted = function (muted) {
  try { if (ndsPlayer) ndsPlayer.setMuted(muted); } catch (e) {}
  try { if (ndsSimple) ndsSimple.setMuted(muted); } catch (e) {}
  try { if (gbaPlay) gbaPlay.settings.write('volume', muted ? 0 : W._volume); } catch (e) {}
  try { if (snesPlay) snesPlay.settings.write('volume', muted ? 0 : W._volume); } catch (e) {}
  try { if (n64Player) n64Player.setMuted(muted); } catch (e) {}
};

// Fast-forward: melonDS (NDS), N64, mGBA (GBA) e Snes9x (SNES)
W.setSpeed = function (mult) {
  try { if (activeSystem === 'nds' && ndsPlayer) ndsPlayer.setSpeed(mult); } catch (e) {}
  try { if (activeSystem === 'nds' && ndsSimple) ndsSimple.setSpeed(mult); } catch (e) {}
  try { if (activeSystem === 'n64' && n64Player) n64Player.setSpeed(mult); } catch (e) {}
  try { if (activeSystem === 'gba' && gbaPlay && gbaPlay.settings) gbaPlay.settings.write('fastForward', mult > 1); } catch (e) {}
  try { if (activeSystem === 'snes' && snesPlay && snesPlay.settings) snesPlay.settings.write('fastForward', mult > 1); } catch (e) {}
};
W.speedSupported = () => activeSystem === 'nds' || activeSystem === 'n64' || activeSystem === 'gba' || activeSystem === 'snes';

/** Aplica as configurações de áudio salvas (menu Configurações). */
W.applyAudioSettings = function () {
  try {
    const s = JSON.parse(localStorage.getItem('nds_settings') || '{}');
    const vol = typeof s.volume === 'number' ? s.volume / 100 : 1;
    W._volume = vol;
    if (s.audio === false) {
      W.setMuted(true);
    } else {
      W.setMuted(false);
      W.setVolume(vol);
    }
  } catch (e) { /* usa padrões */ }
};

// ⏩ Fast-forward: segure o botão (keydown/keyup via controls.js).
// Só no caminho com threads (o driver simples não tem controle de velocidade).
window.addEventListener('keydown', (e) => { if (e.key === 'FASTFWD') W.setSpeed(2); });
window.addEventListener('keyup', (e) => { if (e.key === 'FASTFWD') W.setSpeed(1); });

// ⚡ Turbo mode: toggle com botão dedicado (mais rápido que fast-forward)
let turboActive = false;
const TURBO_SPEED = 3;
window.addEventListener('keydown', (e) => {
  if (e.key === 'TURBO' && !e.repeat) {
    turboActive = !turboActive;
    W.setSpeed(turboActive ? TURBO_SPEED : 1);
    const btn = document.getElementById('turbo-btn');
    if (btn) {
      btn.classList.toggle('active', turboActive);
      btn.style.background = turboActive ? '#ff9800' : '';
    }
    if (typeof Core !== 'undefined' && Core.toast) {
      Core.toast(turboActive ? '⚡ TURBO ATIVADO (3x)' : 'Velocidade normal');
    }
  }
});
W.isTurboActive = () => turboActive;

function updateFfwdButton() {
  const speedSupported = W.speedSupported();
  const b = document.getElementById('ffwd-btn');
  const tb = document.getElementById('turbo-btn');
  if (b) b.style.display = speedSupported ? '' : 'none';
  if (tb) tb.style.display = speedSupported ? '' : 'none';
}

/**
 * Sincroniza a lista de cheats do app com o núcleo: limpa os do core e
 * aplica os ativos (id de slot = índice; o id interno do app não alcança
 * o uint32 que o core exige). Códigos inválidos viram erro agregado.
 *
 * GBA/SNES usam a API de cheats do SDK (mGBA GameShark/VBA; Snes9x
 * "address=value+..."). SNES não tolera espaços no código — removidos.
 */
W.syncCheats = async (cheats) => {
  // Cheats marcados para outro sistema são ignorados ('any'/sem marcação
  // valem para todos — compatibilidade com cheats antigos).
  const relevant = (cheats || []).filter(
    (c) => c && (!c.system || c.system === 'any' || c.system === activeSystem)
  );
  const play = (activeSystem === 'gba' && gbaPlay) || (activeSystem === 'snes' && snesPlay);
  if (play && play.cheats && play.cheats.supported) {
    play.cheats.clear();
    const failures = [];
    for (const c of relevant) {
      if (!c.enabled || !c.code) continue;
      let code = String(c.code).trim();
      if (activeSystem === 'snes') code = code.replace(/\s+/g, '');
      const slot = play.cheats.add(code, true);
      if (slot < 0) failures.push(`${c.name}: código inválido`);
    }
    if (failures.length) throw new Error(failures.join(' | '));
    return;
  }
  const nds = ndsPlayer || ndsSimple;
  if (activeSystem !== 'nds' || !nds) return;
  await nds.clearCheats();
  const failures = [];
  let slot = 0;
  for (const c of relevant) {
    if (!c.enabled || !c.code) continue;
    try {
      await nds.setCheat(slot, true, c.code);
      slot++;
    } catch (e) {
      failures.push(`${c.name}: ${(e && e.message) || e}`);
    }
  }
  if (failures.length) throw new Error(failures.join(' | '));
};

/** Lista os slots: [{ slot, romName, timestamp, size, thumb, locked }] */
W.listStates = async () => {
  if (activeSystem === 'nds' || activeSystem === 'n64') {
    const list = await stateListAll();
    return list.map((x) => ({ ...x, locked: isStateLocked(x.slot) }));
  }
  const play = (activeSystem === 'gba' && gbaPlay) || (activeSystem === 'snes' && snesPlay);
  if (play) {
    const list = play.states.list().filter((s) => s.slot < 4);
    return Promise.all(list.map(async (s) => ({
      slot: s.slot + 1,
      romName: currentRom ? currentRom.name : '?',
      timestamp: s.savedAt || 0,
      size: 0,
      thumb: s.thumbnail ? await blobToDataURL(s.thumbnail) : null,
      locked: isStateLocked(s.slot + 1),
    })));
  }
  return [];
};

/* ------------------------------------------------------------------ */
/* Save da bateria: exportar/importar (SAF) + trava de slots          */
/* ------------------------------------------------------------------ */

/** ROM ativa atual ({name, type} ou null). */
W.currentRom = () => currentRom;

/* --- Backup completo: dump/restore dos saves da bateria ------------ */

/** Todos os saves da bateria NDS (IndexedDB): {key: Uint8Array}. */
W.dumpNdsSaves = async () => {
  try {
    const db = await openSaveDb();
    return await new Promise((resolve) => {
      const out = {};
      const tx = db.transaction('saves', 'readonly');
      const req = tx.objectStore('saves').openCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (!cur) { resolve(out); return; }
        let v = cur.value;
        if (v && !(v instanceof Uint8Array)) v = new Uint8Array(v);
        if (v && v.length) out[String(cur.key)] = v;
        cur.continue();
      };
      req.onerror = () => resolve(out);
    });
  } catch { return {}; }
};

/** Restaura saves da bateria NDS a partir de {key: Uint8Array}. */
W.restoreNdsSaves = async (map) => {
  for (const [key, bytes] of Object.entries(map || {})) {
    let v = bytes;
    if (!(v instanceof Uint8Array)) v = new Uint8Array(v);
    await savePut(key, v);
  }
};

/** Lê <storagePath>/sram.bin (GBA/SNES); null se não existir. */
W.readSramFile = async (storagePath) => {
  try { return await readOpfsSram(storagePath); } catch { return null; }
};

/** Escreve <storagePath>/sram.bin (GBA/SNES). */
W.writeSramFile = async (storagePath, bytes) => {
  let v = bytes;
  if (!(v instanceof Uint8Array)) v = new Uint8Array(v);
  await writeOpfsSram(storagePath, v);
};

async function readOpfsSram(storagePath) {
  if (!navigator.storage || !navigator.storage.getDirectory) return null;
  try {
    const root = await navigator.storage.getDirectory();
    let dir = root;
    for (const seg of String(storagePath).split('/').filter(Boolean)) {
      dir = await dir.getDirectoryHandle(seg, { create: false });
    }
    const handle = await dir.getFileHandle('sram.bin', { create: false });
    const file = await handle.getFile();
    if (!file.size) return null;
    return new Uint8Array(await file.arrayBuffer());
  } catch { return null; }
}

async function writeOpfsSram(storagePath, bytes) {
  if (!navigator.storage || !navigator.storage.getDirectory) throw new Error('OPFS indisponível');
  const root = await navigator.storage.getDirectory();
  let dir = root;
  for (const seg of String(storagePath).split('/').filter(Boolean)) {
    dir = await dir.getDirectoryHandle(seg, { create: true });
  }
  const handle = await dir.getFileHandle('sram.bin', { create: true });
  const w = await handle.createWritable();
  await w.write(bytes);
  await w.close();
}

/**
 * Bytes do save da bateria do jogo atual.
 * NDS: IndexedDB (flush do driver, debounce 500ms).
 * GBA/SNES: OPFS <storagePath>/sram.bin (persistido a cada 15s + no destroy).
 */
W.getBatterySave = async () => {
  if (activeSystem === 'nds') {
    if (!currentRom) return null;
    return await saveGet('nds:' + currentRom.name);
  }
  if (activeSystem === 'n64') {
    if (!currentRom) return null;
    // Prefere a SRAM viva do núcleo (pode haver save point não persistido)
    try {
      if (n64Player) {
        const live = n64Player.exportSram();
        if (live && live.length) return live;
      }
    } catch (e) { /* cai no persistido */ }
    return await saveGet('n64:' + currentRom.name);
  }
  const play = gbaPlay || snesPlay;
  if (!play || !play.storagePath) return null;
  return await readOpfsSram(play.storagePath);
};

/**
 * Importa bytes de save da bateria.
 * Retorna: 'live' (NDS simples aplicado na hora), 'reload' (NDS: recarregar
 * o jogo) ou 'restart' (GBA/SNES: reiniciar o jogo).
 */
W.importBatterySave = async (bytes) => {
  if (!bytes || !bytes.length) throw new Error('arquivo vazio');
  if (activeSystem === 'nds') {
    if (!currentRom) throw new Error('nenhum jogo NDS carregado');
    await savePut('nds:' + currentRom.name, bytes);
    if (ndsSimple && ndsSimple.module) {
      try {
        const M = ndsSimple.module;
        const p = M._malloc(bytes.length);
        M.HEAPU8.set(bytes, p);
        M._mds_set_save(p, bytes.length);
        M._free(p);
        return 'live';
      } catch (e) { /* aplica no próximo carregamento */ }
    }
    return 'reload';
  }
  if (activeSystem === 'n64') {
    if (!currentRom) throw new Error('nenhum jogo N64 carregado');
    await savePut('n64:' + currentRom.name, bytes);
    // O núcleo lê game.sra só no boot — precisa recarregar o jogo
    return 'reload';
  }
  const play = gbaPlay || snesPlay;
  if (!play || !play.storagePath) throw new Error('nenhum jogo carregado');
  await writeOpfsSram(play.storagePath, bytes);
  return 'restart';
};

/* --- Trava de slots (JS, vale p/ os 3 sistemas; chave system|rom) --- */

function locksKey() {
  return (activeSystem || '?') + '|' + (currentRom ? currentRom.name : '?');
}
function getLocks() {
  try {
    const all = JSON.parse(localStorage.getItem('nds_state_locks') || '{}');
    return new Set(all[locksKey()] || []);
  } catch { return new Set(); }
}
function saveLocksSet(set) {
  try {
    const all = JSON.parse(localStorage.getItem('nds_state_locks') || '{}');
    all[locksKey()] = Array.from(set);
    localStorage.setItem('nds_state_locks', JSON.stringify(all));
  } catch { /* ignore */ }
}
W.toggleStateLock = (slot) => {
  const s = getLocks();
  if (s.has(slot)) s.delete(slot); else s.add(slot);
  saveLocksSet(s);
  return s.has(slot);
};
function isStateLocked(slot) {
  return getLocks().has(slot);
}

W.start = async (rom) => {
  await W.stop();
  // Controles touch: rótulos/C-pad específicos do N64, padrão nos demais
  try { if (window.Controls && Controls.setSystem) Controls.setSystem(rom.type); } catch {}
  currentRom = { name: rom.name, type: rom.type };
  if (rom.type === 'nds') {
    await startNds(rom);
  } else if (rom.type === 'snes') {
    await startSnes(rom);
  } else if (rom.type === 'n64') {
    await startN64(rom);
  } else {
    await startGba(rom);
  }
};

W.stop = async () => {
  detachers.forEach((fn) => { try { fn(); } catch {} });
  detachers = [];
  try { if (ndsPlayer) await ndsPlayer.dispose(); } catch {}
  ndsPlayer = null;
  try { if (ndsSimple) ndsSimple.dispose(); } catch {}
  ndsSimple = null;
  try { if (gbaPlay) await gbaPlay.destroy(); } catch {}
  gbaPlay = null;
  try { if (snesPlay) await snesPlay.destroy(); } catch {}
  snesPlay = null;
  try { if (n64Player) n64Player.dispose(); } catch {}
  n64Player = null;
  activeSystem = null;
  try { if (window.Controls && Controls.setSystem) Controls.setSystem(null); } catch {}
  // Remove os palcos dos SDKs e devolve as telas ao core.js (canvas + welcome)
  unmountStage('top');
  unmountStage('bottom');
  setBottomScreenVisible(true);
  clearScreenCanvas('top');
  clearScreenCanvas('bottom');
};

W.isActive = () => activeSystem !== null;
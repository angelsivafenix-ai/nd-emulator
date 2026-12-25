/* =====================================================================
    NDS Emulator - Driver "simples" do melonDS (SEM threads / SEM SAB)

    Para WebViews que não expõem SharedArrayBuffer (Android WebView não
    expõe, mesmo atualizado). Roda o módulo melonDS-nt (build sem pthreads)
    na thread principal, chamando a API mds_* direto — sem Worker e sem
    anéis compartilhados. Mesma superfície do player threaded que o
    wasm-integration usa (saves/start/pause/resume/setVolume/...), então
    os dois caminhos são intercambiáveis.

    Usado por js/wasm-integration.js quando SharedArrayBuffer == undefined.
    ===================================================================== */

// libretro JOYPAD_BIT (mesma numeração do port: js/input.js)
const JOYPAD_BIT = { B: 0, Y: 1, SELECT: 2, START: 3, UP: 4, DOWN: 5, LEFT: 6, RIGHT: 7, A: 8, X: 9, L: 10, R: 11 };
const BTN_MASK = {};
for (const [k, b] of Object.entries(JOYPAD_BIT)) BTN_MASK[k] = 1 << b;

// Mapeamento de gamepad padrão (standard mapping) — igual ao DEFAULT_PADMAP do port
const PADMAP = { 0: 'B', 1: 'A', 2: 'Y', 3: 'X', 4: 'L', 5: 'R', 8: 'SELECT', 9: 'START', 12: 'UP', 13: 'DOWN', 14: 'LEFT', 15: 'RIGHT' };

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const POINTER_MAX = 32767;

/**
 * Cria o driver simples. Retorna um "player" com a mesma forma do
 * VideoPlayer do port (saves/start/pause/resume/setVolume/setMuted/
 * unlockAudio/attachGamepad/attachPointer/getFrame/dispose/setSpeed).
 *
 * opts: {
 *   moduleUrl:  URL do glue ESM (lib/melonds-nt/melonds.js)
 *   romBytes:   Uint8Array da ROM
 *   saveBytes:  Uint8Array do .sav (opcional)
 *   onFrame:    (frame) => void — chamado a cada frame NOVO
 *               { width, height, stride, rotation, data: Uint8Array }
 *   onSave:     (bytes) => void — bateria mudou (debounced)
 *   onStatus:   ({level, text}) => void
 *   verbose:    boolean
 * }
 */
export async function createSimpleNds(opts) {
  const {
    moduleUrl, romBytes, saveBytes = null,
    onFrame = null, onSave = null, onStatus = () => {}, verbose = false,
  } = opts;

  // Logs do núcleo (últimas mensagens) — inclusos em erros pra depuração
  // remota: o usuário não vê o console, então o motivo vai no alert.
  const coreLogs = [];
  const recordLog = (lvl, t) => {
    const s = String(t);
    coreLogs.push(`[${lvl}] ${s}`);
    if (coreLogs.length > 12) coreLogs.shift();
    onStatus({ level: lvl, text: s });
  };
  const logsSuffix = () => (coreLogs.length ? '\n\nLog do núcleo:\n' + coreLogs.join('\n') : '');

  const { default: createModule } = await import(moduleUrl);
  const M = await createModule({
    print: (t) => recordLog('info', t),
    printErr: (t) => recordLog('err', t),
  });

  if (M._mds_create(verbose ? 1 : 0) !== 0) throw new Error('mds_create failed' + logsSuffix());

  // Ponteiros de parâmetros de saída e buffer de áudio
  const wPtr = M._malloc(4), hPtr = M._malloc(4), sPtr = M._malloc(4);
  const stPtr = M._malloc(4), stLenPtr = M._malloc(4);   // save state
  const svPtr = M._malloc(4), svLenPtr = M._malloc(4);   // save bateria
  const AUDIO_MAX = 8192;                                  // frames estéreo int16
  const audioPtr = M._malloc(AUDIO_MAX * 4);
  const sampleRate = M._mds_get_sample_rate() || 32768;

  // Carrega a ROM (+ .sav inicial, se houver)
  {
    const rp = M._malloc(romBytes.length);
    M.HEAPU8.set(romBytes, rp);
    let sp = 0;
    if (saveBytes && saveBytes.length) {
      sp = M._malloc(saveBytes.length);
      M.HEAPU8.set(saveBytes, sp);
    }
    const rc = M._mds_load_rom(rp, romBytes.length, sp, sp ? saveBytes.length : 0);
    if (sp) M._free(sp);
    M._free(rp);
    if (rc !== 0) {
      throw new Error(
        'mds_load_rom falhou (rc=' + rc + ') — o núcleo rejeitou a imagem da ROM.\n' +
        'Causas comuns: download corrompido/incompleto, arquivo que não é um cartucho NDS válido, ' +
        'ou formato especial não suportado.\n' +
        'Tamanho lido: ' + (romBytes.length / 1048576).toFixed(2) + ' MB.' +
        logsSuffix()
      );
    }
  }

  /* ---------------- Áudio: chunks via AudioBufferSourceNode ---------------- */

  const AC = window.AudioContext || window.webkitAudioContext;
  const actx = new AC({ latencyHint: 'interactive' });
  const gain = actx.createGain();
  gain.connect(actx.destination);

  const CHUNK = 4096;                       // frames de saída por chunk
  let chunk = new Float32Array(CHUNK * 2);  // float32 estéreo
  let chunkLen = 0;
  let nextStart = 0;

  function scheduleChunk() {
    if (chunkLen < 2) return;
    const n = chunkLen >> 1;
    const buf = actx.createBuffer(2, n, actx.sampleRate);
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    for (let i = 0; i < n; i++) { L[i] = chunk[i * 2]; R[i] = chunk[i * 2 + 1]; }
    const node = actx.createBufferSource();
    node.buffer = buf;
    node.connect(gain);
    const now = actx.currentTime;
    if (nextStart < now + 0.01) nextStart = now + 0.05;
    node.start(nextStart);
    nextStart += n / actx.sampleRate;
    chunkLen = 0;
  }

  // Converte int16 estéreo do ring do core → float32 com reamostragem
  // linear (a taxa do DS ~32,7kHz difere da taxa do AudioContext)
  function pushAudio(nframes) {
    const h16 = new Int16Array(M.HEAP16.buffer, audioPtr, nframes * 2);
    const ratio = actx.sampleRate / sampleRate;
    let o = 0;
    while (chunkLen + 2 <= chunk.length) {
      const t = o * ratio;
      if (t >= nframes - 1) break;
      const i0 = t | 0;
      const i1 = i0 + 1 < nframes ? i0 + 1 : nframes - 1;
      const f = t - i0;
      chunk[chunkLen++] = (h16[i0 * 2] + (h16[i1 * 2] - h16[i0 * 2]) * f) / 32768;
      chunk[chunkLen++] = (h16[i0 * 2 + 1] + (h16[i1 * 2 + 1] - h16[i0 * 2 + 1]) * f) / 32768;
      o++;
    }
    if (chunkLen >= chunk.length) scheduleChunk();
  }

  function drainAudio() {
    let guard = 8;
    while (M._mds_get_audio_available() > 0 && guard-- > 0) {
      const n = Math.min(M._mds_get_audio_available(), AUDIO_MAX);
      M._mds_get_audio(audioPtr, n);
      pushAudio(n);
    }
  }

  /* ---------------- Vídeo: frame composto XRGB8888 ---------------- */

  let lastSerial = 0;
  function getFrame() {
    const ptr = M._mds_get_frame(wPtr, hPtr, sPtr);
    if (!ptr) return null;
    const serial = M._mds_get_frame_serial();
    if (serial === lastSerial) return null;  // sem frame novo
    lastSerial = serial;
    const w = M.HEAPU32[wPtr >> 2], h = M.HEAPU32[hPtr >> 2], stride = M.HEAPU32[sPtr >> 2];
    if (!w || !h || !stride) return null;
    const data = M.HEAPU8.slice(ptr, ptr + stride * h);  // cópia: o ponteiro morre no próximo run_frame
    return { width: w, height: h, stride, rotation: M._mds_get_frame_rotation(), format: 'XRGB8888', data };
  }

  /* ---------------- Save de bateria (poll por revisão) ---------------- */

  let saveRev = 0, saveCb = null, saveTimer = 0;

  function getSaveBytes() {
    const rc = M._mds_get_save(svPtr, svLenPtr);
    if (rc !== 0) return null;
    const ptr = M.HEAPU32[svPtr >> 2], len = M.HEAPU32[svLenPtr >> 2];
    if (!ptr || !len) return null;
    return M.HEAPU8.slice(ptr, ptr + len);
  }

  function pollSave() {
    let rev = 0;
    try { rev = M._mds_poll_save(); } catch { return; }
    if (rev && rev !== saveRev) {
      saveRev = rev;
      const bytes = getSaveBytes();
      if (bytes && bytes.length && saveCb) {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => { try { if (saveCb) saveCb(bytes); } catch {} }, 500);
      }
    }
  }

  /* ---------------- Save states ---------------- */

  function saveState() {
    const rc = M._mds_save_state(stPtr, stLenPtr);
    if (rc !== 0) throw new Error('mds_save_state rc=' + rc);
    const ptr = M.HEAPU32[stPtr >> 2], len = M.HEAPU32[stLenPtr >> 2];
    if (!ptr || !len) throw new Error('estado vazio');
    return M.HEAPU8.slice(ptr, ptr + len);
  }

  function loadState(bytes) {
    const p = M._malloc(bytes.length);
    M.HEAPU8.set(bytes, p);
    const rc = M._mds_load_state(p, bytes.length);
    M._free(p);
    if (rc !== 0) throw new Error('mds_load_state rc=' + rc + ' (incompatível?)');
    M._mds_flush_audio();   // o áudio antigo pertence à timeline anterior
    lastSerial = 0;         // força republicar o frame
  }

  /* ---------------- Cheats (Action Replay) ---------------- */

  function setCheat(id, enabled, code) {
    const bytes = new TextEncoder().encode(String(code || ''));
    const p = M._malloc(bytes.length + 1);
    M.HEAPU8.set(bytes, p);
    M.HEAPU8[p + bytes.length] = 0;
    const rc = M._mds_cheat_set(id, enabled ? 1 : 0, p, bytes.length);
    M._free(p);
    if (rc < 0) throw new Error('mds_cheat_set rc=' + rc + ' (código inválido?)');
    return rc;
  }

  function clearCheats() { M._mds_cheat_clear(); }

  /* ---------------- Input ---------------- */

  const keyState = {};
  for (const name of Object.keys(BTN_MASK)) keyState[name] = false;
  let gamepadsOn = true;

  function inputMask() {
    let m = 0;
    for (const name of Object.keys(BTN_MASK)) if (keyState[name]) m |= BTN_MASK[name];
    if (gamepadsOn && navigator.getGamepads) {
      try {
        const pads = navigator.getGamepads();
        for (const pad of pads) {
          if (!pad) continue;
          for (const [idx, name] of Object.entries(PADMAP)) {
            const b = pad.buttons[idx];
            if (b && (b.pressed || b.value > 0.5)) m |= BTN_MASK[name];
          }
          const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
          if (ax < -0.5) m |= BTN_MASK.LEFT;
          if (ax > 0.5) m |= BTN_MASK.RIGHT;
          if (ay < -0.5) m |= BTN_MASK.UP;
          if (ay > 0.5) m |= BTN_MASK.DOWN;
          break;  // só o primeiro pad = jogador 1
        }
      } catch { /* getGamepads pode lançar em alguns WebViews */ }
    }
    return m & 0xffff;
  }

  // Touch na tela: coordenadas -32767..32767 (0 = centro), como no port
  function attachPointer(el) {
    let owner = null;
    const norm = (e) => {
      const r = el.getBoundingClientRect();
      const nx = r.width ? (e.clientX - r.left) / r.width : 0;
      const ny = r.height ? (e.clientY - r.top) / r.height : 0;
      return {
        x: Math.round((clamp01(nx) * 2 - 1) * POINTER_MAX),
        y: Math.round((clamp01(ny) * 2 - 1) * POINTER_MAX),
      };
    };
    const down = (e) => {
      if (owner !== null) return;
      owner = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch { /* sintético */ }
      const { x, y } = norm(e);
      M._mds_set_pointer(x === 0 && y === 0 ? 1 : x, y, 1);
      e.preventDefault();
    };
    const move = (e) => {
      if (owner !== e.pointerId) return;
      const { x, y } = norm(e);
      M._mds_set_pointer(x, y, 1);
    };
    const up = (e) => {
      if (owner !== e.pointerId) return;
      owner = null;
      M._mds_set_pointer(0, 0, 0);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }

  /* ---------------- Loop principal ---------------- */

  let running = false, rafId = 0, frameNo = 0;
  let lastFrame = null; // cache do último frame (miniaturas de save state)

  // Fast-forward: roda N frames de emulação por tick do rAF.
  // O áudio é mutado durante o FF (reamostrar 2x daria voz de esquilo) —
  // mesmo comportamento do caminho threaded do port.
  let framesPerTick = 1;
  let isMuted = false;
  const applyGain = () => { gain.gain.value = (isMuted || framesPerTick > 1) ? 0 : player._vol; };

  function tick() {
    if (!running) return;
    try {
      M._mds_set_key_mask(inputMask());
      M._mds_run_frame();
      for (let i = 1; i < framesPerTick; i++) M._mds_run_frame();
      drainAudio();
      const f = getFrame();
      if (f) {
        lastFrame = f;
        if (onFrame) onFrame(f);
      }
      if ((frameNo++ & 15) === 0) pollSave();
    } catch (e) {
      console.error('[nds-simple] erro no frame:', e);
    }
    rafId = requestAnimationFrame(tick);
  }

  /* ---------------- Superfície pública (compatible c/ VideoPlayer) ---------------- */

  const player = {
    module: M,
    saves: {
      saveState: async () => saveState(),
      loadState: async (bytes) => { loadState(bytes); },
      getSaveNow: async () => getSaveBytes(),
      onSave: (cb) => { saveCb = cb; return () => { saveCb = null; }; },
    },
    _vol: 1,
    start() {
      if (!running) {
        running = true;
        rafId = requestAnimationFrame(tick);
      }
    },
    pause() {
      running = false;
      cancelAnimationFrame(rafId);
      M._mds_flush_audio();
      actx.suspend().catch(() => {});
    },
    resume() {
      nextStart = 0;
      chunkLen = 0;
      actx.resume().catch(() => {});
      if (!running) {
        running = true;
        rafId = requestAnimationFrame(tick);
      }
    },
    setVolume(v) { player._vol = clamp01(v); applyGain(); },
    setMuted(m) { isMuted = !!m; applyGain(); },
    // Botões: o wasm-integration chama setButton (touch/gamepad virtual);
    // o alias button() mantém compatibilidade com a API do player threaded
    setButton(name, down) { if (name in keyState) keyState[name] = !!down; },
    button(name, down) { player.setButton(name, down); },
    unlockAudio() { return actx.resume().catch(() => {}); },
    /** Fast-forward: >1 = mais frames de emulação por tick (áudio mudo no FF). */
    setSpeed(mult) {
      const m = Number(mult);
      const next = (!isFinite(m) || m <= 1) ? 1 : Math.min(4, Math.round(m));
      if (next !== framesPerTick) {
        framesPerTick = next;
        if (framesPerTick > 1) {
          // Descarta a fila de áudio pendente (a velha pertence à timeline 1x)
          M._mds_flush_audio();
          nextStart = 0;
          chunkLen = 0;
        }
        applyGain();
      }
    },
    attachGamepad() { gamepadsOn = true; return () => { gamepadsOn = false; }; },
    attachPointer(el) { return attachPointer(el); },
    getFrame() { return getFrame(); },
    /** Último frame renderizado sem consumir (miniaturas de save state). */
    peekFrame() { return lastFrame; },
    getStats() { return { frames: frameNo, fps: M._mds_get_fps(), sampleRate }; },
    dispose() {
      running = false;
      cancelAnimationFrame(rafId);
      clearTimeout(saveTimer);
      saveCb = null;
      try { actx.close(); } catch { /* já fechado */ }
      try { M._mds_destroy(); } catch { /* módulo já morto */ }
    },
  };

  return player;
}
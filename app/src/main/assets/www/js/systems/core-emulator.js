/* =====================================================================
   NDS Emulator - Camada de Abstração de Núcleos (WASM Ready)
   Prepara o projeto para integrar núcleos reais (melonDS/mGBA WASM).
   Modo atual: 'demo' (telas de teste). Futuro: 'wasm' ou 'jni'.
   ===================================================================== */

const EmulatorCore = (() => {
  'use strict';

  // Modo atual: 'demo' | 'wasm' | 'jni'
  let currentMode = 'demo';

  // Caminhos para os arquivos WASM (preencher quando compilar os núcleos)
  const WASM_PATHS = {
    melonDS: 'assets/wasm/melonds.wasm',
    mGBA:    'assets/wasm/mgba.wasm',
    // BIOS do NDS (obter legalmente)
    biosNDS: 'assets/bios/biosnds.rom',
    biosNDS9: 'assets/bios/biosnds9.rom',
    biosNDS7: 'assets/bios/biosnds7.rom',
    // BIOS do GBA
    biosGBA: 'assets/bios/gba_bios.bin'
  };

  // Interface do núcleo ativo
  const coreInterface = {
    init: null,       // (rom) => void
    update: null,     // (dt) => void
    render: null,     // (ctxTop, ctxBot) => void
    loadRom: null,    // (arrayBuffer) => Promise<void>
    saveState: null,  // (slot) => ArrayBuffer
    loadState: null,  // (slot, arrayBuffer) => void
    cheat: null,      // (code, type, enabled) => void
    shutdown: null    // () => void
  };

  // Registro de núcleos disponíveis
  const registeredCores = {
    demo: null,      // ds.js, gba.js, gbc.js (atual)
    wasm: null,      // melonDS/mGBA WASM (futuro)
    jni: null        // Nativo via JNI (futuro)
  };

  // Estado dos módulos WASM
  const wasmModules = {
    melonDS: null,
    mGBA: null
  };

  // ===== API pública =====

  EmulatorCore.setMode = function (mode) {
    if (!registeredCores[mode]) {
      console.warn(`Núcleo '${mode}' não registrado`);
      return false;
    }
    currentMode = mode;
    return true;
  };

  EmulatorCore.getMode = function () {
    return currentMode;
  };

  EmulatorCore.registerCore = function (name, impl) {
    registeredCores[name] = impl;
    if (name === currentMode) {
      Object.assign(coreInterface, impl);
    }
  };

  EmulatorCore.getCoreInterface = function () {
    return coreInterface;
  };

  EmulatorCore.isDemo = function () {
    return currentMode === 'demo';
  };

  EmulatorCore.isWasm = function () {
    return currentMode === 'wasm';
  };

  EmulatorCore.isJni = function () {
    return currentMode === 'jni';
  };

  // Verificar suporte a WASM no navegador
  EmulatorCore.checkWasmSupport = async function () {
    try {
      if (typeof WebAssembly === 'undefined') return false;
      const wasmCode = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);
      await WebAssembly.instantiate(wasmCode);
      return true;
    } catch (e) {
      return false;
    }
  };

  // Carregar módulo WASM (ex: melonDS.wasm)
  EmulatorCore.loadWasmModule = async function (name, wasmUrl) {
    try {
      const response = await fetch(wasmUrl);
      if (!response.ok) throw new Error(`Falha ao baixar ${wasmUrl}: ${response.status}`);
      const wasmBytes = await response.arrayBuffer();
      const module = await WebAssembly.instantiate(wasmBytes, {
        env: {
          // Placeholder para funções de importação do WASM
          // Serão preenchidas quando o núcleo real for integrado
          console_log: (ptr) => { /* log do WASM */ },
          memory: new WebAssembly.Memory({ initial: 256 })
        }
      });
      wasmModules[name] = module;
      console.log(`WASM módulo '${name}' carregado com sucesso`);
      return module;
    } catch (e) {
      console.error(`Erro ao carregar WASM '${name}':`, e);
      return null;
    }
  };

  // Carregar BIOS (arquivos necessários por alguns emuladores)
  EmulatorCore.loadBios = async function (biosName) {
    const url = WASM_PATHS[biosName];
    if (!url) {
      console.warn(`BIOS '${biosName}' não configurada em WASM_PATHS`);
      return null;
    }
    try {
      const response = await fetch(url);
      if (!response.ok) {
        console.warn(`BIOS '${biosName}' não encontrada (404). Isso é esperado se você não tem o arquivo legal.`);
        return null;
      }
      return await response.arrayBuffer();
    } catch (e) {
      console.error(`Erro ao carregar BIOS '${biosName}':`, e);
      return null;
    }
  };

  // Inicializa o núcleo ativo com uma ROM
  EmulatorCore.initWithRom = function (rom) {
    if (!coreInterface.init) {
      console.warn(`Núcleo '${currentMode}' não tem método init`);
      return false;
    }
    coreInterface.init(rom);
    return true;
  };

  EmulatorCore.update = function (dt) {
    if (coreInterface.update) coreInterface.update(dt);
  };

  EmulatorCore.render = function (ctxTop, ctxBot) {
    if (coreInterface.render) coreInterface.render(ctxTop, ctxBot);
  };

  EmulatorCore.loadRom = function (arrayBuffer) {
    if (coreInterface.loadRom) return coreInterface.loadRom(arrayBuffer);
    return Promise.reject(new Error('Núcleo não suporta loadRom'));
  };

  EmulatorCore.saveState = function (slot) {
    if (coreInterface.saveState) return coreInterface.saveState(slot);
    return null;
  };

  EmulatorCore.loadState = function (slot, arrayBuffer) {
    if (coreInterface.loadState) coreInterface.loadState(slot, arrayBuffer);
  };

  EmulatorCore.applyCheat = function (code, type, enabled) {
    if (coreInterface.cheat) coreInterface.cheat(code, type, enabled);
  };

  EmulatorCore.shutdown = function () {
    if (coreInterface.shutdown) coreInterface.shutdown();
  };

  // Lista de núcleos disponíveis para o usuário escolher
  EmulatorCore.getAvailableCores = function () {
    const cores = [];
    if (registeredCores.demo) cores.push({ id: 'demo', name: 'Demo (Telas de Teste)', builtin: true });
    if (EmulatorCore.checkWasmSupport) {
      // Verifica se WASM é suportado antes de listar
      EmulatorCore.checkWasmSupport().then(supported => {
        if (supported) {
          cores.push({ id: 'wasm', name: 'WASM (melonDS/mGBA)', builtin: false });
        }
      });
    }
    return cores;
  };

  return EmulatorCore;
})();

window.EmulatorCore = EmulatorCore;

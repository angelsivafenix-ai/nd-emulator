/* =====================================================================
   NDS Emulator - Controles Touch (mobile)
   ===================================================================== */

const Controls = {};

(() => {
  'use strict';

  const $layer = document.getElementById('touch-controls');

  // Mapeia botões touch para teclas do teclado (usadas pelo Core)
  const KEY_MAP = {
    'ArrowUp': 'ArrowUp',
    'ArrowDown': 'ArrowDown',
    'ArrowLeft': 'ArrowLeft',
    'ArrowRight': 'ArrowRight',
    'z': 'z',
    'x': 'x',
    's': 's',
    'a': 'a',
    'Enter': 'Enter',
    'Shift': 'Shift',
    'l': 'l',
    'r': 'r'
  };

  Controls.init = function () {
    // Mostra/esconde controles touch em dispositivos móveis
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (isMobile) {
      $layer.classList.remove('hidden');
    }

    // Botões touch
    document.querySelectorAll('.touch-btn').forEach((btn) => {
      const key = btn.dataset.key;

      const press = () => {
        // Simula pressionar tecla
        const event = new KeyboardEvent('keydown', { key, bubbles: true });
        window.dispatchEvent(event);
        btn.classList.add('active');
      };

      const release = () => {
        const event = new KeyboardEvent('keyup', { key, bubbles: true });
        window.dispatchEvent(event);
        btn.classList.remove('active');
      };

      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        press();
      }, { passive: false });

      btn.addEventListener('touchend', (e) => {
        e.preventDefault();
        release();
      }, { passive: false });

      btn.addEventListener('touchcancel', release);

      // Também suporta clique no desktop para testes
      btn.addEventListener('mousedown', press);
      btn.addEventListener('mouseup', release);
      btn.addEventListener('mouseleave', release);
    });

    // Suporte a múltiplos gamepads Bluetooth
    Controls.initMultiGamepad();
  };

  // Suporte a múltiplos gamepads Bluetooth simultâneos
  Controls.initMultiGamepad = function () {
    const connectedGamepads = new Map();
    
    // Atualiza lista de gamepads conectados
    const updateGamepads = () => {
      const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
      const currentIds = new Set();
      
      for (let i = 0; i < gamepads.length; i++) {
        const gp = gamepads[i];
        if (gp && gp.id) {
          currentIds.add(gp.id);
          if (!connectedGamepads.has(gp.id)) {
            connectedGamepads.set(gp.id, { index: i, gamepad: gp });
            if (typeof Core !== 'undefined' && Core.toast) {
              Core.toast('🎮 Gamepad conectado: ' + gp.id.substring(0, 30));
            }
          }
        }
      }
      
      // Remove gamepads desconectados
      for (const [id, data] of connectedGamepads.entries()) {
        if (!currentIds.has(id)) {
          connectedGamepads.delete(id);
          if (typeof Core !== 'undefined' && Core.toast) {
            Core.toast('🎮 Gamepad desconectado');
          }
        }
      }
    };
    
    // Polling de gamepads (mais confiável que events em alguns WebViews)
    let gamepadInterval = null;
    const startGamepadPolling = () => {
      if (gamepadInterval) clearInterval(gamepadInterval);
      gamepadInterval = setInterval(updateGamepads, 500);
      updateGamepads(); // inicial
    };
    
    // Event listeners para conexão/desconexão
    window.addEventListener('gamepadconnected', (e) => {
      if (typeof Core !== 'undefined' && Core.toast) {
        Core.toast('🎮 Gamepad conectado: ' + e.gamepad.id.substring(0, 30));
      }
      startGamepadPolling();
    });
    
    window.addEventListener('gamepaddisconnected', (e) => {
      if (typeof Core !== 'undefined' && Core.toast) {
        Core.toast('🎮 Gamepad desconectado');
      }
      connectedGamepads.delete(e.gamepad.id);
    });
    
    // Inicia polling se a API de gamepad existir
    if (navigator.getGamepads) {
      startGamepadPolling();
    }
    
    // Retorna o número de gamepads conectados
    Controls.getConnectedGamepads = () => connectedGamepads.size;
  };

  // Rótulos específicos do N64: no touch o botão "Y" vira Z, "B" continua B,
  // "A" continua A, e o C-pad (C↑/C↓/C←/C→) aparece no lugar do X/SELECT.
  const N64_LABELS = {
    's': 'Z',
    'x': 'B',
    'z': 'A',
    'Enter': 'START',
  };

  /** Ajusta rótulos/visibilidade dos botões ao sistema ativo ('n64' ou null). */
  Controls.setSystem = function (system) {
    if (!$layer) return;
    $layer.setAttribute('data-system', system || '');
    const isN64 = system === 'n64';
    document.querySelectorAll('.touch-btn').forEach((btn) => {
      if (!btn.dataset.label) btn.dataset.label = btn.textContent;
      const over = isN64 && N64_LABELS[btn.dataset.key];
      if (over) btn.textContent = over;
      else btn.textContent = btn.dataset.label;
    });
  };

  // Mostra/esconde controles touch manualmente
  Controls.toggle = function () {
    $layer.classList.toggle('hidden');
  };

  return Controls;
})();
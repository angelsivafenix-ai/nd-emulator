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
  };

  // Mostra/esconde controles touch manualmente
  Controls.toggle = function () {
    $layer.classList.toggle('hidden');
  };

  return Controls;
})();
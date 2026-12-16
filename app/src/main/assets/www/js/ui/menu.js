/* =====================================================================
   NDS Emulator - Menu do Sistema (estilo firmware original)
   ===================================================================== */

const Menu = (() => {
  'use strict';

  const $icons = document.getElementById('menu-icons');
  const $clock = document.getElementById('menu-clock');
  const $date = document.getElementById('menu-date');

  const icons = [
    { id: 'pictochat', label: 'PictoChat', emoji: '💬', action: () => alert('PictoChat (demo)') },
    { id: 'download',  label: 'Download Play', emoji: '📥', action: () => alert('Download Play (demo)') },
    { id: 'gba',       label: 'Slot-2 GBA',   emoji: '🎮', action: () => Core.openRomLoader() },
    { id: 'settings',  label: 'Configuracoes', emoji: '⚙️', action: () => alert('Configuracoes (demo)') },
    { id: 'alarm',     label: 'Alarme',       emoji: '⏰', action: () => alert('Alarme (demo)') },
    { id: 'user',      label: 'Usuario',      emoji: '👤', action: () => alert('Perfil (demo)') },
  ];

  Menu.init = function () {
    // Relógio e data
    setInterval(() => {
      const now = new Date();
      $clock.textContent = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      $date.textContent = now.toLocaleDateString('pt-BR');
    }, 1000);
  };

  Menu.renderIcons = function () {
    $icons.innerHTML = '';
    icons.forEach((icon) => {
      const el = document.createElement('div');
      el.className = 'menu-icon';
      el.dataset.id = icon.id;
      el.innerHTML = `
        <div class="icon-img" style="background: linear-gradient(135deg, #eee, #ddd);">${icon.emoji}</div>
        <div>${icon.label}</div>
      `;
      el.addEventListener('click', () => {
        document.querySelectorAll('.menu-icon').forEach((i) => i.classList.remove('active'));
        el.classList.add('active');
        icon.action();
      });
      $icons.appendChild(el);
    });
  };

  Menu.onKeyDown = function (e) {
    // Navegação simples por teclado no menu
    if (e.key === 'Enter') Core.openRomLoader();
  };

  return Menu;
})();
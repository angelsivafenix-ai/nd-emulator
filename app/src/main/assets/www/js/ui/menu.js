/* =====================================================================
   NDS Emulator - Menu do Sistema com lista de ROMs e capas
   ===================================================================== */

const Menu = (() => {
  'use strict';

  const $icons = document.getElementById('menu-icons');
  const $clock = document.getElementById('menu-clock');
  const $date = document.getElementById('menu-date');

  const systemIcons = [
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
      if ($clock) $clock.textContent = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      if ($date) $date.textContent = now.toLocaleDateString('pt-BR');
    }, 1000);
  };

  // Renderiza ícones do sistema (firmware original)
  Menu.renderSystemIcons = function () {
    if (!$icons) return;
    $icons.innerHTML = '';
    systemIcons.forEach((icon) => {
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

  // Renderiza lista de ROMs com capas (tela principal de jogos)
  Menu.renderRomList = function (roms) {
    if (!$icons) return;
    $icons.innerHTML = '';

    if (!roms || roms.length === 0) {
      $icons.innerHTML = `
        <div style="grid-column: 1 / -1; text-align:center; color:#666; font-size:14px;">
          Nenhum jogo encontrado. Adicione ROMs (.nds, .gba, .gbc, .gb) na pasta roms/
        </div>
      `;
      return;
    }

    roms.forEach((rom) => {
      const ext = rom.name.split('.').pop().toLowerCase();
      const cover = `assets/covers/${rom.name.replace(/\.[^/.]+$/, '')}.png`;
      const systemLabel = ext === 'nds' ? 'NDS' : ext === 'gba' ? 'GBA' : ext === 'gbc' || ext === 'gb' ? 'GB/GBC' : '???';

      const el = document.createElement('div');
      el.className = 'rom-card';
      el.innerHTML = `
        <div class="rom-cover" style="background-image:url('${cover}'), linear-gradient(180deg,#222,#111);"></div>
        <div class="rom-info">
          <div class="rom-name">${rom.name}</div>
          <div class="rom-system">${systemLabel}</div>
        </div>
      `;
      el.addEventListener('click', () => {
        Core.loadRomFromName(rom.name);
      });
      $icons.appendChild(el);
    });
  };

  Menu.onKeyDown = function (e) {
    if (e.key === 'Enter') Core.openRomLoader();
  };

  return Menu;
})();

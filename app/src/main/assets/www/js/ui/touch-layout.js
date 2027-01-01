/* =====================================================================
   NDS Emulator - Controles Touch Personalizáveis
   Permite arrastar/reposicionar botões na tela
   ===================================================================== */

const TouchLayout = {};

(() => {
  'use strict';

  const STORAGE_KEY = 'nds_touch_layout';
  let isEditing = false;
  let dragTarget = null;
  let dragOffset = { x: 0, y: 0 };
  let layout = null;

  // Posições padrão dos botões (percentual da tela)
  const DEFAULT_LAYOUT = {
    dpad: { x: 15, y: 75, size: 120 },
    buttons: { x: 85, y: 75, size: 100 },
    shoulders: { x: 50, y: 20, size: 60 },
    start: { x: 40, y: 50, size: 50 },
    select: { x: 60, y: 50, size: 50 },
    menu: { x: 50, y: 90, size: 50 },
  };

  // Inicializa o sistema de layout
  TouchLayout.init = function() {
    loadLayout();
    applyLayout();
    setupDragHandlers();
  };

  // Carrega o layout salvo
  function loadLayout() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        layout = JSON.parse(saved);
        // Mescla com padrão para garantir que novos botões existam
        layout = { ...DEFAULT_LAYOUT, ...layout };
      } else {
        layout = { ...DEFAULT_LAYOUT };
      }
    } catch (e) {
      layout = { ...DEFAULT_LAYOUT };
    }
  }

  // Salva o layout atual
  function saveLayout() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    } catch (e) {
      console.error('Erro ao salvar layout:', e);
    }
  }

  // Aplica o layout aos elementos
  function applyLayout() {
    const container = document.getElementById('touch-controls');
    if (!container) return;

    Object.keys(layout).forEach(key => {
      const el = container.querySelector(`[data-layout="${key}"]`);
      if (el && layout[key]) {
        el.style.position = 'absolute';
        el.style.left = `${layout[key].x}%`;
        el.style.top = `${layout[key].y}%`;
        el.style.transform = 'translate(-50%, -50%)';
        if (layout[key].size) {
          el.style.width = `${layout[key].size}px`;
          el.style.height = `${layout[key].size}px`;
        }
      }
    });
  }

  // Reseta o layout para o padrão
  TouchLayout.reset = function() {
    layout = { ...DEFAULT_LAYOUT };
    saveLayout();
    applyLayout();
    if (typeof Core !== 'undefined' && Core.toast) {
      Core.toast('Layout restaurado ao padrão');
    }
  };

  // Modo de edição
  TouchLayout.toggleEdit = function() {
    isEditing = !isEditing;
    const container = document.getElementById('touch-controls');
    if (container) {
      container.classList.toggle('editing', isEditing);
    }
    
    if (isEditing) {
      if (typeof Core !== 'undefined' && Core.toast) {
        Core.toast('Modo de edição: arraste os botões');
      }
    } else {
      saveLayout();
      if (typeof Core !== 'undefined' && Core.toast) {
        Core.toast('Layout salvo');
      }
    }
  };

  // Verifica se está em modo de edição
  TouchLayout.isEditing = function() {
    return isEditing;
  };

  // Setup dos handlers de drag
  function setupDragHandlers() {
    const container = document.getElementById('touch-controls');
    if (!container) return;

    // Adiciona data-layout aos grupos de botões
    const dpad = container.querySelector('.touch-dpad');
    const actions = container.querySelector('.touch-actions');
    const center = container.querySelector('.touch-center');
    
    if (dpad) dpad.dataset.layout = 'dpad';
    if (actions) actions.dataset.layout = 'buttons';
    if (center) center.dataset.layout = 'shoulders';

    // Drag dos grupos
    container.querySelectorAll('[data-layout]').forEach(el => {
      el.addEventListener('touchstart', onDragStart, { passive: false });
      el.addEventListener('mousedown', onDragStart);
    });

    document.addEventListener('touchmove', onDragMove, { passive: false });
    document.addEventListener('mousemove', onDragMove);
    document.addEventListener('touchend', onDragEnd);
    document.addEventListener('mouseup', onDragEnd);
  }

  function onDragStart(e) {
    if (!isEditing) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    const target = e.currentTarget;
    dragTarget = target;
    
    const rect = target.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    dragOffset.x = clientX - rect.left - rect.width / 2;
    dragOffset.y = clientY - rect.top - rect.height / 2;
    
    target.classList.add('dragging');
  }

  function onDragMove(e) {
    if (!isEditing || !dragTarget) return;
    
    e.preventDefault();
    
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    const container = document.getElementById('touch-controls');
    const containerRect = container.getBoundingClientRect();
    
    const x = ((clientX - dragOffset.x - containerRect.left) / containerRect.width) * 100;
    const y = ((clientY - dragOffset.y - containerRect.top) / containerRect.height) * 100;
    
    const layoutKey = dragTarget.dataset.layout;
    if (layoutKey && layout[layoutKey]) {
      layout[layoutKey].x = Math.max(5, Math.min(95, x));
      layout[layoutKey].y = Math.max(5, Math.min(95, y));
      
      dragTarget.style.left = `${layout[layoutKey].x}%`;
      dragTarget.style.top = `${layout[layoutKey].y}%`;
    }
  }

  function onDragEnd() {
    if (dragTarget) {
      dragTarget.classList.remove('dragging');
      dragTarget = null;
    }
  }

  // Abre o menu de configuração de layout
  TouchLayout.showConfigMenu = function() {
    if (typeof Menu === 'undefined' || !Menu.showLayoutConfig) return;
    Menu.showLayoutConfig();
  };
})();
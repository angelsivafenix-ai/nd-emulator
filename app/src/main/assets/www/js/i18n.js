/* =====================================================================
   NDS Emulator - i18n (Internationalization)
   Suporta: Português (pt-BR), Inglês (en-US), Espanhol (es-ES)
   ===================================================================== */

const I18N = {};

(() => {
  'use strict';

  // Idiomas suportados
  const LANGUAGES = {
    'pt-BR': { name: 'Português', flag: '🇧🇷', dir: 'ltr' },
    'en-US': { name: 'English', flag: '🇺🇸', dir: 'ltr' },
    'es-ES': { name: 'Español', flag: '🇪🇸', dir: 'ltr' },
  };

  // Textos em cada idioma
  const TRANSLATIONS = {
    'pt-BR': {
      // Menu principal
      'menu.title': 'Menu do Sistema',
      'menu.pictochat': 'PictoChat',
      'menu.download': 'Download Play',
      'menu.load': 'Carregar Jogo',
      'menu.mygames': 'Meus Jogos',
      'menu.recent': 'Jogos Recentes',
      'menu.controller': 'Controle BT',
      'menu.savestate': 'Save States',
      'menu.cheats': 'Cheats',
      'menu.theme': 'Tema',
      'menu.settings': 'Configurações',
      'menu.filemgr': 'Gerenciador',
      'menu.core': 'Núcleo',
      'menu.diag': 'Diagnóstico',
      'menu.testnds': 'Teste NDS',
      'menu.alarm': 'Alarme',
      'menu.user': 'Usuário',
      
      // Pause menu
      'menu.continue': 'Continuar',
      'menu.saves': 'Saves',
      'menu.exit': 'Sair',
      'menu.lastgame': 'Último Jogo',
      
      // ROM Loader
      'rom.title': 'Carregar Jogo',
      'rom.select': 'Selecione uma ROM',
      'rom.load': 'Carregar',
      'rom.cancel': 'Cancelar',
      'rom.loading': 'Carregando...',
      'rom.formats': '.nds (DS) · .gba/.gbc/.gb (GB) · .sfc/.smc (SNES) · .n64/.z64 (N64) · .zip',
      
      // Settings
      'settings.title': 'Configurações',
      'settings.audio': 'Áudio',
      'settings.volume': 'Volume',
      'settings.brightness': 'Brilho',
      'settings.touch': 'Sensibilidade Touch',
      'settings.on': 'LIGADO',
      'settings.off': 'DESLIGADO',
      'settings.backup': 'Backup completo',
      'settings.backup.desc': 'Exportar/importar cheats, configs e saves',
      'settings.language': 'Idioma',
      
      // Controls
      'controls.title': 'Controle Bluetooth',
      'controls.desc': 'Gamepads Bluetooth padrão funcionam automaticamente.',
      'controls.dpad.up': 'D-Pad Cima',
      'controls.dpad.down': 'D-Pad Baixo',
      'controls.dpad.left': 'D-Pad Esquerda',
      'controls.dpad.right': 'D-Pad Direita',
      'controls.btn.a': 'Botão A',
      'controls.btn.b': 'Botão B',
      'controls.btn.x': 'Botão X',
      'controls.btn.y': 'Botão Y',
      'controls.btn.l': 'L',
      'controls.btn.r': 'R',
      'controls.btn.start': 'START',
      'controls.btn.select': 'SELECT',
      'controls.press': 'Pressione tecla...',
      
      // Save States
      'save.title': 'Save States',
      'save.real': '(reais)',
      'save.demo': '(demo)',
      'save.slot': 'Slot',
      'save.empty': 'Vazio',
      'save.save': 'Salvar',
      'save.load': 'Carregar',
      'save.delete': 'Excluir',
      'save.lock': 'Bloquear',
      'save.unlock': 'Desbloquear',
      'save.noGame': 'Carregue um jogo para salvar estados',
      
      // Cheats
      'cheats.title': 'Cheats / Códigos',
      'cheats.none': 'Nenhum código cadastrado',
      'cheats.noneForGame': 'Nenhum cheat para este jogo',
      'cheats.add': 'Adicionar Novo Cheat',
      'cheats.name': 'Nome',
      'cheats.code': 'Código',
      'cheats.desc': 'Descrição (opcional)',
      'cheats.active': 'ATIVO',
      'cheats.inactive': 'INATIVO',
      'cheats.activate': 'Ativar',
      'cheats.deactivate': 'Desativar',
      'cheats.export': 'Exportar',
      'cheats.import': 'Importar',
      'cheats.copy': 'Copiar',
      
      // Recent games
      'recent.title': 'Jogos Recentes',
      'recent.none': 'Nenhum jogo recente',
      'recent.clear': 'Limpar histórico',
      
      // General
      'btn.back': 'Voltar',
      'btn.cancel': 'Cancelar',
      'btn.ok': 'OK',
      'btn.confirm': 'Confirmar',
      'msg.loading': 'Carregando...',
      'msg.saving': 'Salvando...',
      'msg.loading_core': 'Carregando núcleo...',
      'msg.game_loaded': 'Jogo carregado',
      'msg.game_paused': 'Jogo pausado',
      'msg.no_rom': 'Nenhum jogo encontrado',
      'msg.rom_added': 'ROM adicionada à lista',
      'msg.demo_mode': 'MODO DEMO',
      'msg.demo_warn': '⚠️ MODO DEMO (núcleo real inativo)',
      'msg.cheats_applied': 'Cheats aplicados ao jogo',
      'msg.state_saved': 'Estado salvo no slot',
      'msg.state_loaded': 'Estado carregado do slot',
      'msg.slot_locked': 'Slot bloqueado (🔒)',
      'msg.slot_unlocked': 'Slot desbloqueado (🔓)',
      'msg.no_save': 'Nenhum save encontrado',
      'msg.export_success': 'Exportado com sucesso',
      'msg.import_success': 'Importado com sucesso',
      'msg.import_cancelled': 'Importação cancelada',
      'msg.error': 'Erro',
      'msg.success': 'Sucesso',
      
      // Welcome screen
      'welcome.title': 'NINTENDO DS',
      'welcome.subtitle': 'EMULADOR NDS',
      'welcome.load_rom': 'Carregue uma ROM para jogar',
      'welcome.menu_hint': 'Menu: Configurar Controle → Carregar Jogo',
      'welcome.android_hint': 'Ou use o botão de arquivo no Android',
      'welcome.controls': 'A=Z  B=X  START=Enter',
      'welcome.controls2': 'SELECT=Shift  L=L  R=R',
    },
    
    'en-US': {
      'menu.title': 'System Menu',
      'menu.pictochat': 'PictoChat',
      'menu.download': 'Download Play',
      'menu.load': 'Load Game',
      'menu.mygames': 'My Games',
      'menu.recent': 'Recent Games',
      'menu.controller': 'BT Controller',
      'menu.savestate': 'Save States',
      'menu.cheats': 'Cheats',
      'menu.theme': 'Theme',
      'menu.settings': 'Settings',
      'menu.filemgr': 'File Manager',
      'menu.core': 'Core',
      'menu.diag': 'Diagnostics',
      'menu.testnds': 'Test NDS',
      'menu.alarm': 'Alarm',
      'menu.user': 'User',
      
      'menu.continue': 'Continue',
      'menu.saves': 'Saves',
      'menu.exit': 'Exit',
      'menu.lastgame': 'Last Game',
      
      'rom.title': 'Load Game',
      'rom.select': 'Select a ROM',
      'rom.load': 'Load',
      'rom.cancel': 'Cancel',
      'rom.loading': 'Loading...',
      'rom.formats': '.nds (DS) · .gba/.gbc/.gb (GB) · .sfc/.smc (SNES) · .n64/.z64 (N64) · .zip',
      
      'settings.title': 'Settings',
      'settings.audio': 'Audio',
      'settings.volume': 'Volume',
      'settings.brightness': 'Brightness',
      'settings.touch': 'Touch Sensitivity',
      'settings.on': 'ON',
      'settings.off': 'OFF',
      'settings.backup': 'Full Backup',
      'settings.backup.desc': 'Export/import cheats, configs and saves',
      'settings.language': 'Language',
      
      'controls.title': 'Bluetooth Controller',
      'controls.desc': 'Standard Bluetooth gamepads work automatically.',
      'controls.dpad.up': 'D-Pad Up',
      'controls.dpad.down': 'D-Pad Down',
      'controls.dpad.left': 'D-Pad Left',
      'controls.dpad.right': 'D-Pad Right',
      'controls.btn.a': 'Button A',
      'controls.btn.b': 'Button B',
      'controls.btn.x': 'Button X',
      'controls.btn.y': 'Button Y',
      'controls.btn.l': 'L',
      'controls.btn.r': 'R',
      'controls.btn.start': 'START',
      'controls.btn.select': 'SELECT',
      'controls.press': 'Press key...',
      
      'save.title': 'Save States',
      'save.real': '(real)',
      'save.demo': '(demo)',
      'save.slot': 'Slot',
      'save.empty': 'Empty',
      'save.save': 'Save',
      'save.load': 'Load',
      'save.delete': 'Delete',
      'save.lock': 'Lock',
      'save.unlock': 'Unlock',
      'save.noGame': 'Load a game to save states',
      
      'cheats.title': 'Cheats / Codes',
      'cheats.none': 'No codes registered',
      'cheats.noneForGame': 'No cheats for this game',
      'cheats.add': 'Add New Cheat',
      'cheats.name': 'Name',
      'cheats.code': 'Code',
      'cheats.desc': 'Description (optional)',
      'cheats.active': 'ACTIVE',
      'cheats.inactive': 'INACTIVE',
      'cheats.activate': 'Activate',
      'cheats.deactivate': 'Deactivate',
      'cheats.export': 'Export',
      'cheats.import': 'Import',
      'cheats.copy': 'Copy',
      
      'recent.title': 'Recent Games',
      'recent.none': 'No recent games',
      'recent.clear': 'Clear history',
      
      'btn.back': 'Back',
      'btn.cancel': 'Cancel',
      'btn.ok': 'OK',
      'btn.confirm': 'Confirm',
      'msg.loading': 'Loading...',
      'msg.saving': 'Saving...',
      'msg.loading_core': 'Loading core...',
      'msg.game_loaded': 'Game loaded',
      'msg.game_paused': 'Game paused',
      'msg.no_rom': 'No games found',
      'msg.rom_added': 'ROM added to list',
      'msg.demo_mode': 'DEMO MODE',
      'msg.demo_warn': '⚠️ DEMO MODE (real core inactive)',
      'msg.cheats_applied': 'Cheats applied to game',
      'msg.state_saved': 'State saved to slot',
      'msg.state_loaded': 'State loaded from slot',
      'msg.slot_locked': 'Slot locked (🔒)',
      'msg.slot_unlocked': 'Slot unlocked (🔓)',
      'msg.no_save': 'No save found',
      'msg.export_success': 'Exported successfully',
      'msg.import_success': 'Imported successfully',
      'msg.import_cancelled': 'Import cancelled',
      'msg.error': 'Error',
      'msg.success': 'Success',
      
      'welcome.title': 'NINTENDO DS',
      'welcome.subtitle': 'NDS EMULATOR',
      'welcome.load_rom': 'Load a ROM to play',
      'welcome.menu_hint': 'Menu: Configure Controller → Load Game',
      'welcome.android_hint': 'Or use the file button on Android',
      'welcome.controls': 'A=Z  B=X  START=Enter',
      'welcome.controls2': 'SELECT=Shift  L=L  R=R',
    },
    
    'es-ES': {
      'menu.title': 'Menú del Sistema',
      'menu.pictochat': 'PictoChat',
      'menu.download': 'Download Play',
      'menu.load': 'Cargar Juego',
      'menu.mygames': 'Mis Juegos',
      'menu.recent': 'Juegos Recientes',
      'menu.controller': 'Control BT',
      'menu.savestate': 'Save States',
      'menu.cheats': 'Cheats',
      'menu.theme': 'Tema',
      'menu.settings': 'Configuración',
      'menu.filemgr': 'Gestor Archivos',
      'menu.core': 'Núcleo',
      'menu.diag': 'Diagnóstico',
      'menu.testnds': 'Test NDS',
      'menu.alarm': 'Alarma',
      'menu.user': 'Usuario',
      
      'menu.continue': 'Continuar',
      'menu.saves': 'Saves',
      'menu.exit': 'Salir',
      'menu.lastgame': 'Último Juego',
      
      'rom.title': 'Cargar Juego',
      'rom.select': 'Seleccione una ROM',
      'rom.load': 'Cargar',
      'rom.cancel': 'Cancelar',
      'rom.loading': 'Cargando...',
      'rom.formats': '.nds (DS) · .gba/.gbc/.gb (GB) · .sfc/.smc (SNES) · .n64/.z64 (N64) · .zip',
      
      'settings.title': 'Configuración',
      'settings.audio': 'Audio',
      'settings.volume': 'Volumen',
      'settings.brightness': 'Brillo',
      'settings.touch': 'Sensibilidad Touch',
      'settings.on': 'ENCENDIDO',
      'settings.off': 'APAGADO',
      'settings.backup': 'Backup completo',
      'settings.backup.desc': 'Exportar/importar cheats, configs y saves',
      'settings.language': 'Idioma',
      
      'controls.title': 'Control Bluetooth',
      'controls.desc': 'Los gamepads Bluetooth estándar funcionan automáticamente.',
      'controls.dpad.up': 'D-Pad Arriba',
      'controls.dpad.down': 'D-Pad Abajo',
      'controls.dpad.left': 'D-Pad Izquierda',
      'controls.dpad.right': 'D-Pad Derecha',
      'controls.btn.a': 'Botón A',
      'controls.btn.b': 'Botón B',
      'controls.btn.x': 'Botón X',
      'controls.btn.y': 'Botón Y',
      'controls.btn.l': 'L',
      'controls.btn.r': 'R',
      'controls.btn.start': 'START',
      'controls.btn.select': 'SELECT',
      'controls.press': 'Presione tecla...',
      
      'save.title': 'Save States',
      'save.real': '(reales)',
      'save.demo': '(demo)',
      'save.slot': 'Slot',
      'save.empty': 'Vacío',
      'save.save': 'Guardar',
      'save.load': 'Cargar',
      'save.delete': 'Eliminar',
      'save.lock': 'Bloquear',
      'save.unlock': 'Desbloquear',
      'save.noGame': 'Cargue un juego para guardar estados',
      
      'cheats.title': 'Cheats / Códigos',
      'cheats.none': 'Ningún código registrado',
      'cheats.noneForGame': 'Ningún cheat para este juego',
      'cheats.add': 'Añadir Nuevo Cheat',
      'cheats.name': 'Nombre',
      'cheats.code': 'Código',
      'cheats.desc': 'Descripción (opcional)',
      'cheats.active': 'ACTIVO',
      'cheats.inactive': 'INACTIVO',
      'cheats.activate': 'Activar',
      'cheats.deactivate': 'Desactivar',
      'cheats.export': 'Exportar',
      'cheats.import': 'Importar',
      'cheats.copy': 'Copiar',
      
      'recent.title': 'Juegos Recientes',
      'recent.none': 'Ningún juego reciente',
      'recent.clear': 'Limpiar historial',
      
      'btn.back': 'Volver',
      'btn.cancel': 'Cancelar',
      'btn.ok': 'OK',
      'btn.confirm': 'Confirmar',
      'msg.loading': 'Cargando...',
      'msg.saving': 'Guardando...',
      'msg.loading_core': 'Cargando núcleo...',
      'msg.game_loaded': 'Juego cargado',
      'msg.game_paused': 'Juego pausado',
      'msg.no_rom': 'Ningún juego encontrado',
      'msg.rom_added': 'ROM añadida a la lista',
      'msg.demo_mode': 'MODO DEMO',
      'msg.demo_warn': '⚠️ MODO DEMO (núcleo real inactivo)',
      'msg.cheats_applied': 'Cheats aplicados al juego',
      'msg.state_saved': 'Estado guardado en slot',
      'msg.state_loaded': 'Estado cargado del slot',
      'msg.slot_locked': 'Slot bloqueado (🔒)',
      'msg.slot_unlocked': 'Slot desbloqueado (🔓)',
      'msg.no_save': 'Ningún save encontrado',
      'msg.export_success': 'Exportado con éxito',
      'msg.import_success': 'Importado con éxito',
      'msg.import_cancelled': 'Importación cancelada',
      'msg.error': 'Error',
      'msg.success': 'Éxito',
      
      'welcome.title': 'NINTENDO DS',
      'welcome.subtitle': 'EMULADOR NDS',
      'welcome.load_rom': 'Cargue una ROM para jugar',
      'welcome.menu_hint': 'Menú: Configurar Control → Cargar Juego',
      'welcome.android_hint': 'O use el botón de archivo en Android',
      'welcome.controls': 'A=Z  B=X  START=Enter',
      'welcome.controls2': 'SELECT=Shift  L=L  R=R',
    },
  };

  let currentLang = 'pt-BR';

  // Inicializa o i18n
  I18N.init = function() {
    try {
      const saved = localStorage.getItem('nds_language');
      if (saved && TRANSLATIONS[saved]) {
        currentLang = saved;
      } else {
        // Detecta idioma do navegador
        const browserLang = navigator.language || navigator.userLanguage;
        if (browserLang.startsWith('en')) currentLang = 'en-US';
        else if (browserLang.startsWith('es')) currentLang = 'es-ES';
        else currentLang = 'pt-BR';
      }
    } catch (e) {
      currentLang = 'pt-BR';
    }
    I18N.apply();
  };

  // Retorna o texto traduzido
  I18N.t = function(key) {
    return TRANSLATIONS[currentLang][key] || TRANSLATIONS['pt-BR'][key] || key;
  };

  // Retorna o idioma atual
  I18N.getLang = function() {
    return currentLang;
  };

  // Retorna todos os idiomas
  I18N.getLanguages = function() {
    return LANGUAGES;
  };

  // Muda o idioma
  I18N.setLang = function(lang) {
    if (TRANSLATIONS[lang]) {
      currentLang = lang;
      try {
        localStorage.setItem('nds_language', lang);
      } catch (e) { /* ignore */ }
      I18N.apply();
      return true;
    }
    return false;
  };

  // Aplica traduções aos elementos com data-i18n
  I18N.apply = function() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      const text = I18N.t(key);
      if (el.tagName === 'INPUT' && el.type === 'text') {
        el.placeholder = text;
      } else {
        el.textContent = text;
      }
    });
    
    // Atualiza o atributo lang do HTML
    document.documentElement.lang = currentLang;
  };

  // Retorna o nome do idioma atual
  I18N.getLangName = function() {
    return LANGUAGES[currentLang]?.name || currentLang;
  };

  // Retorna a bandeira do idioma atual
  I18N.getLangFlag = function() {
    return LANGUAGES[currentLang]?.flag || '🏳️';
  };
})();
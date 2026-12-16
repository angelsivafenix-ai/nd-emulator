/* =====================================================================
   NDS Emulator - main.js
   Liga o carregador de ROM aos botões da interface.
   ===================================================================== */

(function () {
  'use strict';

  const $fileInput = document.getElementById('file-input');
  const $btnLoad = document.getElementById('btn-load');
  const $btnCancel = document.getElementById('btn-cancel');
  const $romInfo = document.getElementById('rom-info');

  let selectedFile = null;

  // Exibe informações da ROM selecionada
  function showInfo(file) {
    const sizeKB = (file.size / 1024).toFixed(1);
    const ext = file.name.split('.').pop().toUpperCase();
    $romInfo.innerHTML = `
      <strong>Nome:</strong> ${file.name}<br>
      <strong>Tipo:</strong> ${ext}<br>
      <strong>Tamanho:</strong> ${sizeKB} KB<br>
      <em>Detectando sistema...</em>
    `;
  }

  $fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    selectedFile = file;
    showInfo(file);
    $btnLoad.disabled = false;
  });

  $btnLoad.addEventListener('click', () => {
    if (!selectedFile) return;
    $btnLoad.disabled = true;
    $btnLoad.textContent = 'Carregando...';
    Core.loadRom(selectedFile).then(() => {
      $fileInput.value = '';
      $btnLoad.disabled = false;
      $btnLoad.textContent = 'Carregar';
    }).catch(() => {
      $btnLoad.disabled = false;
      $btnLoad.textContent = 'Carregar';
    });
  });

  $btnCancel.addEventListener('click', () => {
    $fileInput.value = '';
    selectedFile = null;
    $romInfo.innerHTML = '';
    $btnLoad.disabled = true;
    document.getElementById('rom-loader').classList.add('hidden');
    document.getElementById('system-menu').classList.remove('hidden');
  });

  // Tecla O para abrir carregador a qualquer momento
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'o' || e.key === 'O') && !e.ctrlKey && !e.altKey) {
      if (document.getElementById('rom-loader').classList.contains('hidden') &&
          document.getElementById('system-menu').classList.contains('hidden')) {
        Core.openRomLoader();
      }
    }
  });
})();
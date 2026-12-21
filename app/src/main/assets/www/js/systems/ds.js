/* =====================================================================
   NDS Emulator - Sistema Nintendo DS (Demo)
   Renderiza telas de teste com layout fiel ao firmware original.
   ===================================================================== */

const DsSystem = {};

(() => {
  'use strict';

  let rom = null;
  let frame = 0;

  DsSystem.init = function (r) {
    rom = r;
    frame = 0;
  };

  DsSystem.update = function (dt) {
    frame++;
  };

  DsSystem.render = function (ctxTop, ctxBot) {
    // ----- TELA SUPERIOR: Info do jogo + tela de "boot" -----
    drawScreen(ctxTop, (ctx) => {
      // Fundo azul escuro (tela de carregamento NDS)
      ctx.fillStyle = '#0a0a2a';
      ctx.fillRect(0, 0, 256, 192);

      // Borda
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, 248, 184);

      // Título
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NINTENDO DS', 128, 40);

      ctx.font = '12px monospace';
      ctx.fillStyle = '#0f0';
      ctx.fillText('ROM: ' + (rom && rom.info ? rom.info.title : 'Desconhecido'), 128, 70);
      ctx.fillStyle = '#fff';
      ctx.fillText('Tipo: Nintendo DS', 128, 88);
      ctx.fillText('Regiao: ' + (rom && rom.info ? rom.info.region : '???'), 128, 104);
      ctx.fillText('Codigo: ' + (rom && rom.info ? rom.info.code : '----'), 128, 120);

      // Barra de progresso simulada
      const p = (frame % 120) / 120;
      ctx.fillStyle = '#222';
      ctx.fillRect(64, 140, 128, 12);
      ctx.fillStyle = '#0f0';
      ctx.fillRect(64, 140, 128 * p, 12);
      ctx.strokeStyle = '#fff';
      ctx.strokeRect(64, 140, 128, 12);

      ctx.fillStyle = '#888';
      ctx.font = '10px monospace';
      ctx.fillText('Carregando...', 128, 160);

      // Frame counter
      ctx.fillStyle = '#555';
      ctx.fillText('Frame ' + frame, 128, 180);
    });

    // ----- TELA INFERIOR: Menu touch style -----
    drawScreen(ctxBot, (ctx) => {
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(0, 0, 256, 192);

      ctx.fillStyle = '#333';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MENU TOUCH', 128, 30);

      // Botões ilustrados na tela touch
      const btns = [
        { x: 64,  y: 70,  w: 128, h: 40, label: 'JOGAR',   color: '#0078d7' },
        { x: 64,  y: 120, w: 128, h: 40, label: 'OPCOES',  color: '#666' },
        { x: 64,  y: 170, w: 128, h: 40, label: 'SAIR',    color: '#d00' }
      ];

      btns.forEach((b) => {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        // roundRect exige Chrome 99+; fallback para WebViews antigos
        if (ctx.roundRect) ctx.roundRect(b.x, b.y, b.w, b.h, 8);
        else ctx.rect(b.x, b.y, b.w, b.h);
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 16px monospace';
        ctx.fillText(b.label, b.x + b.w/2, b.y + b.h/2 + 4);
      });

      // Indicador de stylus
      ctx.fillStyle = '#0f0';
      ctx.font = '10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('Toque na tela para interagir', 10, 185);
    });
  };

  function drawScreen(ctx, fn) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 256, 192);
    fn(ctx);
    ctx.restore();
  }

  return DsSystem;
})();
/* =====================================================================
   NDS Emulator - Sistema Game Boy Advance (Demo)
   ===================================================================== */

const GbaSystem = {};

(() => {
  'use strict';

  let rom = null;
  let frame = 0;

  GbaSystem.init = function (r) {
    rom = r;
    frame = 0;
  };

  GbaSystem.update = function (dt) {
    frame++;
  };

  GbaSystem.render = function (ctxTop, ctxBot) {
    // GBA usa apenas uma tela (usamos a superior para o jogo, inferior para controles)
    drawScreen(ctxTop, (ctx) => {
      // Fundo verde escuro estilo GBA
      ctx.fillStyle = '#0f380f';
      ctx.fillRect(0, 0, 256, 192);

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('GAME BOY ADVANCE', 128, 50);

      ctx.font = '12px monospace';
      ctx.fillStyle = '#0f0';
      ctx.fillText('ROM: ' + (rom && rom.info ? rom.info.title : 'Desconhecido'), 128, 80);
      ctx.fillStyle = '#fff';
      ctx.fillText('Regiao: ' + (rom && rom.info ? rom.info.region : '???'), 128, 96);
      ctx.fillText('Codigo: ' + (rom && rom.info ? rom.info.code : '----'), 128, 112);

      // Simulação de tela de jogo (pattern de teste)
      ctx.fillStyle = '#386c38';
      ctx.fillRect(40, 130, 176, 40);
      ctx.fillStyle = '#0f0';
      ctx.font = '14px monospace';
      ctx.fillText('[ Jogo GBA em execucao ]', 128, 150);

      ctx.fillStyle = '#888';
      ctx.fillText('Frame ' + frame, 128, 180);
    });

    drawScreen(ctxBot, (ctx) => {
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(0, 0, 256, 192);
      ctx.fillStyle = '#333';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CONTROLES GBA', 128, 30);
      ctx.fillStyle = '#666';
      ctx.font = '12px monospace';
      ctx.fillText('A = Z  |  B = X', 128, 80);
      ctx.fillText('L = L  |  R = R', 128, 100);
      ctx.fillText('START = Enter', 128, 120);
      ctx.fillText('SELECT = Shift', 128, 140);
    });
  };

  function drawScreen(ctx, fn) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 256, 192);
    fn(ctx);
    ctx.restore();
  }

  return GbaSystem;
})();
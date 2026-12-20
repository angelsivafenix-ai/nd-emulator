/* =====================================================================
   NDS Emulator - Sistema Game Boy Color / Game Boy (Demo)
   ===================================================================== */

const GbcSystem = {};

(() => {
  'use strict';

  let rom = null;
  let frame = 0;

  GbcSystem.init = function (r) {
    rom = r;
    frame = 0;
  };

  GbcSystem.update = function (dt) {
    frame++;
  };

  GbcSystem.render = function (ctxTop, ctxBot) {
    // GB/GBC resolução nativa 160x144, centralizada na tela DS
    drawScreen(ctxTop, (ctx) => {
      ctx.fillStyle = rom && rom.info.isColor ? '#8bac0f' : '#6a6a6a';
      ctx.fillRect(0, 0, 256, 192);

      // Tela do GB centralizada (160x144)
      const gbX = 48;
      const gbY = 24;
      ctx.fillStyle = '#fff';
      ctx.fillRect(gbX, gbY, 160, 144);

      // Conteúdo simulado da tela GB
      ctx.fillStyle = '#000';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('GAME BOY', gbX + 80, gbY + 40);

      ctx.font = '10px monospace';
      ctx.fillStyle = rom && rom.info.isColor ? '#0f0' : '#333';
      ctx.fillText(rom && rom.info.title ? rom.info.title : 'Desconhecido', gbX + 80, gbY + 70);
      ctx.fillStyle = '#000';
      ctx.fillText('Regiao: ' + (rom && rom.info ? rom.info.region : '???'), gbX + 80, gbY + 90);
      ctx.fillText('Codigo: ' + (rom && rom.info ? rom.info.code : '----'), gbX + 80, gbY + 105);

      ctx.fillStyle = '#555';
      ctx.fillText('Frame ' + frame, gbX + 80, gbY + 130);
    });

    drawScreen(ctxBot, (ctx) => {
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(0, 0, 256, 192);
      ctx.fillStyle = '#333';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CONTROLES GB/GBC', 128, 30);
      ctx.fillStyle = '#666';
      ctx.font = '12px monospace';
      ctx.fillText('A = Z  |  B = X', 128, 80);
      ctx.fillText('START = Enter', 128, 100);
      ctx.fillText('SELECT = Shift', 128, 120);
    });
  };

  function drawScreen(ctx, fn) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 256, 192);
    fn(ctx);
    ctx.restore();
  }

  return GbcSystem;
})();
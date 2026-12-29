/**
 * Regressões do núcleo N64 (N64Wasm / ParaLLEl N64):
 *
 * 1) v3.19.1: W.canHandle precisa aceitar 'n64', senão core.js cai no
 *    MODO DEMO (nome+FPS / SAVE STATES) ao abrir ROM N64.
 * 2) v3.19.2: o glue não-modularizado do N64Wasm NÃO exporta Module.FS —
 *    o FS é a global `var FS` do emscripten (window.FS). Usar Module.FS
 *    dava "Cannot read properties of undefined (reading 'writeFile')".
 *    Também é preciso esperar onRuntimeInitialized (FS.init()) antes de
 *    escrever no FS, mesmo com _runMainLoop já definido.
 */
const fs = require('fs');
const path = require('path');

const www = path.resolve(__dirname, '..', '..');
const driver = fs.readFileSync(path.join(www, 'js', 'n64.js'), 'utf8');
const integration = fs.readFileSync(path.join(www, 'js', 'wasm-integration.js'), 'utf8');

describe('integração N64', () => {
  test('WasmIntegration.canHandle aceita n64', () => {
    const m = integration.match(/W\.canHandle\s*=\s*\(type\)\s*=>\s*([^\n]+)/);
    expect(m).not.toBeNull();
    expect(m[1]).toMatch(/'n64'/);
  });

  test('driver usa o FS global do glue em vez de Module.FS', () => {
    expect(driver).toMatch(/Module\.FS\s*\|\|\s*window\.FS/);
    expect(driver).not.toMatch(/Module\.FS\.(writeFile|readFile)/);
  });

  test('driver aguarda onRuntimeInitialized antes de usar o FS', () => {
    expect(driver).toMatch(/runtimeReady\.then/);
    expect(driver).toMatch(/Module\.onRuntimeInitialized/);
  });

  test('boot escreve assets.zip, config.txt e custom.v64 antes do callMain', () => {
    const iAssets = driver.indexOf("FS.writeFile('assets.zip'");
    const iCfg = driver.indexOf("FS.writeFile('config.txt'");
    const iRom = driver.indexOf("FS.writeFile('custom.v64'");
    const iMain = driver.lastIndexOf("Module.callMain(['custom.v64'])");
    expect(iAssets).toBeGreaterThan(-1);
    expect(iCfg).toBeGreaterThan(iAssets);
    expect(iRom).toBeGreaterThan(iCfg);
    expect(iMain).toBeGreaterThan(iRom);
  });

  test('driver tem FF 2x, snapshot p/ miniatura e preserveDrawingBuffer no WebGL', () => {
    expect(driver).toMatch(/preserveDrawingBuffer:\s*true/);
    expect(driver).toMatch(/setSpeed\(mult\)/);
    expect(driver).toMatch(/snapshot\(\)/);
    expect(driver).toMatch(/speed > 1 \? 2 : 1/);
  });

  test('N64 tem botão FF e 8 slots (NDS/N64); GBA/SNES mantêm 4', () => {
    expect(integration).toMatch(/activeSystem === 'n64' && n64Player/);
    expect(integration).toMatch(/W\.speedSupported = \(\) => activeSystem === 'nds' \|\| activeSystem === 'n64'/);
    const core = fs.readFileSync(path.join(www, 'js', 'core.js'), 'utf8');
    expect(core).toMatch(/return \(sys === 'nds' \|\| sys === 'n64'\) \? 8 : SAVE_SLOTS/);
    const controls = fs.readFileSync(path.join(www, 'js', 'ui', 'controls.js'), 'utf8');
    expect(controls).toMatch(/Controls\.setSystem = function/);
    expect(controls).toMatch(/'s':\s*'Z'/);
    const html = fs.readFileSync(path.join(www, 'index.html'), 'utf8');
    expect(html).toMatch(/class="touch-cpad"/);
  });
});

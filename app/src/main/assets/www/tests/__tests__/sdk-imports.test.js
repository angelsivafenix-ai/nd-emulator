/**
 * Regressão: os SDKs em lib/ não podem ter bare specifiers de import.
 *
 * O tsc emite `from '@wasm-gaming/engine-specs'` (resolúvel só em Node com
 * node_modules). No navegador/WebView esse import FALHA — "Failed to resolve
 * module specifier" — e o app cai em "MgbaSDK is not a constructor"
 * (aconteceu no v3.15.0). O passo `localize-specs.mjs` dos repos
 * mgba-wasm/snes9x-wasm reescreve o specifier para './engine-specs.js' —
 * este teste garante que os arquivos empacotados no app passaram por ele.
 *
 * (Verificação de import real em runtime: node ~/ndtest/sdk-import-test.mjs
 * — jest CJS não suporta import() dinâmico sem --experimental-vm-modules.)
 */
const fs = require('fs');
const path = require('path');

const libDir = path.resolve(__dirname, '..', '..', 'lib');

/** Linhas de código (ignora comentários de linha e de bloco). */
function codeLines(src) {
  const out = [];
  let inBlock = false;
  for (const line of src.split('\n')) {
    const t = line.trim();
    if (inBlock) {
      if (t.includes('*/')) inBlock = false;
      continue;
    }
    if (t.startsWith('/*')) {
      if (!t.includes('*/')) inBlock = true;
      continue;
    }
    if (t.startsWith('//') || t.startsWith('*')) continue;
    out.push(line);
  }
  return out;
}

function listJs(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') files.push(...listJs(full));
    } else if (entry.name.endsWith('.js')) {
      files.push(full);
    }
  }
  return files;
}

describe('SDKs empacotados (lib/)', () => {
  test('nenhum .js em lib/ importa bare specifier @wasm-gaming/*', () => {
    const offenders = [];
    for (const file of listJs(libDir)) {
      const src = fs.readFileSync(file, 'utf8');
      for (const line of codeLines(src)) {
        if (/^\s*(import|export)\b[^'"]*from\s+['"]@wasm-gaming\//.test(line)) {
          offenders.push(path.relative(libDir, file));
          break;
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  test('sdk.js importa engine-specs por caminho relativo', () => {
    for (const rel of ['mgba/mgba.sdk.js', 'snes9x/snes9x.sdk.js']) {
      const src = fs.readFileSync(path.join(libDir, rel), 'utf8');
      expect(src).toMatch(/from\s+['"]\.\/engine-specs\.js['"]/);
    }
  });
});
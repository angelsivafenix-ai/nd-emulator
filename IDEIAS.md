# Ideias de Melhoria - NDS Emulator Android

## ✅ Já implementadas
- Tela principal com lista de ROMs e capas (roms.json + imagens)
- Suporte a gamepad Bluetooth (D-pad, A/B/X/Y, L/R, START/SELECT)
- Configuração personalizável de controle Bluetooth
- Update checker integrado (verifica releases no GitHub)
- PWA ready (manifest + service worker)
- Botão de reset/reiniciar (tecla R durante o jogo)
- Tela cheia (oculta status bar e navigation bar)
- Splash screen (logo NDS ao abrir)
- Favoritos (estrela ★ nos cards de ROM, salvo no localStorage)
- Save States: 4 slots, menu dedicado, atalhos S (salvar) e L (carregar), overlay na tela inferior
- Cheats/Códigos: adicionar, ativar/desativar, excluir (Action Replay, GameShark, Codebreaker), exibição durante o jogo
- Jogos Recentes: histórico dos últimos 5 jogos carregados
- Modo Escuro/Claro: alternar tema, ícone no menu (🌙/☀️)
- Tela de Configurações: áudio, brilho, sensibilidade touch
- Gerenciador de Arquivos: navegar pastas, carregar ROMs, selecionar do Android
- Estrutura WASM preparada: core-emulator.js, pastas wasm/ e bios/, menu de seleção de núcleo
- Repositórios clonados: melonDS (/home/terrinhavilson01/melonds) e mGBA (/home/terrinhavilson01/mgba)
- Scripts de compilação WASM: assets/wasm/build-melonds.sh e build-mgba.sh
- Scripts de extração BIOS: assets/bios/extract-bios.sh
- Guia de integração WASM: WASM_INTEGRATION_GUIDE.md
- Ícone personalizado melhor (PNG vetor em todas as resoluções)
- AsyncTask substituído por Kotlin Coroutines (menos warnings)

## 📋 Pendentes (ordem sugerida)

### Controles
1. **Layout de controles touch personalizável** (arrastar/reposicionar botões) ✅ IMPLEMENTADO (js/ui/touch-layout.js)
2. **Turbo / fast forward** (acelerar emulação) ✅ IMPLEMENTADO (botão TURBO 3x + FF 2x)
3. **Suporte a múltiplos gamepads** simultâneos ✅ IMPLEMENTADO (polling + eventos)

### Funcionalidades
4. **Suporte a ROMs compactadas (.zip)** ✅ IMPLEMENTADO

### Técnico
5. **Suporte a múltiplos idiomas** (português, inglês, espanhol) ✅ IMPLEMENTADO (js/i18n.js)
6. **Testes automatizados** ✅ IMPLEMENTADO (Jest + GitHub Actions)

### UI/UX
12. **Loading skeleton para capas** ✅ IMPLEMENTADO (CSS shimmer)
13. **Transições suaves** ✅ IMPLEMENTADO (scale/opacity)
14. **Scrollbar personalizada** ✅ IMPLEMENTADO
15. **Toast melhorado (blur)** ✅ IMPLEMENTADO

### Emulação
9. **Compilar núcleos WASM reais** (scripts prontos em assets/wasm/build-*.sh, repositórios clonados, falta apenas rodar o emscripten localmente)
10. **Obter BIOS legalmente** (scripts prontos em assets/bios/extract-bios.sh)
11. **Multijogador local** (via Wi-Fi/Bluetooth entre dispositivos)

---

**Arquivo criado em:** /home/terrinhavilson01/nds-emulator-android/IDEIAS.md
**Projeto:** https://github.com/angelsivafenix-ai/nd-emulator
**Última atualização:** v2.4.0 - Scripts de automação WASM prontos
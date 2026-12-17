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

## 📋 Pendentes (ordem sugerida)

### Controles
1. **Layout de controles touch personalizável** (arrastar/reposicionar botões)
2. **Turbo / fast forward** (acelerar emulação)
3. **Suporte a múltiplos gamepads** simultâneos

### Funcionalidades
4. **Suporte a ROMs compactadas** (.zip, .7z, .rar)

### Técnico
5. **Substituir AsyncTask por Coroutines** (menos warnings, mais moderno)
6. **Ícone personalizado melhor** (PNG em vez de XML vetor simples)
7. **Suporte a múltiplos idiomas** (português, inglês, espanhol)
8. **Testes automatizados** (unitários e de interface)

### Emulação
10. **Suporte a BIOS real** (arquivos físicos em assets/bios/ - já preparados os caminhos)
11. **Multijogador local** (via Wi-Fi/Bluetooth entre dispositivos)
12. **Compilar núcleos WASM reais** (melonDS/mGBA - estrutura já pronta, falta compilar o .wasm)

---

**Arquivo criado em:** /home/terrinhavilson01/nds-emulator-android/IDEIAS.md
**Projeto:** https://github.com/angelsivafenix-ai/nd-emulator
**Última atualização:** v1.7.0 - Configurações + Gerenciador de Arquivos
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

## 📋 Pendentes (ordem sugerida)

### Interface e UX
1. **Tela de configurações** (áudio, brilho, sensibilidade touch)
2. **Histórico de ROMs recentes** (lista na tela inicial)
3. **Modo escuro/claro** para o menu do sistema

### Controles
7. **Layout de controles touch personalizável** (arrastar/reposicionar botões)
8. **Turbo / fast forward** (acelerar emulação)
9. **Suporte a múltiplos gamepads** simultâneos

### Funcionalidades
10. **Save states** (salvar/carregar estado do jogo a qualquer momento)
11. **Gerenciador de arquivos interno** (navegar pastas para escolher ROM)
12. **Suporte a ROMs compactadas** (.zip, .7z, .rar)
13. **Cheats/códigos** (Action Replay, GameShark)
14. **Favoritos** (marcar ROMs como favoritas)

### Técnico
15. **Substituir AsyncTask por Coroutines** (menos warnings, mais moderno)
16. **Ícone personalizado melhor** (PNG em vez de XML vetor simples)
17. **Suporte a múltiplos idiomas** (português, inglês, espanhol)
18. **Testes automatizados** (unitários e de interface)

### Emulação
19. **Integração de núcleos reais** (melonDS para DS, mGBA para GBA via WebAssembly/JNI)
20. **Suporte a BIOS** (carregar arquivos de BIOS do DS/GBA)
21. **Multijogador local** (via Wi-Fi/Bluetooth entre dispositivos)

---

**Arquivo criado em:** /home/terrinhavilson01/nds-emulator-android/IDEIAS.md
**Projeto:** https://github.com/angelsivafenix-ai/nd-emulator
# NDS Emulator - Android (Kotlin + WebView)

Este é um app Android nativo em **Kotlin** que carrega o emulador NDS/GBA/GBC em HTML5 dentro de um `WebView`.

## Estrutura do projeto

```
nds-emulator-android/
├── app/
│   ├── src/main/
│   │   ├── AndroidManifest.xml
│   │   ├── java/com/example/ndsemu/MainActivity.kt
│   │   ├── res/layout/activity_main.xml
│   │   └── res/values/strings.xml
│   └── build.gradle
├── build.gradle
├── settings.gradle
├── gradle.properties
└── README.md
```

## Passo 1: Preparar o emulador para o Android

Copie a pasta do emulador (HTML/CSS/JS) que está em:

```
/home/terrinhavilson01/nds-emulator/
```

para dentro do projeto Android em:

```
/home/terrinhavilson01/nds-emulator-android/app/src/main/assets/www/
```

Dica: renomeie a pasta `nds-emulator` para `www` antes de colar no `assets/`.

Ficará assim:
```
app/src/main/assets/www/index.html
app/src/main/assets/www/css/style.css
app/src/main/assets/www/js/...
app/src/main/assets/www/manifest.json
...
```

O código em `MainActivity.kt` já carrega `file:///android_asset/www/index.html`.

## Passo 2: Abrir no Android Studio

1. Baixe e instale o [Android Studio](https://developer.android.com/studio) (se ainda não tiver).
2. Abra o Android Studio → **File → Open** → selecione a pasta `nds-emulator-android/`.
3. Aguarde o Gradle sincronizar e baixar as dependências.

## Passo 3: Gerar o APK

No Android Studio:

1. **Build → Build Bundle(s) / APK(s) → Build APK(s)**
2. Aguarde a compilação.
3. O APK será gerado em:
   ```
   app/build/outputs/apk/debug/app-debug.apk
   ```
4. Transfira o APK para o celular e instale (permita "Fontes desconhecidas" nas configurações do Android).

## Funcionalidades incluídas

- ✅ WebView com JavaScript habilitado
- ✅ Carrega o emulador de arquivos locais (offline)
- ✅ Permissão de leitura de armazenamento para abrir ROMs (.nds, .gba, .gbc, .gb)
- ✅ Seletor de arquivo para o botão "Carregar Jogo" do emulador
- ✅ Orientação retrato fixa (como o DS)
- ✅ Botão Voltar do Android navega no histórico do WebView

## Requisitos mínimos

- Android 5.0 (API 21) ou superior
- Android Studio (Giraffe ou mais recente recomendado)
- JDK 17

## Observações

- Como este é um emulador **demo** (sem núcleos de emulação nativos compilados), os jogos serão exibidos em modo de demonstração com telas de teste e informações da ROM. Para emulação real, seria necessário integrar núcleos como melonDS (DS) ou mGBA (GBA) via WebAssembly ou JNI.
- O ícone do app usa o ícone padrão do Android Studio. Você pode substituir `app/src/main/res/mipmap/` pelos seus próprios ícones.
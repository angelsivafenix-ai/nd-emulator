# Testes Automatizados - NDS Emulator

Este diretório contém testes automatizados para o emulador NDS/GBA/GBC.

## Estrutura

```
tests/
├── package.json          # Configuração do Jest
└── __tests__/
    └── rom-loader.test.js  # Testes do carregador de ROMs
```

## Como rodar localmente

```bash
# Navegue para a pasta de testes
cd app/src/main/assets/www/tests

# Instale as dependências
npm install

# Rode todos os testes
npm test

# Rode com cobertura
npm run test:coverage

# Rode em modo watch (reexecuta ao alterar arquivos)
npm run test:watch
```

## O que é testado

### RomLoader
- ✅ Detecção de ROM Nintendo DS (.nds)
- ✅ Detecção de ROM Game Boy Advance (.gba)
- ✅ Detecção de ROM Game Boy Color (.gbc)
- ✅ Detecção de ROM Game Boy (.gb)
- ✅ Decodificação de títulos do cabeçalho
- ✅ Detecção de região (USA, EUR, JPN, ???)
- ✅ Detecção de extensões suportadas
- ✅ Detecção de bytes mágicos ZIP (PK 0x03 0x04)
- ✅ Criação de objetos ROM com propriedades corretas
- ✅ Processamento de ROMs NDS e GBA completas

## Adicionar novos testes

1. Crie um novo arquivo em `tests/__tests__/*.test.js`
2. Siga o padrão existente (describe/it/expect)
3. Rode `npm test` para verificar

## Integração com CI

Os testes são executados automaticamente via GitHub Actions em cada push (arquivo `.github/workflows/test.yml` na raiz do projeto).

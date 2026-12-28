# Europe PMC Papers

Buscador de artigos biomédicos no **Europe PMC**, construído com **Vue 3.5.48** (`<script setup lang="ts">`, Composition API + composables) e **TypeScript**, consumindo a **API REST pública do Europe PMC** (com CORS liberado e sem chave de API).

![Captura de tela do Europe PMC Papers](docs/screenshot.png)

## Funcionalidades

- **Busca de artigos** por termo (com sugestões rápidas), exibindo título, autores, periódico, ano, data de publicação, DOI, tipo de publicação e palavras-chave.
- **Filtros por ano inicial e final** e **somente acesso aberto**, combinados na consulta enviada à API (exibida na tela).
- **Ordenação** por relevância, mais citados ou mais recentes.
- **Resumo expansível** de cada artigo e indicação quando o resumo não está disponível.
- **Paginação** por cursor do Europe PMC (20 artigos por página), com total de resultados, quantidade em acesso aberto e citações somadas na página.
- **Biblioteca pessoal** salva no `localStorage`: salve artigos com a estrela, escreva anotações, busque dentro da biblioteca e filtre por acesso aberto.
- Última busca lembrada no `localStorage`.
- **Estados de carregamento, erro com nova tentativa e estado vazio**, além de validação do termo e dos anos.
- Layout responsivo com tema escuro e interface em português (pt-BR).

## API utilizada

- `GET https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=...&format=json&resultType=core&pageSize=20&cursorMark=...`
- Filtros usados na consulta: `PUB_YEAR:[início TO fim]`, `OPEN_ACCESS:y`
- Ordenação: `sort=CITED desc` (mais citados) e `sort=P_PDATE_D desc` (mais recentes)

## Stack

- **Vue 3.5.48** (Composition API + `<script setup lang="ts">` + composables)
- **TypeScript 6** (modo estrito + `vue-tsc`)
- **Vite 8** + `@vitejs/plugin-vue`
- **Vitest 5** + `@vue/test-utils` + jsdom (testes com `fetch` mockado, sem rede)
- **ESLint** + `eslint-plugin-vue` + `typescript-eslint`
- **GitHub Actions** (CI em Node 22: lint, testes e build)

## Estrutura de pastas

```text
src/
├── components/ (StatePanel)
├── composables/ (useLocalStorage)
├── services/ (epmcApi)
├── types/ (epmc)
├── utils/ (epmc: montagem de consulta, formatação, biblioteca e validação)
├── test/ (fixtures)
├── App.vue
├── main.ts
└── style.css
```

## Como rodar

```bash
npm install
npm run dev      # servidor de desenvolvimento
npm run lint     # ESLint
npm test         # testes unitários e de componente
npm run build    # checagem de tipos + build de produção
npm run preview  # pré-visualiza o build
```

Nenhuma chave de API é necessária.

# Ficha Técnica — Beija-Flor

Ficha técnica de produção, registro de produções (rendimento e consumo reais) e formação do preço de venda para lojas do Beija-Flor ERP.

Base técnica: TanStack Start + Tailwind v4. O visual segue o design system do HubDrive (`docs-sevcont`):
fontes Google Sans (texto) e Outfit (marca e números de destaque), azul-marinho `#101c45` e azul `#2563eb`,
barra lateral escura recolhível (Ctrl+B), avisos (toasts) no canto e só tema claro. Os tokens ficam em
`src/styles.css` (cores, escala de texto `text-ui`/`text-meta`…, alturas `h-control`/`h-row`…). Ao criar
um token novo, registre-o também em `src/lib/utils.ts`, senão o `cn()` descarta classes ao combiná-las.

## Como funciona

- **Login**: usuário administrador do painel da loja (BFStore). O app chama a API do BFStore (`bjapi`) com `escopo: "ficha"`; o token fica no navegador.
- **Dados**: tudo fica na bjapi, em tabelas próprias (`Ficha*` no `schema.prisma`), separadas das tabelas da loja. As rotas ficam em `/api/ficha` e o acesso ao ERP continua só na bjapi: este app nunca recebe a senha do ERP.
- **Custos**: a API de mobilidade do Beija-Flor não informa o preço de custo. Por isso o custo vem do relatório **Produtos - Dados Fiscais**, em Excel (.xls). O botão **Buscar do ERP** faz a bjapi entrar no site do ERP com o login da integração da loja e baixar o relatório (`GET /api/ficha/custos/relatorio-erp`, o mesmo arquivo do "Exportar para Excel" da tela). Também dá para exportar à mão e arrastar o arquivo. Nos dois casos o arquivo é lido no navegador, passa pela prévia e a importação é conferida contra o "Total geral de registros" do relatório.
- **Produção**: não movimenta estoque no ERP. Ela guarda o histórico de custo e rendimento, com o custo de cada insumo congelado no dia.
- **Preço sugerido**: é só referência, mostrado ao lado do preço de venda do ERP. É calculado por markup divisor: `custo ÷ (1 − soma dos percentuais)`.

## Telas

| Rota                                              | O que faz                                                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `/`                                               | Lista de fichas: custo por unidade, preço sugerido, preço do ERP e lucro                    |
| `/fichas/nova`, `/fichas/:id`                     | Editor da ficha: produto final, composição, conversão de unidades, precificação e histórico |
| `/producoes`, `/producoes/nova`, `/producoes/:id` | Produções: consumo e rendimento previstos × realizados                                      |
| `/custos`                                         | Importação do .xls do ERP e catálogo de custos                                              |
| `/parametros`                                     | Percentuais padrão da loja (impostos, cartão, comissão, despesas, margem)                   |

## Desenvolvimento

```sh
cp .env.example .env     # VITE_API_URL da bjapi
npm install
npm run dev              # http://localhost:5185
npm test                 # cálculos, leitura do relatório, formatação e rotas
npm run typecheck
```

A bjapi precisa ter as tabelas `Ficha*` no banco (`npx prisma db push` na bjapi).

A tela de login mostra a versão (campo `version` do `package.json`). Ao publicar uma versão nova,
suba o número antes do commit: `npm version patch --no-git-tag-version` (correção) ou `minor` (novidade).

## Produção (Plesk / Passenger)

O build gera um servidor Node em `.output/` (preset `node-server` do Nitro), com as dependências dentro.

### Como está no ar (`ficha.bfstore.app.br`)

- **Código**: o Git do Plesk implanta o `main` em `/fichaBeijaFlor` e compila lá (gera o `.output`).
- **Plesk › Node.js**: Raiz do aplicativo `/fichaBeijaFlor/.output`, arquivo de inicialização
  `server/index.mjs` (o Plesk o carrega por um `.output/.bootstrap.cjs` que ele mesmo gera), Raiz do
  documento `/fichaBeijaFlor/.output/public`, Node 24, modo production.
- **API**: variável `VITE_API_URL = https://api.bfstore.app.br/api` na aba **Ambiente**, **com** o `/api`
  no fim. Ela vale mais que o `.env.production`; salvar a aba já reinicia o app.
- **Depois de cada "Implante agora"**, clique em **Reiniciar aplicativo**: o deploy recompila o
  `.output`, mas o Passenger só troca o processo quando o app é reiniciado.
- **Nunca deixe um `index.html` em `/fichaBeijaFlor`**: o Plesk cria um (a "Domain Default page") ao
  criar o domínio, e o Nitro o publicaria em todas as rotas no lugar do app. O `vite.config.ts` agora
  interrompe o build se encontrar esse arquivo.

### Alternativa: subir pelo `app.js`

O `app.js` da raiz sobe o mesmo servidor e lê o `.env.production` da pasta do app. Ele não pode se
chamar `server.js`, porque o Nitro usaria o arquivo como entrada do build.

1. **Build** (na máquina): `npm ci && npm run build`. O build usa o `VITE_API_URL` do `.env.production`.
   Para fazer o build no próprio servidor, depois de um pull pelo Git do Plesk, use
   `npm ci --include=dev && npm run build`: o Plesk roda em `NODE_ENV=production` e pularia o Vite.
2. **Envio**: mande `.output/`, `app.js`, `package.json` e `.env.production`. Troque a pasta `.output`
   inteira, sem misturar com a anterior. Não precisa de `npm install` no servidor.
3. **Plesk › Node.js**:
   - Node 22 ou mais novo.
   - Application Root: a pasta do app.
   - Document Root: `.output/public`. Nunca a raiz do app, senão o `.env` e o código ficam públicos.
   - Application Startup File: `app.js`.
   - Application Mode: production.
   - Clique em **Restart App** depois de cada envio.
4. **Endereço da API**: mude o `VITE_API_URL` no `.env.production`, ou numa variável do painel do Plesk, e
   clique em **Restart App**. Não precisa de novo build: o servidor põe o endereço na página
   (`window.__FICHA_CONFIG__`). A prioridade é painel do Plesk › `.env.production` › `.env` › endereço
   gravado no build. O log do app mostra o que valeu (`[ficha] .env lido: …` e `[ficha] API: …`).
5. **bjapi em produção**: precisa estar com as rotas `/api/ficha` publicadas e as tabelas `Ficha*` no
   banco. O CORS da bjapi já é aberto, então um domínio próprio para o app não pede ajuste lá.

Para testar o build na máquina: `npm run build && npm start` (porta 4185, ou `PORT=…`).

## Próximos passos

- Leitura do relatório em PDF.
- Atualizar os custos sozinho (agendado), sem clicar em Buscar do ERP.
- Empacotar como app desktop (Electron), como o alterfiscal.

# Ficha Técnica — Beija-Flor

Ficha técnica de produção, registro de produções (rendimento e consumo reais) e formação do preço de venda para lojas do Beija-Flor ERP.

Mesma base visual e técnica do `alterfiscal` (TanStack Start, Tailwind, IBM Plex Sans + JetBrains Mono).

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

## Próximos passos

- Leitura do relatório em PDF.
- Atualizar os custos sozinho (agendado), sem clicar em Buscar do ERP.
- Empacotar como app desktop (Electron), como o alterfiscal.

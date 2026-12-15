import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { Factory, Layers, PackageCheck, TrendingDown, TrendingUp } from "lucide-react";
import {
  Carregando,
  Indicador,
  Indicadores,
  Mensagem,
  Secao,
  Selo,
  Titulo,
  Vazio,
  classeBotao,
  classeEntrada,
  corTom,
  tabela,
  tomVariacao,
} from "@/components/base";
import { mensagemDeErro } from "@/lib/api";
import { BotaoImprimir } from "@/components/relatorios/BotaoImprimir";
import { useFichas, useProducoes } from "@/lib/dados";
import { resultadoDe } from "@/lib/ficha";
import { data as fmtData, moeda, moedaUnitaria, numero, pct } from "@/lib/formato";
import { useImpressao } from "@/lib/relatorios";
import { cn } from "@/lib/utils";
import ilustracaoSemProducoes from "@/assets/ilustracoes/producoes-vazio.svg";

type Busca = { fichaId?: string };

export const Route = createFileRoute("/_app/producoes/")({
  head: () => ({ meta: [{ title: "Produções — Ficha Técnica" }] }),
  validateSearch: (s: Record<string, unknown>): Busca =>
    typeof s["fichaId"] === "string" && s["fichaId"] ? { fichaId: s["fichaId"] } : {},
  component: Producoes,
});

const COLUNAS = [
  "Data",
  "Produto",
  "Lotes",
  "Previsto",
  "Produzido",
  "Rendimento",
  "Custo do lote",
  "Custo / un previsto",
  "Custo / un real",
  "Δ custo / un",
] as const;

function Producoes() {
  const { fichaId } = Route.useSearch();
  const navigate = useNavigate();
  const fichas = useFichas();
  const producoes = useProducoes(fichaId);
  const { imprimirProducao, imprimindo } = useImpressao();

  const linhas = useMemo(
    () => (producoes.data ?? []).map((p) => ({ p, r: resultadoDe(p) })),
    [producoes.data],
  );

  // Totais do período listado: soma de tudo (não média de médias).
  const tot = linhas.reduce(
    (s, { p }) => ({
      prevista: s.prevista + p.quantidadePrevista,
      produzida: s.produzida + p.quantidadeProduzida,
      custoPrevisto: s.custoPrevisto + p.custoPrevisto,
      custoReal: s.custoReal + p.custoReal,
    }),
    { prevista: 0, produzida: 0, custoPrevisto: 0, custoReal: 0 },
  );
  const rendimentoMedio =
    tot.prevista > 0 ? ((tot.produzida - tot.prevista) / tot.prevista) * 100 : null;
  const consumoMedio =
    tot.custoPrevisto > 0 ? ((tot.custoReal - tot.custoPrevisto) / tot.custoPrevisto) * 100 : null;
  const comPerda = linhas.filter(({ r }) => (r.perdaPct ?? 0) > 0.05).length;
  const abrir = (id: string) => void navigate({ to: "/producoes/$id", params: { id } });

  return (
    <div className="space-y-5">
      <Titulo
        titulo="Produções"
        descricao="Custo e rendimento de cada produção, com o custo dos insumos congelado no dia."
        acoes={
          <Link
            to="/producoes/nova"
            search={fichaId ? { fichaId } : {}}
            className={classeBotao("primario")}
          >
            <Factory /> Registrar produção
          </Link>
        }
      />

      <Indicadores>
        <Indicador
          rotulo="Produções listadas"
          valor={numero(linhas.length)}
          tom="marca"
          icone={Layers}
        />
        <Indicador
          rotulo="Rendimento geral"
          valor={pct(rendimentoMedio, 1, true)}
          tom={tomVariacao(rendimentoMedio, true)}
          detalhe="produzido sobre o previsto"
          icone={PackageCheck}
        />
        <Indicador
          rotulo="Consumo geral de insumos"
          valor={pct(consumoMedio, 1, true)}
          tom={tomVariacao(consumoMedio, false)}
          detalhe="custo real sobre o previsto"
          icone={TrendingUp}
        />
        <Indicador
          rotulo="Produções com perda"
          valor={numero(comPerda)}
          tom={comPerda ? "ruim" : "normal"}
          detalhe="renderam menos que o previsto"
          icone={TrendingDown}
        />
      </Indicadores>

      <Secao
        rotulo="Histórico de produções"
        descricao="Mais recentes primeiro"
        direita={
          <select
            className={cn(classeEntrada, "w-80")}
            aria-label="Filtrar por ficha"
            value={fichaId ?? ""}
            onChange={(e) =>
              navigate({
                to: "/producoes",
                search: e.target.value ? { fichaId: e.target.value } : {},
                replace: true,
              })
            }
          >
            <option value="">Todas as fichas</option>
            {(fichas.data ?? []).map((f) => (
              <option key={f.id} value={f.id}>
                {f.produtoCodigo} · {f.nome}
              </option>
            ))}
          </select>
        }
      >
        {producoes.isLoading && <Carregando />}
        {producoes.error && (
          <div className="p-5">
            <Mensagem tipo="erro">{mensagemDeErro(producoes.error)}</Mensagem>
          </div>
        )}
        {producoes.data && linhas.length === 0 && (
          <div className="p-5">
            <Vazio
              ilustracao={ilustracaoSemProducoes}
              titulo="Nenhuma produção registrada"
              acoes={
                <Link
                  to="/producoes/nova"
                  search={fichaId ? { fichaId } : {}}
                  className={classeBotao("primario")}
                >
                  <Factory /> Registrar produção
                </Link>
              }
            >
              Registre o que foi produzido e consumido para comparar com o previsto na ficha.
            </Vazio>
          </div>
        )}
        {linhas.length > 0 && (
          <div className="overflow-x-auto">
            <table className={tabela.tabela}>
              <thead>
                <tr className={tabela.cabeca}>
                  {COLUNAS.map((h, i) => (
                    <th key={h} className={cn(tabela.th, i > 1 && "text-right")}>
                      {h}
                    </th>
                  ))}
                  <th className={cn(tabela.th, "w-12 px-2")}>
                    <span className="sr-only">Imprimir</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {linhas.map(({ p, r }) => (
                  <tr
                    key={p.id}
                    tabIndex={0}
                    onClick={() => abrir(p.id)}
                    onKeyDown={(e) => e.key === "Enter" && abrir(p.id)}
                    className={tabela.linhaClicavel}
                  >
                    <td className={cn(tabela.td, "font-medium whitespace-nowrap tabular-nums")}>
                      {fmtData(p.data)}
                    </td>
                    <td className={tabela.td}>
                      <span className="font-medium">{p.nome}</span>
                      <div className="text-meta text-brand-subtle tabular-nums">
                        Código {p.produtoCodigo}
                      </div>
                    </td>
                    <td className={cn(tabela.td, "text-right tabular-nums")}>{numero(p.lotes)}</td>
                    <td className={cn(tabela.td, "text-right whitespace-nowrap tabular-nums")}>
                      {numero(p.quantidadePrevista)} {p.unidade}
                    </td>
                    <td className={cn(tabela.td, "text-right whitespace-nowrap tabular-nums")}>
                      {numero(p.quantidadeProduzida)} {p.unidade}
                    </td>
                    <td className={cn(tabela.td, "text-right")}>
                      <Selo
                        tom={
                          { bom: "bom", ruim: "ruim", apagado: "neutro" }[
                            tomVariacao(r.variacaoRendimentoPct, true)
                          ] as "bom" | "ruim" | "neutro"
                        }
                        className="text-meta tabular-nums"
                      >
                        {pct(r.variacaoRendimentoPct, 1, true)}
                      </Selo>
                    </td>
                    <td className={cn(tabela.td, "text-right tabular-nums")}>
                      {moeda(p.custoReal)}
                    </td>
                    <td className={cn(tabela.td, "text-right text-brand-muted tabular-nums")}>
                      {moedaUnitaria(r.custoUnitarioPrevisto)}
                    </td>
                    <td className={cn(tabela.td, "text-right font-medium tabular-nums")}>
                      {moedaUnitaria(r.custoUnitarioReal)}
                    </td>
                    <td
                      className={cn(
                        tabela.td,
                        "text-right font-medium tabular-nums",
                        corTom[tomVariacao(r.variacaoCustoUnitarioPct, false)],
                      )}
                    >
                      {pct(r.variacaoCustoUnitarioPct, 1, true)}
                    </td>
                    <td className={cn(tabela.td, "w-12 px-2 py-0 text-right")}>
                      <BotaoImprimir
                        compacto
                        rotulo={`Imprimir produção de ${fmtData(p.data)} (${p.nome})`}
                        dica="Imprimir relatório da produção"
                        carregando={imprimindo === `producao:${p.id}`}
                        desabilitado={!!imprimindo && imprimindo !== `producao:${p.id}`}
                        onImprimir={() => void imprimirProducao(p.id)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className={tabela.rodape}>
          Registrar produção não movimenta estoque no ERP — é o histórico de custo e rendimento.
          Mostra as 200 mais recentes.
        </div>
      </Secao>
    </div>
  );
}

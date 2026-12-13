import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { Factory } from "lucide-react";
import {
  Carregando,
  Indicador,
  Mensagem,
  Secao,
  Titulo,
  Vazio,
  classeBotao,
  corTom,
  tomVariacao,
} from "@/components/base";
import { mensagemDeErro } from "@/lib/api";
import { useFichas, useProducoes } from "@/lib/dados";
import { resultadoDe } from "@/lib/ficha";
import { data as fmtData, moeda, moedaUnitaria, numero, pct } from "@/lib/formato";
import { cn } from "@/lib/utils";

type Busca = { fichaId?: string };

export const Route = createFileRoute("/_app/producoes/")({
  head: () => ({ meta: [{ title: "Produções — Ficha Técnica" }] }),
  validateSearch: (s: Record<string, unknown>): Busca =>
    typeof s["fichaId"] === "string" && s["fichaId"] ? { fichaId: s["fichaId"] } : {},
  component: Producoes,
});

function Producoes() {
  const { fichaId } = Route.useSearch();
  const navigate = useNavigate();
  const fichas = useFichas();
  const producoes = useProducoes(fichaId);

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

  return (
    <div className="space-y-6">
      <Titulo
        rotulo="02 · Histórico"
        titulo="PRODUÇÕES"
        descricao="Custo e rendimento de cada produção, com o custo dos insumos congelado no dia."
        acoes={
          <Link
            to="/producoes/nova"
            search={fichaId ? { fichaId } : {}}
            className={classeBotao("acento")}
          >
            <Factory size={13} /> REGISTRAR PRODUÇÃO
          </Link>
        }
      />

      <div className="grid grid-cols-2 border border-border bg-card md:grid-cols-4 md:divide-x md:divide-border">
        <Indicador rotulo="Produções listadas" valor={numero(linhas.length)} tom="marca" />
        <Indicador
          rotulo="Rendimento geral"
          valor={pct(rendimentoMedio, 1, true)}
          tom={tomVariacao(rendimentoMedio, true)}
          detalhe="produzido sobre o previsto"
        />
        <Indicador
          rotulo="Consumo geral de insumos"
          valor={pct(consumoMedio, 1, true)}
          tom={tomVariacao(consumoMedio, false)}
          detalhe="custo real sobre o previsto"
        />
        <Indicador
          rotulo="Produções com perda"
          valor={numero(comPerda)}
          tom={comPerda ? "ruim" : "apagado"}
          detalhe="renderam menos que o previsto"
        />
      </div>

      <Secao
        rotulo="Produções · mais recentes primeiro"
        direita={
          <select
            className="field-tech w-80"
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
            <Vazio>Nenhuma produção registrada · use REGISTRAR PRODUÇÃO</Vazio>
          </div>
        )}
        {linhas.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full font-mono text-xs">
              <thead>
                <tr className="border-b border-border text-left">
                  {[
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
                  ].map((h, i) => (
                    <th
                      key={h}
                      className={cn("label-tech px-4 py-2.5 font-normal", i > 1 && "text-right")}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {linhas.map(({ p, r }) => (
                  <tr
                    key={p.id}
                    onClick={() => navigate({ to: "/producoes/$id", params: { id: p.id } })}
                    className="cursor-pointer border-b border-border/60 last:border-0 hover:bg-sunken"
                  >
                    <td className="px-4 py-2.5 text-primary/80">{fmtData(p.data)}</td>
                    <td className="px-4 py-2.5">
                      <span className="text-muted-foreground">{p.produtoCodigo}</span> {p.nome}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{numero(p.lotes)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {numero(p.quantidadePrevista)} {p.unidade}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {numero(p.quantidadeProduzida)} {p.unidade}
                    </td>
                    <td
                      className={cn(
                        "px-4 py-2.5 text-right font-bold tabular-nums",
                        corTom[tomVariacao(r.variacaoRendimentoPct, true)],
                      )}
                    >
                      {pct(r.variacaoRendimentoPct, 1, true)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{moeda(p.custoReal)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                      {moedaUnitaria(r.custoUnitarioPrevisto)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {moedaUnitaria(r.custoUnitarioReal)}
                    </td>
                    <td
                      className={cn(
                        "px-4 py-2.5 text-right tabular-nums",
                        corTom[tomVariacao(r.variacaoCustoUnitarioPct, false)],
                      )}
                    >
                      {pct(r.variacaoCustoUnitarioPct, 1, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-border px-4 py-2 font-mono text-[11px] text-muted-foreground">
          Registrar produção não movimenta estoque no ERP — é o histórico de custo e rendimento.
          Mostra as 200 mais recentes.
        </div>
      </Secao>
    </div>
  );
}

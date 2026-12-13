import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Trash2 } from "lucide-react";
import {
  Carregando,
  Indicador,
  Mensagem,
  Secao,
  classeBotao,
  corTom,
  tomVariacao,
} from "@/components/base";
import { mensagemDeErro } from "@/lib/api";
import { useExcluirProducao, useProducao } from "@/lib/dados";
import { resultadoDe } from "@/lib/ficha";
import { data as fmtData, dataHora, moeda, moedaUnitaria, numero, pct } from "@/lib/formato";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/producoes/$id")({
  head: () => ({ meta: [{ title: "Produção — Ficha Técnica" }] }),
  component: DetalheProducao,
});

function DetalheProducao() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const producao = useProducao(id);
  const excluir = useExcluirProducao();
  const [erro, setErro] = useState("");

  if (producao.isLoading) return <Carregando />;
  if (producao.error) return <Mensagem tipo="erro">{mensagemDeErro(producao.error)}</Mensagem>;
  const p = producao.data!;
  const r = resultadoDe(p);

  const apagar = async () => {
    if (!window.confirm(`Excluir a produção de ${fmtData(p.data)} (${p.nome})?`)) return;
    try {
      await excluir.mutateAsync(p.id);
      await navigate({ to: "/producoes" });
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/producoes"
            className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground hover:text-primary"
          >
            <ArrowLeft size={12} /> PRODUÇÕES
          </Link>
          <h2 className="mt-1 font-mono text-lg font-bold tracking-[0.15em]">
            PRODUÇÃO DE {fmtData(p.data)}
          </h2>
          <p className="text-sm text-muted-foreground">
            <Link to="/fichas/$id" params={{ id: p.fichaId }} className="hover:text-primary">
              {p.produtoCodigo} · {p.nome}
            </Link>{" "}
            · {numero(p.lotes)} {p.lotes === 1 ? "lote" : "lotes"} · registrada em{" "}
            {dataHora(p.createdAt)}
          </p>
        </div>
        <button onClick={apagar} className={classeBotao("perigo")} disabled={excluir.isPending}>
          <Trash2 size={13} /> EXCLUIR
        </button>
      </div>
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}

      <Secao rotulo="Resultado · previsto × realizado" destaque>
        <div className="grid grid-cols-2 divide-x divide-y divide-border md:grid-cols-5 md:divide-y-0">
          <Indicador
            rotulo={`Rendimento (${p.unidade})`}
            valor={`${numero(p.quantidadeProduzida)} / ${numero(p.quantidadePrevista)}`}
            detalhe={`${pct(r.variacaoRendimentoPct, 1, true)} sobre o previsto`}
            tom={tomVariacao(r.variacaoRendimentoPct, true)}
          />
          <Indicador rotulo="Perda" valor={pct(r.perdaPct)} tom={r.perdaPct ? "ruim" : "apagado"} />
          <Indicador
            rotulo="Custo do lote"
            valor={moeda(p.custoReal)}
            detalhe={`previsto ${moeda(p.custoPrevisto)} · ${pct(r.variacaoConsumoPct, 1, true)}`}
            tom={tomVariacao(r.variacaoConsumoPct, false)}
          />
          <Indicador
            rotulo={`Custo por ${p.unidade}`}
            valor={moedaUnitaria(r.custoUnitarioReal)}
            detalhe={`previsto ${moedaUnitaria(r.custoUnitarioPrevisto)}`}
            tom={tomVariacao(r.variacaoCustoUnitarioPct, false)}
            grande
          />
          <Indicador
            rotulo="Variação do custo / un"
            valor={pct(r.variacaoCustoUnitarioPct, 1, true)}
            tom={tomVariacao(r.variacaoCustoUnitarioPct, false)}
          />
        </div>
        {p.observacoes && (
          <div className="border-t border-border px-5 py-3 text-sm">
            <span className="label-tech mr-2">Observações</span>
            {p.observacoes}
          </div>
        )}
      </Secao>

      <Secao rotulo="Consumo de insumos · custo congelado no dia">
        <div className="overflow-x-auto">
          <table className="w-full font-mono text-xs">
            <thead>
              <tr className="border-b border-border text-left">
                {[
                  "Insumo",
                  "Custo / un. ERP",
                  "Previsto",
                  "Real",
                  "Diferença",
                  "Custo previsto",
                  "Custo real",
                ].map((h, i) => (
                  <th
                    key={h}
                    className={cn("label-tech px-4 py-2.5 font-normal", i > 0 && "text-right")}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {p.itens.map((i) => {
                const fator = i.fatorConversao > 0 ? i.fatorConversao : 1;
                const cPrev = (i.quantidadePrevista / fator) * i.custoUnitario;
                const cReal = (i.quantidadeReal / fator) * i.custoUnitario;
                const dif =
                  i.quantidadePrevista > 0
                    ? ((i.quantidadeReal - i.quantidadePrevista) / i.quantidadePrevista) * 100
                    : null;
                return (
                  <tr key={i.id} className="border-b border-border/60 last:border-0">
                    <td className="px-4 py-2">
                      {i.produtoCodigo !== null && (
                        <span className="text-primary/80">{i.produtoCodigo} </span>
                      )}
                      {i.descricao}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                      {moedaUnitaria(i.custoUnitario)}/{i.unidadeErp}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                      {numero(i.quantidadePrevista)} {i.unidade}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {numero(i.quantidadeReal)} {i.unidade}
                    </td>
                    <td
                      className={cn(
                        "px-4 py-2 text-right tabular-nums",
                        corTom[tomVariacao(dif, false)],
                      )}
                    >
                      {pct(dif, 1, true)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                      {moeda(cPrev, cPrev > 0 && cPrev < 0.1 ? 4 : 2)}
                    </td>
                    <td className="px-4 py-2 text-right font-bold tabular-nums">
                      {moeda(cReal, cReal > 0 && cReal < 0.1 ? 4 : 2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Secao>
    </div>
  );
}

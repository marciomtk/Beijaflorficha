import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Scale, Trash2, Wheat } from "lucide-react";
import {
  Carregando,
  Indicador,
  Mensagem,
  Secao,
  Titulo,
  classeBotao,
  corTom,
  tabela,
  tomVariacao,
} from "@/components/base";
import { BotaoImprimir } from "@/components/relatorios/BotaoImprimir";
import { useConfirmacao } from "@/components/comum/Confirmacao";
import { notify } from "@/components/comum/notify";
import { mensagemDeErro } from "@/lib/api";
import { useExcluirProducao, useProducao } from "@/lib/dados";
import { resultadoDe } from "@/lib/ficha";
import { data as fmtData, dataHora, moeda, moedaUnitaria, numero, pct } from "@/lib/formato";
import { useImpressao } from "@/lib/relatorios";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/producoes/$id")({
  head: () => ({ meta: [{ title: "Produção — Ficha Técnica" }] }),
  component: DetalheProducao,
});

const COLUNAS = [
  "Insumo",
  "Custo / un. ERP",
  "Previsto",
  "Real",
  "Diferença",
  "Custo previsto",
  "Custo real",
] as const;

function Voltar() {
  return (
    <Link
      to="/producoes"
      className="focus-ring mb-1 inline-flex items-center gap-1.5 rounded-sm text-meta font-medium text-brand-muted transition-colors hover:text-brand-blue"
    >
      <ArrowLeft className="size-3.5" /> Produções
    </Link>
  );
}

function DetalheProducao() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const producao = useProducao(id);
  const excluir = useExcluirProducao();
  const { confirmar, dialogo } = useConfirmacao();
  const [erro, setErro] = useState("");
  const { imprimirProducao, imprimindo } = useImpressao();

  if (producao.isLoading) return <Carregando />;
  if (producao.error) return <Mensagem tipo="erro">{mensagemDeErro(producao.error)}</Mensagem>;
  const p = producao.data!;
  const r = resultadoDe(p);

  const apagar = async () => {
    const ok = await confirmar({
      titulo: "Excluir esta produção?",
      descricao: `A produção de ${fmtData(p.data)} (${p.nome}) sai do histórico. Isso não pode ser desfeito.`,
    });
    if (!ok) return;
    try {
      await excluir.mutateAsync(p.id);
      notify.success("Produção excluída", `${p.nome} · ${fmtData(p.data)}`);
      await navigate({ to: "/producoes" });
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  };

  return (
    <div className="space-y-5">
      <Titulo
        antes={<Voltar />}
        titulo={`Produção de ${fmtData(p.data)}`}
        descricao={
          <>
            <Link
              to="/fichas/$id"
              params={{ id: p.fichaId }}
              className="font-medium text-brand-blue hover:underline"
            >
              {p.produtoCodigo} · {p.nome}
            </Link>{" "}
            · {numero(p.lotes)} {p.lotes === 1 ? "lote" : "lotes"} · registrada em{" "}
            {dataHora(p.createdAt)}
          </>
        }
        acoes={
          <>
            <BotaoImprimir
              dica="Imprimir relatório da produção"
              carregando={imprimindo !== null}
              onImprimir={() => void imprimirProducao(p.id)}
            />
            <button onClick={apagar} className={classeBotao("perigo")} disabled={excluir.isPending}>
              <Trash2 /> Excluir
            </button>
          </>
        }
      />
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}

      <Secao rotulo="Resultado" descricao="Previsto × realizado" icone={Scale} destaque>
        <div className="grid grid-cols-2 md:grid-cols-5 md:divide-x md:divide-[#eef0f7]">
          <Indicador
            rotulo={`Rendimento (${p.unidade})`}
            valor={`${numero(p.quantidadeProduzida)} / ${numero(p.quantidadePrevista)}`}
            detalhe={`${pct(r.variacaoRendimentoPct, 1, true)} sobre o previsto`}
            tom={tomVariacao(r.variacaoRendimentoPct, true)}
          />
          <Indicador rotulo="Perda" valor={pct(r.perdaPct)} tom={r.perdaPct ? "ruim" : "normal"} />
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
          <div className="border-t border-[#eef0f7] px-5 py-3 text-ui">
            <span className="mr-2 font-semibold text-brand-ink">Observações:</span>
            <span className="text-brand-muted">{p.observacoes}</span>
          </div>
        )}
      </Secao>

      <Secao
        rotulo="Consumo de insumos"
        descricao="Custo congelado no dia da produção"
        icone={Wheat}
      >
        <div className="overflow-x-auto">
          <table className={tabela.tabela}>
            <thead>
              <tr className={tabela.cabeca}>
                {COLUNAS.map((h, i) => (
                  <th key={h} className={cn(tabela.th, i > 0 && "text-right")}>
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
                  <tr key={i.id} className={tabela.linha}>
                    <td className={tabela.td}>
                      <span className="font-medium">{i.descricao}</span>
                      {i.produtoCodigo !== null && (
                        <div className="text-meta text-brand-subtle tabular-nums">
                          Código {i.produtoCodigo}
                        </div>
                      )}
                    </td>
                    <td className={cn(tabela.td, "text-right text-brand-muted tabular-nums")}>
                      {moedaUnitaria(i.custoUnitario)}/{i.unidadeErp}
                    </td>
                    <td className={cn(tabela.td, "text-right text-brand-muted tabular-nums")}>
                      {numero(i.quantidadePrevista)} {i.unidade}
                    </td>
                    <td className={cn(tabela.td, "text-right tabular-nums")}>
                      {numero(i.quantidadeReal)} {i.unidade}
                    </td>
                    <td
                      className={cn(
                        tabela.td,
                        "text-right font-medium tabular-nums",
                        corTom[tomVariacao(dif, false)],
                      )}
                    >
                      {pct(dif, 1, true)}
                    </td>
                    <td className={cn(tabela.td, "text-right text-brand-muted tabular-nums")}>
                      {moeda(cPrev, cPrev > 0 && cPrev < 0.1 ? 4 : 2)}
                    </td>
                    <td className={cn(tabela.td, "text-right font-semibold tabular-nums")}>
                      {moeda(cReal, cReal > 0 && cReal < 0.1 ? 4 : 2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Secao>
      {dialogo}
    </div>
  );
}

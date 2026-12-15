import { tomVariacao } from "@/components/base";
import type { ProducaoDetalhe } from "@/lib/dados";
import { resultadoDe } from "@/lib/ficha";
import { data, dataHora, moeda, moedaUnitaria, numero, pct } from "@/lib/formato";
import { Cabecalho, Quadros, Secao, type Quadro } from "./partes";

const custoMiudo = (v: number) => moeda(v, v !== 0 && Math.abs(v) < 0.1 ? 4 : 2);

/**
 * Relatório completo de uma produção: o que foi feito, previsto × realizado (rendimento,
 * perda, custos) e o consumo de cada insumo com o custo congelado no dia.
 */
export function RelatorioProducao({
  producao: p,
  loja,
  emitidoEm,
}: {
  producao: ProducaoDetalhe;
  loja: string;
  emitidoEm: string;
}) {
  const r = resultadoDe(p);
  const itens = p.itens.map((i) => {
    const fator = i.fatorConversao > 0 ? i.fatorConversao : 1;
    const custoPrevisto = (i.quantidadePrevista / fator) * i.custoUnitario;
    const custoReal = (i.quantidadeReal / fator) * i.custoUnitario;
    return {
      ...i,
      custoPrevisto,
      custoReal,
      difQtd: i.quantidadeReal - i.quantidadePrevista,
      difPct:
        i.quantidadePrevista > 0
          ? ((i.quantidadeReal - i.quantidadePrevista) / i.quantidadePrevista) * 100
          : null,
    };
  });
  const totPrevisto = itens.reduce((s, i) => s + i.custoPrevisto, 0);
  const totReal = itens.reduce((s, i) => s + i.custoReal, 0);

  const producao: Quadro[] = [
    { rotulo: "Data da produção", valor: data(p.data) },
    { rotulo: "Produto", valor: `${p.produtoCodigo} · ${p.nome}`, largura: 3 },
    { rotulo: "Lotes (receitas)", valor: numero(p.lotes) },
    { rotulo: "Unidade", valor: p.unidade },
    { rotulo: "Registrada em", valor: dataHora(p.createdAt), largura: 2 },
  ];

  const resultado: Quadro[] = [
    { rotulo: "Quantidade prevista", valor: `${numero(p.quantidadePrevista)} ${p.unidade}` },
    {
      rotulo: "Quantidade produzida",
      valor: `${numero(p.quantidadeProduzida)} ${p.unidade}`,
      grande: true,
    },
    {
      rotulo: "Rendimento",
      valor: pct(r.variacaoRendimentoPct, 1, true),
      tom: tomVariacao(r.variacaoRendimentoPct, true),
      detalhe: "produzido sobre o previsto",
    },
    {
      rotulo: "Perda",
      valor: pct(r.perdaPct),
      tom: r.perdaPct ? "ruim" : "normal",
      detalhe: "rendimento abaixo do previsto",
    },
    { rotulo: "Custo previsto do lote", valor: moeda(p.custoPrevisto) },
    {
      rotulo: "Custo real do lote",
      valor: moeda(p.custoReal),
      tom: tomVariacao(r.variacaoConsumoPct, false),
      detalhe: `${pct(r.variacaoConsumoPct, 1, true)} de consumo sobre o previsto`,
    },
    { rotulo: `Custo por ${p.unidade} previsto`, valor: moedaUnitaria(r.custoUnitarioPrevisto) },
    {
      rotulo: `Custo por ${p.unidade} real`,
      valor: moedaUnitaria(r.custoUnitarioReal),
      grande: true,
      tom: tomVariacao(r.variacaoCustoUnitarioPct, false),
      detalhe: `${pct(r.variacaoCustoUnitarioPct, 1, true)} sobre o previsto`,
    },
  ];

  return (
    <article>
      <Cabecalho
        loja={loja}
        titulo="Relatório de produção"
        assunto={`${p.produtoCodigo} · ${p.nome} — ${data(p.data)}`}
        emitidoEm={emitidoEm}
      />

      <Secao titulo="Produção">
        <Quadros itens={producao} />
      </Secao>

      <Secao titulo="Previsto × realizado">
        <Quadros itens={resultado} />
      </Secao>

      <Secao titulo={`Consumo de insumos (${itens.length})`}>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Insumo</th>
              <th className="n">Custo / un. ERP</th>
              <th className="n">Previsto</th>
              <th className="n">Real</th>
              <th className="n">Diferença</th>
              <th className="n">Custo previsto</th>
              <th className="n">Custo real</th>
              <th className="n">Dif. custo</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((i, n) => (
              <tr key={i.id}>
                <td className="ordem">{n + 1}</td>
                <td>
                  {i.descricao}
                  <span className="sub">
                    {i.produtoCodigo === null ? "Item avulso" : `Código ${i.produtoCodigo}`}
                  </span>
                </td>
                <td className="n">
                  {moedaUnitaria(i.custoUnitario)}/{i.unidadeErp}
                </td>
                <td className="n">
                  {numero(i.quantidadePrevista)} {i.unidade}
                </td>
                <td className="n">
                  {numero(i.quantidadeReal)} {i.unidade}
                </td>
                <td className={`n ${tomVariacao(i.difPct, false)}`}>
                  {i.difQtd === 0
                    ? "—"
                    : `${i.difQtd > 0 ? "+" : ""}${numero(i.difQtd)} ${i.unidade}`}
                  <span className="sub">{pct(i.difPct, 1, true)}</span>
                </td>
                <td className="n">{custoMiudo(i.custoPrevisto)}</td>
                <td className="n forte">{custoMiudo(i.custoReal)}</td>
                <td className={`n ${tomVariacao(i.difPct, false)}`}>
                  {i.custoReal === i.custoPrevisto
                    ? "—"
                    : `${i.custoReal > i.custoPrevisto ? "+" : ""}${custoMiudo(i.custoReal - i.custoPrevisto)}`}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={6}>Total do lote</td>
              <td className="n">{moeda(totPrevisto)}</td>
              <td className="n">{moeda(totReal)}</td>
              <td className="n">
                {totReal === totPrevisto
                  ? "—"
                  : `${totReal > totPrevisto ? "+" : ""}${moeda(totReal - totPrevisto)}`}
              </td>
            </tr>
          </tfoot>
        </table>
        <p className="nota">
          Custo dos insumos congelado no dia da produção. Registrar produção não movimenta o estoque
          no ERP.
        </p>
      </Secao>

      {p.observacoes?.trim() && (
        <Secao titulo="Observações">
          <div className="texto">{p.observacoes.trim()}</div>
        </Secao>
      )}
    </article>
  );
}

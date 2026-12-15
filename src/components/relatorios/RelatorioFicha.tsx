import { tomVariacao } from "@/components/base";
import {
  CHAVES_PCT,
  ROTULO_PCT,
  custoDoItem,
  custoUnitarioErp,
  custoUnitarioRealMedio,
  normalizarUnidade,
  resultadoProducao,
} from "@/lib/calculo";
import type { FichaDetalhe, Parametros } from "@/lib/dados";
import { resultadoDe, resumoFicha } from "@/lib/ficha";
import { data, dataHora, moeda, moedaUnitaria, numero, pct } from "@/lib/formato";
import { Cabecalho, Quadros, Secao, type Quadro } from "./partes";

/** Custo com 4 casas quando é de centavos (como na tela). */
const custoMiudo = (v: number) => moeda(v, v > 0 && v < 0.1 ? 4 : 2);

/**
 * Relatório completo da ficha técnica: produto, composição com custos, formação do preço
 * com todos os percentuais, resultado no preço do ERP, modo de preparo e produções.
 */
export function RelatorioFicha({
  ficha: f,
  parametros,
  loja,
  emitidoEm,
}: {
  ficha: FichaDetalhe;
  parametros: Parametros;
  loja: string;
  emitidoEm: string;
}) {
  const un = normalizarUnidade(f.unidadeRendimento) || "UN";
  const precoErp = f.produto?.venda ?? null;
  const r = resumoFicha({ ...f, precoErp }, parametros);
  const realMedio =
    r.custoUnitario !== null ? custoUnitarioRealMedio(r.custoUnitario, f.producoes) : null;
  const preco = r.sugerido?.viavel ? r.sugerido.preco : null;
  const custoUn = r.custoUnitario;
  const proprios = f.pctsAdicionais ?? {};

  const itens = f.itens.map((i) => ({ ...i, custo: custoDoItem(i), custoUn: custoUnitarioErp(i) }));

  const linhasPct = [
    ...CHAVES_PCT.filter((k) => k !== "margemPct").map((k) => ({
      chave: k as string,
      nome: ROTULO_PCT[k],
      natureza: k === "despesasAdmPct" ? "Despesa fixa" : "Despesa variável",
      pct: r.pcts[k],
      proprio: f[k] !== null,
    })),
    ...r.pcts.pctsAdicionais.map((a) => ({
      chave: a.id,
      nome: a.nome,
      natureza: a.tipo === "fixa" ? "Despesa fixa" : "Despesa variável",
      pct: a.pct,
      proprio: proprios[a.id] !== undefined,
    })),
    {
      chave: "margemPct",
      nome: ROTULO_PCT.margemPct,
      natureza: "Lucro",
      pct: r.pcts.margemPct,
      proprio: f.margemPct !== null,
    },
  ];

  const produto: Quadro[] = [
    { rotulo: "Código", valor: f.produtoCodigo },
    { rotulo: "Produto", valor: f.produto?.descricao ?? f.nome, largura: 3 },
    { rotulo: "Rendimento por receita", valor: `${numero(f.rendimento)} ${un}` },
    { rotulo: "Preço de venda no ERP", valor: moedaUnitaria(precoErp) },
    {
      rotulo: "Custo cadastrado no ERP",
      valor: f.produto?.custo ? moedaUnitaria(f.produto.custo) : "—",
    },
    {
      rotulo: "Situação",
      valor: f.ativo ? "Ativa" : "Desativada",
      tom: f.ativo ? "normal" : "ruim",
      detalhe: `alterada em ${dataHora(f.updatedAt)}`,
    },
  ];

  const custos: Quadro[] = [
    { rotulo: "Custo total da receita", valor: moeda(r.custoTotal) },
    { rotulo: "Rendimento previsto", valor: `${numero(f.rendimento)} ${un}` },
    { rotulo: `Custo por ${un} (previsto)`, valor: moedaUnitaria(custoUn), grande: true },
    {
      rotulo: `Custo por ${un} (real médio)`,
      valor: moedaUnitaria(realMedio),
      tom:
        realMedio !== null && custoUn
          ? tomVariacao(((realMedio - custoUn) / custoUn) * 100, false)
          : "apagado",
      detalhe:
        realMedio !== null && custoUn
          ? `${pct(((realMedio - custoUn) / custoUn) * 100, 1, true)} sobre o previsto`
          : "sem produção registrada",
    },
  ];

  const a = r.noPrecoErp;
  const noErp: Quadro[] = [
    { rotulo: "Preço de venda no ERP", valor: moedaUnitaria(precoErp) },
    {
      rotulo: "Margem de contribuição",
      valor: a ? pct(a.margemContribuicaoPct) : "—",
      detalhe: a ? `${moedaUnitaria(a.margemContribuicao)} por ${un}` : undefined,
      tom: a && a.margemContribuicao <= 0 ? "ruim" : "normal",
    },
    {
      rotulo: "Lucro",
      valor: a ? pct(a.lucroPct) : "—",
      detalhe: a ? `${moedaUnitaria(a.lucro)} por ${un}` : undefined,
      tom: a ? (a.lucroPct < r.pcts.margemPct - 0.05 ? "ruim" : "bom") : "normal",
    },
    {
      rotulo: "Em relação à meta",
      valor: a ? pct(a.lucroPct - r.pcts.margemPct, 1, true) : "—",
      detalhe: `meta de lucro ${pct(r.pcts.margemPct)}`,
      tom: a ? (a.lucroPct < r.pcts.margemPct - 0.05 ? "ruim" : "bom") : "normal",
    },
  ];

  const tot = f.producoes.reduce(
    (s, p) => ({
      lotes: s.lotes + p.lotes,
      prevista: s.prevista + p.quantidadePrevista,
      produzida: s.produzida + p.quantidadeProduzida,
      custoPrevisto: s.custoPrevisto + p.custoPrevisto,
      custoReal: s.custoReal + p.custoReal,
    }),
    { lotes: 0, prevista: 0, produzida: 0, custoPrevisto: 0, custoReal: 0 },
  );
  // Totais: soma de todas as produções (não média de médias).
  const totRes = resultadoProducao({
    quantidadePrevista: tot.prevista,
    quantidadeProduzida: tot.produzida,
    custoPrevisto: tot.custoPrevisto,
    custoReal: tot.custoReal,
  });

  return (
    <article>
      <Cabecalho
        loja={loja}
        titulo="Ficha técnica"
        assunto={`${f.produtoCodigo} · ${f.produto?.descricao ?? f.nome}`}
        selo={f.ativo ? undefined : "DESATIVADA"}
        emitidoEm={emitidoEm}
      />

      <Secao titulo="Produto">
        <Quadros itens={produto} />
      </Secao>

      <Secao titulo={`Composição (${itens.length} ${itens.length === 1 ? "item" : "itens"})`}>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Insumo</th>
              <th className="n">Quantidade</th>
              <th>Conversão</th>
              <th className="n">Custo / un. ERP</th>
              <th className="n">Custo na receita</th>
              <th className="n">% do custo</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((i, n) => {
              const mesmaUnidade =
                normalizarUnidade(i.unidade) === normalizarUnidade(i.unidadeErp) &&
                i.fatorConversao === 1;
              return (
                <tr key={i.id}>
                  <td className="ordem">{n + 1}</td>
                  <td>
                    {i.descricao}
                    <span className="sub">
                      {i.produtoCodigo === null ? "Item avulso" : `Código ${i.produtoCodigo}`}
                      {i.custoManual !== null && " · custo digitado"}
                    </span>
                  </td>
                  <td className="n">
                    {numero(i.quantidade)} {i.unidade}
                  </td>
                  <td>
                    {mesmaUnidade
                      ? "—"
                      : `1 ${i.unidadeErp} = ${numero(i.fatorConversao)} ${i.unidade}`}
                  </td>
                  <td className="n">
                    {moedaUnitaria(i.custoUn)}/{i.unidadeErp}
                  </td>
                  <td className="n">{custoMiudo(i.custo)}</td>
                  <td className="n apagado">
                    {r.custoTotal > 0 ? pct((i.custo / r.custoTotal) * 100) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5}>Custo total da composição</td>
              <td className="n">{moeda(r.custoTotal)}</td>
              <td className="n">{r.custoTotal > 0 ? "100,0%" : "—"}</td>
            </tr>
          </tfoot>
        </table>
        <p className="nota">
          Custo na receita = quantidade ÷ conversão × custo por unidade do ERP. Custos da última
          importação do relatório do ERP (ou digitados na ficha).
        </p>
      </Secao>

      <Secao titulo="Custos">
        <Quadros itens={custos} />
      </Secao>

      <Secao titulo={`Formação do preço de venda por ${un}`}>
        {!r.sugerido?.viavel && custoUn !== null && (
          <p className="aviso">
            Os percentuais somam {pct(r.sugerido?.somaPct ?? null, 2)} do preço — com 100% ou mais,
            nenhum preço cobre os custos.
          </p>
        )}
        <table>
          <thead>
            <tr>
              <th>Componente</th>
              <th>Natureza</th>
              <th>Origem</th>
              <th className="n">% do preço</th>
              <th className="n">Valor por {un}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="forte">Custo previsto</td>
              <td>Custo</td>
              <td>Composição</td>
              <td className="n">
                {preco !== null && custoUn !== null ? pct((custoUn / preco) * 100) : "—"}
              </td>
              <td className="n">{moedaUnitaria(custoUn)}</td>
            </tr>
            {linhasPct.map((l) => (
              <tr key={l.chave}>
                <td className={l.chave === "margemPct" ? "forte" : undefined}>{l.nome}</td>
                <td>{l.natureza}</td>
                <td className={l.proprio ? "forte" : "apagado"}>
                  {l.proprio ? "Própria da ficha" : "Padrão da loja"}
                </td>
                <td className="n">{pct(l.pct, 2)}</td>
                <td className="n">{preco !== null ? moedaUnitaria((preco * l.pct) / 100) : "—"}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>
                Preço sugerido
                {r.sugerido?.viavel && (
                  <span className="sub">
                    custo ÷ (1 − {pct(r.sugerido.somaPct, 2)}) · markup{" "}
                    {numero(r.sugerido.markup, 2, 3)}
                  </span>
                )}
              </td>
              <td className="n">{preco !== null ? "100,0%" : "—"}</td>
              <td className="n">{preco !== null ? moedaUnitaria(preco) : "inviável"}</td>
            </tr>
          </tfoot>
        </table>
        <p className="nota">
          Soma dos percentuais: {pct(r.sugerido?.somaPct ?? null, 2)}. Todos incidem sobre o preço
          de venda, por isso o preço divide o custo pelo que sobra (markup divisor).
        </p>
      </Secao>

      <Secao titulo="Resultado no preço de venda atual do ERP">
        <Quadros itens={noErp} />
      </Secao>

      {f.observacoes?.trim() && (
        <Secao titulo="Modo de preparo e observações">
          <div className="texto">{f.observacoes.trim()}</div>
        </Secao>
      )}

      <Secao titulo={`Produções registradas (${f.producoes.length})`}>
        {f.producoes.length === 0 ? (
          <p className="nota">Nenhuma produção registrada para esta ficha.</p>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th className="n">Lotes</th>
                  <th className="n">Previsto</th>
                  <th className="n">Produzido</th>
                  <th className="n">Rendimento</th>
                  <th className="n">Custo do lote</th>
                  <th className="n">Custo / un real</th>
                  <th className="n">Δ custo / un</th>
                </tr>
              </thead>
              <tbody>
                {f.producoes.map((p) => {
                  const res = resultadoDe(p);
                  return (
                    <tr key={p.id}>
                      <td>{data(p.data)}</td>
                      <td className="n">{numero(p.lotes)}</td>
                      <td className="n">
                        {numero(p.quantidadePrevista)} {p.unidade}
                      </td>
                      <td className="n">
                        {numero(p.quantidadeProduzida)} {p.unidade}
                      </td>
                      <td className={`n ${tomVariacao(res.variacaoRendimentoPct, true)}`}>
                        {pct(res.variacaoRendimentoPct, 1, true)}
                      </td>
                      <td className="n">{moeda(p.custoReal)}</td>
                      <td className="n">{moedaUnitaria(res.custoUnitarioReal)}</td>
                      <td className={`n ${tomVariacao(res.variacaoCustoUnitarioPct, false)}`}>
                        {pct(res.variacaoCustoUnitarioPct, 1, true)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="n">{numero(tot.lotes)}</td>
                  <td className="n">{numero(tot.prevista)}</td>
                  <td className="n">{numero(tot.produzida)}</td>
                  <td className="n">{pct(totRes.variacaoRendimentoPct, 1, true)}</td>
                  <td className="n">{moeda(tot.custoReal)}</td>
                  <td className="n">{moedaUnitaria(totRes.custoUnitarioReal)}</td>
                  <td className="n">{pct(totRes.variacaoCustoUnitarioPct, 1, true)}</td>
                </tr>
              </tfoot>
            </table>
            {f.producoes.length >= 100 && (
              <p className="nota">Mostra as 100 produções mais recentes.</p>
            )}
          </>
        )}
      </Secao>
    </article>
  );
}

import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Factory, PackagePlus, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import {
  Campo,
  Carregando,
  Indicador,
  Mensagem,
  NumeroInput,
  Secao,
  classeBotao,
  corTom,
  tomVariacao,
} from "@/components/base";
import { ProdutoBusca } from "@/components/ProdutoBusca";
import { mensagemDeErro } from "@/lib/api";
import {
  CHAVES_PCT,
  ROTULO_PCT,
  analisarPreco,
  composicaoDoPreco,
  custoDoItem,
  custoUnitarioErp,
  custoUnitarioRealMedio,
  fatorAutomatico,
  normalizarUnidade,
  unidadesSugeridas,
  type ChavePct,
  type PercentuaisFicha,
} from "@/lib/calculo";
import {
  useExcluirFicha,
  useFicha,
  useParametros,
  useSalvarFicha,
  type FichaDetalhe,
  type FichaEnvio,
  type ProdutoCusto,
} from "@/lib/dados";
import { resultadoDe, resumoFicha } from "@/lib/ficha";
import { data as fmtData, moeda, moedaUnitaria, numero, pct } from "@/lib/formato";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/fichas/$id")({
  head: () => ({ meta: [{ title: "Ficha técnica — Ficha Técnica" }] }),
  component: PaginaFicha,
});

// ── Estado do editor ─────────────────────────────────────────────────

type ProdutoFinal = {
  codigo: number;
  descricao: string;
  unidade: string;
  venda: number | null;
  custo: number | null;
};

type ItemEd = {
  chave: string;
  produtoCodigo: number | null;
  descricao: string;
  unidadeErp: string;
  custoImportado: number | null;
  unidadeErpAtual: string | null;
  quantidade: number | null;
  unidade: string;
  fatorConversao: number | null;
  custoManual: number | null;
  editandoCusto: boolean;
};

type Estado = {
  produto: ProdutoFinal | null;
  rendimento: number | null;
  unidadeRendimento: string;
  observacoes: string;
  ativo: boolean;
  pcts: PercentuaisFicha;
  itens: ItemEd[];
};

const pctsVazios = Object.fromEntries(CHAVES_PCT.map((k) => [k, null])) as PercentuaisFicha;
let seq = 0;
const novaChave = () => `i${++seq}`;

function estadoInicial(f: FichaDetalhe | undefined): Estado {
  if (!f) {
    return {
      produto: null,
      rendimento: 1,
      unidadeRendimento: "UN",
      observacoes: "",
      ativo: true,
      pcts: pctsVazios,
      itens: [],
    };
  }
  return {
    produto: f.produto
      ? {
          codigo: f.produto.codigo,
          descricao: f.produto.descricao,
          unidade: f.produto.unidade,
          venda: f.produto.venda,
          custo: f.produto.custo,
        }
      : {
          codigo: f.produtoCodigo,
          descricao: f.nome,
          unidade: f.unidadeRendimento,
          venda: null,
          custo: null,
        },
    rendimento: f.rendimento,
    unidadeRendimento: f.unidadeRendimento,
    observacoes: f.observacoes ?? "",
    ativo: f.ativo,
    pcts: Object.fromEntries(CHAVES_PCT.map((k) => [k, f[k]])) as PercentuaisFicha,
    itens: f.itens.map((i) => ({
      chave: novaChave(),
      produtoCodigo: i.produtoCodigo,
      descricao: i.descricao,
      unidadeErp: i.unidadeErp,
      custoImportado: i.custoImportado,
      unidadeErpAtual: i.unidadeErpAtual,
      quantidade: i.quantidade,
      unidade: i.unidade,
      fatorConversao: i.fatorConversao,
      custoManual: i.custoManual,
      editandoCusto: false,
    })),
  };
}

function paraEnvio(e: Estado): FichaEnvio | null {
  if (!e.produto || !e.rendimento) return null;
  return {
    produtoCodigo: e.produto.codigo,
    rendimento: e.rendimento,
    unidadeRendimento: normalizarUnidade(e.unidadeRendimento),
    observacoes: e.observacoes.trim() || null,
    ativo: e.ativo,
    ...e.pcts,
    itens: e.itens.map((i) => ({
      produtoCodigo: i.produtoCodigo,
      descricao: i.descricao.trim(),
      unidadeErp: normalizarUnidade(i.unidadeErp),
      quantidade: i.quantidade ?? 0,
      unidade: normalizarUnidade(i.unidade),
      fatorConversao: i.fatorConversao ?? 0,
      custoManual: i.custoManual,
    })),
  };
}

function problemas(e: Estado): string[] {
  const p: string[] = [];
  if (!e.produto) p.push("Escolha o produto final.");
  if (!(e.rendimento && e.rendimento > 0)) p.push("Informe o rendimento da receita.");
  if (!e.unidadeRendimento.trim()) p.push("Informe a unidade do rendimento.");
  if (e.itens.length === 0) p.push("Adicione pelo menos um insumo.");
  e.itens.forEach((i, n) => {
    const nome = i.descricao.trim() || `item ${n + 1}`;
    if (i.produtoCodigo === null) {
      if (!i.descricao.trim()) p.push(`Item ${n + 1}: informe a descrição do item avulso.`);
      if (!i.unidadeErp.trim()) p.push(`${nome}: informe a unidade de custo.`);
      if (i.custoManual === null) p.push(`${nome}: informe o custo.`);
    }
    if (!(i.quantidade && i.quantidade > 0)) p.push(`${nome}: informe a quantidade.`);
    if (!i.unidade.trim()) p.push(`${nome}: informe a unidade da receita.`);
    if (!(i.fatorConversao && i.fatorConversao > 0))
      p.push(`${nome}: informe quantos ${i.unidade || "?"} tem 1 ${i.unidadeErp || "?"}.`);
  });
  return p;
}

const itemCusto = (i: ItemEd) => ({
  quantidade: i.quantidade ?? 0,
  fatorConversao: i.fatorConversao ?? 0,
  custoManual: i.custoManual,
  custoImportado: i.custoImportado,
});

// ── Página ───────────────────────────────────────────────────────────

function PaginaFicha() {
  const { id } = Route.useParams();
  const nova = id === "nova";
  const ficha = useFicha(nova ? null : id);
  const parametros = useParametros();

  if (!nova && ficha.isLoading) return <Carregando texto="Carregando ficha…" />;
  if (!nova && ficha.error) return <Mensagem tipo="erro">{mensagemDeErro(ficha.error)}</Mensagem>;
  if (parametros.error) return <Mensagem tipo="erro">{mensagemDeErro(parametros.error)}</Mensagem>;
  if (!parametros.data) return <Carregando />;

  return <Editor key={nova ? "nova" : id} id={nova ? null : id} ficha={ficha.data} />;
}

function Editor({ id, ficha }: { id: string | null; ficha: FichaDetalhe | undefined }) {
  const navigate = useNavigate();
  const padrao = useParametros().data!;
  const salvar = useSalvarFicha();
  const excluir = useExcluirFicha();
  // O que está gravado (para saber se há alteração não salva).
  const [inicial, setInicial] = useState(() => estadoInicial(ficha));
  const [e, setE] = useState<Estado>(inicial);
  const [erros, setErros] = useState<string[]>([]);
  const [aviso, setAviso] = useState("");
  const [baseCusto, setBaseCusto] = useState<"previsto" | "real">("previsto");
  const [precoSimulado, setPrecoSimulado] = useState<number | null>(ficha?.produto?.venda ?? null);
  const producoes = ficha?.producoes ?? [];

  const alterado = useMemo(
    () => JSON.stringify(paraEnvio(e)) !== JSON.stringify(paraEnvio(inicial)),
    [e, inicial],
  );
  useEffect(() => {
    if (!alterado) return;
    const avisar = (ev: BeforeUnloadEvent) => ev.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [alterado]);

  const up = (p: Partial<Estado>) => setE((x) => ({ ...x, ...p }));
  const upItem = (chave: string, p: Partial<ItemEd>) =>
    setE((x) => ({ ...x, itens: x.itens.map((i) => (i.chave === chave ? { ...i, ...p } : i)) }));

  // Cálculos (tudo ao vivo).
  const itensCusto = e.itens.map(itemCusto);
  const previsto = resumoFicha(
    {
      ...e.pcts,
      rendimento: e.rendimento ?? 0,
      itens: itensCusto,
      precoErp: e.produto?.venda ?? null,
    },
    padrao,
  );
  const realMedio =
    previsto.custoUnitario !== null
      ? custoUnitarioRealMedio(previsto.custoUnitario, producoes)
      : null;
  const usarReal = baseCusto === "real" && realMedio !== null;
  const custoBase = usarReal ? realMedio : previsto.custoUnitario;
  const r = usarReal
    ? resumoFicha(
        {
          ...e.pcts,
          rendimento: e.rendimento ?? 0,
          itens: itensCusto,
          precoErp: e.produto?.venda ?? null,
        },
        padrao,
        realMedio,
      )
    : previsto;
  const simulacao =
    custoBase !== null && precoSimulado !== null
      ? analisarPreco(precoSimulado, custoBase, r.pcts)
      : null;
  const ultima = producoes[0];
  const resUltima = ultima ? resultadoDe(ultima) : null;

  const adicionarDoCatalogo = (p: ProdutoCusto) =>
    setE((x) => ({
      ...x,
      itens: [
        ...x.itens,
        {
          chave: novaChave(),
          produtoCodigo: p.codigo,
          descricao: p.descricao,
          unidadeErp: p.unidade,
          custoImportado: p.custo,
          unidadeErpAtual: p.unidade,
          quantidade: null,
          unidade: p.unidade,
          fatorConversao: 1,
          custoManual: null,
          editandoCusto: false,
        },
      ],
    }));

  const adicionarAvulso = () =>
    setE((x) => ({
      ...x,
      itens: [
        ...x.itens,
        {
          chave: novaChave(),
          produtoCodigo: null,
          descricao: "",
          unidadeErp: "UN",
          custoImportado: null,
          unidadeErpAtual: null,
          quantidade: null,
          unidade: "UN",
          fatorConversao: 1,
          custoManual: null,
          editandoCusto: true,
        },
      ],
    }));

  const trocarUnidade = (i: ItemEd, unidade: string) => {
    const auto = fatorAutomatico(i.unidadeErp, unidade);
    // Sem conversão fixa, mantém o fator já digitado só se a unidade anterior também era manual.
    const anteriorAuto = fatorAutomatico(i.unidadeErp, i.unidade) !== null;
    upItem(i.chave, { unidade, fatorConversao: auto ?? (anteriorAuto ? null : i.fatorConversao) });
  };

  const gravar = async () => {
    setAviso("");
    const p = problemas(e);
    setErros(p);
    const dados = paraEnvio(e);
    if (p.length || !dados) return;
    try {
      const salva = await salvar.mutateAsync({ id, dados });
      if (!id) {
        await navigate({ to: "/fichas/$id", params: { id: salva.id }, replace: true });
        return;
      }
      setInicial(e);
      setAviso("Ficha salva.");
    } catch (err) {
      setErros([mensagemDeErro(err)]);
    }
  };

  const apagar = async () => {
    if (!id) return;
    if (!window.confirm(`Excluir a ficha de "${e.produto?.descricao ?? ""}"?`)) return;
    try {
      await excluir.mutateAsync(id);
      await navigate({ to: "/" });
    } catch (err) {
      setErros([mensagemDeErro(err)]);
    }
  };

  const unidadeFinal = normalizarUnidade(e.unidadeRendimento) || "UN";

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/"
            className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground hover:text-primary"
          >
            <ArrowLeft size={12} /> FICHAS
          </Link>
          <h2 className="mt-1 font-mono text-lg font-bold tracking-[0.15em]">
            {id ? "FICHA TÉCNICA" : "NOVA FICHA TÉCNICA"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {e.produto
              ? e.produto.descricao
              : "Escolha o produto final, monte a composição e veja o preço sugerido."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {alterado && (
            <span className="font-mono text-[11px] text-[#d99a2b]">● alterações não salvas</span>
          )}
          {id && (
            <Link
              to="/producoes/nova"
              search={{ fichaId: id }}
              className={classeBotao("acento")}
              disabled={alterado || !e.ativo}
              title={alterado ? "Salve a ficha antes" : !e.ativo ? "Ficha desativada" : undefined}
            >
              <Factory size={13} /> REGISTRAR PRODUÇÃO
            </Link>
          )}
          {id && producoes.length === 0 && (
            <button onClick={apagar} className={classeBotao("perigo")} disabled={excluir.isPending}>
              <Trash2 size={13} /> EXCLUIR
            </button>
          )}
          <button
            onClick={gravar}
            className={classeBotao("primario", "px-5")}
            disabled={salvar.isPending}
          >
            <Check size={13} /> {salvar.isPending ? "SALVANDO…" : "SALVAR FICHA"}
          </button>
        </div>
      </div>

      {erros.length > 0 && (
        <Mensagem tipo="erro">
          {erros.length === 1 ? (
            erros[0]
          ) : (
            <ul className="ml-4 list-disc">
              {erros.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
        </Mensagem>
      )}
      {aviso && !alterado && <Mensagem tipo="ok">{aviso}</Mensagem>}

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_330px]">
        <div className="min-w-0 space-y-6">
          {/* 01 · Produto final */}
          <Secao rotulo="01 · Produto final" destaque>
            <div className="grid gap-5 px-5 py-5 md:grid-cols-[1fr_auto]">
              <div className="min-w-0">
                {e.produto ? (
                  <div className="flex items-start justify-between gap-4 border border-border bg-sunken px-4 py-3">
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] text-primary/80">
                        CÓD. {e.produto.codigo} · {e.produto.unidade}
                      </div>
                      <div className="truncate text-lg font-semibold">{e.produto.descricao}</div>
                      <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                        Preço de venda no ERP:{" "}
                        <span className="text-foreground">{moedaUnitaria(e.produto.venda)}</span>
                        {e.produto.custo !== null && e.produto.custo > 0 && (
                          <> · custo cadastrado no ERP: {moedaUnitaria(e.produto.custo)}</>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => up({ produto: null })}
                      className="shrink-0 font-mono text-[11px] text-muted-foreground hover:text-primary"
                    >
                      TROCAR
                    </button>
                  </div>
                ) : (
                  <Campo rotulo="Produto que será produzido">
                    <ProdutoBusca
                      autoFocus
                      excluir={e.itens.flatMap((i) =>
                        i.produtoCodigo === null ? [] : [i.produtoCodigo],
                      )}
                      onEscolher={(p) => {
                        up({
                          produto: {
                            codigo: p.codigo,
                            descricao: p.descricao,
                            unidade: p.unidade,
                            venda: p.venda,
                            custo: p.custo,
                          },
                          unidadeRendimento: p.unidade || e.unidadeRendimento,
                        });
                        setPrecoSimulado(p.venda);
                      }}
                    />
                  </Campo>
                )}
                <label className="mt-3 flex cursor-pointer items-center gap-2 font-mono text-[11px] text-muted-foreground">
                  <input
                    type="checkbox"
                    className="accent-primary"
                    checked={e.ativo}
                    onChange={(ev) => up({ ativo: ev.target.checked })}
                  />
                  Ficha ativa (desative em vez de excluir quando já houver produções)
                </label>
              </div>
              <div className="grid grid-cols-[120px_80px] gap-3 self-start">
                <Campo rotulo="Rendimento" dica="por receita / lote">
                  <NumeroInput
                    valor={e.rendimento}
                    onChange={(v) => up({ rendimento: v })}
                    ariaLabel="Rendimento"
                  />
                </Campo>
                <Campo rotulo="Unidade">
                  <input
                    className="field-tech w-full uppercase"
                    maxLength={10}
                    value={e.unidadeRendimento}
                    onChange={(ev) => up({ unidadeRendimento: ev.target.value.toUpperCase() })}
                  />
                </Campo>
              </div>
            </div>
            <div className="border-t border-dashed border-border px-5 py-2 font-mono text-[11px] text-muted-foreground">
              Produto preparado um a um (ex.: cachorro-quente) rende 1 UN; receita em lote (ex.:
              pão) rende o total do lote, como 200 UN.
            </div>
          </Secao>

          {/* 02 · Composição */}
          <Secao
            rotulo="02 · Composição · ingredientes e matérias-primas"
            direita={<span className="label-tech">{e.itens.length} itens</span>}
          >
            {e.itens.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full font-mono text-xs">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <th className="label-tech px-3 py-2 font-normal">Insumo</th>
                      <th className="label-tech w-28 px-2 py-2 text-right font-normal">
                        Quantidade
                      </th>
                      <th className="label-tech w-24 px-2 py-2 font-normal">Un. receita</th>
                      <th className="label-tech w-44 px-2 py-2 font-normal">Conversão</th>
                      <th className="label-tech w-36 px-2 py-2 text-right font-normal">
                        Custo / un. ERP
                      </th>
                      <th className="label-tech w-28 px-3 py-2 text-right font-normal">
                        Custo na receita
                      </th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {e.itens.map((i) => (
                      <LinhaItem
                        key={i.chave}
                        item={i}
                        custoTotalReceita={previsto.custoTotal}
                        onAlterar={(p) => upItem(i.chave, p)}
                        onUnidade={(u) => trocarUnidade(i, u)}
                        onRemover={() =>
                          setE((x) => ({ ...x, itens: x.itens.filter((y) => y.chave !== i.chave) }))
                        }
                      />
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-border bg-sunken">
                      <td colSpan={5} className="px-3 py-2.5 text-right label-tech">
                        Custo total da composição
                      </td>
                      <td className="px-3 py-2.5 text-right text-sm font-bold tabular-nums">
                        {moeda(previsto.custoTotal)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3 border-t border-dashed border-border px-5 py-3">
              <ProdutoBusca
                className="min-w-[280px] flex-1"
                placeholder="+ Adicionar insumo do catálogo (descrição, código ou código de barras)"
                excluir={e.produto ? [e.produto.codigo] : []}
                onEscolher={adicionarDoCatalogo}
              />
              <button onClick={adicionarAvulso} className={classeBotao("fantasma")}>
                <PackagePlus size={13} /> ITEM AVULSO
              </button>
            </div>
            <div className="border-t border-border px-5 py-2 font-mono text-[10.5px] text-muted-foreground">
              Custo na receita = quantidade ÷ conversão × custo por unidade do ERP · KG↔G e L↔ML
              convertem sozinhos; caixa, pacote ou unidade usada em gramas pedem o fator · item
              avulso (gás, embalagem, mão de obra) tem custo digitado
            </div>
          </Secao>

          {/* 03 · Formação de preço */}
          <Precificacao
            pcts={e.pcts}
            padrao={padrao}
            onPct={(k, v) => up({ pcts: { ...e.pcts, [k]: v } })}
            custoBase={custoBase}
            unidade={unidadeFinal}
            sugerido={r.sugerido}
            pctsEfetivos={r.pcts}
            precoErp={e.produto?.venda ?? null}
            noPrecoErp={r.noPrecoErp}
            baseCusto={baseCusto}
            podeReal={realMedio !== null}
            onBaseCusto={setBaseCusto}
            precoSimulado={precoSimulado}
            onPrecoSimulado={setPrecoSimulado}
            simulacao={simulacao}
          />

          <Secao rotulo="Observações · modo de preparo">
            <div className="p-5">
              <textarea
                className="field-tech min-h-20 w-full font-sans"
                maxLength={5000}
                value={e.observacoes}
                placeholder="Modo de preparo, tempo de forno, cuidados…"
                onChange={(ev) => up({ observacoes: ev.target.value })}
              />
            </div>
          </Secao>

          {id && <HistoricoFicha producoes={producoes} />}
        </div>

        {/* Resumo lateral */}
        <aside className="space-y-4 xl:sticky xl:top-6">
          <Secao rotulo="Resumo dos custos">
            <div className="divide-y divide-border">
              <Indicador rotulo="Custo total da receita" valor={moeda(previsto.custoTotal)} />
              <Indicador
                rotulo={`Rendimento previsto`}
                valor={`${numero(e.rendimento)} ${unidadeFinal}`}
                tom="apagado"
              />
              <Indicador
                rotulo={`Custo por ${unidadeFinal} (previsto)`}
                valor={moedaUnitaria(previsto.custoUnitario)}
                grande
              />
              {realMedio !== null && previsto.custoUnitario !== null && (
                <Indicador
                  rotulo={`Custo por ${unidadeFinal} (real médio)`}
                  valor={moedaUnitaria(realMedio)}
                  tom={tomVariacao(
                    ((realMedio - previsto.custoUnitario) / previsto.custoUnitario) * 100,
                    false,
                  )}
                  detalhe={`${pct(((realMedio - previsto.custoUnitario) / previsto.custoUnitario) * 100, 1, true)} sobre o previsto · ${producoes.length} ${producoes.length === 1 ? "produção" : "produções"}`}
                />
              )}
            </div>
          </Secao>
          <Secao rotulo="Preço e lucratividade" destaque>
            <div className="divide-y divide-border">
              <Indicador
                rotulo={`Preço sugerido por ${unidadeFinal}`}
                valor={r.sugerido?.viavel ? moedaUnitaria(r.sugerido.preco) : "inviável"}
                tom={r.sugerido?.viavel ? "marca" : "ruim"}
                grande
                detalhe={
                  r.sugerido?.viavel
                    ? `markup ${numero(r.sugerido.markup, 2, 3)} × custo ${usarReal ? "real" : "previsto"}`
                    : "os percentuais somam 100% ou mais"
                }
              />
              <Indicador
                rotulo="Preço de venda no ERP"
                valor={moedaUnitaria(e.produto?.venda ?? null)}
              />
              <Indicador
                rotulo="Lucro no preço do ERP"
                valor={pct(r.noPrecoErp?.lucroPct ?? null)}
                tom={
                  r.noPrecoErp === null
                    ? "apagado"
                    : r.noPrecoErp.lucroPct < r.pcts.margemPct - 0.05
                      ? "ruim"
                      : "bom"
                }
                detalhe={
                  r.noPrecoErp
                    ? `${moedaUnitaria(r.noPrecoErp.lucro)} por ${unidadeFinal} · meta ${pct(r.pcts.margemPct)}`
                    : undefined
                }
              />
            </div>
          </Secao>
          {ultima && resUltima && (
            <Secao rotulo={`Última produção · ${fmtData(ultima.data)}`}>
              <div className="grid grid-cols-2 divide-x divide-border">
                <Indicador
                  rotulo="Rendimento"
                  valor={pct(resUltima.variacaoRendimentoPct, 1, true)}
                  tom={tomVariacao(resUltima.variacaoRendimentoPct, true)}
                  detalhe={`${numero(ultima.quantidadeProduzida)} de ${numero(ultima.quantidadePrevista)}`}
                />
                <Indicador
                  rotulo="Custo / un real"
                  valor={moedaUnitaria(resUltima.custoUnitarioReal)}
                  tom={tomVariacao(resUltima.variacaoCustoUnitarioPct, false)}
                  detalhe={pct(resUltima.variacaoCustoUnitarioPct, 1, true)}
                />
              </div>
            </Secao>
          )}
        </aside>
      </div>
    </div>
  );
}

// ── Linha de insumo ──────────────────────────────────────────────────

function LinhaItem({
  item: i,
  custoTotalReceita,
  onAlterar,
  onUnidade,
  onRemover,
}: {
  item: ItemEd;
  custoTotalReceita: number;
  onAlterar: (p: Partial<ItemEd>) => void;
  onUnidade: (u: string) => void;
  onRemover: () => void;
}) {
  const avulso = i.produtoCodigo === null;
  const auto = fatorAutomatico(i.unidadeErp, i.unidade);
  const custo = custoDoItem(itemCusto(i));
  const participacao = custoTotalReceita > 0 ? (custo / custoTotalReceita) * 100 : 0;
  const unidadeMudou =
    !avulso &&
    i.unidadeErpAtual !== null &&
    normalizarUnidade(i.unidadeErpAtual) !== normalizarUnidade(i.unidadeErp);
  const sugestoes = unidadesSugeridas(i.unidadeErp || "UN");
  const listaId = `un-${i.chave}`;

  return (
    <tr className="border-b border-border/60 align-top hover:bg-sunken/60">
      <td className="px-3 py-2">
        {avulso ? (
          <div className="flex items-center gap-2">
            <span className="shrink-0 bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
              AVULSO
            </span>
            <input
              className="field-tech w-full"
              placeholder="Ex.: gás, embalagem, mão de obra"
              maxLength={255}
              value={i.descricao}
              onChange={(ev) => onAlterar({ descricao: ev.target.value })}
            />
          </div>
        ) : (
          <div className="pt-1.5">
            <span className="text-primary/80">{i.produtoCodigo}</span> <span>{i.descricao}</span>
          </div>
        )}
        {unidadeMudou && (
          <div className="mt-1 text-[10.5px] text-[#a36b00] dark:text-[#f0b44c]">
            A unidade no ERP mudou de {i.unidadeErp} para {i.unidadeErpAtual}: confira a conversão.
          </div>
        )}
        {!avulso && i.custoManual === null && (i.custoImportado ?? 0) === 0 && (
          <div className="mt-1 text-[10.5px] text-destructive">
            Custo zero no ERP — informe o custo.
          </div>
        )}
      </td>
      <td className="px-2 py-2">
        <NumeroInput
          valor={i.quantidade}
          onChange={(v) => onAlterar({ quantidade: v })}
          ariaLabel="Quantidade"
        />
      </td>
      <td className="px-2 py-2">
        <input
          className="field-tech w-full uppercase"
          list={listaId}
          maxLength={10}
          value={i.unidade}
          onChange={(ev) => onUnidade(ev.target.value.toUpperCase())}
        />
        <datalist id={listaId}>
          {sugestoes.map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
      </td>
      <td className="px-2 py-2">
        {avulso && (
          <div className="mb-1 flex items-center gap-1 text-[10.5px] text-muted-foreground">
            custo por
            <input
              className="field-tech w-14 px-1.5 py-0.5 uppercase"
              maxLength={10}
              value={i.unidadeErp}
              onChange={(ev) => {
                const unidadeErp = ev.target.value.toUpperCase();
                onAlterar({
                  unidadeErp,
                  fatorConversao: fatorAutomatico(unidadeErp, i.unidade) ?? i.fatorConversao,
                });
              }}
            />
          </div>
        )}
        {auto !== null ? (
          <div className="pt-1.5 text-muted-foreground">
            {auto === 1 ? "mesma unidade" : `1 ${i.unidadeErp} = ${numero(auto)} ${i.unidade}`}
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="shrink-0 text-muted-foreground">1 {i.unidadeErp} =</span>
            <NumeroInput
              className="w-20"
              valor={i.fatorConversao}
              onChange={(v) => onAlterar({ fatorConversao: v })}
              ariaLabel="Fator de conversão"
            />
            <span className="shrink-0 text-muted-foreground">{i.unidade || "?"}</span>
          </div>
        )}
      </td>
      <td className="px-2 py-2 text-right">
        {avulso || i.editandoCusto ? (
          <div>
            <div className="flex items-center gap-1">
              <NumeroInput
                valor={i.custoManual}
                onChange={(v) => onAlterar({ custoManual: v })}
                placeholder={avulso ? "custo" : moedaUnitaria(i.custoImportado)}
                ariaLabel="Custo por unidade do ERP"
              />
              {!avulso && (
                <button
                  title="Voltar ao custo importado"
                  onClick={() => onAlterar({ custoManual: null, editandoCusto: false })}
                  className="text-muted-foreground hover:text-primary"
                >
                  <RotateCcw size={12} />
                </button>
              )}
            </div>
            {!avulso && (
              <div className="mt-1 text-[10.5px] text-muted-foreground">
                importado {moedaUnitaria(i.custoImportado)}
              </div>
            )}
          </div>
        ) : (
          <button
            className="group inline-flex items-center gap-1.5 pt-1.5 tabular-nums"
            title="Digitar outro custo para esta ficha"
            onClick={() => onAlterar({ editandoCusto: true })}
          >
            <span className={i.custoManual !== null ? "text-primary" : ""}>
              {moedaUnitaria(custoUnitarioErp(i))}
            </span>
            <span className="text-muted-foreground">/{i.unidadeErp}</span>
            <Pencil size={11} className="text-muted-foreground opacity-0 group-hover:opacity-100" />
          </button>
        )}
      </td>
      <td className="px-3 py-2 text-right">
        <div className="pt-1.5 font-bold tabular-nums">
          {moeda(custo, custo > 0 && custo < 0.1 ? 4 : 2)}
        </div>
        <div className="mt-1 h-[3px] bg-sunken">
          <div
            className="h-full bg-primary/60"
            style={{ width: `${Math.min(100, participacao)}%` }}
          />
        </div>
        <div className="mt-0.5 text-[10px] text-muted-foreground">{pct(participacao)}</div>
      </td>
      <td className="px-1 py-2 text-center">
        <button
          onClick={onRemover}
          className="pt-1.5 text-muted-foreground hover:text-destructive"
          aria-label="Remover insumo"
        >
          <X size={13} />
        </button>
      </td>
    </tr>
  );
}

// ── Formação de preço ────────────────────────────────────────────────

const CORES_PARTES: Record<string, string> = {
  custo: "bg-primary",
  impostosPct: "bg-[#c0504d]",
  cartaoPct: "bg-[#d99a2b]",
  comissaoPct: "bg-[#8064a2]",
  outrasPct: "bg-[#7f8c9a]",
  despesasAdmPct: "bg-[#4f81bd]",
  margemPct: "bg-accent",
};

function Precificacao({
  pcts,
  padrao,
  onPct,
  custoBase,
  unidade,
  sugerido,
  pctsEfetivos,
  precoErp,
  noPrecoErp,
  baseCusto,
  podeReal,
  onBaseCusto,
  precoSimulado,
  onPrecoSimulado,
  simulacao,
}: {
  pcts: PercentuaisFicha;
  padrao: Record<ChavePct, number>;
  onPct: (k: ChavePct, v: number | null) => void;
  custoBase: number | null;
  unidade: string;
  sugerido: ReturnType<typeof resumoFicha>["sugerido"];
  pctsEfetivos: Record<ChavePct, number>;
  precoErp: number | null;
  noPrecoErp: ReturnType<typeof analisarPreco>;
  baseCusto: "previsto" | "real";
  podeReal: boolean;
  onBaseCusto: (b: "previsto" | "real") => void;
  precoSimulado: number | null;
  onPrecoSimulado: (v: number | null) => void;
  simulacao: ReturnType<typeof analisarPreco>;
}) {
  const preco = sugerido?.viavel ? sugerido.preco : null;
  const partes =
    preco !== null && custoBase !== null ? composicaoDoPreco(preco, custoBase, pctsEfetivos) : [];

  return (
    <Secao
      rotulo="03 · Formação do preço de venda"
      direita={
        <div className="flex items-center gap-1 font-mono text-[11px]">
          <span className="mr-1 text-muted-foreground">custo base:</span>
          {(["previsto", "real"] as const).map((b) => (
            <button
              key={b}
              disabled={b === "real" && !podeReal}
              onClick={() => onBaseCusto(b)}
              title={
                b === "real" && !podeReal
                  ? "Registre uma produção para usar o custo real"
                  : undefined
              }
              className={cn(
                "border px-2 py-0.5 disabled:opacity-40",
                baseCusto === b
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {b === "previsto" ? "PREVISTO" : "REAL MÉDIO"}
            </button>
          ))}
        </div>
      }
    >
      <div className="grid gap-0 lg:grid-cols-[1fr_1fr] lg:divide-x lg:divide-border">
        {/* Percentuais */}
        <div className="px-5 py-4">
          <div className="label-tech mb-3">Percentuais sobre o preço de venda</div>
          <div className="space-y-2">
            {CHAVES_PCT.map((k) => {
              const proprio = pcts[k] !== null;
              const valorR = preco !== null ? (preco * pctsEfetivos[k]) / 100 : null;
              return (
                <div key={k} className="grid grid-cols-[1fr_92px_76px] items-center gap-2">
                  <div className="min-w-0">
                    <div className={cn("truncate text-sm", k === "margemPct" && "font-semibold")}>
                      {ROTULO_PCT[k]}
                    </div>
                    <div className="font-mono text-[10.5px] text-muted-foreground">
                      {proprio ? (
                        <button className="hover:text-primary" onClick={() => onPct(k, null)}>
                          ↺ padrão da loja {pct(padrao[k])}
                        </button>
                      ) : (
                        "padrão da loja"
                      )}
                    </div>
                  </div>
                  <NumeroInput
                    valor={pcts[k]}
                    onChange={(v) => onPct(k, v)}
                    placeholder={pct(padrao[k]).replace("%", "")}
                    sufixo="%"
                    casas={3}
                    ariaLabel={ROTULO_PCT[k]}
                  />
                  <div className="text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                    {moedaUnitaria(valorR)}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex justify-between border-t border-border pt-2 font-mono text-xs">
            <span className="text-muted-foreground">Soma dos percentuais</span>
            <span
              className={cn(
                "font-bold tabular-nums",
                sugerido && !sugerido.viavel && "text-destructive",
              )}
            >
              {pct(sugerido?.somaPct ?? null, 2)}
            </span>
          </div>
        </div>

        {/* Resultado */}
        <div className="px-5 py-4">
          <div className="label-tech mb-1">Preço sugerido por {unidade}</div>
          <div className="font-mono text-4xl font-bold tabular-nums text-primary">
            {preco !== null ? moedaUnitaria(preco) : "—"}
          </div>
          <div className="mt-1 font-mono text-[11px] text-muted-foreground">
            {sugerido?.viavel && custoBase !== null
              ? `${moedaUnitaria(custoBase)} ÷ (1 − ${pct(sugerido.somaPct, 2)}) · markup ${numero(sugerido.markup, 2, 3)}`
              : sugerido && !sugerido.viavel
                ? "Os percentuais somam 100% ou mais: nenhum preço cobre os custos."
                : "Monte a composição para calcular."}
          </div>

          {partes.length > 0 && preco !== null && (
            <div className="mt-4">
              <div className="flex h-3 w-full overflow-hidden">
                {partes.map((p) => (
                  <div
                    key={p.chave}
                    className={CORES_PARTES[p.chave]}
                    style={{ width: `${Math.max(0, (p.valor / preco) * 100)}%` }}
                    title={`${p.rotulo}: ${moedaUnitaria(p.valor)}`}
                  />
                ))}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono text-[10.5px]">
                {partes.map((p) => (
                  <div key={p.chave} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <span className={cn("h-2 w-2", CORES_PARTES[p.chave])} /> {p.rotulo}
                    </span>
                    <span className="tabular-nums">{pct((p.valor / preco) * 100)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Simulação */}
          <div className="mt-5 border-t border-dashed border-border pt-4">
            <div className="flex items-end gap-3">
              <Campo rotulo="Simular preço de venda" className="w-40">
                <NumeroInput
                  valor={precoSimulado}
                  onChange={onPrecoSimulado}
                  casas={2}
                  ariaLabel="Preço simulado"
                />
              </Campo>
              <div className="flex gap-2 pb-1 font-mono text-[10.5px]">
                {precoErp !== null && (
                  <button
                    className="text-muted-foreground hover:text-primary"
                    onClick={() => onPrecoSimulado(precoErp)}
                  >
                    usar preço ERP
                  </button>
                )}
                {preco !== null && (
                  <button
                    className="text-muted-foreground hover:text-primary"
                    onClick={() => onPrecoSimulado(Math.round(preco * 100) / 100)}
                  >
                    usar sugerido
                  </button>
                )}
              </div>
            </div>
            {simulacao && (
              <div className="mt-3 grid grid-cols-3 border border-border">
                <Indicador
                  rotulo="Margem de contribuição"
                  valor={pct(simulacao.margemContribuicaoPct)}
                  detalhe={moedaUnitaria(simulacao.margemContribuicao)}
                  tom={simulacao.margemContribuicao > 0 ? "normal" : "ruim"}
                />
                <Indicador
                  rotulo="Lucro"
                  valor={pct(simulacao.lucroPct)}
                  detalhe={moedaUnitaria(simulacao.lucro)}
                  tom={simulacao.lucroPct < pctsEfetivos.margemPct - 0.05 ? "ruim" : "bom"}
                />
                <Indicador
                  rotulo="Vs. meta"
                  valor={pct(simulacao.lucroPct - pctsEfetivos.margemPct, 1, true)}
                  detalhe={`meta ${pct(pctsEfetivos.margemPct)}`}
                  tom={simulacao.lucroPct < pctsEfetivos.margemPct - 0.05 ? "ruim" : "bom"}
                />
              </div>
            )}
            {noPrecoErp && precoErp !== null && precoSimulado !== precoErp && (
              <div className="mt-2 font-mono text-[10.5px] text-muted-foreground">
                No preço atual do ERP ({moedaUnitaria(precoErp)}) o lucro é{" "}
                {pct(noPrecoErp.lucroPct)}.
              </div>
            )}
          </div>
        </div>
      </div>
    </Secao>
  );
}

// ── Histórico de produções da ficha ──────────────────────────────────

function HistoricoFicha({ producoes }: { producoes: FichaDetalhe["producoes"] }) {
  return (
    <Secao
      rotulo="04 · Produções desta ficha · previsto × realizado"
      direita={<span className="label-tech">{producoes.length} registros</span>}
    >
      {producoes.length === 0 ? (
        <div className="p-5 font-mono text-xs text-muted-foreground">
          Nenhuma produção registrada. Use REGISTRAR PRODUÇÃO para lançar o consumo real e quanto
          rendeu.
        </div>
      ) : (
        <div className="max-h-[420px] overflow-auto">
          <table className="w-full font-mono text-xs">
            <thead className="sticky top-0 bg-card">
              <tr className="border-b border-border text-left">
                {[
                  "Data",
                  "Lotes",
                  "Previsto",
                  "Produzido",
                  "Rendimento",
                  "Custo do lote",
                  "Custo / un",
                  "Δ custo / un",
                ].map((h, n) => (
                  <th
                    key={h}
                    className={cn("label-tech px-4 py-2.5 font-normal", n > 0 && "text-right")}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {producoes.map((p) => {
                const res = resultadoDe(p);
                return (
                  <tr
                    key={p.id}
                    className="border-b border-border/60 last:border-0 hover:bg-sunken"
                  >
                    <td className="px-4 py-2">
                      <Link
                        to="/producoes/$id"
                        params={{ id: p.id }}
                        className="text-primary hover:underline"
                      >
                        {fmtData(p.data)}
                      </Link>
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{numero(p.lotes)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {numero(p.quantidadePrevista)} {p.unidade}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {numero(p.quantidadeProduzida)} {p.unidade}
                    </td>
                    <td
                      className={cn(
                        "px-4 py-2 text-right tabular-nums",
                        corTom[tomVariacao(res.variacaoRendimentoPct, true)],
                      )}
                    >
                      {pct(res.variacaoRendimentoPct, 1, true)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{moeda(p.custoReal)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {moedaUnitaria(res.custoUnitarioReal)}
                    </td>
                    <td
                      className={cn(
                        "px-4 py-2 text-right tabular-nums",
                        corTom[tomVariacao(res.variacaoCustoUnitarioPct, false)],
                      )}
                    >
                      {pct(res.variacaoCustoUnitarioPct, 1, true)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Secao>
  );
}
